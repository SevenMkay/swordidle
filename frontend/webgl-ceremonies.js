/* ==========================================================================
   SwordIdle · WebGL 3D-to-2D 水墨仪式引擎 (webgl-ceremonies.js)
   基于 Three.js r147 + 自定义 GLSL 水墨三渲二着色器，提供两大高光仪式场景：
   1. 古剑冢拔剑仪式 (Tomb Draw):
      - 旋转水墨青岚天幕 + 远崖剪影 + 3D 裂纹古剑冢残碑（裂纹随进度炽亮）
      - 深嵌岩中的 3D 菱脊剑胚随进度破岩升起 + 剑气金光环 + 拔剑震屏碎石火星
   2. 渡劫天雷飞升仪式 (Ascension Tribulation · 升仙台 · 黑云压境 · 九重天雷破境):
      - 三层八角白玉徽墨升仙台 + 四角镇雷石柱与玉鼎灵珠 + 台面发光太极八卦升仙印
      - 翻涌墨黑劫云穹顶 + 三层高空旋转黑云压境涡环（雷击紫金闪辉 / 飞升金霞破云）
      - 玩家真实 3D 本命飞剑 + 多分叉九重天雷劈落 + 台面电弧震波 + 飞升金翠接引光柱
   ========================================================================== */
(function (root) {
  'use strict';

  const THREE = root.THREE;

  /* --------------------------------------------------------------------------
     1. 共享 GLSL 着色器
     -------------------------------------------------------------------------- */
  const SIMPLE_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const FALLBACK_INK_VERT = `
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vec4 mv = viewMatrix * wp;
      vViewPos = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `;

  const FALLBACK_INK_FRAG = `
    precision highp float;
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vWorldPos;
    uniform vec3 uLitColor;
    uniform vec3 uMidColor;
    uniform vec3 uShadowColor;
    uniform vec3 uInkColor;
    uniform vec3 uRimColor;
    uniform vec3 uLightDir;
    uniform float uRimStrength;
    uniform float uHitFlash;

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(vViewPos);
      vec3 L = normalize(uLightDir);
      float ndl = dot(N, L) * 0.5 + 0.5;
      float b1 = smoothstep(0.32, 0.40, ndl);
      float b2 = smoothstep(0.64, 0.74, ndl);
      vec3 col = mix(uShadowColor, uMidColor, b1);
      col = mix(col, uLitColor, b2);
      float fr = pow(1.0 - max(dot(N, V), 0.0), 2.3);
      col = mix(col, uInkColor, smoothstep(0.48, 0.85, fr) * 0.5);
      col = mix(col, uRimColor, smoothstep(0.55, 0.92, fr) * smoothstep(0.25, 0.85, ndl) * uRimStrength);
      if (uHitFlash > 0.01) {
        col = mix(col, vec3(1.0, 0.95, 0.82), clamp(uHitFlash * 0.82, 0.0, 0.9));
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const OUTLINE_VERT = `
    uniform float uOutlineWidth;
    void main() {
      float wobble = 0.86 + 0.28 * sin(position.y * 8.5 + position.x * 6.5);
      vec3 pos = position + normalize(normal) * uOutlineWidth * wobble;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const OUTLINE_FRAG = `
    precision highp float;
    uniform vec3 uOutlineColor;
    void main() {
      gl_FragColor = vec4(uOutlineColor, 1.0);
    }
  `;

  /* 古剑冢：水墨幽翠旋涡天幕 */
  const TOMB_SKY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uProgress; // 0..1
    uniform float uPulse;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 2; i++) {
        v += a * noise(p);
        p = p * 2.04 + vec2(4.3, 2.1);
        a *= 0.5;
      }
      return v * 1.25;
    }

    void main() {
      vec2 uv = vUv;
      vec2 c = uv - vec2(0.5, 0.56);
      float r = length(c);
      float ang = atan(c.y, c.x);

      // 深邃古墨底色向青玉灵雾过渡
      vec3 topInk = vec3(0.08, 0.11, 0.11);
      vec3 midJade = vec3(0.14, 0.23, 0.21);
      vec3 botMist = vec3(0.24, 0.30, 0.26);
      vec3 col = mix(botMist, midJade, smoothstep(0.0, 0.55, uv.y));
      col = mix(col, topInk, smoothstep(0.50, 1.0, uv.y));

      // 旋转水墨青岚气旋（随拔剑进度加快与明亮）
      float swirl = fbm(vec2(ang * 2.2 + r * 4.5 - uTime * (0.28 + uProgress * 0.45), r * 3.2 - uTime * 0.16));
      float mistBand = smoothstep(0.32, 0.80, swirl) * smoothstep(0.95, 0.08, r);
      vec3 jadeGlow = mix(vec3(0.26, 0.54, 0.46), vec3(0.86, 0.72, 0.36), uProgress * 0.65);
      col = mix(col, jadeGlow, mistBand * (0.26 + uProgress * 0.32 + uPulse * 0.22));

      // 剑气出鞘圣辉光晕
      float coreHalo = exp(-r * r * (7.5 - uProgress * 3.5));
      vec3 goldLight = vec3(0.96, 0.80, 0.42);
      col += goldLight * coreHalo * (0.12 + uProgress * 0.48 + uPulse * 0.38);

      // 两侧远景水墨剑崖剪影
      float cliffL = smoothstep(0.34, 0.10, uv.x + sin(uv.y * 5.0) * 0.04) * smoothstep(0.76, 0.25, uv.y);
      float cliffR = smoothstep(0.66, 0.90, uv.x - cos(uv.y * 4.6) * 0.04) * smoothstep(0.72, 0.22, uv.y);
      float cliffMask = clamp(cliffL + cliffR, 0.0, 1.0);
      col = mix(col, vec3(0.07, 0.08, 0.08), cliffMask * 0.78);

      // 宣纸微粒与四周暗角
      col += (noise(uv * vec2(150.0, 60.0)) - 0.5) * 0.026;
      float vig = smoothstep(0.35, 0.92, length(uv - 0.5) * 1.25);
      col *= (1.0 - vig * 0.35);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 古剑冢残碑：干笔石纹 + 随进度燃亮的金赤石缝裂纹 */
  const MONOLITH_VERT = `
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;
    void main() {
      vLocalPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vec4 mv = viewMatrix * wp;
      vViewPos = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `;

  const MONOLITH_FRAG = `
    precision highp float;
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vLocalPos;

    uniform float uTime;
    uniform float uCrackGlow; // 0..1 裂纹金赤充能强度
    uniform float uPulse;
    uniform vec3 uLightDir;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 2; i++) {
        v += a * noise(p);
        p = p * 2.05 + vec2(3.1, 5.7);
        a *= 0.5;
      }
      return v * 1.25;
    }

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(vViewPos);
      vec3 L = normalize(uLightDir);

      float ndl = dot(N, L) * 0.5 + 0.5;
      float stoneTex = fbm(vLocalPos.xy * 3.8 + vLocalPos.zy * 2.4);
      float litN = ndl + (stoneTex - 0.5) * 0.22;

      // 残碑青灰徽墨三阶石色 + 飞白斧劈皴法
      vec3 litC = vec3(0.42, 0.44, 0.41);
      vec3 midC = vec3(0.24, 0.27, 0.26);
      vec3 shdC = vec3(0.10, 0.11, 0.11);
      vec3 col = mix(shdC, midC, smoothstep(0.30, 0.42, litN));
      col = mix(col, litC, smoothstep(0.62, 0.74, litN));

      float dryStroke = smoothstep(0.42, 0.85, noise(vec2(vLocalPos.x * 7.5 + vLocalPos.y * 2.5, vLocalPos.y * 12.0)));
      col = mix(col, vec3(0.06, 0.06, 0.06), dryStroke * 0.42);

      // 岩石顶部居中延伸的炽热金赤剑裂脉络（脊线噪声取绝对值形成锐利裂隙）
      vec2 cp = vec2(vLocalPos.x * 2.2, vLocalPos.y * 1.9 + vLocalPos.z * 1.3);
      float n1 = abs(fbm(cp * 2.1) - 0.5);
      float n2 = abs(fbm(cp * 3.6 + vec2(2.4, -1.7)) - 0.5);
      float crack1 = smoothstep(0.042 + uCrackGlow * 0.025, 0.004, n1);
      float crack2 = smoothstep(0.032 + uCrackGlow * 0.018, 0.004, n2);
      // 越靠近石碑上方剑槽处，裂纹越炽烈
      float topBias = smoothstep(-0.85, 0.75, vLocalPos.y);
      float crackMask = clamp((crack1 + crack2 * 0.75) * (0.28 + topBias * 0.88), 0.0, 1.0);

      float breathe = 0.82 + 0.18 * sin(uTime * 5.2 + vLocalPos.y * 4.0);
      vec3 veinOuter = vec3(0.86, 0.26, 0.16);
      vec3 veinCore  = vec3(1.00, 0.84, 0.38);
      vec3 veinCol = mix(veinOuter, veinCore, clamp(crackMask * 0.7 + uCrackGlow * 0.45, 0.0, 1.0));
      float veinInt = clamp(0.18 + uCrackGlow * 1.15 + uPulse * 0.75, 0.0, 1.65) * breathe;
      col = mix(col, veinCol, clamp(crackMask * veinInt, 0.0, 1.0));
      col += veinCore * crackMask * crackMask * (uCrackGlow * 0.65 + uPulse * 0.55);

      // 菲涅尔墨线与金光轮廓
      float fr = pow(1.0 - max(dot(N, V), 0.0), 2.3);
      col = mix(col, vec3(0.06, 0.06, 0.06), smoothstep(0.45, 0.80, fr) * 0.55);
      col += vec3(0.95, 0.74, 0.34) * smoothstep(0.55, 0.95, fr) * topBias * (0.18 + uCrackGlow * 0.55 + uPulse * 0.45);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 通用 3D 八卦/剑篆法阵着色器（供古剑冢与渡劫天雷共用） */
  const RUNE_ARRAY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform float uPulse;
    uniform float uOpacity;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);

      float rOuter = smoothstep(0.028, 0.0, abs(r - 0.92)) + smoothstep(0.016, 0.0, abs(r - 0.83)) * 0.75;
      float rMid   = smoothstep(0.020, 0.0, abs(r - 0.58)) * 0.88;
      float rInner = smoothstep(0.016, 0.0, abs(r - 0.30)) * 0.75;

      // 八方卦象三爻
      float seg = smoothstep(0.22, 0.42, sin(ang * 8.0 + uTime * 0.85));
      float trigramBand = smoothstep(0.085, 0.0, abs(r - 0.71)) * seg;
      float bars = smoothstep(0.015, 0.0, abs(fract((r - 0.63) * 18.0) - 0.5) - 0.20);
      trigramBand *= (0.45 + 0.55 * bars);

      // 内圈太虚符文刻度
      float innerTicks = smoothstep(0.35, 0.65, sin(ang * 16.0 - uTime * 1.4)) * smoothstep(0.045, 0.0, abs(r - 0.44)) * 0.75;

      // 中心旋涡灵气
      float swirl = smoothstep(0.045, 0.0, abs(sin(ang * 2.0 - r * 8.0 + uTime * 1.8))) * smoothstep(0.55, 0.08, r) * 0.42;

      float mask = clamp(rOuter + rMid + rInner + trigramBand + innerTicks + swirl, 0.0, 1.0);
      float glow = smoothstep(0.95, 0.10, r) * (0.14 + uPulse * 0.28);
      vec3 col = mix(uColor, uAccent, clamp(trigramBand * 0.45 + uPulse * 0.65, 0.0, 1.0));
      float alpha = clamp((mask * (0.68 + uPulse * 0.35) + glow) * uOpacity, 0.0, 0.96);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 渡劫天雷：水墨黑云压境雷穹（支持黑云涡眼、紫金电脉、飞升金霞破云、失败墨烟沉霾） */
  const STORM_SKY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uFlash;     // 0..1 雷霆瞬间照亮天幕
    uniform float uAscend;    // 0..1 渡劫成功金霞破云飞升
    uniform float uFail;      // 0..1 渡劫失败浓墨煞霾
    uniform float uIntensity; // 0..1 劫云蓄势强度

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.03 + vec2(6.1, 2.7);
        a *= 0.5;
      }
      return v * 1.15;
    }

    void main() {
      vec2 uv = vUv;
      // 黑云压境：深邃徽墨与黛青乌云基底
      vec3 topStorm = vec3(0.042, 0.048, 0.078);
      vec3 midStorm = vec3(0.095, 0.112, 0.165);
      vec3 botStorm = vec3(0.165, 0.185, 0.215);

      // 渡劫成功：金霞破云飞升（宣纸金霞与青玉晨岚）
      vec3 topGold = vec3(0.95, 0.84, 0.54);
      vec3 midGold = vec3(0.84, 0.90, 0.80);
      vec3 botGold = vec3(0.76, 0.84, 0.77);

      // 渡劫失败：翻涌墨煞与暗朱残霾
      vec3 failCol = vec3(0.12, 0.072, 0.082);

      vec3 topC = mix(topStorm, topGold, uAscend);
      vec3 midC = mix(midStorm, midGold, uAscend);
      vec3 botC = mix(botStorm, botGold, uAscend);

      vec3 col = mix(botC, midC, smoothstep(0.0, 0.50, uv.y));
      col = mix(col, topC, smoothstep(0.46, 1.0, uv.y));
      col = mix(col, failCol, uFail * 0.68);

      // 穹顶黑云旋涡（随劫雷蓄势加速翻涌，飞升时向四周拨开）
      vec2 eye = uv - vec2(0.5, 0.86);
      float eyeR = length(eye * vec2(1.0, 1.38));
      float ang = atan(eye.y, eye.x);
      float swirlSpeed = 0.62 + uIntensity * 0.42;
      float swirl = fbm(vec2(ang * 2.3 + eyeR * 5.2 - uTime * swirlSpeed, eyeR * 3.6 + uTime * 0.24));
      float clouds = fbm(vec2(uv.x * 3.6 + uTime * 0.11, uv.y * 2.9 - uTime * 0.06));
      float partMask = smoothstep(0.10 + uAscend * 0.68, 0.52 + uAscend * 0.55, eyeR);
      float cloudLayer = smoothstep(0.30, 0.76, clouds * 0.52 + swirl * 0.48) * smoothstep(0.10, 0.96, uv.y) * partMask;

      vec3 cloudInk = mix(vec3(0.028, 0.032, 0.052), vec3(0.86, 0.80, 0.58), uAscend * 0.88);
      cloudInk = mix(cloudInk, vec3(0.04, 0.025, 0.032), uFail * 0.6);
      col = mix(col, cloudInk, cloudLayer * (0.82 - uAscend * 0.42));

      // 云层裂隙间隐藏的紫金电脉（雷击瞬间猛烈贯亮）
      float veinNoise = abs(fbm(vec2(ang * 3.2 - uTime * 0.9, eyeR * 6.4 + uTime * 0.35)) - 0.52);
      float crackle = (1.0 - smoothstep(0.008, 0.085, veinNoise)) * (1.0 - smoothstep(0.15, 0.95, eyeR)) * smoothstep(0.32, 0.88, uv.y);
      float ambientSpark = 0.16 + 0.14 * sin(uTime * 7.5 + eyeR * 8.0) + uIntensity * 0.22;
      vec3 veinCol = mix(vec3(0.68, 0.48, 0.98), vec3(1.0, 0.88, 0.50), 0.42 + uFlash * 0.35);
      col += veinCol * crackle * (ambientSpark + uFlash * 1.45) * (1.0 - uAscend * 0.85) * (1.0 - uFail * 0.55);

      // 雷眼深处蓄雷辉芒 / 飞升天门金翠朝阳
      float eyeGlow = exp(-eyeR * eyeR * (4.8 - uAscend * 2.2));
      vec3 thunderTint = mix(vec3(0.56, 0.44, 0.92), vec3(1.0, 0.91, 0.58), uAscend);
      float pulseEye = 0.58 + 0.42 * sin(uTime * 4.8);
      col += thunderTint * eyeGlow * (0.24 * pulseEye + uFlash * 1.05 + uAscend * 0.92) * (1.0 - uFail * 0.65);

      // 飞升成功：金霞青岚天门圣柱与破云霞光
      if (uAscend > 0.01) {
        float beamDx = (uv.x - 0.5) * 4.6;
        float beam = exp(-beamDx * beamDx) * smoothstep(0.0, 0.92, uv.y);
        float rays = (0.5 + 0.5 * sin(ang * 10.0 + uTime * 0.45)) * (1.0 - smoothstep(0.08, 1.1, eyeR));
        vec3 dawnBeam = mix(vec3(0.58, 0.90, 0.78), vec3(1.0, 0.92, 0.62), smoothstep(0.18, 0.85, uv.y));
        col += dawnBeam * (beam * 0.62 + rays * 0.24) * uAscend;
      }

      // 远景水墨群峰剪影（烘托升仙台立于云海绝巅）
      float ridge1 = 0.18 + 0.065 * sin(uv.x * 7.5 + 0.6) + 0.035 * cos(uv.x * 16.0 - 0.4);
      float ridge2 = 0.12 + 0.045 * sin(uv.x * 11.2 + 2.3) + 0.022 * sin(uv.x * 23.0);
      float m1 = 1.0 - smoothstep(ridge1 - 0.015, ridge1 + 0.025, uv.y);
      float m2 = 1.0 - smoothstep(ridge2 - 0.012, ridge2 + 0.018, uv.y);
      vec3 mCol1 = mix(vec3(0.085, 0.098, 0.128), vec3(0.46, 0.58, 0.54), uAscend);
      vec3 mCol2 = mix(vec3(0.045, 0.052, 0.072), vec3(0.28, 0.40, 0.37), uAscend);
      col = mix(col, mCol1, m1 * 0.62);
      col = mix(col, mCol2, m2 * 0.78);

      // 雷击瞬间紫金天光闪回
      vec3 flashTint = mix(vec3(0.76, 0.70, 0.98), vec3(1.0, 0.92, 0.68), 0.48);
      col = mix(col, flashTint, clamp(uFlash * 0.62, 0.0, 0.68));

      // 宣纸微粒与四周墨晕暗角
      col += (noise(uv * vec2(160.0, 60.0)) - 0.5) * 0.022;
      float vig = smoothstep(0.36, 0.96, length(uv - 0.5) * 1.25);
      col *= (1.0 - vig * (0.38 - uAscend * 0.22));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 渡劫天雷：高空多层旋转水墨黑云涡环（黑云压境 / 雷击内闪紫金电辉 / 飞升破云见金霞） */
  const STORM_VORTEX_CLOUD_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uFlash;
    uniform float uAscend;
    uniform float uFail;
    uniform float uLayer;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.04 + vec2(3.7, 5.2);
        a *= 0.5;
      }
      return v * 1.15;
    }

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);

      // 中心雷眼开口：渡劫成功时向外拨开
      float eyeR = 0.13 + uLayer * 0.045 + uAscend * 0.52 - uFail * 0.06;
      float innerFade = smoothstep(eyeR - 0.08, eyeR + 0.26, r);
      float outerFade = 1.0 - smoothstep(0.42, 1.0, r);

      float spinDir = (mod(uLayer, 2.0) < 0.5) ? 1.0 : -1.0;
      float spd = (0.48 - uLayer * 0.10) * spinDir;
      float swirlAng = ang * 2.0 + r * (3.8 + uLayer * 0.7) - uTime * spd;
      float n1 = fbm(vec2(cos(swirlAng) * 1.4 + uLayer * 2.3, sin(swirlAng) * 1.4 + r * 2.6 - uTime * 0.16));
      float n2 = fbm(vec2(p.x * 2.6 + uTime * 0.14 * spinDir, p.y * 2.6 - uTime * 0.10));
      float density = smoothstep(0.24, 0.78, n1 * 0.58 + n2 * 0.42) * innerFade * outerFade;

      // 徽墨乌云与黛青云腹
      vec3 inkDark = vec3(0.038, 0.044, 0.068);
      vec3 inkMid  = vec3(0.115, 0.135, 0.195);
      vec3 cloudCol = mix(inkDark, inkMid, smoothstep(0.28, 0.82, n2));

      // 失败时浓墨滚烟
      vec3 failSmoke = mix(vec3(0.04, 0.032, 0.038), vec3(0.18, 0.07, 0.075), n1 * 0.45);
      cloudCol = mix(cloudCol, failSmoke, uFail * 0.75);

      // 成功时云沿化为金霞青岚
      vec3 dawnCol = mix(vec3(0.56, 0.84, 0.74), vec3(0.99, 0.89, 0.58), smoothstep(0.25, 0.82, n1));
      cloudCol = mix(cloudCol, dawnCol, uAscend * 0.92);

      // 雷眼内沿紫金电辉（雷击时云底猛然爆亮）
      float rimD = (r - (eyeR + 0.08)) * 4.4;
      float rimGlow = exp(-rimD * rimD);
      float ridgeFlash = smoothstep(0.45, 0.85, n1) * (1.0 - smoothstep(0.12, 0.85, r));
      vec3 boltTint = mix(vec3(0.72, 0.52, 1.0), vec3(1.0, 0.88, 0.52), 0.48);
      float staticPulse = 0.14 + 0.10 * sin(uTime * 6.5 + ang * 3.0 + uLayer * 2.0);
      cloudCol += boltTint * (rimGlow * (staticPulse + uFlash * 1.45) + ridgeFlash * uFlash * 0.95) * (1.0 - uAscend * 0.8);

      float baseAlpha = (0.86 - uLayer * 0.12) * (1.0 - uAscend * 0.68 + uFail * 0.14);
      float alpha = clamp(density * baseAlpha + rimGlow * uFlash * 0.35 * (1.0 - uAscend), 0.0, 0.92);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(cloudCol, alpha);
    }
  `;

  /* 升仙台专属：台面蚀刻发光太极八卦升仙大阵（八角契合石台 + 阴阳双鱼 + 八方卦象） */
  const ASCENSION_SEAL_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uPulse;
    uniform float uAscend;
    uniform float uFail;
    uniform float uIntensity;
    uniform float uOpacity;

    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);

      // 八角外框（与三层八角升仙台严丝合缝）
      float sec = mod(ang + 3.14159265 + 0.39269908, 0.78539816) - 0.39269908;
      float octR = r * cos(sec);
      if (octR > 0.945) discard;

      float octOuter = (1.0 - smoothstep(0.0, 0.022, abs(octR - 0.905))) + (1.0 - smoothstep(0.0, 0.014, abs(octR - 0.845))) * 0.72;
      float ringOuter = (1.0 - smoothstep(0.0, 0.016, abs(r - 0.76))) * 0.85;
      float ringMid   = (1.0 - smoothstep(0.0, 0.018, abs(r - 0.46))) * 0.90;
      float ringCore  = (1.0 - smoothstep(0.0, 0.016, abs(r - 0.255))) * 0.95;

      // 八方卦象三爻（旋转八卦阵环，真阴断/阳连排列）
      float baguaAng = ang - uTime * (0.28 + uAscend * 0.45);
      float idx = floor(mod((baguaAng + 3.14159265) / 0.78539816, 8.0));
      float localA = mod(baguaAng + 3.14159265, 0.78539816) / 0.78539816 - 0.5;
      float inSector = 1.0 - smoothstep(0.29, 0.36, abs(localA));

      float b0 = 1.0 - smoothstep(0.008, 0.022, abs(r - 0.53));
      float b1 = 1.0 - smoothstep(0.008, 0.022, abs(r - 0.61));
      float b2 = 1.0 - smoothstep(0.008, 0.022, abs(r - 0.69));
      float yin0 = step(0.5, mod(idx, 2.0));
      float yin1 = step(0.5, mod(floor(idx * 0.5), 2.0));
      float yin2 = step(0.5, mod(floor(idx * 0.25), 2.0));
      float gap = smoothstep(0.035, 0.075, abs(localA));

      float trigram = inSector * (
        b0 * mix(1.0, gap, yin0) +
        b1 * mix(1.0, gap, yin1) +
        b2 * mix(1.0, gap, yin2)
      );

      // 八道龙脉灵纹辐条
      float spoke = (1.0 - smoothstep(0.0, 0.028, abs(sin((ang + 0.39269908) * 4.0))))
                  * smoothstep(0.25, 0.30, r) * (1.0 - smoothstep(0.78, 0.86, octR)) * 0.42;

      // 中心旋转太极阴阳印
      float taijiMask = 0.0;
      if (r < 0.25) {
        float ta = ang + uTime * (0.75 + uAscend * 0.85);
        vec2 tp = vec2(cos(ta), sin(ta)) * (r / 0.24);
        float dTop = length(tp - vec2(0.0, 0.5));
        float dBot = length(tp - vec2(0.0, -0.5));
        float yang = step(0.0, tp.x);
        if (dTop < 0.5) yang = 1.0;
        if (dBot < 0.5) yang = 0.0;
        if (dTop < 0.145) yang = 0.0;
        if (dBot < 0.145) yang = 1.0;
        float sCurve = (1.0 - smoothstep(0.0, 0.06, abs(dTop - 0.5))) * step(0.0, tp.y)
                     + (1.0 - smoothstep(0.0, 0.06, abs(dBot - 0.5))) * step(tp.y, 0.0);
        taijiMask = clamp(yang * 0.62 + sCurve * 0.75, 0.0, 1.0);
      }

      // 灵纹呼吸脉冲
      float wave = 0.5 + 0.5 * sin(r * 18.0 - uTime * 4.8);
      float sealLines = clamp(octOuter + ringOuter + ringMid + ringCore + trigram * 0.95 + spoke + taijiMask * 0.9, 0.0, 1.0);
      float baseGlow = (1.0 - smoothstep(0.05, 0.92, octR)) * (0.12 + uIntensity * 0.16 + uPulse * 0.34 + uAscend * 0.28);

      vec3 jadeCol = vec3(0.36, 0.80, 0.68);
      vec3 goldCol = vec3(0.95, 0.78, 0.36);
      vec3 flashCol = vec3(1.0, 0.96, 0.82);
      vec3 failCol = vec3(0.62, 0.22, 0.18);

      vec3 col = mix(jadeCol, goldCol, clamp(trigram * 0.55 + octOuter * 0.65 + uAscend * 0.55 + wave * 0.22, 0.0, 1.0));
      col = mix(col, flashCol, clamp(uPulse * 0.68 + uAscend * 0.22, 0.0, 0.92));
      col = mix(col, failCol, uFail * 0.78);

      float alpha = clamp((sealLines * (0.72 + uPulse * 0.42 + uIntensity * 0.18) + baseGlow) * uOpacity, 0.0, 0.96);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* --------------------------------------------------------------------------
     2. 工具函数：自包含 3D 剑模构建（优先复用 WebGLInkStage.build3DSword）
     -------------------------------------------------------------------------- */
  const LIGHT_DIR = new THREE.Vector3(0.55, 0.85, 0.65).normalize();

  // 预分配模块级复写向量/颜色/四元数，彻底消除仪式主循环每帧 GC 分配
  const _cFlashBase = new THREE.Color('#352d52');
  const _cFlashHi = new THREE.Color('#d8c4ff');
  const _cCloudFail = new THREE.Color('#221115');
  const _cCloudNorm = new THREE.Color('#131622');
  const _cCloudDawn = new THREE.Color('#d8cfa6');
  const _cMoteAsc = new THREE.Color('#ffe285');
  const _cMoteFail = new THREE.Color('#a63b32');
  const _cMoteNorm = new THREE.Color('#b89aff');
  const _cFinialNorm = new THREE.Color('#66d8b4');
  const _cFinialGold = new THREE.Color('#ffe382');
  const _cFinialFlash = new THREE.Color('#fff9e0');
  const _cFinialFail = new THREE.Color('#5a241e');
  const _cSealRimNorm = new THREE.Color('#d4a84c');
  const _cSealRimDawn = new THREE.Color('#92f0cf');
  const _cSealRimFail = new THREE.Color('#5a2520');
  const _cShieldNorm = new THREE.Color('#f2ca68');
  const _cShieldPerfect = new THREE.Color('#86f4cf');
  const _cShieldGood = new THREE.Color('#b8e8d8');
  const _cTmp = new THREE.Color();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _v4 = new THREE.Vector3();
  const _vUp = new THREE.Vector3(0, 1, 0);
  const _vEnd = new THREE.Vector3();
  const _q1 = new THREE.Quaternion();

  function markSharedGeo(geo) {
    if (geo) {
      geo.userData = geo.userData || {};
      geo.userData._sharedGeo = true;
    }
    return geo;
  }

  function markSharedMat(mat) {
    if (mat) {
      mat.userData = mat.userData || {};
      mat.userData._sharedMat = true;
    }
    return mat;
  }

  // 共享单位天雷段、金莲、烟云、火花与震波几何体（避免反复创建销毁 Geometry）
  let sharedBoltSegGeo = null;
  let sharedLotusPetalGeo = null;
  let sharedLotusRingGeo = null;
  let sharedSmokePuffGeo = null;
  let sharedTribSparkGeo = null;
  let sharedTribRingGeo = null;
  const _boltPts = [];
  for (let i = 0; i < 20; i++) _boltPts.push(new THREE.Vector3());
  const _forkPts = [];
  for (let i = 0; i < 10; i++) _forkPts.push(new THREE.Vector3());

  function getSharedBoltSegGeo() {
    if (!sharedBoltSegGeo) {
      sharedBoltSegGeo = markSharedGeo(new THREE.CylinderGeometry(1, 0.86, 1, 6));
    }
    return sharedBoltSegGeo;
  }

  function getSharedLotusGeos() {
    if (!sharedLotusPetalGeo) {
      sharedLotusPetalGeo = markSharedGeo(new THREE.ConeGeometry(0.24, 0.92, 5));
    }
    if (!sharedLotusRingGeo) {
      sharedLotusRingGeo = markSharedGeo(new THREE.TorusGeometry(1.15, 0.036, 8, 40));
    }
    return { petalGeo: sharedLotusPetalGeo, ringGeo: sharedLotusRingGeo };
  }

  function getSharedSmokePuffGeo() {
    if (!sharedSmokePuffGeo) {
      sharedSmokePuffGeo = markSharedGeo(new THREE.DodecahedronGeometry(0.42, 1));
    }
    return sharedSmokePuffGeo;
  }

  function getSharedTribSparkGeo() {
    if (!sharedTribSparkGeo) {
      sharedTribSparkGeo = markSharedGeo(new THREE.OctahedronGeometry(0.072, 0));
    }
    return sharedTribSparkGeo;
  }

  function getSharedTribRingGeo() {
    if (!sharedTribRingGeo) {
      sharedTribRingGeo = markSharedGeo(new THREE.RingGeometry(0.76, 1.0, 36));
      sharedTribRingGeo.rotateX(-Math.PI * 0.5);
    }
    return sharedTribRingGeo;
  }

  // 共享震波环材质池（供古剑冢与渡劫天雷复用，零每帧材质分配/销毁）
  const ringMatPool = [];
  function acquireRingMat(color, opacity = 0.9) {
    let mat = ringMatPool.pop();
    if (!mat) {
      mat = markSharedMat(new THREE.MeshBasicMaterial({
        color: color || '#f2c85b',
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
    } else {
      mat.color.set(color || '#f2c85b');
      mat.opacity = opacity;
    }
    return mat;
  }

  function releaseRingMat(mat) {
    if (!mat) return;
    if (ringMatPool.length < 24) {
      ringMatPool.push(mat);
    } else if (!mat.userData || !mat.userData._sharedMat) {
      mat.dispose();
    }
  }

  const ceremonySparkMatCache = new Map();
  function getSharedSparkMat(color) {
    const key = String(color || '#f5d26b');
    let mat = ceremonySparkMatCache.get(key);
    if (!mat) {
      mat = markSharedMat(new THREE.MeshBasicMaterial({
        color: key,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }));
      ceremonySparkMatCache.set(key, mat);
    }
    return mat;
  }

  function makeFallbackInkMat(opts = {}) {
    if (root.WebGLInkStage && typeof root.WebGLInkStage.makeInkMat === 'function') {
      return root.WebGLInkStage.makeInkMat(opts);
    }
    return new THREE.ShaderMaterial({
      vertexShader: FALLBACK_INK_VERT,
      fragmentShader: FALLBACK_INK_FRAG,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: {
        uLitColor:    { value: new THREE.Color(opts.lit || '#f4eee2') },
        uMidColor:    { value: new THREE.Color(opts.mid || '#3d7c6d') },
        uShadowColor: { value: new THREE.Color(opts.shadow || '#1d2d2a') },
        uInkColor:    { value: new THREE.Color(opts.ink || '#191613') },
        uRimColor:    { value: new THREE.Color(opts.rim || '#7ad4b8') },
        uLightDir:    { value: LIGHT_DIR.clone() },
        uRimStrength: { value: opts.rimStrength !== undefined ? opts.rimStrength : 0.65 },
        uHitFlash:    { value: 0 },
      },
    });
  }

  function makeFallbackOutlineMat(width = 0.028, color = '#161412') {
    if (root.WebGLInkStage && typeof root.WebGLInkStage.makeOutlineMat === 'function') {
      return root.WebGLInkStage.makeOutlineMat(width, color);
    }
    return new THREE.ShaderMaterial({
      vertexShader: OUTLINE_VERT,
      fragmentShader: OUTLINE_FRAG,
      side: THREE.BackSide,
      uniforms: {
        uOutlineWidth: { value: width },
        uOutlineColor: { value: new THREE.Color(color) },
      },
    });
  }

  function makeOutlinedMeshLocal(geo, inkOpts, outlineWidth = 0.026, outlineColor = '#161412') {
    if (root.WebGLInkStage && typeof root.WebGLInkStage.makeOutlinedMesh === 'function') {
      return root.WebGLInkStage.makeOutlinedMesh(geo, inkOpts, outlineWidth, outlineColor);
    }
    const g = new THREE.Group();
    const mat = makeFallbackInkMat(inkOpts);
    const mesh = new THREE.Mesh(geo, mat);
    g.add(mesh);
    if (outlineWidth > 0) {
      const outMat = makeFallbackOutlineMat(outlineWidth, outlineColor);
      g.add(new THREE.Mesh(geo, outMat));
      g.userData.outlineMat = outMat;
    }
    g.userData.inkMat = mat;
    return g;
  }

  function createFallbackBeveledBladeGeo(length = 2.15, width = 0.26, thickness = 0.09, tipRatio = 0.25) {
    const tipY = length;
    const shY = length * (1.0 - tipRatio);
    const hw = width * 0.5;
    const hws = width * 0.44;
    const ht = thickness * 0.5;
    const pts = [
      [0, tipY, 0],
      [0, shY, ht], [hws, shY, 0], [0, shY, -ht], [-hws, shY, 0],
      [0, 0, ht * 1.15], [hw, 0, 0], [0, 0, -ht * 1.15], [-hw, 0, 0],
      [0, 0, 0],
    ];
    const idx = [
      0, 1, 2,  0, 2, 3,  0, 3, 4,  0, 4, 1,
      1, 5, 6,  1, 6, 2,  2, 6, 7,  2, 7, 3,
      3, 7, 8,  3, 8, 4,  4, 8, 5,  4, 5, 1,
      9, 6, 5,  9, 7, 6,  9, 8, 7,  9, 5, 8,
    ];
    const pos = [];
    for (let i = 0; i < idx.length; i++) {
      const p = pts[idx[i]];
      pos.push(p[0], p[1], p[2]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const uvs = [];
    for (let i = 0; i < pos.length; i += 3) {
      uvs.push(pos[i] / width + 0.5, pos[i + 1] / length);
    }
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return geo;
  }

  function buildCeremonySword(shape = 'classic', palette = {}) {
    if (root.WebGLInkStage && typeof root.WebGLInkStage.build3DSword === 'function') {
      return root.WebGLInkStage.build3DSword(shape, palette);
    }
    const g = new THREE.Group();
    const blade = makeOutlinedMeshLocal(
      createFallbackBeveledBladeGeo(2.2, shape === 'heavy' ? 0.42 : 0.25, 0.09, 0.25),
      {
        lit: palette.blade || '#f2f6f0',
        mid: palette.edge || '#3d7c6d',
        shadow: '#1e2e2a',
        rim: palette.vfx || '#e6c260',
        rimStrength: 0.82,
      },
      0.026
    );
    blade.position.y = 0.05;
    g.add(blade);

    const guard = makeOutlinedMeshLocal(
      new THREE.BoxGeometry(0.76, 0.14, 0.16),
      { lit: '#f0d694', mid: palette.guard || '#b58732', shadow: '#3d2c14', rim: '#ffe08a' },
      0.022
    );
    guard.position.y = 0.03;
    g.add(guard);

    const hilt = makeOutlinedMeshLocal(
      new THREE.CylinderGeometry(0.055, 0.062, 0.58, 8),
      { lit: '#5b4b3c', mid: '#322922', shadow: '#181410' },
      0.018
    );
    hilt.position.y = -0.32;
    g.add(hilt);

    const pommel = makeOutlinedMeshLocal(
      new THREE.OctahedronGeometry(0.10, 0),
      { lit: '#f0b878', mid: '#a93629', shadow: '#471510' },
      0.016
    );
    pommel.position.y = -0.65;
    g.add(pommel);

    g.children.forEach((c) => { c.position.y -= 0.72; });
    g.userData.animated = [];
    return g;
  }

  function disposeObject3D(obj) {
    if (!obj) return;
    const geos = new Set();
    const mats = new Set();
    obj.traverse((child) => {
      if (child.geometry && typeof child.geometry.dispose === 'function') {
        if (!child.geometry.userData || !child.geometry.userData._sharedGeo) {
          geos.add(child.geometry);
        }
      }
      if (child.material) {
        if (Array.isArray(child.material)) {
          for (let i = 0; i < child.material.length; i++) {
            const m = child.material[i];
            if (m && typeof m.dispose === 'function' && (!m.userData || !m.userData._sharedMat)) {
              mats.add(m);
            }
          }
        } else if (typeof child.material.dispose === 'function') {
          if (!child.material.userData || !child.material.userData._sharedMat) {
            mats.add(child.material);
          }
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  function ensureGroupUniformCache(group) {
    if (!group) return null;
    if (!group.userData._flashMats) {
      const flashMats = [];
      const timeMats = [];
      group.traverse((o) => {
        if (o.material && o.material.uniforms) {
          if (o.material.uniforms.uHitFlash) flashMats.push(o.material);
          if (o.material.uniforms.uTime) timeMats.push(o.material);
        }
      });
      group.userData._flashMats = flashMats;
      group.userData._timeMats = timeMats;
    }
    return group.userData;
  }

  function setGroupHitFlash(group, val) {
    const ud = ensureGroupUniformCache(group);
    if (!ud) return;
    const mats = ud._flashMats;
    for (let i = 0; i < mats.length; i++) {
      mats[i].uniforms.uHitFlash.value = val;
    }
  }

  function setGroupTime(group, timeVal) {
    const ud = ensureGroupUniformCache(group);
    if (!ud) return;
    const mats = ud._timeMats;
    for (let i = 0; i < mats.length; i++) {
      mats[i].uniforms.uTime.value = timeVal;
    }
  }

  function syncCanvasSize(ctx) {
    if (!ctx || !ctx.canvas || !ctx.renderer || !ctx.camera) return;
    const rect = ctx.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || ctx.canvas.clientWidth || ctx.canvas.width || 320));
    const h = Math.max(1, Math.round(rect.height || ctx.canvas.clientHeight || ctx.canvas.height || 260));
    if (w !== ctx.width || h !== ctx.height) {
      ctx.width = w;
      ctx.height = h;
      ctx.renderer.setSize(w, h, false);
      ctx.camera.aspect = w / h;
      ctx.camera.updateProjectionMatrix();
    }
  }

  /* --------------------------------------------------------------------------
     3. 场景一：古剑冢拔剑 3D 仪式 (Tomb Draw)
     -------------------------------------------------------------------------- */
  let tomb = null;

  function buildMonolithGeo() {
    const geo = new THREE.CylinderGeometry(0.95, 1.62, 2.35, 11, 7);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const hNorm = (y + 1.175) / 2.35; // 0..1
      // 古碑棱角风化 + 顶部剑槽斜劈缺口
      const facet = 1.0 + 0.14 * Math.sin(ang * 3.0 + 0.5) + 0.09 * Math.cos(ang * 5.0 - hNorm * 2.6);
      let ny = y;
      if (hNorm > 0.82) {
        const centerGroove = Math.exp(-(x * x + z * z) * 3.2) * 0.24;
        ny = y - centerGroove + Math.sin(ang * 2.0 + 0.8) * 0.14;
      }
      pos.setXYZ(i, x * facet, ny, z * facet * 0.78);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function clearTombTransients(ctx) {
    if (!ctx || !ctx.scene) return;
    while (ctx.sparks.length) {
      const s = ctx.sparks.pop();
      ctx.scene.remove(s.mesh);
    }
    while (ctx.shockRings.length) {
      const r = ctx.shockRings.pop();
      ctx.scene.remove(r.mesh);
      releaseRingMat(r.mat);
    }
  }

  function probeWebGLSupport() {
    if (typeof document === 'undefined') return false;
    try {
      const probe = document.createElement('canvas');
      const glProbe =
        probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
        probe.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
        probe.getContext('experimental-webgl');
      if (!glProbe || (typeof glProbe.isContextLost === 'function' && glProbe.isContextLost())) {
        return false;
      }
      try {
        const loseExt = glProbe.getExtension('WEBGL_lose_context');
        if (loseExt) loseExt.loseContext();
      } catch (_) {}
      return true;
    } catch (_) {
      return false;
    }
  }

  function initTombScene(canvasEl) {
    if (!probeWebGLSupport()) return null;
    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.35, root.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1.0, 0.1, 60);
    camera.position.set(0, 1.35, 6.4);
    camera.lookAt(0, 0.42, 0);

    // 1. 水墨青岚天幕
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: TOMB_SKY_FRAG,
      depthWrite: false,
      uniforms: {
        uTime:     { value: 0 },
        uProgress: { value: 0 },
        uPulse:    { value: 0 },
      },
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), skyMat);
    skyMesh.position.set(0, 1.2, -10);
    scene.add(skyMesh);

    // 2. 地面古剑冢法阵（随拔剑进发流转金芒）
    const arrayMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: RUNE_ARRAY_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime:    { value: 0 },
        uColor:   { value: new THREE.Color('#3b7a68') },
        uAccent:  { value: new THREE.Color('#f0c254') },
        uPulse:   { value: 0 },
        uOpacity: { value: 0.85 },
      },
    });
    const arrayMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), arrayMat);
    arrayMesh.rotation.x = -Math.PI * 0.5;
    arrayMesh.position.set(0, -1.62, 0);
    scene.add(arrayMesh);

    // 3. 3D 古剑冢裂纹残碑（本体干笔金赤裂纹着色器 + 背面浓墨描边）
    const monoGeo = buildMonolithGeo();
    const monoMat = new THREE.ShaderMaterial({
      vertexShader: MONOLITH_VERT,
      fragmentShader: MONOLITH_FRAG,
      uniforms: {
        uTime:      { value: 0 },
        uCrackGlow: { value: 0 },
        uPulse:     { value: 0 },
        uLightDir:  { value: LIGHT_DIR.clone() },
      },
    });
    const monolithGroup = new THREE.Group();
    monolithGroup.position.set(0, -0.68, 0);
    const monoMesh = new THREE.Mesh(monoGeo, monoMat);
    const monoOutline = new THREE.Mesh(monoGeo, makeFallbackOutlineMat(0.042, '#11100e'));
    monolithGroup.add(monoMesh);
    monolithGroup.add(monoOutline);

    // 残碑旁斜插两截古断剑与碎石，烘托古剑冢苍凉意境
    const shardBladeGeo = createFallbackBeveledBladeGeo(1.15, 0.20, 0.06, 0.22);
    const shardConfigs = [
      { x: -1.48, y: -0.58, z: -0.45, rx: 0.12, rz: 0.36, sc: 0.72 },
      { x:  1.52, y: -0.65, z: -0.30, rx: -0.10, rz: -0.42, sc: 0.64 },
    ];
    shardConfigs.forEach((scfg) => {
      const sh = makeOutlinedMeshLocal(
        shardBladeGeo,
        { lit: '#6d7570', mid: '#3a403d', shadow: '#171918', rim: '#7aa698', rimStrength: 0.35 },
        0.02
      );
      sh.position.set(scfg.x, scfg.y, scfg.z);
      sh.rotation.set(scfg.rx, 0.2, scfg.rz);
      sh.scale.setScalar(scfg.sc);
      monolithGroup.add(sh);
    });
    scene.add(monolithGroup);

    // 4. 剑身升腾金色光柱（随拔剑进度由弱转盛）
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#f5cc66',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.62, 4.6, 16, 1, true), beamMat);
    beamMesh.position.set(0, 1.35, 0);
    scene.add(beamMesh);

    // 5. 深嵌岩中的 3D 菱脊本命剑胚（剑尖朝下插入古碑，随进度缓缓拔升出鞘！）
    const swordAnchor = new THREE.Group();
    const swordMesh = buildCeremonySword('classic', {
      blade: '#f8f5e8',
      edge: '#3d7c6d',
      guard: '#c99738',
      vfx: '#f2c85b',
    });
    // 剑柄朝上、剑尖深插岩碑中，随 pct 0->100 拔出岩石
    swordMesh.rotation.z = Math.PI;
    swordMesh.scale.setScalar(1.08);
    swordAnchor.add(swordMesh);
    swordAnchor.position.set(0, -0.05, 0.05);
    scene.add(swordAnchor);

    // 6. 环绕剑身升腾的双层同心金墨符环
    const haloRings = [];
    for (let i = 0; i < 2; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? '#f0c558' : '#58bda0',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.68 + i * 0.34, 0.022, 6, 36), rMat);
      rMesh.rotation.x = Math.PI * 0.5;
      rMesh.position.set(0, 0.45 + i * 0.42, 0.05);
      scene.add(rMesh);
      haloRings.push({ mesh: rMesh, mat: rMat, idx: i });
    }

    // 7. 螺旋上升的 3D 灵气星芒粒子
    const spiritCnt = 46;
    const spiritPos = new Float32Array(spiritCnt * 3);
    const spiritSeeds = [];
    for (let i = 0; i < spiritCnt; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.35 + Math.random() * 1.45;
      const y = -1.2 + Math.random() * 4.2;
      spiritPos[i * 3] = Math.cos(ang) * rad;
      spiritPos[i * 3 + 1] = y;
      spiritPos[i * 3 + 2] = Math.sin(ang) * rad;
      spiritSeeds.push({ ang, rad, speed: 0.016 + Math.random() * 0.022, spin: 0.6 + Math.random() * 0.9 });
    }
    const spiritGeo = new THREE.BufferGeometry();
    spiritGeo.setAttribute('position', new THREE.BufferAttribute(spiritPos, 3));
    const spiritMat = new THREE.PointsMaterial({
      color: '#f5d272',
      size: 0.095,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const spiritPoints = new THREE.Points(spiritGeo, spiritMat);
    scene.add(spiritPoints);

    // 共享粒子/震波几何体（避免频繁创建销毁）
    const sharedSparkGeo = markSharedGeo(new THREE.OctahedronGeometry(0.068, 0));
    const sharedRingGeo = markSharedGeo(new THREE.RingGeometry(0.78, 1.0, 36));
    sharedRingGeo.rotateX(-Math.PI * 0.5);

    return {
      canvas: canvasEl,
      renderer,
      scene,
      camera,
      width: 0,
      height: 0,
      sizeTick: 0,
      rafId: 0,
      running: false,
      t: 0,
      lastMs: 0,
      targetPct: 0,
      currentPct: 0,
      pulse: 0,
      shake: 0,
      recoil: 0,
      skyMat,
      arrayMat,
      monoMat,
      beamMat,
      beamMesh,
      monolithGroup,
      swordAnchor,
      swordMesh,
      haloRings,
      spiritPoints,
      spiritPos,
      spiritSeeds,
      sharedSparkGeo,
      sharedRingGeo,
      sparks: [],
      shockRings: [],
    };
  }

  function spawnTombShockRing(ctx, y, maxScale, color) {
    const mat = acquireRingMat(color || '#f2c85b', 0.9);
    const mesh = new THREE.Mesh(ctx.sharedRingGeo, mat);
    mesh.position.set(0, y, 0.05);
    mesh.scale.setScalar(0.28);
    ctx.scene.add(mesh);
    ctx.shockRings.push({ mesh, mat, maxScale, life: 1.0 });
  }

  function spawnTombSparkBurst(ctx, count = 18) {
    const palette = ['#f5d26b', '#e85d38', '#3c423f', '#72cfb2'];
    const baseY = 0.25 + (ctx.currentPct / 100) * 1.15;
    for (let i = 0; i < count; i++) {
      const mat = getSharedSparkMat(palette[i % palette.length]);
      const baseScale = 0.65 + Math.random() * 0.85;
      const mesh = new THREE.Mesh(ctx.sharedSparkGeo, mat);
      const ang = Math.random() * Math.PI * 2;
      const r = 0.15 + Math.random() * 0.45;
      mesh.position.set(Math.cos(ang) * r, baseY + (Math.random() - 0.5) * 0.4, Math.sin(ang) * r);
      mesh.scale.setScalar(baseScale);
      ctx.scene.add(mesh);
      const sp = 0.055 + Math.random() * 0.095;
      ctx.sparks.push({
        mesh,
        baseScale,
        vx: Math.cos(ang) * sp,
        vy: 0.08 + Math.random() * 0.11,
        vz: Math.sin(ang) * sp,
        g: -0.0042,
        life: 1.0,
        spin: 0.12 + Math.random() * 0.12,
      });
    }
  }

  function loopTomb() {
    if (!tomb) return;
    tomb.rafId = 0;
    if (!tomb.running || document.hidden) {
      tomb.lastMs = 0;
      return;
    }
    tomb.rafId = requestAnimationFrame(loopTomb);
    if (!tomb.canvas || tomb.canvas.offsetParent === null) {
      tomb.lastMs = 0;
      return;
    }
    if (tomb.width <= 1 || tomb.height <= 1 || (++tomb.sizeTick % 30 === 0)) {
      syncCanvasSize(tomb);
    }

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (!tomb.lastMs) tomb.lastMs = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - tomb.lastMs) / 1000));
    tomb.lastMs = now;
    const dtNorm = dt * 60.0;

    tomb.t += dt;
    tomb.currentPct += (tomb.targetPct - tomb.currentPct) * (1 - Math.pow(1 - 0.10, dtNorm));
    const p = Math.max(0, Math.min(1, tomb.currentPct / 100));

    tomb.pulse = Math.max(0, tomb.pulse - 0.032 * dtNorm);
    tomb.recoil = Math.max(0, tomb.recoil - 0.055 * dtNorm);

    // 1. 更新着色器 Uniforms
    tomb.skyMat.uniforms.uTime.value = tomb.t;
    tomb.skyMat.uniforms.uProgress.value = p;
    tomb.skyMat.uniforms.uPulse.value = tomb.pulse;

    tomb.arrayMat.uniforms.uTime.value = tomb.t;
    tomb.arrayMat.uniforms.uPulse.value = tomb.pulse + p * 0.55;

    tomb.monoMat.uniforms.uTime.value = tomb.t;
    tomb.monoMat.uniforms.uCrackGlow.value = p;
    tomb.monoMat.uniforms.uPulse.value = tomb.pulse;

    // 2. 剑胚随进度破岩升起 + 剑气高频微颤 + 拔剑反冲闪光
    const vibAmp = (0.006 + p * 0.032 + tomb.pulse * 0.035);
    const vibX = Math.sin(tomb.t * 48.0) * vibAmp;
    const vibZ = Math.cos(tomb.t * 42.0) * vibAmp * 0.6;
    const riseY = -0.10 + p * 1.95 + Math.sin(tomb.recoil * Math.PI) * 0.24;
    tomb.swordAnchor.position.set(vibX, riseY, 0.05 + vibZ);
    tomb.swordAnchor.rotation.y = tomb.t * (0.25 + p * 1.35) + Math.sin(tomb.recoil * Math.PI) * 0.45;
    tomb.swordAnchor.rotation.z = Math.sin(tomb.t * 28.0) * (0.012 + p * 0.025);
    setGroupHitFlash(tomb.swordMesh, Math.min(1.0, p * 0.25 + tomb.recoil * 0.92));
    setGroupTime(tomb.swordMesh, tomb.t);

    // 光柱与环绕金环随剑胚抬升并扩张
    tomb.beamMat.opacity = 0.06 + p * 0.26 + tomb.pulse * 0.22;
    tomb.beamMesh.scale.set(0.75 + p * 0.55 + tomb.pulse * 0.25, 1.0, 0.75 + p * 0.55 + tomb.pulse * 0.25);

    for (let i = 0; i < tomb.haloRings.length; i++) {
      const hr = tomb.haloRings[i];
      const idx = hr.idx;
      const sc = 0.72 + p * 0.58 + tomb.pulse * 0.22 + Math.sin(tomb.t * 3.0 + idx * 1.8) * 0.06;
      hr.mesh.scale.setScalar(sc);
      hr.mesh.position.y = 0.35 + p * 1.25 + idx * 0.42 + Math.sin(tomb.t * 2.4 + idx) * 0.08;
      hr.mesh.rotation.z = tomb.t * (idx === 0 ? 1.5 : -1.9);
      hr.mesh.rotation.x = Math.PI * 0.5 + Math.sin(tomb.t * 1.3 + idx) * 0.22;
      hr.mat.opacity = 0.28 + p * 0.48 + tomb.pulse * 0.24;
    }

    // 3. 螺旋升腾灵气星芒
    const sPos = tomb.spiritPos;
    const speedBoost = 1.0 + p * 2.4 + tomb.pulse * 1.8;
    for (let i = 0; i < tomb.spiritSeeds.length; i++) {
      const sd = tomb.spiritSeeds[i];
      sd.ang += 0.015 * sd.spin * speedBoost * dtNorm;
      let ny = sPos[i * 3 + 1] + sd.speed * speedBoost * dtNorm;
      if (ny > 3.1) ny = -1.25;
      const curR = sd.rad * (1.0 - p * 0.22);
      sPos[i * 3] = Math.cos(sd.ang) * curR;
      sPos[i * 3 + 1] = ny;
      sPos[i * 3 + 2] = Math.sin(sd.ang) * curR;
    }
    tomb.spiritPoints.geometry.attributes.position.needsUpdate = true;
    tomb.spiritPoints.material.opacity = 0.45 + p * 0.48;

    // 4. 震波环与碎石金星更新（归还材质池，零销毁）
    for (let i = tomb.shockRings.length - 1; i >= 0; i--) {
      const r = tomb.shockRings[i];
      r.life -= 0.042 * dtNorm;
      const sc = 0.32 + (1.0 - r.life) * r.maxScale;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = Math.max(0, r.life * 0.88);
      if (r.life <= 0) {
        tomb.scene.remove(r.mesh);
        releaseRingMat(r.mat);
        tomb.shockRings.splice(i, 1);
      }
    }
    for (let i = tomb.sparks.length - 1; i >= 0; i--) {
      const s = tomb.sparks[i];
      s.mesh.position.x += s.vx * dtNorm;
      s.mesh.position.y += s.vy * dtNorm;
      s.mesh.position.z += s.vz * dtNorm;
      s.vy += s.g * dtNorm;
      s.mesh.rotation.x += s.spin * dtNorm;
      s.mesh.rotation.y += s.spin * dtNorm;
      s.life -= 0.032 * dtNorm;
      if (s.life <= 0) {
        tomb.scene.remove(s.mesh);
        tomb.sparks.splice(i, 1);
      } else {
        s.mesh.scale.setScalar(s.baseScale * s.life);
      }
    }

    // 5. 摄像机随进度微推近 + 拔剑震屏
    let sx = 0, sy = 0;
    if (tomb.shake > 0.004) {
      sx = (Math.random() - 0.5) * tomb.shake;
      sy = (Math.random() - 0.5) * tomb.shake;
      tomb.shake *= Math.pow(0.82, dtNorm);
    }
    tomb.camera.position.x = Math.sin(tomb.t * 0.45) * 0.24 + sx;
    tomb.camera.position.y = 1.30 + p * 0.35 + sy;
    tomb.camera.position.z = 6.35 - p * 0.65;
    tomb.camera.lookAt(0, 0.38 + p * 0.55, 0);

    tomb.renderer.render(tomb.scene, tomb.camera);
  }

  function startTombDraw(canvasEl) {
    if (!canvasEl || !THREE) return false;
    try {
      if (tomb && tomb.canvas === canvasEl) {
        stopTombDraw();
        clearTombTransients(tomb);
        tomb.targetPct = 0;
        tomb.currentPct = 0;
        tomb.pulse = 0;
        tomb.shake = 0;
        tomb.recoil = 0;
      } else {
        if (tomb) {
          stopTombDraw();
          clearTombTransients(tomb);
          disposeObject3D(tomb.scene);
          if (tomb.renderer && typeof tomb.renderer.dispose === 'function') tomb.renderer.dispose();
          tomb = null;
        }
        tomb = initTombScene(canvasEl);
        if (!tomb) return false;
      }
      syncCanvasSize(tomb);
      tomb.lastMs = 0;
      tomb.running = true;
      loopTomb();
      return true;
    } catch (err) {
      console.warn('[WebGLCeremonies] startTombDraw failed:', err);
      return false;
    }
  }

  function updateTombDraw(pct) {
    if (!tomb) return;
    const val = Number(pct);
    tomb.targetPct = Number.isFinite(val) ? Math.max(0, Math.min(100, val)) : 0;
  }

  function pulseTombPull() {
    if (!tomb || !tomb.running) return;
    tomb.shake = Math.max(tomb.shake, 0.34);
    tomb.pulse = Math.min(1.35, tomb.pulse + 0.95);
    tomb.recoil = 1.0;
    const ringY = 0.22 + (tomb.currentPct / 100) * 1.1;
    spawnTombShockRing(tomb, ringY, 2.85, '#f5cc60');
    spawnTombShockRing(tomb, -0.55, 2.25, '#e85d38');
    spawnTombSparkBurst(tomb, 20);
  }

  function stopTombDraw() {
    if (!tomb) return;
    tomb.running = false;
    tomb.lastMs = 0;
    if (tomb.rafId) {
      cancelAnimationFrame(tomb.rafId);
      tomb.rafId = 0;
    }
    clearTombTransients(tomb);
  }

  /* --------------------------------------------------------------------------
     4. 场景二：渡劫天雷飞升 3D 仪式 (Ascension Tribulation · 升仙台 · 黑云压境 · 九重天雷)
     -------------------------------------------------------------------------- */
  let trib = null;

  function clearTribTransients(ctx) {
    if (!ctx || !ctx.scene) return;
    while (ctx.bolts.length) {
      const b = ctx.bolts.pop();
      ctx.scene.remove(b.group);
      disposeObject3D(b.group);
    }
    while (ctx.sparks.length) {
      const s = ctx.sparks.pop();
      ctx.scene.remove(s.mesh);
    }
    while (ctx.rings.length) {
      const r = ctx.rings.pop();
      ctx.scene.remove(r.mesh);
      releaseRingMat(r.mat);
    }
    while (ctx.lotusBursts.length) {
      const lb = ctx.lotusBursts.pop();
      ctx.scene.remove(lb.group);
      disposeObject3D(lb.group);
    }
    if (ctx.smokePuffs) {
      while (ctx.smokePuffs.length) {
        const sp = ctx.smokePuffs.pop();
        ctx.scene.remove(sp.mesh);
        if (sp.mat && typeof sp.mat.dispose === 'function') sp.mat.dispose();
      }
    }
  }

  /* 构建三层八角白玉徽墨升仙台 + 四角镇雷石柱 */
  function buildAscensionTerrace() {
    const terraceGroup = new THREE.Group();
    const octRot = Math.PI / 8;

    const inkTrimMat = makeFallbackInkMat({
      lit: '#3b403f',
      mid: '#1f2323',
      shadow: '#0c0e0e',
      ink: '#090a0a',
      rim: '#68827a',
      rimStrength: 0.35,
    });
    const giltTrimMat = makeFallbackInkMat({
      lit: '#f2d88e',
      mid: '#b88b34',
      shadow: '#4a3512',
      ink: '#1a140a',
      rim: '#fff0b2',
      rimStrength: 0.55,
    });

    // 第一层：八角玄墨基座 (y = -2.35 .. -2.01)
    const tier1 = makeOutlinedMeshLocal(
      new THREE.CylinderGeometry(3.72, 3.98, 0.34, 8),
      { lit: '#565c59', mid: '#2f3433', shadow: '#141717', ink: '#0d0f0f', rim: '#7ca89a', rimStrength: 0.42 },
      0.032,
      '#101212'
    );
    tier1.position.y = -2.18;
    tier1.rotation.y = octRot;
    terraceGroup.add(tier1);

    const trim1 = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 3.79, 0.055, 8), inkTrimMat);
    trim1.position.y = -2.01;
    trim1.rotation.y = octRot;
    terraceGroup.add(trim1);

    // 第二层：八角青墨汉白玉中台 (y = -2.01 .. -1.71)
    const tier2 = makeOutlinedMeshLocal(
      new THREE.CylinderGeometry(2.98, 3.20, 0.30, 8),
      { lit: '#d4d0c2', mid: '#78827c', shadow: '#262c2a', ink: '#121514', rim: '#b4d6c4', rimStrength: 0.52 },
      0.028,
      '#141615'
    );
    tier2.position.y = -1.86;
    tier2.rotation.y = octRot;
    terraceGroup.add(tier2);

    const trim2 = new THREE.Mesh(new THREE.CylinderGeometry(3.01, 3.05, 0.05, 8), inkTrimMat);
    trim2.position.y = -1.71;
    trim2.rotation.y = octRot;
    terraceGroup.add(trim2);

    const gilt2 = new THREE.Mesh(new THREE.CylinderGeometry(2.93, 2.95, 0.024, 8), giltTrimMat);
    gilt2.position.y = -1.698;
    gilt2.rotation.y = octRot;
    terraceGroup.add(gilt2);

    // 第三层：八角白玉升仙主坛 (y = -1.71 .. -1.45)
    const tier3 = makeOutlinedMeshLocal(
      new THREE.CylinderGeometry(2.34, 2.52, 0.26, 8),
      { lit: '#f4efe2', mid: '#b8bdb0', shadow: '#444b47', ink: '#161817', rim: '#f0d894', rimStrength: 0.62 },
      0.025,
      '#161817'
    );
    tier3.position.y = -1.58;
    tier3.rotation.y = octRot;
    terraceGroup.add(tier3);

    const trim3 = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.41, 0.048, 8), inkTrimMat);
    trim3.position.y = -1.456;
    trim3.rotation.y = octRot;
    terraceGroup.add(trim3);

    // 正面三阶登仙台石阶（朝向镜头 +Z，增强仙坛仪式纵深）
    const stepSpecs = [
      { w: 1.38, h: 0.16, d: 0.42, y: -1.56, z: 2.34 },
      { w: 1.62, h: 0.18, d: 0.46, y: -1.84, z: 2.94 },
      { w: 1.88, h: 0.22, d: 0.50, y: -2.14, z: 3.56 },
    ];
    for (let i = 0; i < stepSpecs.length; i++) {
      const st = stepSpecs[i];
      const stepMesh = makeOutlinedMeshLocal(
        new THREE.BoxGeometry(st.w, st.h, st.d),
        { lit: '#e4dfd2', mid: '#8b928b', shadow: '#2b302e', rim: '#d8cfa8', rimStrength: 0.4 },
        0.018,
        '#141615'
      );
      stepMesh.position.set(0, st.y, st.z);
      terraceGroup.add(stepMesh);
    }

    // 四根雕纹玄墨镇雷石柱（坐落于八角台四角 r = 3.20）
    const pillars = [];
    const pillarRadius = 3.20;
    const pillarAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    const plinthGeo = new THREE.CylinderGeometry(0.30, 0.39, 0.28, 8);
    const shaftGeo = new THREE.CylinderGeometry(0.20, 0.24, 1.75, 8);
    const collarGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.055, 8);
    const capGeo = new THREE.CylinderGeometry(0.35, 0.21, 0.20, 8);
    const bowlGeo = new THREE.CylinderGeometry(0.24, 0.14, 0.15, 8);
    const finialGeo = new THREE.OctahedronGeometry(0.17, 0);
    const haloGeo = new THREE.SphereGeometry(0.31, 10, 8);
    const wardRingGeo = new THREE.TorusGeometry(0.28, 0.018, 6, 16);

    const pillarStoneOpts = {
      lit: '#656c69',
      mid: '#2e3433',
      shadow: '#121515',
      ink: '#0c0d0d',
      rim: '#7ad4b8',
      rimStrength: 0.55,
    };
    const pillarCapOpts = {
      lit: '#dfd9cb',
      mid: '#6e7671',
      shadow: '#222625',
      ink: '#121413',
      rim: '#f0d48a',
      rimStrength: 0.58,
    };
    const bronzeMat = makeFallbackInkMat({
      lit: '#d4b16a',
      mid: '#6e5226',
      shadow: '#261b0c',
      ink: '#120d06',
      rim: '#ffe49e',
      rimStrength: 0.55,
    });

    for (let i = 0; i < pillarAngles.length; i++) {
      const ang = pillarAngles[i];
      const px = Math.cos(ang) * pillarRadius;
      const pz = Math.sin(ang) * pillarRadius;
      const pGroup = new THREE.Group();
      pGroup.position.set(px, -2.01, pz);

      const plinth = makeOutlinedMeshLocal(plinthGeo, pillarCapOpts, 0.022, '#101212');
      plinth.position.y = 0.14;
      plinth.rotation.y = octRot;
      pGroup.add(plinth);

      const shaft = makeOutlinedMeshLocal(shaftGeo, pillarStoneOpts, 0.022, '#0e1010');
      shaft.position.y = 1.155;
      shaft.rotation.y = octRot;
      pGroup.add(shaft);

      // 三道镇雷鎏金符箍
      const collarYs = [0.68, 1.18, 1.68];
      for (let c = 0; c < collarYs.length; c++) {
        const colMesh = new THREE.Mesh(collarGeo, bronzeMat);
        colMesh.position.y = collarYs[c];
        colMesh.rotation.y = octRot;
        pGroup.add(colMesh);
      }

      const cap = makeOutlinedMeshLocal(capGeo, pillarCapOpts, 0.020, '#101212');
      cap.position.y = 2.13;
      cap.rotation.y = octRot;
      pGroup.add(cap);

      // 柱顶镇雷铜鼎灯座
      const bowl = new THREE.Mesh(bowlGeo, bronzeMat);
      bowl.position.y = 2.30;
      bowl.rotation.y = octRot;
      pGroup.add(bowl);

      // 柱顶发光翡翠金玉灵珠（每次落雷爆亮火星）
      const finialMat = new THREE.MeshBasicMaterial({
        color: '#76e4be',
        transparent: true,
        opacity: 0.96,
      });
      const finialMesh = new THREE.Mesh(finialGeo, finialMat);
      finialMesh.position.y = 2.53;
      pGroup.add(finialMesh);

      const haloMat = new THREE.MeshBasicMaterial({
        color: '#f5d878',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.position.y = 2.53;
      pGroup.add(haloMesh);

      const wardRingMat = new THREE.MeshBasicMaterial({
        color: '#f2ca62',
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const wardRingMesh = new THREE.Mesh(wardRingGeo, wardRingMat);
      wardRingMesh.position.y = 2.53;
      wardRingMesh.rotation.x = Math.PI * 0.5;
      pGroup.add(wardRingMesh);

      terraceGroup.add(pGroup);
      pillars.push({
        group: pGroup,
        worldTopX: px,
        worldTopY: 0.52,
        worldTopZ: pz,
        finialMesh,
        finialMat,
        haloMesh,
        haloMat,
        wardRingMesh,
        wardRingMat,
        phase: i * 1.57,
      });
    }

    return { terraceGroup, pillars };
  }

  function initTribulationScene(canvasEl) {
    if (!probeWebGLSupport()) return null;
    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.35, root.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 1.0, 0.1, 65);
    camera.position.set(0, 1.56, 9.35);
    camera.lookAt(0, 0.25, 0);

    // 1. 翻涌水墨黑云压境雷穹天幕
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: STORM_SKY_FRAG,
      depthWrite: false,
      uniforms: {
        uTime:      { value: 0 },
        uFlash:     { value: 0 },
        uAscend:    { value: 0 },
        uFail:      { value: 0 },
        uIntensity: { value: 0 },
      },
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 26), skyMat);
    skyMesh.position.set(0, 1.5, -12);
    scene.add(skyMesh);

    // 2. 高空三层旋转黑云压境涡环 (y = +3.28 .. +4.82)
    const vortexGroup = new THREE.Group();
    const vortexLayers = [];
    const vortexSpecs = [
      { y: 3.28, z: -0.55, size: 11.6, rotX: Math.PI * 0.44, layer: 0.0, spin:  0.32 },
      { y: 4.02, z: -1.15, size: 14.8, rotX: Math.PI * 0.46, layer: 1.0, spin: -0.22 },
      { y: 4.82, z: -1.85, size: 18.2, rotX: Math.PI * 0.48, layer: 2.0, spin:  0.14 },
    ];
    for (let i = 0; i < vortexSpecs.length; i++) {
      const vs = vortexSpecs[i];
      const vMat = new THREE.ShaderMaterial({
        vertexShader: SIMPLE_VERT,
        fragmentShader: STORM_VORTEX_CLOUD_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime:   { value: 0 },
          uFlash:  { value: 0 },
          uAscend: { value: 0 },
          uFail:   { value: 0 },
          uLayer:  { value: vs.layer },
        },
      });
      const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(vs.size, vs.size), vMat);
      vMesh.position.set(0, vs.y, vs.z);
      vMesh.rotation.x = vs.rotX;
      vortexGroup.add(vMesh);
      vortexLayers.push({
        mesh: vMesh,
        mat: vMat,
        baseY: vs.y,
        baseZ: vs.z,
        spin: vs.spin,
        layer: vs.layer,
      });
    }
    scene.add(vortexGroup);

    // 3. 高空外围 3D 浓墨翻涌劫云团（增强体积层次，飞升时向两侧拨散）
    const cloudGroup = new THREE.Group();
    const cloudPuffs = [];
    const cloudGeo = new THREE.DodecahedronGeometry(0.98, 1);
    const cloudLayout = [
      { x: -3.2, y: 3.45, z: -2.0, sx: 2.15, sy: 0.78, sz: 1.15, dir: -1 },
      { x:  3.2, y: 3.48, z: -1.9, sx: 2.20, sy: 0.80, sz: 1.15, dir:  1 },
      { x: -1.6, y: 3.88, z: -1.5, sx: 1.85, sy: 0.72, sz: 1.05, dir: -1 },
      { x:  1.6, y: 3.85, z: -1.5, sx: 1.90, sy: 0.70, sz: 1.05, dir:  1 },
      { x: -0.5, y: 4.35, z: -2.4, sx: 2.40, sy: 0.68, sz: 1.10, dir: -0.6 },
      { x:  0.6, y: 4.38, z: -2.5, sx: 2.35, sy: 0.66, sz: 1.10, dir:  0.6 },
    ];
    for (let i = 0; i < cloudLayout.length; i++) {
      const cl = cloudLayout[i];
      const cMat = new THREE.MeshBasicMaterial({
        color: '#131622',
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      });
      const cMesh = new THREE.Mesh(cloudGeo, cMat);
      cMesh.position.set(cl.x, cl.y, cl.z);
      cMesh.scale.set(cl.sx, cl.sy, cl.sz);
      cloudGroup.add(cMesh);
      cloudPuffs.push({ mesh: cMesh, mat: cMat, baseX: cl.x, baseY: cl.y, dir: cl.dir });
    }
    scene.add(cloudGroup);

    // 4. 三层八角水墨白玉升仙台 + 四根镇雷石柱 (y = -2.35 .. -1.45)
    const { terraceGroup, pillars } = buildAscensionTerrace();
    scene.add(terraceGroup);

    // 5. 升仙台顶面蚀刻发光太极八卦升仙印 (y = -1.432)
    const arrayMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: ASCENSION_SEAL_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime:      { value: 0 },
        uPulse:     { value: 0 },
        uAscend:    { value: 0 },
        uFail:      { value: 0 },
        uIntensity: { value: 0 },
        uOpacity:   { value: 0.94 },
      },
    });
    const arrayMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.42, 4.42), arrayMat);
    arrayMesh.rotation.x = -Math.PI * 0.5;
    arrayMesh.position.set(0, -1.432, 0);
    scene.add(arrayMesh);

    // 台沿八角浮空金玉阵环
    const sealRimMat = new THREE.MeshBasicMaterial({
      color: '#d4a84c',
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sealRimMesh = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.022, 6, 8), sealRimMat);
    sealRimMesh.rotation.x = Math.PI * 0.5;
    sealRimMesh.rotation.z = Math.PI / 8;
    sealRimMesh.position.set(0, -1.418, 0);
    scene.add(sealRimMesh);

    // 护体半透明金光剑罡罩（每次受雷劈时骤亮抵御）
    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#f2ca68',
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      wireframe: false,
      depthWrite: false,
    });
    const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.52, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65), shieldMat);
    shieldMesh.position.set(0, -0.78, 0);
    scene.add(shieldMesh);

    // 飞升接引双层金玉光柱（渡劫成功时自升仙台冲破黑云直贯九霄）
    const ascendBeamMat = new THREE.MeshBasicMaterial({
      color: '#ffe89c',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ascendBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 1.18, 8.2, 20, 1, true), ascendBeamMat);
    ascendBeam.position.set(0, 2.67, -0.06);
    scene.add(ascendBeam);

    const ascendBeamOuterMat = new THREE.MeshBasicMaterial({
      color: '#7be8c2',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ascendBeamOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.86, 8.2, 20, 1, true), ascendBeamOuterMat);
    ascendBeamOuter.position.set(0, 2.67, -0.08);
    scene.add(ascendBeamOuter);

    // 5b. 第三阶混沌终雷对波：天威紫金雷柱 vs 剑意青金光柱 + 碰撞能量核心
    const clashGroup = new THREE.Group();
    clashGroup.visible = false;
    const chaosBeamMat = new THREE.MeshBasicMaterial({
      color: '#a864ff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const chaosBeamCoreMat = new THREE.MeshBasicMaterial({
      color: '#fff4d6',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const chaosBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.0, 14, 1, true), chaosBeamMat);
    const chaosBeamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.0, 12, 1, true), chaosBeamCoreMat);
    clashGroup.add(chaosBeam);
    clashGroup.add(chaosBeamCore);

    const swordBeamMat = new THREE.MeshBasicMaterial({
      color: '#66e4bd',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const swordBeamCoreMat = new THREE.MeshBasicMaterial({
      color: '#ffea98',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const swordBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.0, 14, 1, true), swordBeamMat);
    const swordBeamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.20, 1.0, 12, 1, true), swordBeamCoreMat);
    clashGroup.add(swordBeam);
    clashGroup.add(swordBeamCore);

    const clashOrbMat = new THREE.MeshBasicMaterial({
      color: '#fff9e0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const clashOrb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), clashOrbMat);
    clashGroup.add(clashOrb);

    const clashHaloMat = new THREE.MeshBasicMaterial({
      color: '#ffd25a',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const clashHalo = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 8, 28), clashHaloMat);
    clashHalo.rotation.x = Math.PI * 0.5;
    clashGroup.add(clashHalo);
    scene.add(clashGroup);

    // 6. 玩家本命 3D 飞剑挂载容器（稳悬于升仙台太极印正上方）
    const swordHolder = new THREE.Group();
    swordHolder.position.set(0, 0.08, 0);
    scene.add(swordHolder);

    // 7. 空中灵气/劫雷微粒
    const moteCnt = 56;
    const motePos = new Float32Array(moteCnt * 3);
    const moteSeeds = [];
    for (let i = 0; i < moteCnt; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 8.2;
      motePos[i * 3 + 1] = -1.8 + Math.random() * 6.0;
      motePos[i * 3 + 2] = -3.4 + Math.random() * 5.2;
      moteSeeds.push({ sp: 0.012 + Math.random() * 0.024, ph: Math.random() * Math.PI * 2 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#b89aff',
      size: 0.09,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    // 共享轻量粒子/震波几何体（模块级单例，零重复分配）
    const sharedSparkGeo = getSharedTribSparkGeo();
    const sharedRingGeo = getSharedTribRingGeo();

    return {
      canvas: canvasEl,
      renderer,
      scene,
      camera,
      width: 0,
      height: 0,
      sizeTick: 0,
      rafId: 0,
      running: false,
      t: 0,
      lastMs: 0,
      flash: 0,
      shake: 0,
      shieldFlash: 0,
      pillarFlash: 0,
      terraceFlash: 0,
      intensity: 0,
      strikeCount: 0,
      swordRecoil: 0,
      swordHitFlash: 0,
      parryGlow: 0,
      parryPerfect: false,
      clashActive: 0,
      clashRatio: 0.46,
      clashBoltCd: 0,
      state: 'active', // 'active' | 'success' | 'fail'
      ascendLerp: 0,
      failLerp: 0,
      swordSig: '',
      swordMesh: null,
      skyMat,
      vortexLayers,
      cloudPuffs,
      terraceGroup,
      pillars,
      arrayMat,
      arrayMesh,
      sealRimMat,
      sealRimMesh,
      shieldMat,
      shieldMesh,
      ascendBeamMat,
      ascendBeam,
      ascendBeamOuterMat,
      ascendBeamOuter,
      clashGroup,
      chaosBeam,
      chaosBeamCore,
      chaosBeamMat,
      chaosBeamCoreMat,
      swordBeam,
      swordBeamCore,
      swordBeamMat,
      swordBeamCoreMat,
      clashOrb,
      clashOrbMat,
      clashHalo,
      clashHaloMat,
      swordHolder,
      motePoints,
      motePos,
      moteSeeds,
      sharedSparkGeo,
      sharedRingGeo,
      bolts: [],
      sparks: [],
      rings: [],
      lotusBursts: [],
      smokePuffs: [],
    };
  }

  function resetTribSceneState(ctx) {
    if (!ctx) return;
    ctx.state = 'active';
    ctx.ascendLerp = 0;
    ctx.failLerp = 0;
    ctx.flash = 0;
    ctx.shake = 0;
    ctx.shieldFlash = 0.45;
    ctx.pillarFlash = 0.35;
    ctx.terraceFlash = 0;
    ctx.intensity = 0.15;
    ctx.strikeCount = 0;
    ctx.swordRecoil = 0;
    ctx.swordHitFlash = 0;
    ctx.parryGlow = 0;
    ctx.parryPerfect = false;
    ctx.clashActive = 0;
    ctx.clashRatio = 0.46;
    ctx.clashBoltCd = 0;
    if (ctx.clashGroup) ctx.clashGroup.visible = false;
    ctx.shieldMat.color.copy(_cShieldNorm);
    ctx.swordHolder.position.set(0, 0.08, 0);
    ctx.swordHolder.rotation.set(0, 0, 0);
    setGroupHitFlash(ctx.terraceGroup, 0);
    ctx.skyMat.uniforms.uFlash.value = 0;
    ctx.skyMat.uniforms.uAscend.value = 0;
    ctx.skyMat.uniforms.uFail.value = 0;
    ctx.skyMat.uniforms.uIntensity.value = 0.15;
    ctx.ascendBeamMat.opacity = 0;
    ctx.ascendBeamOuterMat.opacity = 0;
    for (let i = 0; i < ctx.vortexLayers.length; i++) {
      const vl = ctx.vortexLayers[i];
      vl.mesh.position.set(0, vl.baseY, vl.baseZ);
      vl.mesh.scale.setScalar(1.0);
      vl.mat.uniforms.uFlash.value = 0;
      vl.mat.uniforms.uAscend.value = 0;
      vl.mat.uniforms.uFail.value = 0;
    }
    for (let i = 0; i < ctx.cloudPuffs.length; i++) {
      const cp = ctx.cloudPuffs[i];
      cp.mesh.position.x = cp.baseX;
      cp.mesh.position.y = cp.baseY;
      cp.mat.opacity = 0.84;
      cp.mat.color.copy(_cCloudNorm);
    }
  }

  function setTribulationSword(ctx, opts = {}) {
    const shape = String(opts.swordShape || 'classic');
    const pal = opts.palette || {};
    const sig = `${shape}|${pal.blade || ''}|${pal.edge || ''}|${pal.guard || ''}|${pal.vfx || ''}`;
    if (ctx.swordMesh && ctx.swordSig === sig) return;
    ctx.swordSig = sig;
    if (ctx.swordMesh) {
      ctx.swordHolder.remove(ctx.swordMesh);
      disposeObject3D(ctx.swordMesh);
      ctx.swordMesh = null;
    }
    const sw = buildCeremonySword(shape, pal);
    sw.scale.setScalar(1.06);
    sw.rotation.set(0.10, 0.22, -0.05);
    ctx.swordHolder.add(sw);
    ctx.swordMesh = sw;
  }

  function addBoltPolylineSegments(group, pts, count, radius, segGeo, coreMat, glowMat) {
    for (let i = 0; i < count; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      _v1.subVectors(b, a);
      const len = Math.max(0.04, _v1.length());
      const taper = 1.0 - (i / (count + 1)) * 0.42;
      const rBot = radius * taper * 0.86;

      _v2.addVectors(a, b).multiplyScalar(0.5);
      _v1.normalize();
      _q1.setFromUnitVectors(_vUp, _v1);

      const cMesh = new THREE.Mesh(segGeo, coreMat);
      cMesh.position.copy(_v2);
      cMesh.quaternion.copy(_q1);
      cMesh.scale.set(rBot * 0.48, len + 0.04, rBot * 0.48);
      group.add(cMesh);

      const gMesh = new THREE.Mesh(segGeo, glowMat);
      gMesh.position.copy(_v2);
      gMesh.quaternion.copy(_q1);
      gMesh.scale.set(rBot * 1.42, len + 0.05, rBot * 1.42);
      group.add(gMesh);
    }
  }

  /* 构建 3D 多段锯齿分叉体积天雷（共享单位圆柱几何体按段缩放，零 Geometry 分配/销毁） */
  function build3DLightningBolt(startVec, endVec, radius = 0.085, coreColor = '#fffaf0', glowColor = '#b47cff', segments = 11, forkCount = 2) {
    const group = new THREE.Group();
    const segs = Math.min(segments, _boltPts.length - 1);
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const p = _boltPts[i];
      p.lerpVectors(startVec, endVec, f);
      if (i > 0 && i < segs) {
        const jag = Math.sin(f * Math.PI) * 0.68;
        p.x += (Math.random() - 0.5) * jag * 1.55;
        p.z += (Math.random() - 0.5) * jag * 0.95;
      }
    }

    const segGeo = getSharedBoltSegGeo();
    const coreMat = new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.98, depthWrite: false });
    const glowMat = new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.56, depthWrite: false });

    addBoltPolylineSegments(group, _boltPts, segs, radius, segGeo, coreMat, glowMat);

    // 锯齿分叉支雷（自雷柱中段劈散而出，增强九重天雷撕裂感）
    const forks = Math.max(0, Math.min(4, forkCount));
    for (let fIdx = 0; fIdx < forks; fIdx++) {
      const anchorIdx = Math.max(2, Math.min(segs - 2, Math.floor((0.24 + (fIdx / Math.max(1, forks)) * 0.48) * segs)));
      const anchor = _boltPts[anchorIdx];
      const side = (fIdx % 2 === 0 ? 1 : -1) * (0.95 + Math.random() * 0.95);
      const forkSegs = 5;
      _v4.set(
        anchor.x + side * (1.05 + Math.random() * 0.75),
        Math.max(-1.42, anchor.y - (1.15 + Math.random() * 1.25)),
        anchor.z + (Math.random() - 0.5) * 1.4
      );
      for (let j = 0; j <= forkSegs; j++) {
        const t = j / forkSegs;
        const fp = _forkPts[j];
        fp.lerpVectors(anchor, _v4, t);
        if (j > 0 && j < forkSegs) {
          const fj = Math.sin(t * Math.PI) * 0.38;
          fp.x += (Math.random() - 0.5) * fj * 1.4;
          fp.z += (Math.random() - 0.5) * fj;
        }
      }
      addBoltPolylineSegments(group, _forkPts, forkSegs, radius * 0.52, segGeo, coreMat, glowMat);
    }

    return { group, coreMat, glowMat, life: 1.0, decay: 0.055 };
  }

  function spawnTribRing(ctx, y, maxScale, color) {
    const mat = acquireRingMat(color || '#e8c460', 0.92);
    const mesh = new THREE.Mesh(ctx.sharedRingGeo, mat);
    mesh.position.set(0, y, 0);
    mesh.scale.setScalar(0.30);
    ctx.scene.add(mesh);
    ctx.rings.push({ mesh, mat, maxScale, life: 1.0 });
  }

  function spawnTribSparks(ctx, count, colors, originY = 0.0, upwardBias = 0.08, originX = 0.0, originZ = 0.0, spread = 0.45) {
    for (let i = 0; i < count; i++) {
      const mat = getSharedSparkMat(colors[i % colors.length]);
      const baseScale = 0.62 + Math.random() * 0.9;
      const mesh = new THREE.Mesh(ctx.sharedSparkGeo, mat);
      mesh.position.set(
        originX + (Math.random() - 0.5) * spread,
        originY + (Math.random() - 0.5) * spread,
        originZ + (Math.random() - 0.5) * spread
      );
      mesh.scale.setScalar(baseScale);
      ctx.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.055 + Math.random() * 0.125;
      ctx.sparks.push({
        mesh,
        baseScale,
        vx: Math.cos(a) * sp,
        vy: upwardBias + Math.random() * 0.12,
        vz: Math.sin(a) * sp,
        g: upwardBias > 0.11 ? -0.0012 : -0.0046,
        life: 1.0,
        spin: 0.15,
      });
    }
  }

  /* 渡劫失败专属：墨煞浓烟翻涌散逸 */
  function spawnFailInkSmoke(ctx, count = 12) {
    const geo = getSharedSmokePuffGeo();
    for (let i = 0; i < count; i++) {
      const isUpper = i < Math.floor(count * 0.5);
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? '#2b1316' : '#141318',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const rad = isUpper ? (0.4 + Math.random() * 2.2) : (0.3 + Math.random() * 1.9);
      mesh.position.set(
        Math.cos(ang) * rad,
        isUpper ? (2.6 + Math.random() * 1.2) : (-1.1 + Math.random() * 1.0),
        Math.sin(ang) * rad * 0.75
      );
      const baseSc = 0.75 + Math.random() * 0.85;
      mesh.scale.set(baseSc * 1.25, baseSc * 0.72, baseSc);
      ctx.scene.add(mesh);
      ctx.smokePuffs.push({
        mesh,
        mat,
        vx: Math.cos(ang) * (0.014 + Math.random() * 0.018),
        vy: isUpper ? (-0.012 - Math.random() * 0.012) : (0.018 + Math.random() * 0.016),
        vz: Math.sin(ang) * (0.012 + Math.random() * 0.014),
        baseSc,
        life: 1.0,
        decay: 0.009 + Math.random() * 0.006,
      });
    }
  }

  /* 渡劫成功专属：绽放 3D 金莲光轮 */
  function spawnAscensionLotus(ctx) {
    const group = new THREE.Group();
    group.position.set(0, -1.05, 0);
    const petalCount = 8;
    const { petalGeo, ringGeo } = getSharedLotusGeos();
    const petalMat = new THREE.MeshBasicMaterial({
      color: '#ffe082',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < petalCount; i++) {
      const ang = (Math.PI * 2 * i) / petalCount;
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.position.set(Math.cos(ang) * 0.62, 0, Math.sin(ang) * 0.62);
      p.rotation.z = -Math.cos(ang) * 1.05;
      p.rotation.x = Math.sin(ang) * 1.05;
      group.add(p);
    }
    const sunRingMat = new THREE.MeshBasicMaterial({ color: '#9cf2d2', transparent: true, opacity: 0.9, depthWrite: false });
    const sunRing = new THREE.Mesh(ringGeo, sunRingMat);
    sunRing.rotation.x = Math.PI * 0.5;
    group.add(sunRing);
    ctx.scene.add(group);
    ctx.lotusBursts.push({ group, mats: [petalMat, sunRingMat], life: 1.0 });
  }

  function loopTribulation() {
    if (!trib) return;
    trib.rafId = 0;
    if (!trib.running || document.hidden) {
      trib.lastMs = 0;
      return;
    }
    trib.rafId = requestAnimationFrame(loopTribulation);
    if (!trib.canvas || trib.canvas.offsetParent === null) {
      trib.lastMs = 0;
      return;
    }
    if (trib.width <= 1 || trib.height <= 1 || (++trib.sizeTick % 30 === 0)) {
      syncCanvasSize(trib);
    }

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (!trib.lastMs) trib.lastMs = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - trib.lastMs) / 1000));
    trib.lastMs = now;
    const dtNorm = dt * 60.0;

    trib.t += dt;
    trib.flash = Math.max(0, trib.flash - 0.045 * dtNorm);
    trib.shieldFlash = Math.max(0, trib.shieldFlash - 0.032 * dtNorm);
    trib.pillarFlash = Math.max(0, trib.pillarFlash - 0.036 * dtNorm);
    trib.terraceFlash = Math.max(0, trib.terraceFlash - 0.048 * dtNorm);
    trib.swordRecoil = Math.max(0, trib.swordRecoil - 0.06 * dtNorm);
    trib.swordHitFlash = Math.max(0, trib.swordHitFlash - 0.055 * dtNorm);
    trib.parryGlow = Math.max(0, trib.parryGlow - 0.036 * dtNorm);
    trib.clashActive = Math.max(0, trib.clashActive - 0.022 * dtNorm);
    trib.clashBoltCd = Math.max(0, trib.clashBoltCd - dt);

    const targetAsc = trib.state === 'success' ? 1.0 : 0.0;
    const targetFail = trib.state === 'fail' ? 1.0 : 0.0;
    trib.ascendLerp += (targetAsc - trib.ascendLerp) * (1 - Math.pow(1 - 0.042, dtNorm));
    trib.failLerp += (targetFail - trib.failLerp) * (1 - Math.pow(1 - 0.055, dtNorm));

    // 1. 更新黑云压境天幕与三层旋转黑云涡环
    trib.skyMat.uniforms.uTime.value = trib.t;
    trib.skyMat.uniforms.uFlash.value = trib.flash;
    trib.skyMat.uniforms.uAscend.value = trib.ascendLerp;
    trib.skyMat.uniforms.uFail.value = trib.failLerp;
    trib.skyMat.uniforms.uIntensity.value = trib.intensity;

    for (let i = 0; i < trib.vortexLayers.length; i++) {
      const vl = trib.vortexLayers[i];
      vl.mat.uniforms.uTime.value = trib.t;
      vl.mat.uniforms.uFlash.value = trib.flash;
      vl.mat.uniforms.uAscend.value = trib.ascendLerp;
      vl.mat.uniforms.uFail.value = trib.failLerp;
      vl.mesh.rotation.z = trib.t * vl.spin * (1.0 + trib.intensity * 0.55);
      // 飞升时黑云涡环缓缓抬升并向四周扩散；失败时压低沉霾
      vl.mesh.position.y = vl.baseY + trib.ascendLerp * (1.35 + vl.layer * 0.35) - trib.failLerp * 0.38;
      const vScale = 1.0 + trib.ascendLerp * (0.42 + vl.layer * 0.12) + trib.flash * 0.05;
      vl.mesh.scale.setScalar(vScale);
    }

    for (let idx = 0; idx < trib.cloudPuffs.length; idx++) {
      const cp = trib.cloudPuffs[idx];
      const drift = Math.sin(trib.t * 0.65 + idx * 1.4) * 0.18;
      const partOffset = cp.dir * trib.ascendLerp * 4.8;
      cp.mesh.position.x = cp.baseX + drift + partOffset;
      cp.mesh.position.y = cp.baseY + trib.ascendLerp * 1.45 - trib.failLerp * 0.42;
      cp.mat.opacity = Math.max(0, (0.84 - trib.ascendLerp * 0.72 + trib.failLerp * 0.10) * (1.0 - trib.flash * 0.18));
      if (trib.ascendLerp > 0.25) {
        cp.mat.color.copy(_cCloudNorm).lerp(_cCloudDawn, trib.ascendLerp);
      } else if (trib.flash > 0.08) {
        cp.mat.color.copy(_cFlashBase).lerp(_cFlashHi, trib.flash * 0.62);
      } else {
        cp.mat.color.copy(trib.failLerp > 0.2 ? _cCloudFail : _cCloudNorm);
      }
    }

    // 2. 升仙台白玉闪光、四角镇雷石柱灵珠与台面太极八卦升仙印
    setGroupHitFlash(trib.terraceGroup, Math.min(0.85, trib.terraceFlash * 0.52 + trib.ascendLerp * 0.14));

    for (let i = 0; i < trib.pillars.length; i++) {
      const pl = trib.pillars[i];
      const breathe = 0.5 + 0.5 * Math.sin(trib.t * 3.4 + pl.phase);
      const failDim = 1.0 - trib.failLerp * 0.78;
      const failFlicker = trib.failLerp > 0.1 ? (0.7 + 0.3 * Math.sin(trib.t * 19.0 + pl.phase * 3.0)) : 1.0;

      pl.finialMesh.rotation.y = trib.t * (1.4 + trib.pillarFlash * 2.5 + trib.ascendLerp * 1.8) + pl.phase;
      pl.finialMesh.position.y = 2.53 + Math.sin(trib.t * 2.8 + pl.phase) * 0.045 * failDim;
      pl.wardRingMesh.rotation.z = trib.t * (i % 2 === 0 ? 1.8 : -1.8) + pl.phase;
      pl.wardRingMesh.rotation.x = Math.PI * 0.5 + Math.sin(trib.t * 1.9 + pl.phase) * 0.24;

      const fScale = (0.95 + breathe * 0.12 + trib.pillarFlash * 0.45 + trib.ascendLerp * 0.24) * (1.0 - trib.failLerp * 0.32);
      pl.finialMesh.scale.setScalar(fScale);

      const hScale = (0.92 + breathe * 0.18 + trib.pillarFlash * 1.05 + trib.ascendLerp * 0.48) * (1.0 - trib.failLerp * 0.55);
      pl.haloMesh.scale.setScalar(hScale);

      if (trib.failLerp > 0.15) {
        pl.finialMat.color.copy(_cFinialNorm).lerp(_cFinialFail, trib.failLerp);
        pl.haloMat.color.copy(_cFinialGold).lerp(_cFinialFail, trib.failLerp);
      } else {
        _cTmp.copy(_cFinialNorm).lerp(_cFinialGold, Math.min(1, 0.35 + trib.ascendLerp * 0.55 + breathe * 0.2));
        if (trib.pillarFlash > 0.05) {
          _cTmp.lerp(_cFinialFlash, Math.min(1, trib.pillarFlash * 0.85));
        }
        pl.finialMat.color.copy(_cTmp);
        pl.haloMat.color.copy(_cFinialGold).lerp(_cFinialFlash, Math.min(1, trib.pillarFlash * 0.72));
      }
      pl.finialMat.opacity = Math.max(0.28, (0.95 * failDim) * failFlicker);
      pl.haloMat.opacity = Math.max(0.04, (0.28 + breathe * 0.12 + trib.pillarFlash * 0.58 + trib.ascendLerp * 0.28) * failDim * failFlicker);
      pl.wardRingMat.opacity = Math.max(0.08, (0.58 + trib.pillarFlash * 0.38 + trib.ascendLerp * 0.24) * failDim);
    }

    trib.arrayMat.uniforms.uTime.value = trib.t;
    trib.arrayMat.uniforms.uPulse.value = trib.shieldFlash + trib.ascendLerp * 0.85;
    trib.arrayMat.uniforms.uAscend.value = trib.ascendLerp;
    trib.arrayMat.uniforms.uFail.value = trib.failLerp;
    trib.arrayMat.uniforms.uIntensity.value = trib.intensity;
    trib.arrayMat.uniforms.uOpacity.value = Math.max(0.24, 0.94 - trib.failLerp * 0.58);

    trib.sealRimMat.color.copy(_cSealRimNorm);
    if (trib.ascendLerp > 0.05) trib.sealRimMat.color.lerp(_cSealRimDawn, trib.ascendLerp * 0.82);
    if (trib.failLerp > 0.05) trib.sealRimMat.color.lerp(_cSealRimFail, trib.failLerp * 0.85);
    trib.sealRimMat.opacity = Math.max(0.14, (0.52 + trib.shieldFlash * 0.45 + trib.ascendLerp * 0.32) * (1.0 - trib.failLerp * 0.68));

    trib.shieldMat.color.copy(_cShieldNorm);
    if (trib.parryGlow > 0.02) {
      trib.shieldMat.color.lerp(trib.parryPerfect ? _cShieldPerfect : _cShieldGood, Math.min(1, trib.parryGlow * 0.85));
    }
    trib.shieldMat.opacity = Math.max(
      0,
      (0.09 + trib.shieldFlash * 0.44 + trib.parryGlow * 0.28 + trib.ascendLerp * 0.14) * (1.0 - trib.failLerp)
    );
    const shScale = 1.0 + trib.shieldFlash * 0.15 + trib.parryGlow * 0.14 + Math.sin(trib.t * 3.6) * 0.025;
    trib.shieldMesh.scale.setScalar(shScale);

    // 第三阶混沌终雷对波光柱实时更新
    if (trib.clashGroup) {
      const ca = trib.clashActive * (1.0 - trib.ascendLerp) * (1.0 - trib.failLerp);
      if (ca > 0.015) {
        trib.clashGroup.visible = true;
        const r = Math.max(0.04, Math.min(0.96, trib.clashRatio));
        const topY = 4.35;
        const botY = -1.40;
        const clashY = botY + 0.55 + r * (topY - botY - 1.10);
        const chaosH = Math.max(0.25, topY - clashY);
        const swordH = Math.max(0.25, clashY - botY);
        const pulse = 0.88 + 0.16 * Math.sin(trib.t * 28.0);

        trib.chaosBeam.position.set(0, clashY + chaosH * 0.5, 0);
        trib.chaosBeam.scale.set(pulse * (1.15 - r * 0.25), chaosH, pulse * (1.15 - r * 0.25));
        trib.chaosBeamCore.position.set(0, clashY + chaosH * 0.5, 0);
        trib.chaosBeamCore.scale.set(pulse, chaosH, pulse);
        trib.chaosBeamMat.opacity = ca * 0.58;
        trib.chaosBeamCoreMat.opacity = ca * 0.88;

        trib.swordBeam.position.set(0, botY + swordH * 0.5, 0);
        trib.swordBeam.scale.set(pulse * (0.90 + r * 0.35), swordH, pulse * (0.90 + r * 0.35));
        trib.swordBeamCore.position.set(0, botY + swordH * 0.5, 0);
        trib.swordBeamCore.scale.set(pulse, swordH, pulse);
        trib.swordBeamMat.opacity = ca * 0.62;
        trib.swordBeamCoreMat.opacity = ca * 0.90;

        trib.clashOrb.position.set(0, clashY, 0.05);
        const orbSc = (0.78 + 0.28 * Math.sin(trib.t * 34.0)) * (0.85 + ca * 0.35);
        trib.clashOrb.scale.setScalar(orbSc);
        trib.clashOrbMat.opacity = ca * 0.94;

        trib.clashHalo.position.set(0, clashY, 0.05);
        trib.clashHalo.rotation.z = trib.t * 5.2;
        trib.clashHalo.rotation.x = Math.PI * 0.5 + Math.sin(trib.t * 6.5) * 0.28;
        trib.clashHalo.scale.setScalar(0.85 + 0.32 * Math.cos(trib.t * 22.0));
        trib.clashHaloMat.opacity = ca * 0.82;
      } else {
        trib.clashGroup.visible = false;
      }
    }

    // 飞升双层金玉接引光柱（自升仙台直贯破云天门）
    const beamBreath = 0.36 + 0.09 * Math.sin(trib.t * 4.4);
    trib.ascendBeamMat.opacity = trib.ascendLerp * beamBreath;
    trib.ascendBeam.scale.set(0.85 + trib.ascendLerp * 0.45, 1.0, 0.85 + trib.ascendLerp * 0.45);
    trib.ascendBeamOuterMat.opacity = trib.ascendLerp * (0.22 + 0.06 * Math.cos(trib.t * 3.6));
    trib.ascendBeamOuter.scale.set(0.90 + trib.ascendLerp * 0.55, 1.0, 0.90 + trib.ascendLerp * 0.55);

    // 3. 玩家 3D 本命飞剑姿态（抗雷稳悬 / 成功凌云飞升 / 失败受挫倾跌）
    if (trib.swordMesh) {
      const recoilDip = Math.sin(trib.swordRecoil * Math.PI) * 0.24;
      if (trib.state === 'success') {
        trib.swordHolder.position.y = 0.08 + trib.ascendLerp * 2.15 + Math.sin(trib.t * 3.0) * 0.10;
        trib.swordHolder.rotation.y = trib.t * 1.95;
        trib.swordHolder.rotation.z = Math.sin(trib.t * 2.2) * 0.05;
        trib.swordHolder.rotation.x = 0.04;
      } else if (trib.state === 'fail') {
        trib.swordHolder.position.y = 0.08 - trib.failLerp * 0.62;
        trib.swordHolder.rotation.z = -trib.failLerp * 0.88 + Math.sin(trib.t * 8.0) * 0.05 * (1.0 - trib.failLerp * 0.5);
        trib.swordHolder.rotation.x = trib.failLerp * 0.44;
      } else {
        trib.swordHolder.position.y = 0.08 + Math.sin(trib.t * 2.8) * 0.11 - recoilDip;
        trib.swordHolder.rotation.y = Math.sin(trib.t * 1.1) * 0.35;
        trib.swordHolder.rotation.z = -0.05 + Math.sin(trib.t * 18.0) * trib.swordRecoil * 0.22;
        trib.swordHolder.rotation.x = 0.08 + recoilDip * 0.32;
      }
      setGroupHitFlash(trib.swordMesh, Math.min(1.0, trib.swordHitFlash + trib.ascendLerp * 0.28));
      setGroupTime(trib.swordMesh, trib.t);
      const anims = trib.swordMesh.userData.animated;
      if (anims) {
        for (let i = 0; i < anims.length; i++) anims[i](trib.t);
      }
    }

    // 4. 3D 多分叉体积天雷衰减与释放
    for (let i = trib.bolts.length - 1; i >= 0; i--) {
      const b = trib.bolts[i];
      b.life -= b.decay * dtNorm;
      const flicker = b.life > 0.35 ? (0.72 + 0.28 * Math.sin(trib.t * 95.0 + i * 7.0)) : 1.0;
      b.coreMat.opacity = Math.max(0, b.life * flicker);
      b.glowMat.opacity = Math.max(0, b.life * 0.60 * flicker);
      if (b.life <= 0) {
        trib.scene.remove(b.group);
        disposeObject3D(b.group);
        trib.bolts.splice(i, 1);
      }
    }

    // 5. 扩散电环与火花（归还材质池，零销毁）
    for (let i = trib.rings.length - 1; i >= 0; i--) {
      const r = trib.rings[i];
      r.life -= 0.038 * dtNorm;
      r.mesh.scale.setScalar(0.32 + (1.0 - r.life) * r.maxScale);
      r.mat.opacity = Math.max(0, r.life * 0.88);
      if (r.life <= 0) {
        trib.scene.remove(r.mesh);
        releaseRingMat(r.mat);
        trib.rings.splice(i, 1);
      }
    }
    for (let i = trib.sparks.length - 1; i >= 0; i--) {
      const s = trib.sparks[i];
      s.mesh.position.x += s.vx * dtNorm;
      s.mesh.position.y += s.vy * dtNorm;
      s.mesh.position.z += s.vz * dtNorm;
      s.vy += s.g * dtNorm;
      s.mesh.rotation.x += s.spin * dtNorm;
      s.mesh.rotation.y += s.spin * dtNorm;
      s.life -= 0.03 * dtNorm;
      if (s.life <= 0) {
        trib.scene.remove(s.mesh);
        trib.sparks.splice(i, 1);
      } else {
        s.mesh.scale.setScalar(s.baseScale * s.life);
      }
    }

    // 6. 失败墨煞浓烟翻涌更新与释放
    for (let i = trib.smokePuffs.length - 1; i >= 0; i--) {
      const sp = trib.smokePuffs[i];
      sp.life -= sp.decay * dtNorm;
      sp.mesh.position.x += sp.vx * dtNorm;
      sp.mesh.position.y += sp.vy * dtNorm;
      sp.mesh.position.z += sp.vz * dtNorm;
      sp.mesh.rotation.y += 0.012 * dtNorm;
      const expand = sp.baseSc * (1.0 + (1.0 - sp.life) * 1.15);
      sp.mesh.scale.set(expand * 1.25, expand * 0.72, expand);
      sp.mat.opacity = Math.max(0, sp.life * 0.72);
      if (sp.life <= 0) {
        trib.scene.remove(sp.mesh);
        sp.mat.dispose();
        trib.smokePuffs.splice(i, 1);
      }
    }

    // 7. 飞升金莲展开动画
    for (let i = trib.lotusBursts.length - 1; i >= 0; i--) {
      const lb = trib.lotusBursts[i];
      lb.life -= 0.012 * dtNorm;
      lb.group.rotation.y += 0.025 * dtNorm;
      lb.group.position.y += 0.016 * dtNorm;
      const sc = 0.65 + (1.0 - lb.life) * 2.25;
      lb.group.scale.setScalar(sc);
      const op = Math.max(0, lb.life * 0.88);
      for (let j = 0; j < lb.mats.length; j++) {
        lb.mats[j].opacity = op;
      }
      if (lb.life <= 0) {
        trib.scene.remove(lb.group);
        disposeObject3D(lb.group);
        trib.lotusBursts.splice(i, 1);
      }
    }

    // 8. 漂浮劫雷/飞升灵气微粒
    const mp = trib.motePos;
    const isAsc = trib.state === 'success';
    trib.motePoints.material.color.copy(isAsc ? _cMoteAsc : trib.state === 'fail' ? _cMoteFail : _cMoteNorm);
    for (let i = 0; i < trib.moteSeeds.length; i++) {
      const sd = trib.moteSeeds[i];
      mp[i * 3 + 1] += (isAsc ? (sd.sp * 2.8) : (sd.sp * 0.85)) * dtNorm;
      mp[i * 3] += Math.sin(trib.t * 1.8 + sd.ph) * 0.008 * dtNorm;
      if (mp[i * 3 + 1] > 4.4) mp[i * 3 + 1] = -1.8;
    }
    trib.motePoints.geometry.attributes.position.needsUpdate = true;

    // 9. 摄像机呼吸 + 天雷震屏（兼顾八角升仙台、四根石柱、悬空飞剑与压顶黑云）
    let sx = 0, sy = 0;
    if (trib.shake > 0.005) {
      sx = (Math.random() - 0.5) * trib.shake;
      sy = (Math.random() - 0.5) * trib.shake;
      trib.shake *= Math.pow(0.82, dtNorm);
    }
    trib.camera.position.x = Math.sin(trib.t * 0.38) * 0.30 + sx;
    trib.camera.position.y = 1.56 + trib.ascendLerp * 0.62 + sy;
    trib.camera.position.z = 9.35 - trib.ascendLerp * 0.55;
    trib.camera.lookAt(0, 0.25 + trib.ascendLerp * 0.92, 0);

    trib.renderer.render(trib.scene, trib.camera);
  }

  function startTribulation(canvasEl, opts = {}) {
    if (!canvasEl || !THREE) return false;
    try {
      if (trib && trib.canvas === canvasEl) {
        stopTribulation();
        clearTribTransients(trib);
      } else {
        if (trib) {
          stopTribulation();
          clearTribTransients(trib);
          disposeObject3D(trib.scene);
          if (trib.renderer && typeof trib.renderer.dispose === 'function') trib.renderer.dispose();
          trib = null;
        }
        trib = initTribulationScene(canvasEl);
        if (!trib) return false;
      }
      resetTribSceneState(trib);
      setTribulationSword(trib, opts);
      syncCanvasSize(trib);
      trib.lastMs = 0;
      trib.running = true;
      loopTribulation();
      return true;
    } catch (err) {
      console.warn('[WebGLCeremonies] startTribulation failed:', err);
      return false;
    }
  }

  function strikeTribulation(stepIdx = 0, totalSteps = 3, isFinal = false) {
    if (!trib || !trib.running) return;
    const finalBolt = Boolean(isFinal) || (totalSteps > 0 && stepIdx >= totalSteps - 1);
    const prog = totalSteps > 1 ? Math.min(1, Math.max(0, stepIdx / (totalSteps - 1))) : 1;
    trib.intensity = Math.max(trib.intensity, 0.32 + prog * 0.68);
    trib.strikeCount += 1;

    const boltCount = finalBolt ? 3 : 2;
    const startVec = _v3;
    const endVec = _vEnd;

    // 1. 主天雷与侧翼分叉劫雷：自翻涌黑云涡眼直劈飞剑与升仙台
    for (let i = 0; i < boltCount; i++) {
      const spreadX = i === 0
        ? (Math.random() - 0.5) * 0.45
        : (i === 1 ? -1.65 : 1.65) + (Math.random() - 0.5) * 0.65;
      startVec.set(spreadX, 4.35, -0.45 + (Math.random() - 0.5) * 0.55);
      // 主雷直贯剑身乃至升仙台心；末道九重天雷直落八角台面太极印
      const hitY = (i === 0 && finalBolt) ? -1.36 : (i === 0 ? -0.12 : 0.24 + (Math.random() - 0.5) * 0.45);
      endVec.set((Math.random() - 0.5) * 0.24, hitY, (Math.random() - 0.5) * 0.22);
      const rad = (finalBolt && i === 0) ? 0.145 : (i === 0 ? 0.102 : 0.068);
      const glowCol = finalBolt ? (i === 0 ? '#ffd25a' : '#c084ff') : (i === 0 ? '#c48cff' : '#f2c85b');
      const forks = (i === 0) ? (finalBolt ? 3 : 2) : 1;
      const bolt = build3DLightningBolt(startVec, endVec, rad, '#fffdf5', glowCol, finalBolt ? 14 : 11, forks);
      bolt.decay = finalBolt ? 0.036 : 0.050;
      trib.scene.add(bolt.group);
      trib.bolts.push(bolt);
    }

    // 2. 引雷镇柱支弧：自黑云劈向四角镇雷石柱灵珠（末道天雷双柱齐引！）
    if (trib.pillars && trib.pillars.length) {
      const wardArcCount = finalBolt ? 2 : 1;
      for (let k = 0; k < wardArcCount; k++) {
        const pl = trib.pillars[(trib.strikeCount + k * 2) % trib.pillars.length];
        startVec.set(pl.worldTopX * 0.72 + (Math.random() - 0.5) * 0.6, 4.1, pl.worldTopZ * 0.72 - 0.35);
        endVec.set(pl.worldTopX, pl.worldTopY, pl.worldTopZ);
        const arcBolt = build3DLightningBolt(startVec, endVec, 0.052, '#fffdf5', '#76e8c4', 8, 1);
        arcBolt.decay = 0.062;
        trib.scene.add(arcBolt.group);
        trib.bolts.push(arcBolt);
      }
    }

    // 3. 照亮黑云穹顶、八角升仙台与四根镇雷石柱灵珠
    trib.flash = finalBolt ? 1.0 : 0.84;
    trib.pillarFlash = finalBolt ? 1.25 : 1.0;
    trib.terraceFlash = finalBolt ? 0.90 : 0.65;
    trib.shake = Math.max(trib.shake, finalBolt ? 0.54 : 0.36);
    trib.shieldFlash = 1.05;
    trib.swordRecoil = 1.0;
    trib.swordHitFlash = 1.0;

    // 4. 升仙台面横扫扩散震波环 + 剑身受击光环
    spawnTribRing(trib, -1.40, finalBolt ? 5.2 : 4.2, finalBolt ? '#ffd45e' : '#c48cff');
    spawnTribRing(trib, -1.39, finalBolt ? 3.8 : 3.0, '#7de8c2');
    spawnTribRing(trib, 0.22, finalBolt ? 2.8 : 2.1, '#fff2c2');

    // 5. 剑心电弧火星 + 四角镇雷石柱玉鼎迸发灵火
    spawnTribSparks(
      trib,
      finalBolt ? 26 : 16,
      ['#fff6cc', '#ffd25a', '#c48cff', '#7de8c2'],
      0.15,
      0.08
    );
    if (trib.pillars && trib.pillars.length) {
      const perPillar = finalBolt ? 5 : 3;
      for (let i = 0; i < trib.pillars.length; i++) {
        const pl = trib.pillars[i];
        spawnTribSparks(
          trib,
          perPillar,
          ['#fff7d2', '#7de8c2', '#ffd25a'],
          pl.worldTopY,
          0.075,
          pl.worldTopX,
          pl.worldTopZ,
          0.22
        );
      }
    }
  }

  function pulseTribulationParry(perfect = false) {
    if (!trib || !trib.running) return;
    const isPerf = Boolean(perfect);
    trib.parryPerfect = isPerf;
    trib.parryGlow = isPerf ? 1.25 : 0.82;
    trib.shieldFlash = Math.max(trib.shieldFlash, isPerf ? 1.32 : 0.92);
    trib.pillarFlash = Math.max(trib.pillarFlash, isPerf ? 1.15 : 0.68);
    trib.terraceFlash = Math.max(trib.terraceFlash, isPerf ? 0.72 : 0.40);
    trib.swordHitFlash = Math.max(trib.swordHitFlash, isPerf ? 0.85 : 0.45);
    trib.flash = Math.max(trib.flash, isPerf ? 0.48 : 0.22);
    trib.shake = Math.max(trib.shake, isPerf ? 0.22 : 0.10);

    spawnTribRing(trib, -0.30, isPerf ? 4.4 : 3.0, isPerf ? '#ffe072' : '#7ee8c4');
    if (isPerf) {
      spawnTribRing(trib, -1.39, 5.1, '#7cf2cc');
    }
    spawnTribSparks(
      trib,
      isPerf ? 22 : 12,
      isPerf ? ['#fff9d6', '#ffd85e', '#7cf2cc', '#a8f8df'] : ['#d8f8ec', '#7ee8c4', '#f2cf6c'],
      0.08,
      0.11
    );
    if (isPerf && trib.pillars && trib.pillars.length) {
      for (let k = 0; k < 2; k++) {
        const pl = trib.pillars[(trib.strikeCount + k * 2) % trib.pillars.length];
        _v3.set(0, 0.18, 0);
        _vEnd.set(pl.worldTopX, pl.worldTopY, pl.worldTopZ);
        const arc = build3DLightningBolt(_v3, _vEnd, 0.045, '#fffdf2', '#7ef2cc', 7, 1);
        arc.decay = 0.085;
        trib.scene.add(arc.group);
        trib.bolts.push(arc);
      }
    }
  }

  function pulseTribulationShatter(normX = 0, normY = 0) {
    if (!trib || !trib.running) return;
    const wx = Math.max(-3.0, Math.min(3.0, Number(normX || 0) * 2.6));
    const wy = Math.max(-1.2, Math.min(2.6, Number(normY || 0) * 1.6 + 0.35));
    trib.flash = Math.max(trib.flash, 0.22);
    trib.pillarFlash = Math.max(trib.pillarFlash, 0.55);
    trib.shake = Math.max(trib.shake, 0.14);
    spawnTribRing(trib, Math.max(-1.35, wy - 0.55), 2.5, '#e85d4a');
    spawnTribSparks(
      trib,
      16,
      ['#ff7a66', '#ffd25a', '#24171c', '#fff4d2'],
      wy,
      0.06,
      wx,
      0.35,
      0.32
    );
  }

  function pulseTribulationClash(ratio = 0.5) {
    if (!trib || !trib.running) return;
    const r = Math.max(0, Math.min(1, Number(ratio)));
    trib.clashRatio = r;
    trib.clashActive = 1.0;
    trib.intensity = Math.max(trib.intensity, 0.78 + r * 0.22);
    trib.shieldFlash = Math.max(trib.shieldFlash, 0.55 + r * 0.45);
    trib.pillarFlash = Math.max(trib.pillarFlash, 0.65 + r * 0.35);
    trib.terraceFlash = Math.max(trib.terraceFlash, 0.45);
    trib.shake = Math.max(trib.shake, 0.16);

    const clashY = -0.85 + r * 4.65;
    if (trib.clashBoltCd <= 0) {
      trib.clashBoltCd = 0.16;
      const sideX = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4);
      _v3.set(sideX, 4.2, -0.4);
      _vEnd.set((Math.random() - 0.5) * 0.35, clashY, 0.05);
      const b = build3DLightningBolt(_v3, _vEnd, 0.068, '#fffdf5', r > 0.62 ? '#ffd45e' : '#c084ff', 9, 1);
      b.decay = 0.085;
      trib.scene.add(b.group);
      trib.bolts.push(b);
      spawnTribSparks(
        trib,
        10,
        ['#fff8d6', '#ffd45e', '#7ef2cc', '#c48cff'],
        clashY,
        0.04,
        0,
        0.1,
        0.48
      );
      if (r > 0.72) {
        spawnTribRing(trib, clashY, 2.8, '#ffe072');
      }
    }
  }

  function finishTribulation(success) {
    if (!trib) return;
    if (success) {
      trib.state = 'success';
      trib.flash = 0.92;
      trib.pillarFlash = 1.2;
      trib.terraceFlash = 0.75;
      trib.shieldFlash = 1.15;
      trib.shake = 0.24;
      spawnAscensionLotus(trib);
      spawnTribRing(trib, -1.40, 5.4, '#ffd866');
      spawnTribRing(trib, -1.38, 4.0, '#84ecd0');
      spawnTribRing(trib, -0.25, 3.4, '#fff6cc');
      spawnTribSparks(trib, 32, ['#fff7cf', '#ffd966', '#f2b842', '#84ecd0'], -0.65, 0.16);
      if (trib.pillars && trib.pillars.length) {
        for (let i = 0; i < trib.pillars.length; i++) {
          const pl = trib.pillars[i];
          spawnTribSparks(trib, 6, ['#fff7cf', '#84ecd0', '#ffd966'], pl.worldTopY, 0.14, pl.worldTopX, pl.worldTopZ, 0.25);
        }
      }
    } else {
      trib.state = 'fail';
      trib.flash = 0.42;
      trib.pillarFlash = 0.22;
      trib.terraceFlash = 0.35;
      trib.shake = 0.46;
      trib.swordRecoil = 1.0;
      spawnFailInkSmoke(trib, 14);
      spawnTribRing(trib, -1.40, 4.4, '#8f251e');
      spawnTribRing(trib, -0.20, 2.6, '#181418');
      spawnTribSparks(trib, 24, ['#b83226', '#e8583e', '#1f1a1c', '#5a2220'], 0.0, 0.05);
    }
  }

  function stopTribulation() {
    if (!trib) return;
    trib.running = false;
    trib.lastMs = 0;
    if (trib.rafId) {
      cancelAnimationFrame(trib.rafId);
      trib.rafId = 0;
    }
    clearTribTransients(trib);
  }

  /* --------------------------------------------------------------------------
     5. 页面隐藏自动暂停 & 尺寸变化同步 + 导出公共 API
     -------------------------------------------------------------------------- */
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (tomb) tomb.lastMs = 0;
        if (trib) trib.lastMs = 0;
        if (tomb && tomb.rafId) {
          cancelAnimationFrame(tomb.rafId);
          tomb.rafId = 0;
        }
        if (trib && trib.rafId) {
          cancelAnimationFrame(trib.rafId);
          trib.rafId = 0;
        }
      } else {
        if (tomb && tomb.running && !tomb.rafId) {
          tomb.lastMs = 0;
          tomb.rafId = requestAnimationFrame(loopTomb);
        }
        if (trib && trib.running && !trib.rafId) {
          trib.lastMs = 0;
          trib.rafId = requestAnimationFrame(loopTribulation);
        }
      }
    });
  }
  if (root && typeof root.addEventListener === 'function') {
    root.addEventListener('resize', () => {
      if (tomb && tomb.running) syncCanvasSize(tomb);
      if (trib && trib.running) syncCanvasSize(trib);
    });
  }

  root.WebGLCeremonies = {
    startTombDraw,
    updateTombDraw,
    pulseTombPull,
    stopTombDraw,
    startTribulation,
    strikeTribulation,
    pulseTribulationParry,
    pulseTribulationShatter,
    pulseTribulationClash,
    finishTribulation,
    stopTribulation,
  };
})(window);
