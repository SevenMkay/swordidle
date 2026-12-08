/* ==========================================================================
   SwordIdle · WebGL 3D-to-2D 水墨仪式引擎 (webgl-ceremonies.js)
   基于 Three.js r147 + 自定义 GLSL 水墨三渲二着色器，提供两大高光仪式场景：
   1. 古剑冢拔剑仪式 (Tomb Draw):
      - 旋转水墨青岚天幕 + 远崖剪影 + 3D 裂纹古剑冢残碑（裂纹随进度炽亮）
      - 深嵌岩中的 3D 菱脊剑胚随进度破岩升起 + 剑气金光环 + 拔剑震屏碎石火星
   2. 渡劫天雷飞升仪式 (Ascension Tribulation):
      - 翻涌墨紫雷云穹顶 + 玩家真实 3D 本命飞剑 + 旋转护体金色八卦阵
      - 多段 3D 锯齿体积天雷劈落 + 雷霆闪回震屏 + 成功金霞飞升 / 失败墨煞溃散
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
    precision mediump float;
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

  /* 渡劫天雷：翻涌墨紫雷云天幕（支持雷霆闪回、飞升拨云见金霞、失败赤墨侵染） */
  const STORM_SKY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uFlash;   // 0..1 雷霆瞬间照亮天幕
    uniform float uAscend;  // 0..1 渡劫成功拨云见金霞
    uniform float uFail;    // 0..1 渡劫失败赤红煞气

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
        p = p * 2.03 + vec2(6.1, 2.7);
        a *= 0.5;
      }
      return v * 1.25;
    }

    void main() {
      vec2 uv = vUv;
      // 墨紫劫云基底
      vec3 topStorm = vec3(0.08, 0.06, 0.14);
      vec3 midStorm = vec3(0.16, 0.11, 0.24);
      vec3 botStorm = vec3(0.24, 0.20, 0.28);

      // 渡劫成功：天门洞开，玄黄宣纸金霞
      vec3 topGold = vec3(0.95, 0.84, 0.52);
      vec3 midGold = vec3(0.97, 0.91, 0.72);
      vec3 botGold = vec3(0.91, 0.85, 0.72);

      // 渡劫失败：暗赤墨煞
      vec3 failCol = vec3(0.32, 0.09, 0.10);

      vec3 topC = mix(topStorm, topGold, uAscend);
      vec3 midC = mix(midStorm, midGold, uAscend);
      vec3 botC = mix(botStorm, botGold, uAscend);

      vec3 col = mix(botC, midC, smoothstep(0.0, 0.52, uv.y));
      col = mix(col, topC, smoothstep(0.48, 1.0, uv.y));
      col = mix(col, failCol, uFail * 0.58);

      // 穹顶翻涌雷云旋涡
      vec2 eye = uv - vec2(0.5, 0.84);
      float eyeR = length(eye * vec2(1.0, 1.35));
      float ang = atan(eye.y, eye.x);
      float swirl = fbm(vec2(ang * 2.0 + eyeR * 5.0 - uTime * 0.65, eyeR * 3.5 + uTime * 0.22));
      float clouds = fbm(vec2(uv.x * 3.4 + uTime * 0.10, uv.y * 2.8 - uTime * 0.05));
      float cloudLayer = smoothstep(0.34, 0.78, clouds * 0.55 + swirl * 0.45) * smoothstep(0.05, 0.95, uv.y);

      vec3 cloudDark = mix(vec3(0.05, 0.04, 0.09), vec3(0.88, 0.75, 0.46), uAscend * 0.85);
      col = mix(col, cloudDark, cloudLayer * (1.0 - uAscend * 0.55) * 0.72);

      // 雷眼深处隐隐流转的紫电金芒
      float eyeGlow = exp(-eyeR * eyeR * 5.5);
      vec3 thunderTint = mix(vec3(0.62, 0.42, 0.96), vec3(1.0, 0.88, 0.46), uAscend);
      float pulseEye = 0.55 + 0.45 * sin(uTime * 4.5);
      col += thunderTint * eyeGlow * (0.28 * pulseEye + uFlash * 0.95 + uAscend * 0.85);

      // 天降圣光柱（飞升成功时从天门倾泻）
      if (uAscend > 0.01) {
        float beam = exp(-pow((uv.x - 0.5) * 5.2, 2.0)) * smoothstep(0.0, 0.85, uv.y);
        col += vec3(1.0, 0.92, 0.65) * beam * uAscend * 0.55;
      }

      // 雷击瞬间高光闪回
      vec3 flashTint = mix(vec3(0.86, 0.78, 1.0), vec3(1.0, 0.94, 0.72), 0.45);
      col = mix(col, flashTint, clamp(uFlash * 0.68, 0.0, 0.72));

      // 宣纸细纹与暗角
      col += (noise(uv * vec2(160.0, 60.0)) - 0.5) * 0.022;
      float vig = smoothstep(0.38, 0.95, length(uv - 0.5) * 1.25);
      col *= (1.0 - vig * (0.34 - uAscend * 0.18));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* --------------------------------------------------------------------------
     2. 工具函数：自包含 3D 剑模构建（优先复用 WebGLInkStage.build3DSword）
     -------------------------------------------------------------------------- */
  const LIGHT_DIR = new THREE.Vector3(0.55, 0.85, 0.65).normalize();

  // 预分配模块级复写向量/颜色/四元数，彻底消除仪式主循环每帧 GC 分配
  const _cFlashBase = new THREE.Color('#3e2d5c');
  const _cFlashHi = new THREE.Color('#c8b6ff');
  const _cCloudFail = new THREE.Color('#2e1216');
  const _cCloudNorm = new THREE.Color('#1b1628');
  const _cMoteAsc = new THREE.Color('#ffe285');
  const _cMoteFail = new THREE.Color('#d44438');
  const _cMoteNorm = new THREE.Color('#c69eff');
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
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

  // 共享单位天雷段几何体与金莲几何体（避免每次天雷/飞升反复创建销毁 Geometry）
  let sharedBoltSegGeo = null;
  let sharedLotusPetalGeo = null;
  let sharedLotusRingGeo = null;
  const _boltPts = [];
  for (let i = 0; i < 20; i++) _boltPts.push(new THREE.Vector3());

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
    obj.traverse((child) => {
      if (child.geometry && typeof child.geometry.dispose === 'function') {
        if (!child.geometry.userData || !child.geometry.userData._sharedGeo) {
          child.geometry.dispose();
        }
      }
      if (child.material) {
        if (Array.isArray(child.material)) {
          for (let i = 0; i < child.material.length; i++) {
            const m = child.material[i];
            if (m && typeof m.dispose === 'function' && (!m.userData || !m.userData._sharedMat)) {
              m.dispose();
            }
          }
        } else if (typeof child.material.dispose === 'function') {
          if (!child.material.userData || !child.material.userData._sharedMat) {
            child.material.dispose();
          }
        }
      }
    });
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
     4. 场景二：渡劫天雷飞升 3D 仪式 (Ascension Tribulation)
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
  }

  function initTribulationScene(canvasEl) {
    if (!probeWebGLSupport()) return null;
    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.35, root.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 1.0, 0.1, 60);
    camera.position.set(0, 1.15, 7.2);
    camera.lookAt(0, 0.55, 0);

    // 1. 翻涌墨紫雷云天幕
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: STORM_SKY_FRAG,
      depthWrite: false,
      uniforms: {
        uTime:   { value: 0 },
        uFlash:  { value: 0 },
        uAscend: { value: 0 },
        uFail:   { value: 0 },
      },
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(28, 22), skyMat);
    skyMesh.position.set(0, 1.4, -10);
    scene.add(skyMesh);

    // 2. 高空 3D 浓墨劫云团（渡劫成功时向左右缓缓散开）
    const cloudGroup = new THREE.Group();
    const cloudPuffs = [];
    const cloudGeo = new THREE.DodecahedronGeometry(0.95, 1);
    const cloudLayout = [
      { x: -2.2, y: 3.15, z: -1.8, sx: 1.75, sy: 0.72, sz: 0.95, dir: -1 },
      { x:  2.2, y: 3.18, z: -1.6, sx: 1.80, sy: 0.75, sz: 0.95, dir:  1 },
      { x: -0.9, y: 3.45, z: -1.2, sx: 1.55, sy: 0.68, sz: 0.85, dir: -1 },
      { x:  0.9, y: 3.42, z: -1.3, sx: 1.60, sy: 0.66, sz: 0.85, dir:  1 },
      { x:  0.0, y: 3.62, z: -1.9, sx: 2.05, sy: 0.62, sz: 0.90, dir:  0 },
    ];
    cloudLayout.forEach((cl) => {
      const cMat = new THREE.MeshBasicMaterial({
        color: '#1b1628',
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const cMesh = new THREE.Mesh(cloudGeo, cMat);
      cMesh.position.set(cl.x, cl.y, cl.z);
      cMesh.scale.set(cl.sx, cl.sy, cl.sz);
      cloudGroup.add(cMesh);
      cloudPuffs.push({ mesh: cMesh, mat: cMat, baseX: cl.x, baseY: cl.y, dir: cl.dir });
    });
    scene.add(cloudGroup);

    // 3. 脚下旋转金色护体八卦剑阵
    const arrayMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: RUNE_ARRAY_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime:    { value: 0 },
        uColor:   { value: new THREE.Color('#d8a43b') },
        uAccent:  { value: new THREE.Color('#fff2b8') },
        uPulse:   { value: 0 },
        uOpacity: { value: 0.92 },
      },
    });
    const arrayMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), arrayMat);
    arrayMesh.rotation.x = -Math.PI * 0.5;
    arrayMesh.position.set(0, -1.38, 0);
    scene.add(arrayMesh);

    // 护体半透明金光剑罡罩（每次受雷劈时骤亮抵御）
    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#f2ca68',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      wireframe: false,
      depthWrite: false,
    });
    const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.48, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65), shieldMat);
    shieldMesh.position.set(0, -0.82, 0);
    scene.add(shieldMesh);

    // 飞升接引金光柱（渡劫成功时展开）
    const ascendBeamMat = new THREE.MeshBasicMaterial({
      color: '#ffe89c',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ascendBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.35, 7.6, 20, 1, true), ascendBeamMat);
    ascendBeam.position.set(0, 1.6, -0.15);
    scene.add(ascendBeam);

    // 4. 玩家本命 3D 飞剑挂载容器
    const swordHolder = new THREE.Group();
    swordHolder.position.set(0, -0.18, 0);
    scene.add(swordHolder);

    // 5. 空中灵气/劫雷微粒
    const moteCnt = 54;
    const motePos = new Float32Array(moteCnt * 3);
    const moteSeeds = [];
    for (let i = 0; i < moteCnt; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 7.2;
      motePos[i * 3 + 1] = -1.6 + Math.random() * 5.6;
      motePos[i * 3 + 2] = -3.0 + Math.random() * 4.5;
      moteSeeds.push({ sp: 0.012 + Math.random() * 0.025, ph: Math.random() * Math.PI * 2 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#c9a4ff',
      size: 0.088,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    // 共享轻量粒子/震波几何体
    const sharedSparkGeo = markSharedGeo(new THREE.OctahedronGeometry(0.072, 0));
    const sharedRingGeo = markSharedGeo(new THREE.RingGeometry(0.76, 1.0, 36));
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
      flash: 0,
      shake: 0,
      shieldFlash: 0,
      swordRecoil: 0,
      swordHitFlash: 0,
      state: 'active', // 'active' | 'success' | 'fail'
      ascendLerp: 0,
      failLerp: 0,
      swordSig: '',
      swordMesh: null,
      skyMat,
      cloudPuffs,
      arrayMat,
      arrayMesh,
      shieldMat,
      shieldMesh,
      ascendBeamMat,
      ascendBeam,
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
    };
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

  /* 构建 3D 多段锯齿体积天雷（共享单位圆柱几何体按段缩放，零 Geometry 分配/销毁） */
  function build3DLightningBolt(startVec, endVec, radius = 0.085, coreColor = '#fffaf0', glowColor = '#b47cff', segments = 11) {
    const group = new THREE.Group();
    const segs = Math.min(segments, _boltPts.length - 1);
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const p = _boltPts[i];
      p.lerpVectors(startVec, endVec, f);
      if (i > 0 && i < segs) {
        const jag = Math.sin(f * Math.PI) * 0.62;
        p.x += (Math.random() - 0.5) * jag * 1.45;
        p.z += (Math.random() - 0.5) * jag * 0.9;
      }
    }

    const segGeo = getSharedBoltSegGeo();
    const coreMat = new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.98, depthWrite: false });
    const glowMat = new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.52, depthWrite: false });

    for (let i = 0; i < segs; i++) {
      const a = _boltPts[i];
      const b = _boltPts[i + 1];
      _v1.subVectors(b, a);
      const len = Math.max(0.05, _v1.length());
      const taper = 1.0 - (i / (segs + 1)) * 0.35;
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
      gMesh.scale.set(rBot * 1.35, len + 0.05, rBot * 1.35);
      group.add(gMesh);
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

  function spawnTribSparks(ctx, count, colors, originY = 0.0, upwardBias = 0.08) {
    for (let i = 0; i < count; i++) {
      const mat = getSharedSparkMat(colors[i % colors.length]);
      const baseScale = 0.62 + Math.random() * 0.9;
      const mesh = new THREE.Mesh(ctx.sharedSparkGeo, mat);
      mesh.position.set((Math.random() - 0.5) * 0.45, originY + (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.45);
      mesh.scale.setScalar(baseScale);
      ctx.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.06 + Math.random() * 0.13;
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

  /* 渡劫成功专属：绽放 3D 金莲光轮 */
  function spawnAscensionLotus(ctx) {
    const group = new THREE.Group();
    group.position.set(0, -0.45, 0);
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
      p.position.set(Math.cos(ang) * 0.55, 0, Math.sin(ang) * 0.55);
      p.rotation.z = -Math.cos(ang) * 1.05;
      p.rotation.x = Math.sin(ang) * 1.05;
      group.add(p);
    }
    const sunRingMat = new THREE.MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0.9, depthWrite: false });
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
    trib.shieldFlash = Math.max(0, trib.shieldFlash - 0.035 * dtNorm);
    trib.swordRecoil = Math.max(0, trib.swordRecoil - 0.06 * dtNorm);
    trib.swordHitFlash = Math.max(0, trib.swordHitFlash - 0.055 * dtNorm);

    const targetAsc = trib.state === 'success' ? 1.0 : 0.0;
    const targetFail = trib.state === 'fail' ? 1.0 : 0.0;
    trib.ascendLerp += (targetAsc - trib.ascendLerp) * (1 - Math.pow(1 - 0.045, dtNorm));
    trib.failLerp += (targetFail - trib.failLerp) * (1 - Math.pow(1 - 0.06, dtNorm));

    // 1. 更新天幕与劫云
    trib.skyMat.uniforms.uTime.value = trib.t;
    trib.skyMat.uniforms.uFlash.value = trib.flash;
    trib.skyMat.uniforms.uAscend.value = trib.ascendLerp;
    trib.skyMat.uniforms.uFail.value = trib.failLerp;

    for (let idx = 0; idx < trib.cloudPuffs.length; idx++) {
      const cp = trib.cloudPuffs[idx];
      const drift = Math.sin(trib.t * 0.65 + idx * 1.4) * 0.16;
      const partOffset = cp.dir * trib.ascendLerp * 4.4;
      cp.mesh.position.x = cp.baseX + drift + partOffset;
      cp.mesh.position.y = cp.baseY + trib.ascendLerp * 1.25;
      cp.mat.opacity = Math.max(0, (0.88 - trib.ascendLerp * 0.82) * (1.0 - trib.flash * 0.25));
      if (trib.flash > 0.1) {
        cp.mat.color.copy(_cFlashBase).lerp(_cFlashHi, trib.flash * 0.55);
      } else {
        cp.mat.color.copy(trib.failLerp > 0.2 ? _cCloudFail : _cCloudNorm);
      }
    }

    // 2. 八卦护体阵与金光罩
    trib.arrayMat.uniforms.uTime.value = trib.t;
    trib.arrayMat.uniforms.uPulse.value = trib.shieldFlash + trib.ascendLerp * 0.85;
    trib.arrayMat.uniforms.uOpacity.value = Math.max(0.18, 0.92 - trib.failLerp * 0.65);
    trib.arrayMesh.rotation.z = trib.t * (0.45 + trib.ascendLerp * 1.2);

    trib.shieldMat.opacity = Math.max(
      0,
      (0.10 + trib.shieldFlash * 0.42 + trib.ascendLerp * 0.16) * (1.0 - trib.failLerp)
    );
    const shScale = 1.0 + trib.shieldFlash * 0.14 + Math.sin(trib.t * 3.6) * 0.025;
    trib.shieldMesh.scale.setScalar(shScale);

    // 飞升金色接引光柱
    trib.ascendBeamMat.opacity = trib.ascendLerp * (0.34 + 0.08 * Math.sin(trib.t * 4.2));
    trib.ascendBeam.scale.set(0.85 + trib.ascendLerp * 0.5, 1.0, 0.85 + trib.ascendLerp * 0.5);

    // 3. 玩家 3D 本命飞剑姿态（抗雷稳悬 / 成功凌云飞升 / 失败受挫倾跌）
    if (trib.swordMesh) {
      const recoilDip = Math.sin(trib.swordRecoil * Math.PI) * 0.26;
      if (trib.state === 'success') {
        trib.swordHolder.position.y = -0.18 + trib.ascendLerp * 1.95 + Math.sin(trib.t * 3.0) * 0.10;
        trib.swordHolder.rotation.y = trib.t * 1.85;
        trib.swordHolder.rotation.z = Math.sin(trib.t * 2.2) * 0.06;
        trib.swordHolder.rotation.x = 0.04;
      } else if (trib.state === 'fail') {
        trib.swordHolder.position.y = -0.18 - trib.failLerp * 0.68;
        trib.swordHolder.rotation.z = -trib.failLerp * 0.92 + Math.sin(trib.t * 8.0) * 0.05 * (1.0 - trib.failLerp * 0.5);
        trib.swordHolder.rotation.x = trib.failLerp * 0.48;
      } else {
        trib.swordHolder.position.y = -0.18 + Math.sin(trib.t * 2.8) * 0.12 - recoilDip;
        trib.swordHolder.rotation.y = Math.sin(trib.t * 1.1) * 0.35;
        trib.swordHolder.rotation.z = -0.05 + Math.sin(trib.t * 18.0) * trib.swordRecoil * 0.22;
        trib.swordHolder.rotation.x = 0.08 + recoilDip * 0.35;
      }
      setGroupHitFlash(trib.swordMesh, Math.min(1.0, trib.swordHitFlash + trib.ascendLerp * 0.28));
      setGroupTime(trib.swordMesh, trib.t);
      const anims = trib.swordMesh.userData.animated;
      if (anims) {
        for (let i = 0; i < anims.length; i++) anims[i](trib.t);
      }
    }

    // 4. 3D 体积天雷衰减与释放
    for (let i = trib.bolts.length - 1; i >= 0; i--) {
      const b = trib.bolts[i];
      b.life -= b.decay * dtNorm;
      // 雷电高频闪烁
      const flicker = b.life > 0.35 ? (0.72 + 0.28 * Math.sin(trib.t * 95.0 + i * 7.0)) : 1.0;
      b.coreMat.opacity = Math.max(0, b.life * flicker);
      b.glowMat.opacity = Math.max(0, b.life * 0.58 * flicker);
      if (b.life <= 0) {
        trib.scene.remove(b.group);
        disposeObject3D(b.group);
        trib.bolts.splice(i, 1);
      }
    }

    // 5. 扩散电环与火花（归还材质池，零销毁）
    for (let i = trib.rings.length - 1; i >= 0; i--) {
      const r = trib.rings[i];
      r.life -= 0.04 * dtNorm;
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

    // 6. 飞升金莲展开动画
    for (let i = trib.lotusBursts.length - 1; i >= 0; i--) {
      const lb = trib.lotusBursts[i];
      lb.life -= 0.012 * dtNorm;
      lb.group.rotation.y += 0.025 * dtNorm;
      lb.group.position.y += 0.014 * dtNorm;
      const sc = 0.65 + (1.0 - lb.life) * 2.15;
      lb.group.scale.setScalar(sc);
      const op = Math.max(0, lb.life * 0.85);
      for (let j = 0; j < lb.mats.length; j++) {
        lb.mats[j].opacity = op;
      }
      if (lb.life <= 0) {
        trib.scene.remove(lb.group);
        disposeObject3D(lb.group);
        trib.lotusBursts.splice(i, 1);
      }
    }

    // 7. 漂浮劫雷/飞升灵气微粒
    const mp = trib.motePos;
    const isAsc = trib.state === 'success';
    trib.motePoints.material.color.copy(isAsc ? _cMoteAsc : trib.state === 'fail' ? _cMoteFail : _cMoteNorm);
    for (let i = 0; i < trib.moteSeeds.length; i++) {
      const sd = trib.moteSeeds[i];
      mp[i * 3 + 1] += (isAsc ? (sd.sp * 2.6) : (sd.sp * 0.8)) * dtNorm;
      mp[i * 3] += Math.sin(trib.t * 1.8 + sd.ph) * 0.008 * dtNorm;
      if (mp[i * 3 + 1] > 4.1) mp[i * 3 + 1] = -1.6;
    }
    trib.motePoints.geometry.attributes.position.needsUpdate = true;

    // 8. 摄像机呼吸 + 天雷震屏
    let sx = 0, sy = 0;
    if (trib.shake > 0.005) {
      sx = (Math.random() - 0.5) * trib.shake;
      sy = (Math.random() - 0.5) * trib.shake;
      trib.shake *= Math.pow(0.82, dtNorm);
    }
    trib.camera.position.x = Math.sin(trib.t * 0.42) * 0.25 + sx;
    trib.camera.position.y = 1.15 + trib.ascendLerp * 0.55 + sy;
    trib.camera.position.z = 7.2 - trib.ascendLerp * 0.45;
    trib.camera.lookAt(0, 0.52 + trib.ascendLerp * 0.72, 0);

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
      trib.state = 'active';
      trib.ascendLerp = 0;
      trib.failLerp = 0;
      trib.flash = 0;
      trib.shake = 0;
      trib.shieldFlash = 0.45;
      trib.swordRecoil = 0;
      trib.swordHitFlash = 0;
      trib.swordHolder.position.set(0, -0.18, 0);
      trib.swordHolder.rotation.set(0, 0, 0);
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
    const boltCount = finalBolt ? 3 : 2;
    const startVec = _v3;
    const endVec = _vEnd;

    for (let i = 0; i < boltCount; i++) {
      const spreadX = i === 0 ? (Math.random() - 0.5) * 0.5 : (i === 1 ? -1.45 : 1.45) + (Math.random() - 0.5) * 0.6;
      startVec.set(spreadX, 3.85, -0.55 + (Math.random() - 0.5) * 0.5);
      endVec.set((Math.random() - 0.5) * 0.26, 0.28 + (Math.random() - 0.5) * 0.35, 0);
      const rad = (finalBolt && i === 0) ? 0.135 : (i === 0 ? 0.095 : 0.062);
      const glowCol = finalBolt ? (i === 0 ? '#ffd25a' : '#c084ff') : (i === 0 ? '#c48cff' : '#f2c85b');
      const bolt = build3DLightningBolt(startVec, endVec, rad, '#fffdf5', glowCol, finalBolt ? 13 : 10);
      bolt.decay = finalBolt ? 0.038 : 0.052;
      trib.scene.add(bolt.group);
      trib.bolts.push(bolt);
    }

    trib.flash = finalBolt ? 1.0 : 0.78;
    trib.shake = Math.max(trib.shake, finalBolt ? 0.52 : 0.34);
    trib.shieldFlash = 1.0;
    trib.swordRecoil = 1.0;
    trib.swordHitFlash = 1.0;

    spawnTribRing(trib, -0.85, finalBolt ? 3.8 : 2.9, finalBolt ? '#ffd45e' : '#c48cff');
    spawnTribRing(trib, 0.18, finalBolt ? 2.6 : 1.9, '#fff2c2');
    spawnTribSparks(
      trib,
      finalBolt ? 28 : 18,
      ['#fff6cc', '#ffd25a', '#c48cff', '#9156e8'],
      0.15,
      0.08
    );
  }

  function finishTribulation(success) {
    if (!trib) return;
    if (success) {
      trib.state = 'success';
      trib.flash = 0.85;
      trib.shieldFlash = 1.1;
      trib.shake = 0.22;
      spawnAscensionLotus(trib);
      spawnTribRing(trib, -1.15, 4.4, '#ffd866');
      spawnTribRing(trib, -0.35, 3.4, '#fff6cc');
      spawnTribSparks(trib, 34, ['#fff7cf', '#ffd966', '#f2b842', '#94e6c8'], -0.35, 0.16);
    } else {
      trib.state = 'fail';
      trib.flash = 0.45;
      trib.shake = 0.46;
      trib.swordRecoil = 1.0;
      spawnTribRing(trib, -0.85, 3.6, '#b82e24');
      spawnTribRing(trib, 0.0, 2.5, '#1b1618');
      spawnTribSparks(trib, 26, ['#c83828', '#ff6448', '#221c1e', '#5a2220'], 0.0, 0.05);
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
    finishTribulation,
    stopTribulation,
  };
})(window);
