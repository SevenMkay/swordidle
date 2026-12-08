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

  const THREE = root.THREE || null;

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
    let mode2D = false;
    let ctx2d = null;
    let dpr2d = 1;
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
    let flashHex = '#f2d084';
    let arrayPulse = 0;
    let shakeAmt = 0;

    // 预分配复用对象（彻底消除 loop() 内 GC 分配；无 THREE 时安全回退为 null / 轻量对象）
    const _v1 = THREE ? new THREE.Vector3() : null;
    const _v2 = THREE ? new THREE.Vector3() : null;
    const _v3 = THREE ? new THREE.Vector3() : null;
    const _v4 = THREE ? new THREE.Vector3() : null;
    const _upAxis = THREE ? new THREE.Vector3(0, 1, 0) : null;
    const _ndc = THREE ? new THREE.Vector2() : null;
    const _groundPlane = THREE ? new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) : null;
    const _rayHit = THREE ? new THREE.Vector3() : null;
    const _raycaster = THREE ? new THREE.Raycaster() : null;
    const _fogPeace = THREE ? new THREE.Color('#ece4d4') : null;
    const _fogDanger = THREE ? new THREE.Color('#734d42') : null;
    const _fogStealth = THREE ? new THREE.Color('#e6e2d8') : null;
    const _fogCol = THREE ? new THREE.Color('#ece4d4') : null;
    const _flashColor = THREE ? new THREE.Color('#f2d084') : null;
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

    function setFlashColor(col) {
      flashHex = col || '#f2d084';
      if (_flashColor) _flashColor.set(flashHex);
    }

    // 玩家状态与相机状态
    const heroPos = THREE ? new THREE.Vector3(0, 0, 0) : { x: 0, y: 0, z: 0 };
    const heroVel = THREE ? new THREE.Vector3(0, 0, 0) : { x: 0, y: 0, z: 0 };
    const camPos = THREE ? new THREE.Vector3(0, 12, 14.5) : { x: 0, y: 12, z: 14.5 };
    const camLook = THREE ? new THREE.Vector3(0, 1.0, 0) : { x: 0, y: 1.0, z: 0 };
    let cam2dX = 0;
    let cam2dZ = 0;
    let shake2dX = 0;
    let shake2dY = 0;
    const Y_SQUASH_2D = 0.84;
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

    // 2D 水墨开放大世界回退引擎专属景物与特效池
    const petals2d = [];
    const dashGhosts2d = [];
    const slashFX2d = [];
    const rings2d = [];
    const rainSwords2d = [];
    const particles2d = [];
    const orbs2d = [];
    const spiritVfx2d = [];
    const worldProps2d = [];
    const contourHills2d = [];
    const drawList2d = [];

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
      if (mode2D || !heroRoot) return;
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
      if (!scene && !mode2D) return;
      const list = Array.isArray(cfgPartyAllies) ? cfgPartyAllies.slice(0, 4) : [];
      const sig = `${mode2D ? '2d' : '3d'}|${cfgSwordShape}|${cfgPalette.vfx || ''}|` + list.map((a) => `${a.id || ''}:${a.sword_shape || a.spec_id || 'classic'}:${a.color || ''}`).join('|');
      if (sig === cfgPartySig && allySwords.length > 0) return;
      cfgPartySig = sig;

      if (!mode2D && scene) {
        for (let i = 0; i < allySwords.length; i++) {
          if (allySwords[i].mesh) {
            scene.remove(allySwords[i].mesh);
            disposeGroupSafe(allySwords[i].mesh);
          }
        }
      }
      allySwords.length = 0;

      // V 字护翼槽位（以主角局部坐标：侧向 x、后方 z < 0、悬空高度 y）
      const slots = [
        { side: -1.75, back: -1.35, h: 1.95 },
        { side:  1.75, back: -1.35, h: 1.95 },
        { side: -2.85, back: -2.45, h: 1.55 },
        { side:  2.85, back: -2.45, h: 1.55 },
      ];

      if (mode2D) {
        const defaultCol = cfgPalette.vfx || cfgBladeColor || '#2b6b5c';
        for (let i = 0; i < 4; i++) {
          const ally = list[i] || null;
          const col = (ally && ally.color) || defaultCol;
          const shape = (ally && (ally.sword_shape || ally.spec_id)) || cfgSwordShape || 'classic';
          allySwords.push({
            mesh: null,
            x: heroPos.x + slots[i].side,
            y: heroPos.y + slots[i].h,
            z: heroPos.z + slots[i].back,
            angle: heroFacing,
            slot: slots[i],
            phase: i * 1.55,
            swoopTimer: 0,
            swoopCooldown: 1.4 + i * 0.65,
            swoopTargetX: 0,
            swoopTargetY: 0,
            swoopTargetZ: 0,
            color: col,
            swordShape: shape,
            isPartyAlly: Boolean(ally),
            allyIdx: i,
          });
        }
        return;
      }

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
          swordShape: ally.sword_shape || 'classic',
          isPartyAlly: true,
          allyIdx: i,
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
      if (!scene && !mode2D) return;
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
      let mesh = null;
      if (!mode2D && scene) {
        mesh = acquireDemonMesh(species, elite);
        mesh.position.set(x, y, z);
        scene.add(mesh);
      }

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
        facing: Math.random() * Math.PI * 2,
        bob: 0,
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
      if ((!scene && !mode2D) || mobs.length >= MAX_MOBS + 6) return;
      const x = ox + dirSign * 0.95;
      const z = oz + (Math.random() - 0.5) * 0.7;
      const y = terrainHeight(x, z);
      let mesh = null;
      if (!mode2D && scene) {
        mesh = acquireDemonMesh('mini', false);
        mesh.position.set(x, y, z);
        scene.add(mesh);
      }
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
        facing: dirSign > 0 ? 0 : Math.PI,
        bob: 0,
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
      if (mode2D) {
        if (slashFX2d.length < 28) {
          slashFX2d.push({
            x, y, z,
            angle: angleRad,
            c1: c1 || '#2b6b5c',
            c2: c2 || '#1a1815',
            scale,
            tilt: tiltZ,
            isSpin360,
            t: 0,
            speed: isSpin360 ? 3.5 : 4.2,
            dir: tiltZ < 0 ? -1 : 1,
          });
        }
        return;
      }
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
      if (mode2D) {
        if (rings2d.length < 48) {
          rings2d.push({ x, y, z, maxScale, color: color || '#2b6b5c', life: 1.0, decaySpeed });
        }
        return;
      }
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
      if (mode2D) {
        const col = color || '#b83c2b';
        rainSwords2d.push({
          sx: tx - 2.6 + (Math.random() - 0.5) * 2.0,
          sy: ty + 14.5 + Math.random() * 4.5,
          sz: tz - 2.2,
          tx, ty, tz,
          progress: -delay,
          color: col,
          scale,
          hit: false,
        });
        return;
      }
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
      if (mode2D) {
        if (particles2d.length > 150) return;
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.45;
          const spd = (3.4 + Math.random() * 3.8) * speedScale;
          particles2d.push({
            x, y, z,
            vx: Math.cos(a) * spd,
            vy: (2.8 + Math.random() * 4.2) * speedScale,
            vz: Math.sin(a) * spd,
            g: isPetal ? -3.2 : -11.5,
            life: isPetal ? 1.25 : 0.85,
            maxLife: isPetal ? 1.25 : 0.85,
            rot: Math.random() * Math.PI * 2,
            spin: (Math.random() < 0.5 ? -1 : 1) * (5.5 + Math.random() * 4.5),
            size: (isPetal ? 0.95 : 0.72) + Math.random() * 0.55,
            color: i % 2 === 0 ? colorA : (colorB || colorA),
            isPetal,
          });
        }
        return;
      }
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
      if ((!scene && !mode2D) || !m) return;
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

      // 爆出灵珠并弧线飞回移动中的主角
      const orbCnt = isTreasure ? 8 : isShield ? 4 : isMini ? 1 : (m.elite ? 3 : 2);
      if (mode2D) {
        for (let k = 0; k < orbCnt; k++) {
          if (orbs2d.length > 72) break;
          const oCol = isTreasure
            ? (k % 2 === 0 ? '#ffe47a' : '#e3b046')
            : (k === 0 ? '#e3b046' : '#4ab596');
          const a = (Math.PI * 2 * k) / orbCnt + Math.random() * 0.4;
          const spd = isTreasure ? (4.8 + Math.random() * 2.2) : (3.4 + Math.random() * 1.8);
          orbs2d.push({
            x: m.x, y: m.y + 0.65, z: m.z,
            vx: Math.cos(a) * spd,
            vy: (4.2 + Math.random() * 2.8),
            vz: Math.sin(a) * spd,
            delay: 0.16 + Math.random() * 0.16,
            color: oCol,
            glow: isTreasure ? '#fff2b0' : (k === 0 ? '#f5d27a' : '#8ce8cc'),
          });
        }
        return;
      }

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
       8. 屏幕射线投射（地面点击寻路 + 鼠标指向挥斩；自动适配 3D 与 2D 模式）
       ---------------------------------------------------------------------- */
    function getPxPerUnit2D() {
      const t = Math.max(0, Math.min(1, (camDist - 11) / 13));
      return 34 - t * 18; // 16 .. 34 px/unit
    }

    function raycastScreenToGround(clientX, clientY) {
      if (!ready || !canvas) return null;
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      if (mode2D) {
        const ppu = getPxPerUnit2D();
        const lx = clientX - rect.left;
        const ly = clientY - rect.top;
        const wx = cam2dX + (lx - rect.width * 0.5) / ppu;
        const wz = cam2dZ + (ly - rect.height * 0.52) / (ppu * Y_SQUASH_2D);
        return { x: wx, y: terrainHeight(wx, wz), z: wz };
      }

      if (!camera || !_raycaster) return null;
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
      if (mode2D) {
        dashGhosts2d.push({
          x: heroPos.x,
          y: heroPos.y,
          z: heroPos.z,
          facing: heroFacing,
          isIncarnate: cfgIsIncarnate,
          color: col,
          life: 1.0,
        });
      }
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
      const partyOnly = allySwords.filter((a) => a.isPartyAlly);
      if (!partyOnly.length) return { slain: 0, label: '', specialSlain };
      let target = null;
      let bestD2 = 169;
      for (let i = 0; i < mobs.length; i++) {
        const dx = mobs[i].x - heroPos.x;
        const dz = mobs[i].z - heroPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; target = mobs[i]; }
      }
      if (!target) return { slain: 0, label: '', specialSlain };
      const a = partyOnly[Math.floor(Math.random() * partyOnly.length)];
      const allyMeta = cfgPartyAllies[a.allyIdx || 0] || {};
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
      setFlashColor(col);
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

      // 18 柄飞剑自苍穹轰然坠落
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
        setFlashColor('#7cd4b8');
        flashVal = 0.30;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 9.2, '#2b6b5c', 1.8);
        spawn3DRing(heroPos.x, heroPos.y + 0.04, heroPos.z, 6.4, '#7cd4b8', 2.2);
        spawnParticles(heroPos.x, heroPos.y + 1.1, heroPos.z, 24, '#74cca8', '#e6f7f0', 1.35, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'lotus', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: color1 || '#2b6b5c', life: 1.0, decay: 0.62 });
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.80, '#2b6b5c', specialSlain, null, true)) slain++;
        }
      } else if (f === 'crimson') {
        setFlashColor('#e86c42');
        flashVal = 0.35;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 8.8, '#c84230', 1.9);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'crimson', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: color1 || '#c84230', life: 1.0, decay: 0.72 });
        }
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
        const fSec = freezeSec > 0 ? freezeSec : 2.4;
        mobFreezeTimer = Math.max(mobFreezeTimer, fSec);
        setFlashColor('#9662d4');
        flashVal = 0.34;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 10.5, '#7240a8', 1.7);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#7e49b8', '#e8d0ff', 2.05, 0.45, true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.2, heroPos.z, heroFacing + 1.2, '#b27ee8', '#1a1426', 1.85, -0.45, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'void', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: color1 || '#7e49b8', life: 1.0, decay: 1.0 / Math.max(1.5, fSec) });
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 0.85, '#7e49b8', specialSlain, null, true)) slain++;
        }
      } else if (f === 'primordial') {
        setFlashColor('#f5d784');
        flashVal = 0.46;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 12.0, '#d49e38', 1.5);
        spawn3DRing(heroPos.x, heroPos.y + 0.05, heroPos.z, 8.2, '#1a1815', 1.9);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#d8a238', '#fff8e2', 2.4, 0.35, true);
        spawn3DSlash(heroPos.x, heroPos.y + 0.18, heroPos.z, heroFacing + 0.8, '#a93629', '#f5d784', 2.1, -0.35, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'primordial', x: heroPos.x, y: heroPos.y, z: heroPos.z, angle: heroFacing, color: color1 || '#d49e38', life: 1.0, decay: 0.62 });
        }
        for (let i = 0; i < targets.length; i++) {
          if (applyDamageToMob(targets[i], targets[i].maxHp * 2.0, '#d49e38', specialSlain, null, true)) slain++;
        }
      } else {
        // embryo: 古胚震岳
        const col = color1 || '#9b7b44';
        setFlashColor('#dfc28c');
        flashVal = 0.28;
        spawn3DRing(heroPos.x, heroPos.y, heroPos.z, 7.8, col, 2.0);
        spawn3DSlash(heroPos.x, heroPos.y, heroPos.z, heroFacing, '#a88344', '#262018', 1.65, 0.12, true);
        if (mode2D) {
          spiritVfx2d.push({ kind: 'embryo', x: heroPos.x, y: heroPos.y, z: heroPos.z, color: col, life: 1.0, decay: 0.78 });
        }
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

    let listenersAttached = false;

    function attachWindowListeners() {
      if (listenersAttached) return;
      listenersAttached = true;
      root.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || root.innerWidth || 1280;
      const h = rect.height || root.innerHeight || 720;
      if (!w || !h) return;
      width = w;
      height = h;
      if (mode2D) {
        dpr2d = Math.min(1.5, root.devicePixelRatio || 1);
        const pw = Math.max(1, Math.round(width * dpr2d));
        const ph = Math.max(1, Math.round(height * dpr2d));
        if (canvas.width !== pw) canvas.width = pw;
        if (canvas.height !== ph) canvas.height = ph;
        return;
      }
      if (!renderer || !camera) return;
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

    /* ----------------------------------------------------------------------
       9B. 渐进式弹性 WebGL 创建 + 完整 60fps 2D 国风水墨开放大世界回退引擎
       ---------------------------------------------------------------------- */
    function hasValidGLContext(r) {
      if (!r || typeof r.getContext !== 'function') return false;
      try {
        const gl = r.getContext();
        if (!gl) return false;
        if (typeof gl.isContextLost === 'function' && gl.isContextLost()) return false;
        return true;
      } catch (_) {
        return false;
      }
    }

    function createResilientWebGLRenderer(targetCanvas) {
      if (!THREE || !targetCanvas) return null;

      // 1. 高性能抗锯齿 WebGL（允许软件回退，不因性能警告直接拒建）
      try {
        const r1 = new THREE.WebGLRenderer({
          canvas: targetCanvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
        });
        if (hasValidGLContext(r1)) return r1;
        try { r1.dispose(); } catch (_) {}
      } catch (_) {}

      // 2. 默认功耗非抗锯齿 WebGL
      try {
        const r2 = new THREE.WebGLRenderer({
          canvas: targetCanvas,
          antialias: false,
          alpha: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
        if (hasValidGLContext(r2)) return r2;
        try { r2.dispose(); } catch (_) {}
      } catch (_) {}

      // 3. 显式探测底层 webgl2 / webgl / experimental-webgl 上下文
      try {
        const gl =
          targetCanvas.getContext('webgl2', { antialias: false, failIfMajorPerformanceCaveat: false }) ||
          targetCanvas.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: false }) ||
          targetCanvas.getContext('experimental-webgl');
        if (gl && !(typeof gl.isContextLost === 'function' && gl.isContextLost())) {
          const r3 = new THREE.WebGLRenderer({
            canvas: targetCanvas,
            context: gl,
            antialias: false,
            alpha: false,
          });
          if (hasValidGLContext(r3)) return r3;
          try { r3.dispose(); } catch (_) {}
        }
      } catch (_) {}

      return null;
    }

    function build2DWorldData() {
      worldProps2d.length = 0;
      contourHills2d.length = 0;
      petals2d.length = 0;

      // 确定性伪随机，保证每次打开 2D 开放世界山海地形雅致稳定
      let seed = 13379;
      function rand() {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      }

      // 1. 山峦等高墨韵丘陵种子（避开墨溪河道与试剑台正中）
      const hillCoords = [
        [-14, -22, 9.5, 6.2, 0.25], [16, -24, 11.0, 7.0, -0.2], [28, -22, 9.2, 6.5, 0.35],
        [-34, -18, 10.5, 6.8, -0.3], [36, 10, 10.0, 6.4, 0.18], [22, 22, 11.5, 7.2, -0.28],
        [-12, 26, 9.8, 6.0, 0.22], [-34, 24, 10.2, 6.6, -0.18], [14, -4, 7.4, 5.0, 0.12],
        [-12, -10, 7.0, 4.8, -0.16], [14, 12, 7.6, 5.2, 0.3], [-14, 14, 7.2, 4.6, -0.25],
        [0, -40, 13.0, 7.5, 0.08], [38, -6, 10.5, 6.8, -0.15], [0, 39, 12.2, 7.0, -0.1],
      ];
      for (let i = 0; i < hillCoords.length; i++) {
        const h = hillCoords[i];
        contourHills2d.push({
          x: h[0], z: h[1], rx: h[2], rz: h[3], rot: h[4],
          tint: i % 2 === 0 ? 'rgba(138, 168, 152, 0.16)' : 'rgba(155, 174, 156, 0.13)',
        });
      }

      // 2. 试剑台 4 座四角古石灯笼
      const lanternCorners = [[-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8]];
      for (let i = 0; i < lanternCorners.length; i++) {
        const lx = lanternCorners[i][0], lz = lanternCorners[i][1];
        worldProps2d.push({ kind: 'lantern', x: lx, z: lz, y: terrainHeight(lx, lz), phase: i * 1.4 });
      }

      // 3. 古剑冢 (0, -28)：6 块裂纹玄墨古碑 + 5 柄倾插太古石巨剑
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + 0.35;
        const rad = 6.2 + (i % 2) * 1.4;
        const mx = Math.cos(ang) * rad;
        const mz = -28 + Math.sin(ang) * rad;
        worldProps2d.push({
          kind: 'monolith', x: mx, z: mz, y: terrainHeight(mx, mz),
          h: 2.6 + (i % 2) * 1.1, w: 0.72 + (i % 3) * 0.18, tilt: ((i % 3) - 1) * 0.15,
        });
      }
      const swordSpecs = [
        { dx: 0.0,  dz: -0.4, sc: 1.35, tilt: 0.12 },
        { dx: -3.2, dz: 1.6,  sc: 1.02, tilt: 0.30 },
        { dx: 3.4,  dz: 1.2,  sc: 1.08, tilt: -0.32 },
        { dx: -2.4, dz: -3.2, sc: 0.92, tilt: 0.22 },
        { dx: 2.8,  dz: -2.9, sc: 0.96, tilt: -0.25 },
      ];
      for (let i = 0; i < swordSpecs.length; i++) {
        const sp = swordSpecs[i];
        const sx = sp.dx, sz = -28 + sp.dz;
        worldProps2d.push({
          kind: 'tomb_sword', x: sx, z: sz, y: terrainHeight(sx, sz),
          sc: sp.sc, tilt: sp.tilt,
        });
      }

      // 4. 幽篁竹海 (26, -6)：18 根摇曳水墨修竹
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + (i % 3) * 0.22;
        const rad = i < 6 ? (2.2 + (i % 3) * 1.4) : (5.4 + (i % 4) * 1.55);
        const bx = 26 + Math.cos(ang) * rad;
        const bz = -6 + Math.sin(ang) * rad;
        worldProps2d.push({
          kind: 'bamboo', x: bx, z: bz, y: terrainHeight(bx, bz),
          h: 4.8 + (i % 5) * 0.85,
          lean: ((i % 3) - 1) * 0.08,
          phase: i * 0.73,
          amp: 0.06 + (i % 3) * 0.02,
        });
      }

      // 5. 墨溪寒潭 (-26, 4)：4 块青墨奇石 + 2 株溪畔垂柳
      const rocks = [
        { x: -31.5, z: 2.2, sx: 1.5, sy: 1.05 },
        { x: -29.8, z: -1.4, sx: 1.15, sy: 0.85 },
        { x: -20.8, z: 1.2, sx: 1.35, sy: 0.95 },
        { x: -21.2, z: 6.4, sx: 1.0, sy: 0.75 },
      ];
      for (let i = 0; i < rocks.length; i++) {
        const rk = rocks[i];
        worldProps2d.push({ kind: 'rock', x: rk.x, z: rk.z, y: terrainHeight(rk.x, rk.z), sx: rk.sx, sy: rk.sy, idx: i });
      }
      const willows = [
        { x: -31.2, z: 6.5, lean: 0.24 },
        { x: -20.5, z: -1.6, lean: -0.22 },
      ];
      for (let i = 0; i < willows.length; i++) {
        const w = willows[i];
        worldProps2d.push({ kind: 'willow', x: w.x, z: w.z, y: terrainHeight(w.x, w.z), lean: w.lean, phase: i * 2.1 });
      }

      // 6. 太虚石阵 (4, 26)：6 根符文古石柱 + 顶部悬浮金印光环
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const px = 4 + Math.cos(ang) * 6.8;
        const pz = 26 + Math.sin(ang) * 6.8;
        worldProps2d.push({ kind: 'pillar', x: px, z: pz, y: terrainHeight(px, pz), phase: i * 1.05 });
      }

      // 7. 36 片随行飘落水墨落瓣
      for (let i = 0; i < 36; i++) {
        petals2d.push({
          nx: rand(),
          ny: rand(),
          vx: 0.018 + rand() * 0.022,
          vy: 0.025 + rand() * 0.028,
          size: 3.4 + rand() * 3.6,
          rot: rand() * Math.PI * 2,
          spin: (rand() - 0.5) * 2.6,
          phase: rand() * Math.PI * 2,
          colorIdx: i % 3,
        });
      }
    }

    function init2DFallback(targetCanvas) {
      if (!targetCanvas) return false;
      let ctx = null;
      try {
        ctx = targetCanvas.getContext('2d');
      } catch (_) {
        ctx = null;
      }
      if (!ctx) return false;

      canvas = targetCanvas;
      ctx2d = ctx;
      renderer = null;
      scene = null;
      camera = null;
      mode2D = true;

      heroPos.x = 0;
      heroPos.z = 0;
      heroPos.y = terrainHeight(0, 0);
      heroVel.x = 0;
      heroVel.y = 0;
      heroVel.z = 0;
      cam2dX = 0;
      cam2dZ = 0;

      mobs.length = 0;
      allySwords.length = 0;
      cfgPartySig = '';
      slashFX2d.length = 0;
      rings2d.length = 0;
      rainSwords2d.length = 0;
      particles2d.length = 0;
      orbs2d.length = 0;
      dashGhosts2d.length = 0;
      spiritVfx2d.length = 0;

      build2DWorldData();
      rebuildPartySwords();
      populateInitialMobs();
      resize();
      attachWindowListeners();

      ready = true;
      if (stealthMode < 2 && !document.hidden) {
        lastFrameMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
      return true;
    }

    function init(canvasOrId) {
      if (ready) {
        resize();
        return true;
      }
      if (typeof canvasOrId === 'string') {
        canvas = document.getElementById(canvasOrId);
      } else if (canvasOrId && canvasOrId.nodeType === 1) {
        canvas = canvasOrId;
      } else {
        canvas = document.getElementById('big-world-canvas');
      }
      if (!canvas) return false;

      // 优先尝试三档渐进式弹性 WebGL 初始化；绝不在 WebGL 探测完成前触碰 getContext('2d')
      if (THREE) {
        const resRenderer = createResilientWebGLRenderer(canvas);
        if (resRenderer) {
          try {
            renderer = resRenderer;
            mode2D = false;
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
            attachWindowListeners();

            ready = true;
            if (stealthMode < 2 && !document.hidden) {
              lastFrameMs = 0;
              lastRenderMs = 0;
              rafId = requestAnimationFrame(loop);
            }
            return true;
          } catch (err) {
            console.warn('[WebGLBigWorld] 3D scene build failed, attempting 2D ink-wash fallback:', err);
            try { resRenderer.dispose(); } catch (_) {}
            renderer = null;
            scene = null;
            camera = null;
            mobs.length = 0;
            allySwords.length = 0;
          }
        }
      }

      // 无 THREE 或全部 WebGL 尝试均失败：无缝切入 60fps 2D 国风水墨开放大世界引擎
      if (init2DFallback(canvas)) {
        return true;
      }

      ready = false;
      return false;
    }

    /* ----------------------------------------------------------------------
       9C. 高精 2D 国风水墨开放大世界渲染器（100% 玩法与地标对等）
       ---------------------------------------------------------------------- */
    function lerpRgbStr(r1, g1, b1, r2, g2, b2, t, alpha = 1) {
      const k = Math.max(0, Math.min(1, t));
      const r = Math.round(r1 + (r2 - r1) * k);
      const g = Math.round(g1 + (g2 - g1) * k);
      const b = Math.round(b1 + (b2 - b1) * k);
      return alpha < 0.999 ? `rgba(${r},${g},${b},${alpha.toFixed(3)})` : `rgb(${r},${g},${b})`;
    }

    function w2s2D(wx, wz, wy, ppu) {
      return {
        x: width * 0.5 + (wx - cam2dX + shake2dX) * ppu,
        y: height * 0.52 + (wz - cam2dZ + shake2dY) * ppu * Y_SQUASH_2D - (wy || 0) * ppu * 0.34,
      };
    }

    function drawBaguaArray2D(ctx, cx, cy, rx, ry, rot, col, pulse) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.rotate(rot);

      const alphaBase = 0.52 + Math.min(0.42, pulse * 0.38);
      // 柔和灵气底晕
      const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      g.addColorStop(0, `rgba(230, 184, 92, ${(0.14 + pulse * 0.18).toFixed(3)})`);
      g.addColorStop(0.65, `rgba(43, 107, 92, ${(0.09 + pulse * 0.12).toFixed(3)})`);
      g.addColorStop(1, 'rgba(43, 107, 92, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();

      // 同心金玉阵环
      ctx.strokeStyle = col;
      ctx.globalAlpha = alphaBase;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.94, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#c89738';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.86, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.58, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#c89738';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.28, 0, Math.PI * 2);
      ctx.stroke();

      // 八卦爻符（8 组三爻）
      const trigrams = [
        [1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1],
        [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0],
      ];
      ctx.strokeStyle = pulse > 0.25 ? '#e6b85c' : '#2a594d';
      ctx.lineWidth = Math.max(1.4, rx * 0.022);
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * i) / 8);
        const tri = trigrams[i];
        for (let b = 0; b < 3; b++) {
          const yBar = -rx * (0.64 + b * 0.072);
          const halfW = rx * 0.115;
          ctx.beginPath();
          if (tri[b]) {
            ctx.moveTo(-halfW, yBar);
            ctx.lineTo(halfW, yBar);
          } else {
            ctx.moveTo(-halfW, yBar);
            ctx.lineTo(-halfW * 0.22, yBar);
            ctx.moveTo(halfW * 0.22, yBar);
            ctx.lineTo(halfW, yBar);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 中心太极阴阳弧
      ctx.strokeStyle = 'rgba(30, 38, 35, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, -rx * 0.14, rx * 0.14, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.arc(0, rx * 0.14, rx * 0.14, -Math.PI * 0.5, Math.PI * 0.5, true);
      ctx.stroke();

      ctx.restore();
    }

    function drawRiverAndPond2D(ctx, ppu) {
      // 1. 蜿蜒墨溪：沿 streamCenterX(z) 从北向南流淌
      const pts = [];
      for (let z = -56; z <= 56; z += 2.2) {
        const wx = streamCenterX(z);
        pts.push(w2s2D(wx, z, -0.35, ppu));
      }

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      function traceRiver() {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
      }

      // 湿润青墨河岸晕染
      traceRiver();
      ctx.strokeStyle = lerpRgbStr(120, 160, 158, 128, 108, 104, dangerLerp, 0.24);
      ctx.lineWidth = ppu * 6.4;
      ctx.stroke();

      // 深墨青河床
      traceRiver();
      ctx.strokeStyle = lerpRgbStr(52, 114, 130, 74, 72, 78, dangerLerp, 0.88);
      ctx.lineWidth = ppu * 4.7;
      ctx.stroke();

      // 碧玉河心水脉
      traceRiver();
      ctx.strokeStyle = lerpRgbStr(110, 174, 180, 128, 124, 126, dangerLerp, 0.72);
      ctx.lineWidth = ppu * 2.85;
      ctx.stroke();

      // 流动留白水波纹
      traceRiver();
      ctx.strokeStyle = 'rgba(240, 246, 240, 0.44)';
      ctx.lineWidth = Math.max(1.2, ppu * 0.16);
      ctx.setLineDash([ppu * 1.1, ppu * 1.6]);
      ctx.lineDashOffset = -clockTime * ppu * 2.1;
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. 墨溪寒潭 (-26, 4) 灵潭波光
      const pond = w2s2D(-26, 4, -0.42, ppu);
      if (pond.x > -260 && pond.x < width + 260 && pond.y > -260 && pond.y < height + 260) {
        const prx = ppu * 6.8;
        const pry = prx * Y_SQUASH_2D;

        ctx.save();
        ctx.translate(pond.x, pond.y);
        ctx.scale(1, pry / Math.max(1, prx));
        const pg = ctx.createRadialGradient(0, 0, prx * 0.1, 0, 0, prx);
        pg.addColorStop(0, lerpRgbStr(36, 94, 114, 62, 64, 72, dangerLerp, 0.94));
        pg.addColorStop(0.68, lerpRgbStr(82, 152, 162, 102, 100, 104, dangerLerp, 0.86));
        pg.addColorStop(0.92, 'rgba(218, 232, 224, 0.55)');
        pg.addColorStop(1, 'rgba(218, 232, 224, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, 0, prx, 0, Math.PI * 2);
        ctx.fill();

        // 同心灵潭水波
        for (let r = 0; r < 3; r++) {
          const ph = (clockTime * 0.45 + r * 0.333) % 1;
          ctx.strokeStyle = `rgba(232, 248, 244, ${((1 - ph) * 0.52).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, prx * (0.18 + ph * 0.72), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. 跨溪古风石拱桥 (z = 9.6)
      const bridgeZ = 9.6;
      const bridgeX = streamCenterX(bridgeZ);
      const bp = w2s2D(bridgeX, bridgeZ, 0.1, ppu);
      if (bp.x > -200 && bp.x < width + 200 && bp.y > -200 && bp.y < height + 200) {
        const bw = ppu * 7.0;
        const bh = ppu * 2.3;
        ctx.save();
        ctx.translate(bp.x, bp.y);
        ctx.rotate(-0.14);

        // 水面桥影
        ctx.fillStyle = 'rgba(20, 36, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, bh * 0.35, bw * 0.48, bh * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // 石板拱桥面
        ctx.fillStyle = '#ddd4c4';
        ctx.strokeStyle = '#262320';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.5, -bh * 0.34);
        ctx.quadraticCurveTo(0, -bh * 0.72, bw * 0.5, -bh * 0.34);
        ctx.lineTo(bw * 0.5, bh * 0.36);
        ctx.quadraticCurveTo(0, bh * 0.02, -bw * 0.5, bh * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 桥面石缝
        ctx.strokeStyle = 'rgba(42, 38, 34, 0.32)';
        ctx.lineWidth = 1.0;
        for (let s = -2; s <= 2; s++) {
          const sx = s * bw * 0.16;
          const arch = Math.cos((s / 3) * Math.PI * 0.5) * bh * 0.16;
          ctx.beginPath();
          ctx.moveTo(sx, -bh * 0.36 - arch);
          ctx.lineTo(sx, bh * 0.30 - arch);
          ctx.stroke();
        }

        // 双侧古石护栏与栏柱
        ctx.strokeStyle = '#332f2a';
        ctx.lineWidth = 2.2;
        for (const side of [-1, 1]) {
          const yOff = side < 0 ? -bh * 0.46 : bh * 0.24;
          ctx.beginPath();
          ctx.moveTo(-bw * 0.48, yOff);
          ctx.quadraticCurveTo(0, yOff - bh * 0.30, bw * 0.48, yOff);
          ctx.stroke();
          for (let k = -2; k <= 2; k++) {
            const px = k * bw * 0.22;
            const py = yOff - Math.cos((k / 2.5) * Math.PI * 0.5) * bh * 0.18;
            ctx.fillStyle = '#c8bfb0';
            ctx.fillRect(px - 2.4, py - 5.5, 4.8, 7.5);
            ctx.strokeRect(px - 2.4, py - 5.5, 4.8, 7.5);
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    function drawLandmarkGrounds2D(ctx, ppu) {
      // 1. 试剑台 (0, 0)：古石圆坛 + 旋转金玉八卦阵
      const sp = w2s2D(0, 0, 0, ppu);
      if (sp.x > -340 && sp.x < width + 340 && sp.y > -340 && sp.y < height + 340) {
        const sr = ppu * 8.4;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.scale(1, Y_SQUASH_2D);

        ctx.fillStyle = 'rgba(218, 211, 194, 0.72)';
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(48, 66, 60, 0.45)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // 放射状石缝
        ctx.strokeStyle = 'rgba(54, 62, 58, 0.18)';
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 16; i++) {
          const a = (Math.PI * 2 * i) / 16;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * sr * 0.35, Math.sin(a) * sr * 0.35);
          ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
          ctx.stroke();
        }
        ctx.restore();

        drawBaguaArray2D(ctx, sp.x, sp.y, ppu * 6.0, ppu * 6.0 * Y_SQUASH_2D, clockTime * 0.28, cfgPalette.vfx || '#2b6b5c', arrayPulse);
      }

      // 2. 古剑冢 (0, -28)：焦墨暗赤古土 + 旋转淡赤剑气雾环
      const tp = w2s2D(0, -28, 0.55, ppu);
      if (tp.x > -380 && tp.x < width + 380 && tp.y > -380 && tp.y < height + 380) {
        const tr = ppu * 11.8;
        ctx.save();
        ctx.translate(tp.x, tp.y);
        ctx.scale(1, Y_SQUASH_2D);
        const tg = ctx.createRadialGradient(0, 0, tr * 0.1, 0, 0, tr);
        tg.addColorStop(0, 'rgba(96, 44, 38, 0.36)');
        tg.addColorStop(0.55, 'rgba(148, 52, 42, 0.18)');
        tg.addColorStop(1, 'rgba(148, 52, 42, 0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(0, 0, tr, 0, Math.PI * 2);
        ctx.fill();

        // 淡赤剑气旋雾
        ctx.rotate(clockTime * 0.22);
        ctx.strokeStyle = `rgba(182, 52, 40, ${(0.28 - stealthLerp * 0.16).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, ppu * 0.25);
        for (let k = 0; k < 3; k++) {
          const sa = (Math.PI * 2 * k) / 3;
          ctx.beginPath();
          ctx.arc(0, 0, tr * (0.48 + k * 0.12), sa, sa + 1.45);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. 幽篁竹海 (26, -6)：苍翠竹苔地面晕染
      const bmp = w2s2D(26, -6, 0.45, ppu);
      if (bmp.x > -420 && bmp.x < width + 420 && bmp.y > -420 && bmp.y < height + 420) {
        const br = ppu * 13.5;
        ctx.save();
        ctx.translate(bmp.x, bmp.y);
        ctx.scale(1, Y_SQUASH_2D);
        const bg = ctx.createRadialGradient(0, 0, br * 0.1, 0, 0, br);
        bg.addColorStop(0, 'rgba(66, 128, 102, 0.28)');
        bg.addColorStop(0.65, 'rgba(104, 158, 130, 0.15)');
        bg.addColorStop(1, 'rgba(104, 158, 130, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. 太虚石阵 (4, 26)：玄紫古石阵盘与联结法环
      const plp = w2s2D(4, 26, 0.42, ppu);
      if (plp.x > -360 && plp.x < width + 360 && plp.y > -360 && plp.y < height + 360) {
        const pr = ppu * 9.8;
        ctx.save();
        ctx.translate(plp.x, plp.y);
        ctx.scale(1, Y_SQUASH_2D);
        const pg = ctx.createRadialGradient(0, 0, pr * 0.1, 0, 0, pr);
        pg.addColorStop(0, 'rgba(116, 78, 154, 0.24)');
        pg.addColorStop(0.7, 'rgba(130, 114, 156, 0.13)');
        pg.addColorStop(1, 'rgba(130, 114, 156, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, 0, pr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(112, 68, 158, 0.42)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, ppu * 6.8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(218, 174, 76, 0.34)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([ppu * 0.55, ppu * 0.4]);
        ctx.beginPath();
        ctx.arc(0, 0, ppu * 5.2, clockTime * 0.2, clockTime * 0.2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 5. 雅致淡墨地标题款（远近皆清雅可辨）
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${Math.max(12, Math.round(ppu * 0.58))}px "KaiTi", "STKaiti", "Songti SC", serif`;
      for (let i = 0; i < LANDMARKS.length; i++) {
        const lm = LANDMARKS[i];
        const lp = w2s2D(lm.x, lm.z + (lm.id === 'sanctum' ? 9.4 : 8.5), 0, ppu);
        if (lp.x < -120 || lp.x > width + 120 || lp.y < -60 || lp.y > height + 60) continue;
        ctx.fillStyle = 'rgba(38, 34, 30, 0.38)';
        ctx.fillText(`· ${lm.name} ·`, lp.x, lp.y);
      }
      ctx.restore();
    }

    function drawProp2D(ctx, p, ppu) {
      const pos = w2s2D(p.x, p.z, p.y, ppu);
      if (pos.x < -180 || pos.x > width + 180 || pos.y < -220 || pos.y > height + 160) return;

      if (p.kind === 'lantern') {
        const sc = ppu * 0.14;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        // 阴影
        ctx.fillStyle = 'rgba(26, 24, 22, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 7 * sc, 3.6 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        // 石柱底座
        ctx.fillStyle = '#5e5a52';
        ctx.strokeStyle = '#1b1815';
        ctx.lineWidth = 1.3;
        ctx.fillRect(-3.4 * sc, -13 * sc, 6.8 * sc, 13 * sc);
        ctx.strokeRect(-3.4 * sc, -13 * sc, 6.8 * sc, 13 * sc);
        // 暖光灯笼窗
        const glow = 0.72 + Math.sin(clockTime * 3.2 + p.phase) * 0.14;
        const lg = ctx.createRadialGradient(0, -17 * sc, 1, 0, -17 * sc, 16 * sc);
        lg.addColorStop(0, `rgba(255, 222, 132, ${(0.55 * glow).toFixed(3)})`);
        lg.addColorStop(1, 'rgba(255, 222, 132, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(0, -17 * sc, 16 * sc, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffe28f';
        ctx.fillRect(-4.6 * sc, -21 * sc, 9.2 * sc, 8 * sc);
        ctx.strokeRect(-4.6 * sc, -21 * sc, 9.2 * sc, 8 * sc);
        // 飞檐黛瓦顶
        ctx.fillStyle = '#2d3733';
        ctx.beginPath();
        ctx.moveTo(-9.5 * sc, -20.5 * sc);
        ctx.quadraticCurveTo(0, -29.5 * sc, 9.5 * sc, -20.5 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'monolith') {
        const sc = ppu * 0.9;
        const h = p.h * sc;
        const w = p.w * sc;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.fillStyle = 'rgba(22, 18, 18, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 2, w * 0.8, w * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(p.tilt);
        ctx.fillStyle = '#332d2b';
        ctx.strokeStyle = '#141110';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-w * 0.55, 0);
        ctx.lineTo(-w * 0.42, -h * 0.86);
        ctx.lineTo(-w * 0.08, -h);
        ctx.lineTo(w * 0.45, -h * 0.78);
        ctx.lineTo(w * 0.52, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 暗赤裂纹
        ctx.strokeStyle = 'rgba(184, 62, 46, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, -h * 0.78);
        ctx.lineTo(w * 0.12, -h * 0.48);
        ctx.lineTo(-w * 0.06, -h * 0.22);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'tomb_sword') {
        const sc = ppu * p.sc * 0.92;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.fillStyle = 'rgba(28, 16, 15, 0.30)';
        ctx.beginPath();
        ctx.ellipse(0, 3, sc * 1.15, sc * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(p.tilt);
        // 巨剑石刃（倒插大地，剑柄在上）
        ctx.fillStyle = '#47413e';
        ctx.strokeStyle = '#151212';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.34, 0);
        ctx.lineTo(-sc * 0.46, -sc * 3.7);
        ctx.lineTo(sc * 0.46, -sc * 3.7);
        ctx.lineTo(sc * 0.34, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 剑脊高光与赤气裂痕
        ctx.strokeStyle = 'rgba(208, 198, 186, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -sc * 0.1);
        ctx.lineTo(0, -sc * 3.6);
        ctx.stroke();
        // 青铜古护手
        ctx.fillStyle = '#8b6838';
        ctx.fillRect(-sc * 1.05, -sc * 4.02, sc * 2.1, sc * 0.36);
        ctx.strokeRect(-sc * 1.05, -sc * 4.02, sc * 2.1, sc * 0.36);
        // 剑柄与剑首
        ctx.fillStyle = '#3d2f24';
        ctx.fillRect(-sc * 0.17, -sc * 5.05, sc * 0.34, sc * 1.05);
        ctx.strokeRect(-sc * 0.17, -sc * 5.05, sc * 0.34, sc * 1.05);
        ctx.fillStyle = '#b48742';
        ctx.beginPath();
        ctx.arc(0, -sc * 5.15, sc * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'bamboo') {
        const sway = Math.sin(clockTime * 1.55 + p.phase) * p.amp;
        const h = p.h * ppu * 0.88;
        const bend = (p.lean + sway) * h * 1.45;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        // 竹根淡影
        ctx.fillStyle = 'rgba(22, 46, 38, 0.18)';
        ctx.beginPath();
        ctx.ellipse(0, 1, ppu * 0.32, ppu * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 墨绿竹竿（优雅弧曲）
        ctx.strokeStyle = '#1f4f3e';
        ctx.lineWidth = Math.max(2.6, ppu * 0.17);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(bend * 0.45, -h * 0.5, bend, -h);
        ctx.stroke();

        // 亮竹高光条
        ctx.strokeStyle = '#6db38e';
        ctx.lineWidth = Math.max(1.0, ppu * 0.055);
        ctx.beginPath();
        ctx.moveTo(-1, -2);
        ctx.quadraticCurveTo(bend * 0.45 - 1, -h * 0.5, bend - 1, -h);
        ctx.stroke();

        // 竹节与书法撇捺竹叶簇
        for (let n = 1; n <= 4; n++) {
          const t = n / 4.5;
          const nx = bend * t * t;
          const ny = -h * t;
          ctx.strokeStyle = '#133025';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(nx - ppu * 0.12, ny);
          ctx.lineTo(nx + ppu * 0.12, ny);
          ctx.stroke();

          if (n >= 2) {
            const side = n % 2 === 0 ? 1 : -1;
            ctx.fillStyle = n % 2 === 0 ? '#2b6e56' : '#3d876a';
            for (let lf = 0; lf < 3; lf++) {
              const la = side * (0.45 + lf * 0.34) + sway * 1.8;
              const ll = ppu * (0.78 + lf * 0.18);
              ctx.save();
              ctx.translate(nx, ny);
              ctx.rotate(la);
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.quadraticCurveTo(side * ll * 0.5, -ll * 0.22, side * ll, 0);
              ctx.quadraticCurveTo(side * ll * 0.5, ll * 0.16, 0, 0);
              ctx.fill();
              ctx.restore();
            }
          }
        }
        ctx.restore();
      } else if (p.kind === 'rock') {
        const rx = p.sx * ppu * 0.85;
        const ry = p.sy * ppu * 0.72;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.fillStyle = 'rgba(20, 32, 30, 0.24)';
        ctx.beginPath();
        ctx.ellipse(2, 3, rx * 1.05, ry * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#53625d';
        ctx.strokeStyle = '#1b2421';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-rx, 2);
        ctx.lineTo(-rx * 0.72, -ry * 0.85);
        ctx.lineTo(-rx * 0.1, -ry * 1.12);
        ctx.lineTo(rx * 0.65, -ry * 0.72);
        ctx.lineTo(rx, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 干笔高光棱面
        ctx.fillStyle = 'rgba(176, 198, 190, 0.35)';
        ctx.beginPath();
        ctx.moveTo(-rx * 0.68, -ry * 0.78);
        ctx.lineTo(-rx * 0.1, -ry * 1.05);
        ctx.lineTo(rx * 0.2, -ry * 0.42);
        ctx.lineTo(-rx * 0.35, -ry * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'willow') {
        const sc = ppu * 0.9;
        const sway = Math.sin(clockTime * 1.85 + p.phase) * 0.16;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.fillStyle = 'rgba(20, 34, 28, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 2, sc * 1.3, sc * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        // 虬曲柳干
        ctx.strokeStyle = '#473c32';
        ctx.lineWidth = Math.max(4, sc * 0.34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(p.lean * sc * 2.2, -sc * 1.8, p.lean * sc * 3.4, -sc * 3.4);
        ctx.stroke();

        // 垂柳翠丝
        const topX = p.lean * sc * 3.4;
        const topY = -sc * 3.4;
        for (let f = -2; f <= 2; f++) {
          const fx = topX + f * sc * 0.55;
          const fy = topY + Math.abs(f) * sc * 0.18;
          ctx.strokeStyle = f % 2 === 0 ? '#3a7c60' : '#6cb08c';
          ctx.lineWidth = Math.max(1.8, sc * 0.10);
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.quadraticCurveTo(fx + sway * sc * 1.5, fy + sc * 1.3, fx + sway * sc * 2.6, fy + sc * 2.4);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'pillar') {
        const sc = ppu * 0.88;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        // 柱影
        ctx.fillStyle = 'rgba(24, 18, 34, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 2, sc * 0.82, sc * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();

        // 六角玄紫符文古石柱
        const pw = sc * 0.68;
        const ph = sc * 4.2;
        ctx.fillStyle = '#534b5e';
        ctx.strokeStyle = '#1b1622';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-pw, 0);
        ctx.lineTo(-pw * 0.82, -ph);
        ctx.lineTo(pw * 0.82, -ph);
        ctx.lineTo(pw, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 柱身鎏金符文带
        ctx.fillStyle = '#d49d38';
        ctx.fillRect(-pw * 0.86, -ph * 0.72, pw * 1.72, sc * 0.24);
        ctx.strokeStyle = 'rgba(218, 178, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -ph * 0.62);
        ctx.lineTo(0, -ph * 0.18);
        ctx.stroke();

        // 顶部悬浮旋转发光金印环
        const haloY = -ph - sc * 0.75 + Math.sin(clockTime * 2.1 + p.phase) * sc * 0.18;
        const haloR = sc * 0.88;
        const hg = ctx.createRadialGradient(0, haloY, haloR * 0.2, 0, haloY, haloR * 1.6);
        hg.addColorStop(0, 'rgba(255, 224, 128, 0.42)');
        hg.addColorStop(1, 'rgba(255, 224, 128, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(0, haloY, haloR * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(0, haloY);
        ctx.rotate(Math.sin(clockTime * 1.5 + p.phase) * 0.25);
        ctx.strokeStyle = '#f2c85c';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, haloR, haloR * (0.34 + 0.18 * Math.abs(Math.cos(clockTime * 1.4 + p.phase))), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
      }
    }

    function drawFlyingSwordShape2D(ctx, len, shape, pal, withTassel, timeVal) {
      const bladeCol = (pal && pal.blade) || '#eef5f1';
      const edgeCol = (pal && pal.edge) || '#2b6b5c';
      const guardCol = (pal && pal.guard) || '#c89738';
      const sh = String(shape || 'classic');

      // 剑刃轮廓（朝 +X 指向剑尖）
      let bWidth = len * 0.125;
      if (sh === 'heavy') bWidth = len * 0.20;
      else if (sh === 'shield') bWidth = len * 0.175;
      else if (sh === 'lotus' || sh === 'talisman') bWidth = len * 0.105;

      // 剑气外晕
      ctx.save();
      ctx.fillStyle = edgeCol;
      ctx.globalAlpha = 0.20;
      ctx.beginPath();
      ctx.moveTo(len * 0.64, 0);
      ctx.lineTo(len * 0.34, -bWidth * 1.55);
      ctx.lineTo(-len * 0.20, -bWidth * 1.35);
      ctx.lineTo(-len * 0.20, bWidth * 1.35);
      ctx.lineTo(len * 0.34, bWidth * 1.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 主剑刃
      ctx.fillStyle = bladeCol;
      ctx.strokeStyle = '#1b1815';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(len * 0.58, 0);
      if (sh === 'thunder') {
        ctx.lineTo(len * 0.36, -bWidth * 0.95);
        ctx.lineTo(len * 0.22, -bWidth * 0.55);
        ctx.lineTo(len * 0.08, -bWidth * 1.1);
        ctx.lineTo(-len * 0.18, -bWidth * 0.9);
        ctx.lineTo(-len * 0.18, bWidth * 0.9);
        ctx.lineTo(len * 0.08, bWidth * 1.1);
        ctx.lineTo(len * 0.22, bWidth * 0.55);
        ctx.lineTo(len * 0.36, bWidth * 0.95);
      } else {
        ctx.lineTo(len * 0.34, -bWidth);
        ctx.lineTo(-len * 0.18, -bWidth * 0.92);
        ctx.lineTo(-len * 0.18, bWidth * 0.92);
        ctx.lineTo(len * 0.34, bWidth);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 剑脊灵纹线
      ctx.strokeStyle = edgeCol;
      ctx.lineWidth = Math.max(1.2, len * 0.036);
      ctx.beginPath();
      ctx.moveTo(-len * 0.16, 0);
      ctx.lineTo(len * 0.48, 0);
      ctx.stroke();

      // 6 大流派专属护手造型
      ctx.fillStyle = guardCol;
      ctx.strokeStyle = '#1b1815';
      ctx.lineWidth = 1.35;
      const gx = -len * 0.18;
      if (sh === 'heavy') {
        ctx.fillRect(gx - len * 0.07, -bWidth * 1.8, len * 0.12, bWidth * 3.6);
        ctx.strokeRect(gx - len * 0.07, -bWidth * 1.8, len * 0.12, bWidth * 3.6);
      } else if (sh === 'shield') {
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.06, -bWidth * 1.9);
        ctx.quadraticCurveTo(gx + len * 0.14, 0, gx + len * 0.06, bWidth * 1.9);
        ctx.lineTo(gx - len * 0.09, bWidth * 1.45);
        ctx.lineTo(gx - len * 0.09, -bWidth * 1.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (sh === 'thunder') {
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.12, -bWidth * 2.1);
        ctx.lineTo(gx - len * 0.02, -bWidth * 0.7);
        ctx.lineTo(gx - len * 0.07, 0);
        ctx.lineTo(gx - len * 0.02, bWidth * 0.7);
        ctx.lineTo(gx + len * 0.12, bWidth * 2.1);
        ctx.lineTo(gx - len * 0.06, bWidth * 1.15);
        ctx.lineTo(gx - len * 0.06, -bWidth * 1.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (sh === 'bagua') {
        ctx.beginPath();
        ctx.arc(gx, 0, bWidth * 1.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#241e16';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(gx, 0, bWidth * 0.95, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sh === 'talisman') {
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.05, -bWidth * 2.0);
        ctx.lineTo(gx - len * 0.06, -bWidth * 1.1);
        ctx.lineTo(gx - len * 0.06, bWidth * 1.1);
        ctx.lineTo(gx + len * 0.05, bWidth * 2.0);
        ctx.lineTo(gx - len * 0.02, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 环绕符纸
        const ty = Math.sin(timeVal * 5.0) * bWidth * 1.8;
        ctx.fillStyle = '#f5dc82';
        ctx.fillRect(len * 0.06, ty - 2.5, 7, 4.5);
        ctx.strokeRect(len * 0.06, ty - 2.5, 7, 4.5);
      } else if (sh === 'lotus') {
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.quadraticCurveTo(gx + len * 0.10, s * bWidth * 1.4, gx + len * 0.04, s * bWidth * 2.2);
          ctx.quadraticCurveTo(gx - len * 0.09, s * bWidth * 1.5, gx - len * 0.04, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // classic 云纹飞翼护手
        ctx.beginPath();
        ctx.moveTo(gx + len * 0.08, -bWidth * 1.9);
        ctx.quadraticCurveTo(gx - len * 0.05, -bWidth * 0.9, gx - len * 0.06, 0);
        ctx.quadraticCurveTo(gx - len * 0.05, bWidth * 0.9, gx + len * 0.08, bWidth * 1.9);
        ctx.lineTo(gx - len * 0.08, bWidth * 1.25);
        ctx.lineTo(gx - len * 0.08, -bWidth * 1.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 剑柄与剑首
      ctx.fillStyle = '#382c22';
      ctx.fillRect(gx - len * 0.24, -bWidth * 0.42, len * 0.19, bWidth * 0.84);
      ctx.strokeRect(gx - len * 0.24, -bWidth * 0.42, len * 0.19, bWidth * 0.84);
      ctx.fillStyle = guardCol;
      ctx.beginPath();
      ctx.arc(gx - len * 0.26, 0, bWidth * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 朱砂飘动剑穗
      if (withTassel) {
        const wag = Math.sin(timeVal * 8.0) * bWidth * 1.1;
        const wag2 = Math.cos(timeVal * 6.5) * bWidth * 1.4;
        ctx.strokeStyle = '#c8392b';
        ctx.lineWidth = Math.max(1.8, len * 0.042);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx - len * 0.29, 0);
        ctx.quadraticCurveTo(gx - len * 0.44, wag, gx - len * 0.58, wag2);
        ctx.stroke();
        ctx.strokeStyle = '#e86852';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(gx - len * 0.29, 0);
        ctx.quadraticCurveTo(gx - len * 0.42, wag * 0.5 + 2.5, gx - len * 0.54, wag2 * 0.6 + 4.5);
        ctx.stroke();
      }
    }

    function drawHero2D(ctx, ppu, alphaOverride = 1, customPos = null, customFacing = null, customIncarnate = null) {
      const hx = customPos ? customPos.x : heroPos.x;
      const hy = customPos ? customPos.y : heroPos.y;
      const hz = customPos ? customPos.z : heroPos.z;
      const facing = customFacing !== null ? customFacing : heroFacing;
      const incarnate = customIncarnate !== null ? customIncarnate : cfgIsIncarnate;

      const moveSpeedNow = Math.hypot(heroVel.x, heroVel.z);
      const bob = incarnate
        ? Math.sin(clockTime * 3.1) * 0.22
        : Math.abs(Math.sin(clockTime * 9.2)) * Math.min(1.0, moveSpeedNow / 7.5) * 0.14;

      const pos = w2s2D(hx, hz, hy, ppu);
      const vfxCol = cfgPalette.vfx || cfgBladeColor || '#2b6b5c';
      const swingSin = customPos ? 0 : Math.sin(slashSwing * Math.PI);

      ctx.save();
      ctx.globalAlpha = alphaOverride;

      // 脚底淡墨灵气护环与接地投影
      if (alphaOverride > 0.9) {
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.fillStyle = 'rgba(20, 24, 22, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, ppu * 0.82, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = vfxCol;
        ctx.globalAlpha = 0.42 + arrayPulse * 0.35;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, ppu * (1.02 + Math.sin(clockTime * 3.0) * 0.05), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (incarnate) {
        // 人剑合一：凌空悬游神剑（支持 6 大流派护手 + 朱砂剑穗 + 灵光环）
        const hoverY = pos.y - (1.75 + bob) * ppu * 0.56;
        ctx.save();
        ctx.translate(pos.x, hoverY);

        // 剑体呼吸光晕
        if (alphaOverride > 0.9) {
          const ag = ctx.createRadialGradient(0, 0, ppu * 0.2, 0, 0, ppu * 1.9);
          ag.addColorStop(0, 'rgba(255, 248, 224, 0.46)');
          ag.addColorStop(0.55, 'rgba(43, 107, 92, 0.18)');
          ag.addColorStop(1, 'rgba(43, 107, 92, 0)');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.arc(0, 0, ppu * 1.9, 0, Math.PI * 2);
          ctx.fill();
        }

        const spinExtra = activeComboForm === 2 ? swingSin * Math.PI * 1.8 : swingSin * 1.15;
        ctx.rotate(facing + spinExtra);
        drawFlyingSwordShape2D(ctx, ppu * 3.15, cfgSwordShape, cfgPalette, true, clockTime);
        ctx.restore();
        ctx.restore();
        return;
      }

      // 剑客本尊形态（斗笠/鎏金剑冠 + 飘逸玄墨披风 + 宣白道袍 + 朱砂飘带 + 斜持灵剑）
      const sc = ppu * 0.95;
      const bodyY = pos.y - bob * ppu * 0.45;
      const faceDir = Math.cos(facing) >= 0 ? 1 : -1;
      const windWave = Math.sin(clockTime * 7.2) * (0.25 + Math.min(1, moveSpeedNow / 7) * 0.55);

      ctx.save();
      ctx.translate(pos.x, bodyY);

      // 1. 飘动玄墨披风
      ctx.fillStyle = '#202226';
      ctx.strokeStyle = '#101012';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-faceDir * sc * 0.16, -sc * 1.32);
      ctx.quadraticCurveTo(
        -faceDir * sc * (0.95 + Math.abs(windWave) * 0.35),
        -sc * 0.72,
        -faceDir * sc * (0.92 + windWave * 0.28),
        -sc * 0.08
      );
      ctx.lineTo(faceDir * sc * 0.14, -sc * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. 宣白武侠剑袍
      ctx.fillStyle = '#f2ede2';
      ctx.strokeStyle = '#1b1815';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-sc * 0.32, -sc * 1.38);
      ctx.lineTo(sc * 0.32, -sc * 1.38);
      ctx.lineTo(sc * 0.48, -sc * 0.06);
      ctx.quadraticCurveTo(0, sc * 0.08, -sc * 0.48, -sc * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 交领墨边与流派色腰带
      ctx.strokeStyle = '#2b3a36';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-sc * 0.22, -sc * 1.34);
      ctx.lineTo(faceDir * sc * 0.12, -sc * 0.85);
      ctx.lineTo(sc * 0.22, -sc * 1.34);
      ctx.stroke();

      ctx.fillStyle = vfxCol;
      ctx.fillRect(-sc * 0.36, -sc * 0.84, sc * 0.72, sc * 0.18);

      // 朱砂腰间飘带
      ctx.strokeStyle = '#c83b2b';
      ctx.lineWidth = Math.max(1.8, sc * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-faceDir * sc * 0.16, -sc * 0.74);
      ctx.quadraticCurveTo(
        -faceDir * sc * (0.62 + windWave * 0.2),
        -sc * 0.52,
        -faceDir * sc * (0.78 + windWave * 0.35),
        -sc * 0.22
      );
      ctx.stroke();

      // 3. 头部 + 斗笠（初境）或 鎏金剑冠 + 灵气光轮（高境）
      ctx.fillStyle = '#f6e7d2';
      ctx.strokeStyle = '#1c1815';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -sc * 1.64, sc * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (cfgRealmStage >= 2) {
        // 鎏金剑冠 + 脑后旋转灵环
        ctx.save();
        ctx.translate(0, -sc * 1.72);
        ctx.strokeStyle = 'rgba(226, 180, 74, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, sc * 0.52, clockTime * 1.8, clockTime * 1.8 + Math.PI * 1.55);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#1b1a20';
        ctx.beginPath();
        ctx.arc(0, -sc * 1.72, sc * 0.25, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d49d38';
        ctx.strokeStyle = '#1b1815';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.18, -sc * 1.86);
        ctx.lineTo(0, -sc * 2.18);
        ctx.lineTo(sc * 0.18, -sc * 1.86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // 经典竹编剑客斗笠
        ctx.fillStyle = '#c8b48c';
        ctx.strokeStyle = '#241e16';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.88, -sc * 1.74);
        ctx.quadraticCurveTo(0, -sc * 2.34, sc * 0.88, -sc * 1.74);
        ctx.quadraticCurveTo(0, -sc * 1.58, -sc * 0.88, -sc * 1.74);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4. 斜持灵剑（随挥斩动作破空扬起）
      ctx.save();
      ctx.translate(faceDir * sc * 0.24, -sc * 0.92);
      const baseSwordAng = faceDir > 0 ? (-0.52 + swingSin * 1.65) : (Math.PI + 0.52 - swingSin * 1.65);
      ctx.rotate(baseSwordAng);
      drawFlyingSwordShape2D(ctx, sc * 1.95, cfgSwordShape, cfgPalette, false, clockTime);
      ctx.restore();

      ctx.restore();
      ctx.restore();
    }

    function drawAllySword2D(ctx, a, ppu) {
      const pos = w2s2D(a.x, a.z, a.y, ppu);
      if (pos.x < -120 || pos.x > width + 120 || pos.y < -120 || pos.y > height + 120) return;

      ctx.save();
      ctx.globalAlpha = a.isPartyAlly ? 0.95 : 0.72;
      ctx.translate(pos.x, pos.y);

      // 尾迹灵芒
      const tailLen = a.swoopTimer > 0 ? ppu * 1.65 : ppu * 0.85;
      ctx.rotate(a.angle);
      const tg = ctx.createLinearGradient(-tailLen, 0, 0, 0);
      tg.addColorStop(0, 'rgba(255,255,255,0)');
      tg.addColorStop(1, a.color || '#2b6b5c');
      ctx.strokeStyle = tg;
      ctx.lineWidth = a.swoopTimer > 0 ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.moveTo(-tailLen, 0);
      ctx.lineTo(-ppu * 0.3, 0);
      ctx.stroke();

      drawFlyingSwordShape2D(
        ctx,
        ppu * (a.isPartyAlly ? 1.78 : 1.48),
        a.swordShape || 'classic',
        { blade: '#f2f7f4', edge: a.color || '#2b6b5c', guard: '#c89738', vfx: a.color || '#2b6b5c' },
        a.isPartyAlly,
        clockTime + a.phase
      );
      ctx.restore();
    }

    function drawMob2D(ctx, m, ppu) {
      const pos = w2s2D(m.x, m.z, m.y, ppu);
      if (pos.x < -140 || pos.x > width + 140 || pos.y < -140 || pos.y > height + 140) return;

      const sp = m.species || 'wraith';
      const sc = ppu * (m.elite ? 1.15 : sp === 'mini' ? 0.62 : 0.92);
      const bobPx = (m.bob || 0) * ppu * 0.55;
      const faceDir = Math.cos(m.facing || 0) >= 0 ? 1 : -1;
      const flash = m.hitFlash > 0.12;
      const frozen = mobFreezeTimer > 0;

      ctx.save();
      // 地面墨影
      ctx.fillStyle = sp === 'treasure' ? 'rgba(182, 134, 34, 0.28)' : 'rgba(22, 18, 20, 0.24)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, sc * 0.75, sc * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(pos.x, pos.y - bobPx);

      if (sp === 'treasure') {
        // 特殊妖物 1：金墨聚宝蟾（圆润金蟾 + 旋转铜钱光环）
        const coinR = sc * 1.12;
        ctx.save();
        ctx.translate(0, -sc * 0.58);
        ctx.strokeStyle = 'rgba(242, 194, 72, 0.68)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, coinR, coinR * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let c = 0; c < 4; c++) {
          const ca = clockTime * 3.4 + m.phase + (Math.PI * 2 * c) / 4;
          const cx = Math.cos(ca) * coinR;
          const cy = Math.sin(ca) * coinR * 0.45;
          ctx.fillStyle = '#f5ca4c';
          ctx.strokeStyle = '#6c4910';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(cx, cy, sc * 0.20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#5c3c0e';
          ctx.fillRect(cx - sc * 0.06, cy - sc * 0.06, sc * 0.12, sc * 0.12);
        }
        ctx.restore();

        // 金蟾躯体
        ctx.fillStyle = flash ? '#fff6d4' : '#d69c2c';
        ctx.strokeStyle = '#241a0a';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.ellipse(0, -sc * 0.48, sc * 0.72, sc * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 金肚亮纹与赤宝石眼
        ctx.fillStyle = '#f6dc84';
        ctx.beginPath();
        ctx.ellipse(faceDir * sc * 0.12, -sc * 0.38, sc * 0.40, sc * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d93224';
        ctx.beginPath();
        ctx.arc(faceDir * sc * 0.34, -sc * 0.74, sc * 0.13, 0, Math.PI * 2);
        ctx.arc(faceDir * sc * 0.06, -sc * 0.78, sc * 0.12, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp === 'shield') {
        // 特殊妖物 2：玄甲魔将（赤墨重甲魔躯 + 旋转双层玄盾光环）
        ctx.fillStyle = flash ? '#ffe2d6' : '#321b1b';
        ctx.strokeStyle = '#120a0a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.68, 0);
        ctx.lineTo(-sc * 0.84, -sc * 1.18);
        ctx.lineTo(-sc * 0.34, -sc * 1.56);
        ctx.lineTo(sc * 0.34, -sc * 1.56);
        ctx.lineTo(sc * 0.84, -sc * 1.18);
        ctx.lineTo(sc * 0.68, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 魔角与赤甲胸纹
        ctx.fillStyle = '#9e2e24';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.34, -sc * 1.48);
        ctx.lineTo(-sc * 0.62, -sc * 1.98);
        ctx.lineTo(-sc * 0.14, -sc * 1.58);
        ctx.moveTo(sc * 0.34, -sc * 1.48);
        ctx.lineTo(sc * 0.62, -sc * 1.98);
        ctx.lineTo(sc * 0.14, -sc * 1.58);
        ctx.fill();
        ctx.fillStyle = '#ff6b42';
        ctx.beginPath();
        ctx.arc(faceDir * sc * 0.14, -sc * 1.24, sc * 0.11, 0, Math.PI * 2);
        ctx.arc(faceDir * sc * 0.38, -sc * 1.24, sc * 0.11, 0, Math.PI * 2);
        ctx.fill();

        // 旋转双层护盾环
        if (m.shieldHits > 0) {
          const shScale = 1.0 + (m.shieldFlash || 0) * 0.22;
          ctx.save();
          ctx.translate(0, -sc * 0.84);
          ctx.scale(shScale, shScale);
          // 内层赤金盾环
          ctx.strokeStyle = m.shieldFlash > 0.1 ? '#fff2c2' : '#e05a38';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, sc * 1.08, clockTime * 2.1 + m.phase, clockTime * 2.1 + m.phase + Math.PI * 1.65);
          ctx.stroke();
          // 外层六芒鎏金护盾（2层护盾时显示）
          if (m.shieldHits >= 2) {
            ctx.rotate(-clockTime * 2.4 + m.phase);
            ctx.strokeStyle = '#f2c258';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI * 2 * k) / 6;
              const rx = Math.cos(a) * sc * 1.34;
              const ry = Math.sin(a) * sc * 1.34;
              if (k === 0) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            ctx.closePath();
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (sp === 'split' || sp === 'mini') {
        // 特殊妖物 3：裂魂墨影（玄紫双角幻影 + 环绕符印）
        const ghostShift = Math.sin(clockTime * 5.2 + m.phase) * sc * 0.16;
        // 裂魂虚影重影
        if (sp === 'split') {
          ctx.fillStyle = 'rgba(128, 72, 186, 0.28)';
          ctx.beginPath();
          ctx.ellipse(ghostShift, -sc * 0.78, sc * 0.56, sc * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = flash ? '#f4e8ff' : '#3c2254';
        ctx.strokeStyle = '#180d24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -sc * 1.48);
        ctx.quadraticCurveTo(sc * 0.62, -sc * 0.95, sc * 0.44, -sc * 0.12);
        ctx.lineTo(0, -sc * 0.30);
        ctx.lineTo(-sc * 0.44, -sc * 0.12);
        ctx.quadraticCurveTo(-sc * 0.62, -sc * 0.95, 0, -sc * 1.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 双角
        ctx.fillStyle = '#9c62d6';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.22, -sc * 1.26);
        ctx.lineTo(-sc * 0.52, -sc * 1.78);
        ctx.lineTo(-sc * 0.04, -sc * 1.38);
        ctx.moveTo(sc * 0.22, -sc * 1.26);
        ctx.lineTo(sc * 0.52, -sc * 1.78);
        ctx.lineTo(sc * 0.04, -sc * 1.38);
        ctx.fill();
        // 紫光双眸
        ctx.fillStyle = '#e8c4ff';
        ctx.beginPath();
        ctx.arc(-sc * 0.14, -sc * 0.95, sc * 0.09, 0, Math.PI * 2);
        ctx.arc(sc * 0.14, -sc * 0.95, sc * 0.09, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp === 'golem') {
        // 玄石巨傀（厚重墨石躯干 + 发光符文核心 + 双悬浮石拳）
        ctx.fillStyle = flash ? '#f5efe2' : '#404542';
        ctx.strokeStyle = '#161817';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.58, 0);
        ctx.lineTo(-sc * 0.74, -sc * 1.15);
        ctx.lineTo(-sc * 0.24, -sc * 1.48);
        ctx.lineTo(sc * 0.28, -sc * 1.48);
        ctx.lineTo(sc * 0.74, -sc * 1.12);
        ctx.lineTo(sc * 0.58, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 琥珀符文核心
        ctx.fillStyle = '#f2b84b';
        ctx.beginPath();
        ctx.moveTo(0, -sc * 1.04);
        ctx.lineTo(sc * 0.20, -sc * 0.78);
        ctx.lineTo(0, -sc * 0.52);
        ctx.lineTo(-sc * 0.20, -sc * 0.78);
        ctx.closePath();
        ctx.fill();
        // 左右悬浮石拳
        for (const side of [-1, 1]) {
          const fy = -sc * 0.72 + Math.sin(clockTime * 3.2 + m.phase + side) * sc * 0.16;
          ctx.fillStyle = '#2d312f';
          ctx.beginPath();
          ctx.arc(side * sc * 0.96, fy, sc * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (sp === 'beast') {
        // 山魈妖狸（敏捷弓背墨兽 + 甩动墨尾 + 尖耳凶目）
        const tailWag = Math.sin(clockTime * 8.2 + m.phase) * sc * 0.25;
        ctx.strokeStyle = '#1d1b20';
        ctx.lineWidth = Math.max(3, sc * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-faceDir * sc * 0.55, -sc * 0.45);
        ctx.quadraticCurveTo(-faceDir * sc * 1.05, -sc * 0.9 + tailWag, -faceDir * sc * 1.15, -sc * 0.55 + tailWag);
        ctx.stroke();

        ctx.fillStyle = flash ? '#f5efe6' : '#2a262c';
        ctx.strokeStyle = '#121014';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, -sc * 0.48, sc * 0.72, sc * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 兽首与尖耳
        ctx.beginPath();
        ctx.arc(faceDir * sc * 0.52, -sc * 0.72, sc * 0.30, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(faceDir * sc * 0.40, -sc * 0.95);
        ctx.lineTo(faceDir * sc * 0.30, -sc * 1.24);
        ctx.lineTo(faceDir * sc * 0.56, -sc * 1.00);
        ctx.fill();
        ctx.fillStyle = '#e85838';
        ctx.beginPath();
        ctx.arc(faceDir * sc * 0.64, -sc * 0.75, sc * 0.08, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp === 'sword_ghost') {
        // 古冢剑骨（玄墨残袍剑魂 + 悬空赤青幻剑）
        ctx.fillStyle = flash ? '#f5ece4' : '#26242b';
        ctx.strokeStyle = '#100f12';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -sc * 1.56);
        ctx.lineTo(sc * 0.48, -sc * 0.96);
        ctx.lineTo(sc * 0.38, -sc * 0.08);
        ctx.lineTo(0, -sc * 0.26);
        ctx.lineTo(-sc * 0.38, -sc * 0.08);
        ctx.lineTo(-sc * 0.48, -sc * 0.96);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e65840';
        ctx.beginPath();
        ctx.arc(faceDir * sc * 0.14, -sc * 1.18, sc * 0.08, 0, Math.PI * 2);
        ctx.fill();
        // 伴身幻剑
        const by = -sc * 0.85 + Math.sin(clockTime * 4.2 + m.phase) * sc * 0.14;
        ctx.save();
        ctx.translate(faceDir * sc * 0.66, by);
        ctx.rotate(-0.45 + Math.sin(clockTime * 3.4 + m.phase) * 0.2);
        ctx.strokeStyle = '#c84230';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, sc * 0.45);
        ctx.lineTo(0, -sc * 0.75);
        ctx.stroke();
        ctx.strokeStyle = '#d49d38';
        ctx.beginPath();
        ctx.moveTo(-sc * 0.22, sc * 0.18);
        ctx.lineTo(sc * 0.22, sc * 0.18);
        ctx.stroke();
        ctx.restore();
      } else {
        // 幽影妖魂 wraith（飘荡浓墨残影 + 幽碧双眸）
        const sway = Math.sin(clockTime * 4.2 + m.phase) * sc * 0.15;
        ctx.fillStyle = flash ? '#eef5f0' : '#232429';
        ctx.strokeStyle = '#101114';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -sc * 1.42);
        ctx.quadraticCurveTo(sc * 0.56, -sc * 1.0, sc * 0.44 + sway, -sc * 0.16);
        ctx.lineTo(sc * 0.12, -sc * 0.34);
        ctx.lineTo(-sc * 0.06 + sway * 0.6, -sc * 0.08);
        ctx.lineTo(-sc * 0.44 + sway, -sc * 0.22);
        ctx.quadraticCurveTo(-sc * 0.56, -sc * 1.0, 0, -sc * 1.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7de6c4';
        ctx.beginPath();
        ctx.arc(-sc * 0.13, -sc * 0.96, sc * 0.085, 0, Math.PI * 2);
        ctx.arc(sc * 0.13, -sc * 0.96, sc * 0.085, 0, Math.PI * 2);
        ctx.fill();
      }

      // 时停冰封紫印
      if (frozen) {
        ctx.strokeStyle = 'rgba(162, 114, 232, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -sc * 0.75, sc * 0.96, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 精炼水墨血条（受伤或特殊/精英怪显示）
      const hpRatio = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 1;
      if (hpRatio < 0.99 || m.specialKind || m.elite) {
        const bw = sc * 1.35;
        const bh = 3.8;
        const by = -sc * (sp === 'shield' ? 2.15 : 1.78);
        ctx.fillStyle = 'rgba(28, 24, 20, 0.65)';
        ctx.fillRect(-bw * 0.5 - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = sp === 'treasure' ? '#f2c248' : sp === 'shield' ? '#d44432' : sp === 'split' ? '#9c5cd4' : '#b83c2b';
        ctx.fillRect(-bw * 0.5, by, bw * hpRatio, bh);
      }
      ctx.restore();
    }

    function drawSlashArc2D(ctx, s, ppu) {
      const pos = w2s2D(s.x, s.z, s.y + 0.95, ppu);
      const p = Math.min(1, s.t);
      const alpha = Math.max(0, 1 - Math.max(0, (p - 0.52) / 0.48));
      if (alpha <= 0.02) return;

      const r = ppu * (s.isSpin360 ? 3.55 : 3.25) * s.scale;
      const totalSpan = s.isSpin360 ? Math.PI * 1.92 : Math.PI * 0.92;
      const headT = Math.min(1.0, p * 1.55);
      const tailT = Math.max(0.0, (p - 0.16) * 1.38);
      if (headT <= tailT + 0.02) return;

      const startBase = s.angle - totalSpan * 0.5 * s.dir;
      const a0 = startBase + totalSpan * tailT * s.dir;
      const a1 = startBase + totalSpan * headT * s.dir;
      const segs = s.isSpin360 ? 28 : 18;
      const maxThick = ppu * 0.92 * s.scale;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(1, Y_SQUASH_2D);

      // 构造书法粗细渐变月牙剑气多边形（两端锐利出锋，中段饱满泼墨）
      function buildCrescent(thickMult, rOffset) {
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const ang = a0 + (a1 - a0) * u;
          const taper = Math.pow(Math.sin(u * Math.PI), 0.78);
          const ro = r + rOffset + maxThick * 0.52 * taper * thickMult;
          const x = Math.cos(ang) * ro;
          const y = Math.sin(ang) * ro;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const u = i / segs;
          const ang = a0 + (a1 - a0) * u;
          const taper = Math.pow(Math.sin(u * Math.PI), 0.78);
          const ri = r + rOffset - maxThick * 0.48 * taper * thickMult;
          ctx.lineTo(Math.cos(ang) * ri, Math.sin(ang) * ri);
        }
        ctx.closePath();
      }

      // 1. 外层浓墨笔触边缘
      ctx.globalAlpha = alpha * 0.78;
      ctx.fillStyle = s.c2;
      buildCrescent(1.12, 0);
      ctx.fill();

      // 2. 中层流派剑气主色
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = s.c1;
      buildCrescent(0.84, maxThick * 0.05);
      ctx.fill();

      // 3. 宣白锐利锋芒芯线
      ctx.globalAlpha = alpha * 0.88;
      ctx.fillStyle = '#fdfaf2';
      buildCrescent(0.32, maxThick * 0.14);
      ctx.fill();

      ctx.restore();
    }

    function drawSpiritVfx2D(ctx, sv, ppu) {
      const pos = w2s2D(sv.x, sv.z, sv.y + 0.1, ppu);
      const prog = 1 - sv.life;
      const a = Math.max(0, sv.life);
      ctx.save();
      ctx.translate(pos.x, pos.y);

      if (sv.kind === 'lotus') {
        // 青莲剑灵：绽放碧玉青莲曼陀罗
        ctx.scale(1, Y_SQUASH_2D);
        ctx.rotate(clockTime * 0.8);
        const rad = ppu * (3.0 + prog * 7.2);
        ctx.strokeStyle = `rgba(43, 128, 102, ${(a * 0.78).toFixed(3)})`;
        ctx.fillStyle = `rgba(124, 212, 184, ${(a * 0.22).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        for (let k = 0; k < 8; k++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * k) / 8);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(rad * 0.36, -rad * 0.42, 0, -rad);
          ctx.quadraticCurveTo(-rad * 0.36, -rad * 0.42, 0, 0);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (sv.kind === 'void') {
        // 太虚剑仙：紫韵时停太虚八卦大阵
        const rad = ppu * (8.5 + Math.sin(prog * Math.PI) * 1.8);
        ctx.globalAlpha = a * 0.88;
        drawBaguaArray2D(ctx, 0, 0, rad, rad * Y_SQUASH_2D, -clockTime * 1.4, '#8b52cc', 0.85);
      } else if (sv.kind === 'primordial') {
        // 鸿蒙剑祖：金墨开天辟地裂空剑柱
        const beamW = ppu * (2.6 * a + 0.6);
        const g = ctx.createLinearGradient(0, -height, 0, ppu * 4);
        g.addColorStop(0, 'rgba(255, 245, 200, 0)');
        g.addColorStop(0.5, `rgba(242, 198, 88, ${(a * 0.65).toFixed(3)})`);
        g.addColorStop(1, 'rgba(242, 198, 88, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-beamW * 0.5, -height, beamW, height + ppu * 4);
        ctx.fillStyle = `rgba(255, 252, 240, ${(a * 0.85).toFixed(3)})`;
        ctx.fillRect(-beamW * 0.18, -height, beamW * 0.36, height + ppu * 4);
      } else if (sv.kind === 'crimson') {
        // 赤霄剑魂：炽赤墨火法阵
        ctx.scale(1, Y_SQUASH_2D);
        const rad = ppu * (3.5 + prog * 6.5);
        const cg = ctx.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad);
        cg.addColorStop(0, `rgba(232, 92, 54, ${(a * 0.32).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(200, 52, 36, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 古胚震岳：青铜古纹震荡波
        ctx.scale(1, Y_SQUASH_2D);
        const rad = ppu * (2.2 + prog * 6.8);
        ctx.strokeStyle = `rgba(168, 131, 68, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawHorizonMountains2D(ctx) {
      const bandH = Math.min(138, height * 0.20);
      // 顶部淡墨云天渐层（平滑融入宣纸大地）
      const skyGrad = ctx.createLinearGradient(0, 0, 0, bandH * 1.25);
      skyGrad.addColorStop(0, lerpRgbStr(216, 222, 212, 134, 88, 82, dangerLerp, 0.90));
      skyGrad.addColorStop(0.65, lerpRgbStr(236, 229, 213, 186, 148, 134, dangerLerp, 0.45));
      skyGrad.addColorStop(1, 'rgba(239, 231, 214, 0)');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, bandH * 1.25);

      // 东北天际朱砂印日 / 试炼血月
      const sunX = width * 0.78 - cam2dX * 0.6;
      const sunY = bandH * 0.42;
      const sunR = Math.min(28, bandH * 0.22);
      const sg = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.4);
      sg.addColorStop(0, lerpRgbStr(220, 88, 66, 232, 54, 42, dangerLerp, 0.34 * (1 - stealthLerp * 0.65)));
      sg.addColorStop(1, 'rgba(220, 88, 66, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lerpRgbStr(214, 74, 54, 228, 46, 36, dangerLerp, 0.72 * (1 - stealthLerp * 0.5));
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // 三层远山水墨山峦剪影（随相机横向视差流动）
      const layers = [
        { par: 0.9,  amp: bandH * 0.34, base: bandH * 0.54, freq: 0.0042, col: lerpRgbStr(96, 122, 114, 96, 56, 54, dangerLerp, 0.30) },
        { par: 1.65, amp: bandH * 0.30, base: bandH * 0.68, freq: 0.0062, col: lerpRgbStr(72, 98, 92, 78, 44, 42, dangerLerp, 0.34) },
        { par: 2.5,  amp: bandH * 0.22, base: bandH * 0.80, freq: 0.0085, col: lerpRgbStr(54, 78, 72, 62, 34, 34, dangerLerp, 0.28) },
      ];
      for (let li = 0; li < layers.length; li++) {
        const L = layers[li];
        const shift = cam2dX * L.par;
        ctx.fillStyle = L.col;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let sx = 0; sx <= width + 32; sx += 28) {
          const xw = sx + shift;
          const ridge = L.base
            - Math.sin(xw * L.freq + li * 1.9) * L.amp * 0.62
            - Math.cos(xw * L.freq * 2.15 - li * 0.8) * L.amp * 0.38;
          ctx.lineTo(sx, Math.max(8, ridge));
        }
        ctx.lineTo(width, 0);
        ctx.closePath();
        ctx.fill();
      }

      // 山脚云雾留白柔和过渡
      const mistG = ctx.createLinearGradient(0, bandH * 0.52, 0, bandH * 1.18);
      mistG.addColorStop(0, 'rgba(239, 231, 214, 0)');
      mistG.addColorStop(0.55, lerpRgbStr(239, 231, 214, 206, 178, 164, dangerLerp, 0.42));
      mistG.addColorStop(1, 'rgba(239, 231, 214, 0)');
      ctx.fillStyle = mistG;
      ctx.fillRect(0, bandH * 0.52, width, bandH * 0.68);
    }

    function update2DEffects(dt) {
      // 随行飘落墨瓣
      const isHot = dangerLerp > 0.45;
      for (let i = 0; i < petals2d.length; i++) {
        const pm = petals2d[i];
        pm.nx += (pm.vx + Math.sin(clockTime * 1.5 + pm.phase) * 0.012) * dt;
        pm.ny += (isHot ? -pm.vy : pm.vy) * dt;
        pm.rot += pm.spin * dt;
        if (pm.nx > 1.05) pm.nx -= 1.1;
        if (pm.nx < -0.05) pm.nx += 1.1;
        if (pm.ny > 1.05) pm.ny -= 1.1;
        if (pm.ny < -0.05) pm.ny += 1.1;
      }

      // 瞬步墨影残像
      for (let i = dashGhosts2d.length - 1; i >= 0; i--) {
        dashGhosts2d[i].life -= 3.2 * dt;
        if (dashGhosts2d[i].life <= 0) dashGhosts2d.splice(i, 1);
      }

      // 书法剑气弧
      for (let i = slashFX2d.length - 1; i >= 0; i--) {
        slashFX2d[i].t += slashFX2d[i].speed * dt;
        if (slashFX2d[i].t >= 1.0) slashFX2d.splice(i, 1);
      }

      // 地面扩散墨环
      for (let i = rings2d.length - 1; i >= 0; i--) {
        rings2d[i].life -= rings2d[i].decaySpeed * dt;
        if (rings2d[i].life <= 0) rings2d.splice(i, 1);
      }

      // 天降万剑
      for (let i = rainSwords2d.length - 1; i >= 0; i--) {
        const rs = rainSwords2d[i];
        rs.progress += 4.2 * dt;
        if (rs.progress >= 1.0 && !rs.hit) {
          rs.hit = true;
          spawn3DRing(rs.tx, rs.ty, rs.tz, 2.2, rs.color, 2.8);
          spawnParticles(rs.tx, rs.ty + 0.4, rs.tz, 4, rs.color, '#f2c258', 0.85, false);
        }
        if (rs.progress >= 1.45) rainSwords2d.splice(i, 1);
      }

      // 粒子
      for (let i = particles2d.length - 1; i >= 0; i--) {
        const p = particles2d[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy += p.g * dt;
        if (p.y < terrainHeight(p.x, p.z)) {
          p.y = terrainHeight(p.x, p.z);
          p.vy *= -0.25;
        }
        p.rot += p.spin * dt;
        p.life -= 1.55 * dt;
        if (p.life <= 0) particles2d.splice(i, 1);
      }

      // 灵珠磁吸飞回主角
      const orbLerp = 1 - Math.exp(-10.5 * dt);
      const orbDamp = Math.exp(-5.0 * dt);
      const tx = heroPos.x, ty = heroPos.y + 1.25, tz = heroPos.z;
      for (let i = orbs2d.length - 1; i >= 0; i--) {
        const o = orbs2d[i];
        if (o.delay > 0) {
          o.delay -= dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.z += o.vz * dt;
          o.vx *= orbDamp;
          o.vy *= orbDamp;
          o.vz *= orbDamp;
        } else {
          o.x += (tx - o.x) * orbLerp;
          o.y += (ty - o.y) * orbLerp;
          o.z += (tz - o.z) * orbLerp;
          const dx = o.x - tx, dy = o.y - ty, dz = o.z - tz;
          if (dx * dx + dy * dy + dz * dz < 0.30) {
            orbs2d.splice(i, 1);
          }
        }
      }

      // 5 阶剑灵绝技专属墨韵大招
      for (let i = spiritVfx2d.length - 1; i >= 0; i--) {
        spiritVfx2d[i].life -= spiritVfx2d[i].decay * dt;
        if (spiritVfx2d[i].life <= 0) spiritVfx2d.splice(i, 1);
      }

      // 平滑跟随相机
      const camLerp = 1 - Math.exp(-7.5 * dt);
      cam2dX += (heroPos.x + heroVel.x * 0.14 - cam2dX) * camLerp;
      cam2dZ += (heroPos.z + heroVel.z * 0.14 - cam2dZ) * camLerp;
      shake2dX = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.8 : 0;
      shake2dY = shakeAmt > 0.005 ? (Math.random() - 0.5) * shakeAmt * 0.6 : 0;
    }

    function render2D() {
      if (!ctx2d || !width || !height) return;
      const ctx = ctx2d;
      const ppu = getPxPerUnit2D();

      ctx.save();
      ctx.setTransform(dpr2d, 0, 0, dpr2d, 0, 0);

      // 1. 宣纸古韵山海高原底色（随妖王/试炼平滑过渡暮赤色调）
      const bgHex = lerpRgbStr(239, 231, 214, 206, 174, 158, dangerLerp * 0.72);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, width, height);

      // 2. 山峦等高线与淡青丘陵晕染
      for (let i = 0; i < contourHills2d.length; i++) {
        const h = contourHills2d[i];
        const p = w2s2D(h.x, h.z, 0, ppu);
        const rx = h.rx * ppu;
        const ry = h.rz * ppu * Y_SQUASH_2D;
        if (p.x + rx < -60 || p.x - rx > width + 60 || p.y + ry < -60 || p.y - ry > height + 60) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(h.rot);
        ctx.fillStyle = h.tint;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(44, 52, 46, 0.11)';
        ctx.lineWidth = 1.1;
        for (let ring = 0; ring < 3; ring++) {
          const s = 0.42 + ring * 0.28;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * s, ry * s, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 世界盆地外圈等高墨线 (WORLD_RADIUS = 48)
      const originP = w2s2D(0, 0, 0, ppu);
      ctx.save();
      ctx.translate(originP.x, originP.y);
      ctx.scale(1, Y_SQUASH_2D);
      ctx.strokeStyle = 'rgba(42, 48, 44, 0.12)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, WORLD_RADIUS * ppu, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. 蜿蜒墨溪 + 寒潭灵波 + 古风石拱桥
      drawRiverAndPond2D(ctx, ppu);

      // 4. 五大地标专属地表阵纹与题款
      drawLandmarkGrounds2D(ctx, ppu);

      // 5. 地面扩散墨环 + 右键寻路落点标
      for (let i = 0; i < rings2d.length; i++) {
        const r = rings2d[i];
        const rp = w2s2D(r.x, r.z, r.y, ppu);
        const rad = (0.25 + (1 - r.life) * r.maxScale) * ppu;
        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.life * 0.72);
        ctx.lineWidth = Math.max(1.4, 2.8 * r.life);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (moveTarget) {
        const mp = w2s2D(moveTarget.x, moveTarget.z, terrainHeight(moveTarget.x, moveTarget.z), ppu);
        const pulse = 0.65 + Math.sin(clockTime * 7.0) * 0.35;
        ctx.save();
        ctx.translate(mp.x, mp.y);
        ctx.scale(1, Y_SQUASH_2D);
        ctx.strokeStyle = cfgPalette.vfx || '#2b6b5c';
        ctx.globalAlpha = 0.65 * pulse;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, ppu * (0.45 + pulse * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5B. 剑灵地面级绝技（青莲/时停八卦/赤霄火阵/古胚震岳）
      for (let i = 0; i < spiritVfx2d.length; i++) {
        if (spiritVfx2d[i].kind !== 'primordial') {
          drawSpiritVfx2D(ctx, spiritVfx2d[i], ppu);
        }
      }

      // 6. 瞬步墨影残像
      for (let i = 0; i < dashGhosts2d.length; i++) {
        const g = dashGhosts2d[i];
        drawHero2D(ctx, ppu, Math.max(0, g.life * 0.42), g, g.facing, g.isIncarnate);
      }

      // 7. 按 Z 深度排序绘制所有 2.5D 地标景物、18 只妖物、主角与 4 把护翼飞剑
      drawList2d.length = 0;
      for (let i = 0; i < worldProps2d.length; i++) {
        const pr = worldProps2d[i];
        drawList2d.push({ type: 'prop', sortZ: pr.z, ref: pr });
      }
      for (let i = 0; i < mobs.length; i++) {
        drawList2d.push({ type: 'mob', sortZ: mobs[i].z, ref: mobs[i] });
      }
      for (let i = 0; i < allySwords.length; i++) {
        drawList2d.push({ type: 'ally', sortZ: allySwords[i].z, ref: allySwords[i] });
      }
      drawList2d.push({ type: 'hero', sortZ: heroPos.z, ref: null });
      drawList2d.sort((a, b) => a.sortZ - b.sortZ);

      for (let i = 0; i < drawList2d.length; i++) {
        const item = drawList2d[i];
        if (item.type === 'prop') drawProp2D(ctx, item.ref, ppu);
        else if (item.type === 'mob') drawMob2D(ctx, item.ref, ppu);
        else if (item.type === 'ally') drawAllySword2D(ctx, item.ref, ppu);
        else drawHero2D(ctx, ppu, 1.0, null, null, null);
      }

      // 8. 书法挥斩剑气弧
      for (let i = 0; i < slashFX2d.length; i++) {
        drawSlashArc2D(ctx, slashFX2d[i], ppu);
      }

      // 9. 万剑归宗天降飞剑
      for (let i = 0; i < rainSwords2d.length; i++) {
        const rs = rainSwords2d[i];
        if (rs.progress < 0) continue;
        const p = Math.min(1.0, rs.progress);
        const ease = p * p;
        const cx = rs.sx + (rs.tx - rs.sx) * ease;
        const cy = rs.sy + (rs.ty - rs.sy) * ease;
        const cz = rs.sz + (rs.tz - rs.sz) * ease;
        const sp = w2s2D(cx, cz, cy, ppu);
        const tp = w2s2D(rs.tx, rs.tz, rs.ty, ppu);
        const fade = rs.progress > 1.0 ? Math.max(0, 1 - (rs.progress - 1.0) / 0.45) : 1.0;

        ctx.save();
        ctx.globalAlpha = fade;
        // 坠落速度流光尾迹
        if (p < 1.0) {
          const prevEase = Math.max(0, (p - 0.16) * (p - 0.16));
          const px = rs.sx + (rs.tx - rs.sx) * prevEase;
          const py = rs.sy + (rs.ty - rs.sy) * prevEase;
          const pz = rs.sz + (rs.tz - rs.sz) * prevEase;
          const pp = w2s2D(px, pz, py, ppu);
          const lg = ctx.createLinearGradient(pp.x, pp.y, sp.x, sp.y);
          lg.addColorStop(0, 'rgba(255, 240, 190, 0)');
          lg.addColorStop(1, rs.color);
          ctx.strokeStyle = lg;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(pp.x, pp.y);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }
        const ang = Math.atan2(tp.y - sp.y, tp.x - sp.x);
        ctx.translate(sp.x, sp.y);
        ctx.rotate(p < 0.99 ? ang : Math.PI * 0.44);
        drawFlyingSwordShape2D(
          ctx,
          ppu * 2.1 * rs.scale,
          cfgSwordShape,
          { blade: '#fdf8ec', edge: rs.color, guard: '#e2b548', vfx: rs.color },
          false,
          clockTime
        );
        ctx.restore();
      }

      // 9B. 鸿蒙开天剑柱（置于前景最耀眼）
      for (let i = 0; i < spiritVfx2d.length; i++) {
        if (spiritVfx2d[i].kind === 'primordial') {
          drawSpiritVfx2D(ctx, spiritVfx2d[i], ppu);
        }
      }

      // 10. 墨滴与花瓣粒子
      for (let i = 0; i < particles2d.length; i++) {
        const pt = particles2d[i];
        const pp = w2s2D(pt.x, pt.z, pt.y, ppu);
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.translate(pp.x, pp.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        if (pt.isPetal) {
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.size * 4.4, pt.size * 2.0, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * 2.6 * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 11. 发光金/玉灵珠磁吸飞入主角
      for (let i = 0; i < orbs2d.length; i++) {
        const o = orbs2d[i];
        const op = w2s2D(o.x, o.z, o.y, ppu);
        const og = ctx.createRadialGradient(op.x, op.y, 1, op.x, op.y, 10.5);
        og.addColorStop(0, '#fffdf4');
        og.addColorStop(0.45, o.color);
        og.addColorStop(1, 'rgba(255, 224, 128, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(op.x, op.y, 10.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 12. 顶部远山水墨群峰天际线
      drawHorizonMountains2D(ctx);

      // 13. 随行飘落墨瓣（妖王/试炼模式转为上升火星）
      const petalPeace = ['#e5aba5', '#f2d8d2', '#82bea6'];
      const petalDanger = ['#ff5530', '#f5a638', '#d42f1e'];
      const isHot = dangerLerp > 0.45;
      for (let i = 0; i < petals2d.length; i++) {
        const pm = petals2d[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0.12, (0.58 - stealthLerp * 0.28) + 0.14 * Math.sin(clockTime * 2.2 + pm.phase));
        ctx.translate(pm.nx * width, pm.ny * height);
        ctx.rotate(pm.rot);
        ctx.fillStyle = isHot ? petalDanger[pm.colorIdx] : petalPeace[pm.colorIdx];
        ctx.beginPath();
        ctx.ellipse(0, 0, pm.size, pm.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 14. 妖王/试炼暮赤氛围暗角 + 绝技闪光 + 摸鱼淡雅护眼滤镜
      if (dangerLerp > 0.02) {
        const dg = ctx.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.3, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
        dg.addColorStop(0, 'rgba(130, 32, 24, 0)');
        dg.addColorStop(1, `rgba(116, 28, 22, ${(dangerLerp * 0.30).toFixed(3)})`);
        ctx.fillStyle = dg;
        ctx.fillRect(0, 0, width, height);
      }

      if (flashVal > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.42, flashVal * 0.85);
        ctx.fillStyle = flashHex;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      if (stealthLerp > 0.02) {
        ctx.fillStyle = `rgba(235, 231, 222, ${(stealthLerp * 0.38).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
    }

    /* ----------------------------------------------------------------------
       10. 主渲染与物理循环（3D WebGL 与 2D 水墨回退引擎共用物理、支持 3 档摸鱼节能）
       ---------------------------------------------------------------------- */
    function loop() {
      rafId = 0;
      if (!ready) return;
      if (!mode2D && (!renderer || !scene || !camera)) return;
      if (mode2D && !ctx2d) return;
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

      // 10.1 氛围、摸鱼滤镜与全局状态更新
      const targetDanger = (cfgBossMode || cfgTrialMode) ? 1.0 : 0.0;
      const targetStealth = stealthMode === 1 ? 1.0 : 0.0;
      const envLerp = 1 - Math.exp(-4.5 * dt);
      dangerLerp += (targetDanger - dangerLerp) * envLerp;
      stealthLerp += (targetStealth - stealthLerp) * envLerp;
      flashVal = Math.max(0, flashVal - 1.35 * dt);
      arrayPulse = Math.max(0, arrayPulse - 1.45 * dt);
      shakeAmt = Math.max(0, shakeAmt - 2.4 * dt);

      if (!mode2D) {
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
          if (mode2D) {
            dashGhosts2d.push({
              x: heroPos.x, y: heroPos.y, z: heroPos.z,
              facing: heroFacing, isIncarnate: cfgIsIncarnate,
              color: cfgPalette.vfx || '#3ea88e', life: 0.9,
            });
          }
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

      if (!mode2D && heroRoot) {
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
      const swoopLerp = 1 - Math.exp(-16.0 * dt);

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

        if (mode2D) {
          if (a.swoopTimer > 0) {
            const dx = a.swoopTargetX - a.x;
            const dz = a.swoopTargetZ - a.z;
            a.x += dx * swoopLerp;
            a.y += (a.swoopTargetY - a.y) * swoopLerp;
            a.z += dz * swoopLerp;
            if (dx * dx + dz * dz > 0.01) a.angle = Math.atan2(dz, dx);
          } else {
            const sx = heroPos.x + rightX * a.slot.side + fwdX * a.slot.back;
            const sz = heroPos.z + rightZ * a.slot.side + fwdZ * a.slot.back;
            const sy = terrainHeight(sx, sz) + a.slot.h + Math.sin(clockTime * 2.8 + a.phase) * 0.16;
            a.x += (sx - a.x) * allyLerp;
            a.y += (sy - a.y) * allyLerp;
            a.z += (sz - a.z) * allyLerp;
            let diff = heroFacing - a.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            a.angle += diff * allyLerp;
          }
        } else if (a.mesh) {
          if (a.swoopTimer > 0) {
            _v1.set(a.swoopTargetX, a.swoopTargetY, a.swoopTargetZ);
            a.mesh.position.lerp(_v1, swoopLerp);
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
      }

      // 10.5 地标微动画（3D 模式）
      if (!mode2D) {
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
      }

      // 10.6 漫游妖群 AI、补怪与律动更新（3D 与 2D 完全共享）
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
        m.facing = Math.atan2(lookZ - m.z, lookX - m.x);

        let bob = 0;
        if (!frozen) {
          if (sp === 'treasure') bob = Math.abs(Math.sin(clockTime * 7.8 + m.phase)) * 0.34;
          else if (sp === 'beast') bob = Math.abs(Math.sin(clockTime * 6.2 + m.phase)) * 0.20;
          else if (sp === 'golem') bob = Math.sin(clockTime * 2.2 + m.phase) * 0.06;
          else if (sp === 'mini') bob = Math.abs(Math.sin(clockTime * 7.0 + m.phase)) * 0.16;
          else bob = Math.sin(clockTime * 3.6 + m.phase) * 0.09;
        }
        m.bob = bob;

        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - 5.5 * dt);
        if (m.shieldFlash > 0) m.shieldFlash = Math.max(0, m.shieldFlash - 5.5 * dt);

        if (!mode2D && m.mesh) {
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
            ud.shieldGroup.scale.setScalar(1.0 + m.shieldFlash * 0.18);
          }
          if (ud.talismanOrbit) {
            ud.talismanOrbit.rotation.y = clockTime * 3.4 + m.phase;
          }
          if (ud.inkMats) {
            for (let j = 0; j < ud.inkMats.length; j++) {
              ud.inkMats[j].uniforms.uHitFlash.value = m.hitFlash;
            }
          }
        }
      }

      // 2D 水墨回退引擎渲染分支
      if (mode2D) {
        update2DEffects(dt);
        render2D();
        return;
      }

      // 10.7 随行飘落水墨落瓣 (3D)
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

      // 10.8 战斗特效更新（3D 剑气弧 / 扩散墨环 / 天降万剑 / 粒子 / 灵珠）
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
      is2DFallback: () => mode2D,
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
