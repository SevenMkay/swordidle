/* ==========================================================================
   SwordIdle · WebGL 3D-to-2D 国风水墨三渲二主舞台引擎 (webgl-ink-stage.js)
   基于 Three.js + 自定义 GLSL 水墨 NPR 着色器：
   - 宣纸纤维 + 飞白皴法 + 三阶浓淡墨色阶 + 背面法线扩张墨线描边（真三渲二）
   - 三层 3D 青绿水墨剑峰 + 翻涌体积云海 + 试剑断崖 + 旋转太虚八卦剑阵
   - 形态 A：3D 斗笠青袍水墨剑客 + 悬空剑胚；形态 B：人剑合一六大专精 3D 本命飞剑
   - 五人战法牧 3D 飞剑阵列 + 3D 水墨妖潮 / 剑冢妖王剪影 + 3D 书法剑气弧与万剑归宗
   ========================================================================== */
(function (root) {
  'use strict';

  const THREE = root.THREE;

  /* --------------------------------------------------------------------------
     1. 自定义 GLSL：三渲二水墨 NPR 着色器 + 背面描边着色器 + 宣纸云海天幕 + 八卦阵
     -------------------------------------------------------------------------- */
  const INK_NPR_VERT = `
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uWindAmp;
    void main() {
      vUv = uv;
      vec3 pos = position;
      if (uWindAmp > 0.001) {
        float sway = sin(uTime * 3.2 + pos.y * 4.0 + pos.x * 2.5) * uWindAmp * clamp(1.0 - uv.y, 0.0, 1.0);
        pos.x += sway;
        pos.z += sway * 0.45;
      }
      vec4 worldPos = modelMatrix * vec4(pos, 1.0);
      vWorldPos = worldPos.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vec4 mvPos = viewMatrix * worldPos;
      vViewPos = -mvPos.xyz;
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const INK_NPR_FRAG = `
    precision highp float;
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vWorldPos;
    varying vec2 vUv;

    uniform vec3 uLitColor;
    uniform vec3 uMidColor;
    uniform vec3 uShadowColor;
    uniform vec3 uInkColor;
    uniform vec3 uRimColor;
    uniform vec3 uLightDir;
    uniform float uTime;
    uniform float uRimStrength;
    uniform float uCunfa;
    uniform float uHitFlash;
    uniform float uOpacity;
    uniform float uFogDepth;
    uniform vec3 uFogColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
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
      for (int i = 0; i < 2; i++) {
        v += a * noise2(p);
        p = p * 2.07 + vec2(11.3, 7.1);
        a *= 0.5;
      }
      return v * 1.167;
    }

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(vViewPos);
      vec3 L = normalize(uLightDir);

      // 有机墨晕噪声扰动法线光照，产生水墨浸润而非硬塑料色阶
      float brushNoise = fbm(vWorldPos.xy * 1.65 + vWorldPos.zy * 0.9);
      float ndl = dot(N, L) * 0.5 + 0.5;
      float litN = ndl + (brushNoise - 0.5) * 0.18;

      // 柔和国画水墨晕染过渡（压缩 3D 硬明暗反差，呈现 2.5D 平涂设色画卷感）
      float band1 = smoothstep(0.20, 0.56, litN);
      float band2 = smoothstep(0.50, 0.88, litN);
      vec3 washShadow = mix(uShadowColor, uMidColor, 0.28);
      vec3 washLit = mix(uLitColor, uMidColor, 0.24);
      vec3 col = mix(washShadow, uMidColor, band1);
      col = mix(col, washLit, band2);
      col = mix(col, uMidColor, 0.14);

      // 皴法干笔纹理（山石/袍褶暗部飞白笔触，强化前景崖石与远山层次分离）
      if (uCunfa > 0.01) {
        vec2 strokeUv = vec2(vWorldPos.x * 5.6 + vWorldPos.y * 2.6, vWorldPos.y * 1.6);
        float stroke = noise2(strokeUv * vec2(1.0, 4.2));
        float fineChisel = noise2(strokeUv * vec2(2.6, 8.5));
        float dryBrush = (smoothstep(0.42, 0.84, stroke) * 0.72 + smoothstep(0.55, 0.90, fineChisel) * 0.28) * (1.0 - band2 * 0.85) * uCunfa;
        col = mix(col, uInkColor, clamp(dryBrush * 0.44, 0.0, 0.56));
      }

      // 温和降饱和 ~28%，收敛至宋代古绢素宣淡墨雅韵
      vec3 luma = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
      col = mix(col, mix(luma, vec3(0.82, 0.79, 0.73), 0.14), 0.28);
      col = mix(col, min(col, vec3(0.87, 0.85, 0.80)), 0.36);

      // 屏幕空间细微古绢宣纸经纬纤维肌理，令 3D 模型融入 2D 纸本画卷
      float silkH = (noise2(gl_FragCoord.xy * vec2(0.42, 0.18)) - 0.5) * 0.028;
      float silkV = (noise2(gl_FragCoord.xy * vec2(0.18, 0.42)) - 0.5) * 0.022;
      col += silkH + silkV;

      // 视向菲涅尔：柔润墨晕边缘 + 淡雅水墨灵韵（收敛 3D 光泽感轮廓光）
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);
      float inkEdge = smoothstep(0.48, 0.84, fresnel);
      vec3 softInkTint = mix(uInkColor, vec3(0.20, 0.24, 0.23), 0.32);
      col = mix(col, softInkTint, inkEdge * 0.36);

      vec3 calmRim = mix(uRimColor, mix(vec3(dot(uRimColor, vec3(0.299, 0.587, 0.114))), vec3(0.82, 0.79, 0.73), 0.16), 0.28);
      float qiRim = smoothstep(0.50, 0.90, fresnel) * smoothstep(0.22, 0.86, ndl) * (uRimStrength * 0.58);
      col = mix(col, calmRim, clamp(qiRim, 0.0, 0.56));

      // 受击朱砂/暖宣闪回
      if (uHitFlash > 0.01) {
        col = mix(col, vec3(0.92, 0.87, 0.78), uHitFlash * 0.72);
      }

      // 轻柔画卷雾气统一色温，使前景模型亦与古绢背景水乳交融
      col = mix(col, uFogColor, 0.08);

      // 远近山水空气透视（淡墨云雾留白）
      if (uFogDepth > 0.001) {
        float dist = length(vViewPos);
        float fogAmt = smoothstep(7.0, uFogDepth, dist);
        // 山脚额外云雾淡化，营造“山腰断云”国画构图
        float lowMist = smoothstep(1.8, -2.8, vWorldPos.y) * 0.42;
        col = mix(col, uFogColor, clamp(fogAmt + lowMist, 0.0, 0.92));
      }

      gl_FragColor = vec4(col, uOpacity);
    }
  `;

  const OUTLINE_VERT = `
    uniform float uOutlineWidth;
    uniform float uTime;
    uniform float uWindAmp;
    varying vec3 vWorldPos;
    varying float vBrushMod;
    void main() {
      vec3 pos = position;
      if (uWindAmp > 0.001) {
        float sway = sin(uTime * 3.2 + pos.y * 4.0 + pos.x * 2.5) * uWindAmp * clamp(1.0 - uv.y, 0.0, 1.0);
        pos.x += sway;
        pos.z += sway * 0.45;
      }
      vec4 wp = modelMatrix * vec4(pos, 1.0);
      // 柔和毛笔轻重顿挫：默认线宽收缩约 45%，沿世界空间自然起伏
      float modA = sin(wp.y * 5.8 + wp.x * 4.7 + wp.z * 3.9);
      float modB = cos(wp.y * 2.6 - wp.x * 3.4 + wp.z * 2.1);
      vBrushMod = clamp(0.5 + 0.5 * (modA * 0.62 + modB * 0.38), 0.0, 1.0);
      float brushWidth = uOutlineWidth * 0.55 * (0.64 + 0.56 * vBrushMod);
      pos += normalize(normal) * brushWidth;
      vec4 outWp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = outWp.xyz;
      gl_Position = projectionMatrix * viewMatrix * outWp;
    }
  `;

  const OUTLINE_FRAG = `
    precision highp float;
    uniform vec3 uOutlineColor;
    uniform float uOpacity;
    varying vec3 vWorldPos;
    varying float vBrushMod;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    void main() {
      // 柔润生宣水墨晕边：暖黛炭墨微染 + 宣纸笔触透淡，杜绝死板漆黑 CAD 边框
      float n = noise2(vWorldPos.xy * 6.5 + vWorldPos.zy * 4.2);
      float paperGrain = noise2(gl_FragCoord.xy * 0.36);
      float brushMod = clamp(vBrushMod * 0.65 + n * 0.35, 0.0, 1.0);
      vec3 washInk = mix(uOutlineColor, vec3(0.16, 0.21, 0.21), 0.34);
      washInk += (paperGrain - 0.5) * 0.04;
      float alpha = uOpacity * (0.42 + 0.34 * brushMod) * (0.88 + 0.12 * paperGrain);
      if (alpha < 0.04) discard;
      gl_FragColor = vec4(washInk, clamp(alpha, 0.0, 0.82));
    }
  `;

  /* 生宣纸泼墨云岚天幕着色器（陈年熟宣纤维 + 域扭曲泼墨云晕 + 手绘朱砂湿印旭日） */
  const SKY_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const SKY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uDanger;   // 0=清雅生宣泼墨山水, 1=剑冢妖王/无尽试炼暗红劫云
    uniform float uFlash;
    uniform vec3 uFlashColor;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.04 + vec2(5.2, 1.7);
        a *= 0.5;
      }
      return v * 1.14;
    }

    void main() {
      vec2 uv = vUv;
      // 1. 古绢素宣纸本基底（沉静温润陈绢色阶，告别刺眼高亮白）
      vec3 topPeace = vec3(0.785, 0.762, 0.706);
      vec3 midPeace = vec3(0.848, 0.824, 0.770);
      vec3 botPeace = vec3(0.805, 0.785, 0.735);

      vec3 topDanger = vec3(0.22, 0.13, 0.14);
      vec3 midDanger = vec3(0.44, 0.24, 0.21);
      vec3 botDanger = vec3(0.66, 0.51, 0.43);

      vec3 topC = mix(topPeace, topDanger, uDanger);
      vec3 midC = mix(midPeace, midDanger, uDanger);
      vec3 botC = mix(botPeace, botDanger, uDanger);

      vec3 col = mix(botC, midC, smoothstep(0.0, 0.48, uv.y));
      col = mix(col, topC, smoothstep(0.44, 1.0, uv.y));

      // 陈宣茶渍微晕（低频温润古绢斑驳感）
      float teaMottle = fbm(uv * vec2(3.2, 2.4) + vec2(1.7, 4.1));
      vec3 teaCol = mix(vec3(0.735, 0.705, 0.638), vec3(0.28, 0.16, 0.15), uDanger);
      col = mix(col, teaCol, smoothstep(0.36, 0.82, teaMottle) * 0.18);

      // 2. 宋画淡墨云岚：域扭曲湿墨在天际自然晕散流淌
      vec2 washCoord = vec2(uv.x * 2.35 + uTime * 0.011, uv.y * 2.85);
      vec2 warp = vec2(
        fbm(washCoord + vec2(0.0, 2.1)),
        fbm(washCoord + vec2(4.6, -1.4) - vec2(uTime * 0.008, 0.0))
      );
      float splashA = fbm(washCoord + 1.55 * warp);
      float splashB = fbm(washCoord * 1.45 - 1.15 * warp + vec2(2.3, 6.1));

      // 上天与左天淡墨青灰云岚（右下留白呼吸感）
      float skyZone = smoothstep(0.24, 0.92, uv.y) * (0.62 + 0.38 * smoothstep(0.95, 0.15, uv.x));
      float cloudInk = smoothstep(0.40, 0.78, splashA * 0.68 + splashB * 0.32) * skyZone;
      float waterRim = smoothstep(0.36, 0.48, splashA) * smoothstep(0.62, 0.46, splashA) * skyZone;

      vec3 cyanMistWash = mix(vec3(0.61, 0.65, 0.62), vec3(0.16, 0.09, 0.11), uDanger);
      vec3 deepInkWash  = mix(vec3(0.43, 0.48, 0.47), vec3(0.09, 0.05, 0.06), uDanger);
      col = mix(col, cyanMistWash, cloudInk * mix(0.26, 0.50, uDanger));
      col = mix(col, deepInkWash, smoothstep(0.58, 0.86, splashA) * skyZone * mix(0.18, 0.42, uDanger));
      // 湿墨渗纸外晕水痕
      col = mix(col, mix(vec3(0.54, 0.60, 0.57), vec3(0.32, 0.15, 0.14), uDanger), waterRim * 0.14);

      // 3. 手绘古绢朱砂印日 / 剑冢赤月（温雅矿物朱砂印泥感，非刺眼高饱和圆）
      vec2 sunPos = vec2(0.68, 0.74);
      vec2 diff = (uv - sunPos) * vec2(0.84, 1.0);
      float sunAng = atan(diff.y, diff.x);
      float bleedJitter = (fbm(vec2(cos(sunAng) * 2.4 + 3.1, sin(sunAng) * 2.4 + 1.9)) - 0.5) * 0.015;
      float sunD = length(diff) + bleedJitter;

      float sunHalo = smoothstep(0.32, 0.03, sunD);
      float wetBleed = smoothstep(0.112, 0.070, sunD) * smoothstep(0.056, 0.088, sunD);
      float sunDisc = smoothstep(0.086, 0.065, sunD);
      float sealTex = 0.82 + 0.18 * noise(uv * vec2(85.0, 85.0)) + 0.08 * (fbm(uv * 24.0) - 0.5);
      vec3 sunCol = mix(vec3(0.73, 0.32, 0.25), vec3(0.84, 0.24, 0.18), uDanger);
      vec3 haloCol = mix(vec3(0.84, 0.74, 0.63), vec3(0.74, 0.28, 0.20), uDanger);

      col = mix(col, mix(col, haloCol, 0.28), sunHalo);
      col = mix(col, sunCol * 0.90, wetBleed * 0.30);
      col = mix(col, sunCol * clamp(sealTex, 0.78, 1.04), sunDisc * 0.74);

      // 4. 古绢桑皮纸筋纹理（横竖交织细纤维 + 古画四角柔晕）
      float fiberH = (noise(uv * vec2(175.0, 38.0)) - 0.5) * 0.028;
      float fiberV = (noise(uv * vec2(42.0, 185.0)) - 0.5) * 0.022;
      float pulpSpeck = smoothstep(0.92, 0.99, noise(uv * 130.0)) * 0.022;
      col += fiberH + fiberV - pulpSpeck;

      float vig = smoothstep(0.30, 0.96, length(uv - 0.5) * 1.28);
      col *= (1.0 - vig * mix(0.22, 0.32, uDanger));

      // 绝技释放时的国画金/墨辉光闪回
      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.52));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* 3D 张大千泼墨青绿群山着色器（域扭曲嶙峋峰峦 + 毛笔晕边 + 泼墨浓染/石青石绿渗化 + 干笔飞白 + 山腰断云） */
  const MOUNTAIN_VERT = `
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const MOUNTAIN_FRAG = `
    precision highp float;
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;

    uniform vec3 uCrestColor;
    uniform vec3 uBodyColor;
    uniform vec3 uMistColor;
    uniform vec3 uDangerTint;
    uniform vec3 uMineralColor;
    uniform float uGossamer;
    uniform float uDanger;
    uniform float uTime;
    uniform float uSeed;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.06 + vec2(3.7, 1.9);
        a *= 0.5;
      }
      return v * 1.14;
    }

    void main() {
      // 1. 域扭曲多阶嶙峋山脊轮廓（陡峭国画主峰 + 错落危崖，彻底告别平缓正弦波）
      float x = vUv.x * 6.4 + uSeed;
      float warpX = x + (fbm(vec2(x * 0.85, uSeed * 0.7)) - 0.5) * 1.35;
      float peakMacro = 1.0 - abs(sin(warpX * 0.92 + uSeed * 0.4));
      float peakSharp = pow(clamp(peakMacro, 0.0, 1.0), 1.45) * 0.36;
      float subCrag = pow(clamp(1.0 - abs(cos(warpX * 2.15 - uSeed * 0.9)), 0.0, 1.0), 1.6) * 0.19;
      float fbmRidge = (fbm(vec2(warpX * 1.9, uSeed + 2.3)) - 0.5) * 0.24;
      float ridge = 0.28 + peakSharp + subCrag + fbmRidge;

      // 画面正中留白透气，烘托主角、剑气与天际朱砂印日
      float centerDip = exp(-pow((vUv.x - 0.50) * 3.0, 2.0)) * 0.22;
      ridge = clamp(ridge - centerDip, 0.16, 0.90);

      // 毛笔湿墨晕边（生宣渗化毛糙羽化边缘，绝非矢量硬切线）
      float bleedMacro = (fbm(vec2(vUv.x * 16.0 + uSeed, vUv.y * 12.0)) - 0.5) * 0.055;
      float bleedFine  = (noise(vec2(vUv.x * 46.0, vUv.y * 34.0)) - 0.5) * 0.024;
      float edgeY = vUv.y + bleedMacro + bleedFine;
      float silAlpha = smoothstep(ridge + 0.036, ridge - 0.026, edgeY);
      if (silAlpha < 0.01) discard;

      // 2. 张大千泼墨青绿：域扭曲泼墨池（浓墨焦染 + 石青石绿有机渗化）
      float depthFromCrest = clamp((ridge - vUv.y) / max(0.18, ridge), 0.0, 1.0);
      vec2 inkCoord = vec2(vUv.x * 5.8 + uSeed, vUv.y * 4.6);
      vec2 inkWarp = vec2(
        fbm(inkCoord + vec2(1.4, 3.2)),
        fbm(inkCoord + vec2(5.1, -2.6))
      );
      float splashField = fbm(inkCoord + 1.55 * inkWarp);
      float ravineInk   = smoothstep(0.46, 0.84, fbm(inkCoord * 1.65 - 0.9 * inkWarp));

      vec3 crest   = mix(uCrestColor, uDangerTint, uDanger * 0.54);
      vec3 body    = mix(uBodyColor, uDangerTint * 1.32, uDanger * 0.46);
      vec3 mineral = mix(uMineralColor, vec3(0.58, 0.25, 0.20), uDanger * 0.65);
      vec3 mist    = mix(uMistColor, vec3(0.58, 0.36, 0.30), uDanger * 0.68);
      vec3 deepPool = mix(vec3(0.13, 0.16, 0.16), vec3(0.15, 0.07, 0.08), uDanger);

      // 基底青黛到山体淡墨过渡（低反差宋画水墨层次）
      vec3 col = mix(crest, body, smoothstep(0.04, 0.58, depthFromCrest));

      // 泼墨淡染（沿着山脊与山坳温润积墨）
      float crestPool = smoothstep(0.28, 0.0, depthFromCrest) * (0.42 + 0.58 * splashField);
      col = mix(col, deepPool, clamp((crestPool * 0.44 + ravineInk * 0.24) * (1.0 - uGossamer * 0.72), 0.0, 0.58));

      // 淡雅石青 / 淡黛矿物颜料顺着湿墨边缘自然流淌晕染
      float mineralWash = smoothstep(0.36, 0.76, splashField) * smoothstep(0.02, 0.34, depthFromCrest) * smoothstep(0.92, 0.30, depthFromCrest);
      col = mix(col, mineral, mineralWash * mix(0.42, 0.16, uGossamer));

      // 干笔飞白拉丝（斜向苍劲皴擦，露出若隐若现古绢留白）
      float feibaiN = noise(vec2(vUv.x * 24.0 + vUv.y * 11.0 + uSeed, vUv.y * 42.0 - vUv.x * 8.0));
      float feibaiStreak = smoothstep(0.68, 0.93, feibaiN) * smoothstep(0.06, 0.42, depthFromCrest) * (1.0 - uGossamer * 0.75);
      col = mix(col, mist, feibaiStreak * 0.24);

      // 古绢纤维微粒
      col += (noise(gl_FragCoord.xy * 0.32) - 0.5) * 0.024;

      // 3. 山腰断云留白（轻柔云岚从山腰缓漫截断，飘逸空灵）
      vec2 mistP = vec2(vUv.x * 4.4 + uTime * 0.024 + uSeed, vUv.y * 3.4);
      float driftMist = fbm(mistP + 0.75 * vec2(noise(mistP * 1.5), noise(mistP * 1.5 + 3.7)));
      float waistBand = smoothstep(0.62, 0.12, vUv.y + (driftMist - 0.5) * 0.30);
      col = mix(col, mist, waistBand * 0.90);

      // 顶部晕边略微淡透进古绢，山脚柔和消散进云海
      float softTopFade = smoothstep(0.01, 0.48, silAlpha);
      float finalAlpha = softTopFade * smoothstep(0.0, 0.28, vUv.y) * mix(0.88, 0.48, uGossamer);
      gl_FragColor = vec4(col, finalAlpha);
    }
  `;

  /* 体积流动水墨云海着色器（域扭曲翻涌流云，飘逸柔和） */
  const MIST_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uSeed;
    uniform vec3 uColor;
    uniform float uAlpha;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.03 + vec2(4.1, 2.3);
        a *= 0.5;
      }
      return v * 1.14;
    }
    void main() {
      vec2 p = vec2(vUv.x * 3.4 + uTime * uSpeed + uSeed, vUv.y * 2.1);
      vec2 q = vec2(fbm(p), fbm(p + vec2(3.2, -1.7) - vec2(uTime * uSpeed * 0.4, 0.0)));
      float n = fbm(p + 1.15 * q);
      float edgeY = smoothstep(0.0, 0.38, vUv.y) * smoothstep(1.0, 0.24, vUv.y);
      float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
      float puff = smoothstep(0.30, 0.78, n);
      float a = puff * edgeY * edgeX * uAlpha;
      if (a < 0.01) discard;
      // 云心柔润古绢、云底微含淡黛烟影（拒绝刺眼纯白）
      vec3 col = mix(uColor * 0.94, min(uColor * 1.03, vec3(0.865, 0.842, 0.790)), smoothstep(0.42, 0.82, n));
      gl_FragColor = vec4(col, a);
    }
  `;

  /* 云端泼墨仙崖着色器（域扭曲浓墨/青黛/石绿崖顶 + 无缝羽化消融进宣纸云海，零硬边几何感） */
  const CLIFF_SPLASH_VERT = `
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormalW;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vLocalPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const CLIFF_SPLASH_FRAG = `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormalW;
    varying vec2 vUv;

    uniform float uTime;
    uniform float uDanger;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.06 + vec2(6.3, 2.9);
        a *= 0.5;
      }
      return v * 1.14;
    }

    void main() {
      vec3 N = normalize(vNormalW);
      float topMask = smoothstep(0.32, 0.78, N.y);
      float radial = length(vLocalPos.xz);

      // 域扭曲泼墨岩石肌理（浓墨/青黛/石绿/宣白飞白）
      vec2 rockP = vWorldPos.xz * 0.68 + vec2(vWorldPos.y * 0.45, -vWorldPos.y * 0.35);
      vec2 warp = vec2(fbm(rockP + vec2(2.1, 1.3)), fbm(rockP + vec2(-3.4, 4.2)));
      float splash = fbm(rockP + 1.45 * warp);
      float feibai = noise(vec2(vWorldPos.x * 4.8 + vWorldPos.y * 2.2, vWorldPos.y * 9.5 + vWorldPos.z * 3.1));

      vec3 deepInk   = mix(vec3(0.18, 0.21, 0.21), vec3(0.18, 0.09, 0.09), uDanger);
      vec3 indigoInk = mix(vec3(0.32, 0.39, 0.38), vec3(0.32, 0.17, 0.16), uDanger);
      vec3 malachite = mix(vec3(0.42, 0.52, 0.48), vec3(0.50, 0.26, 0.21), uDanger);
      vec3 paperMist = mix(vec3(0.845, 0.822, 0.770), vec3(0.56, 0.36, 0.30), uDanger);

      // 崖顶轻盈青绿宣纸晕染，崖侧浓墨与石绿交错流淌
      vec3 rockCol = mix(deepInk, indigoInk, smoothstep(0.26, 0.72, splash));
      rockCol = mix(rockCol, malachite, smoothstep(0.48, 0.84, splash) * (0.45 + 0.45 * topMask));
      // 崖顶受光处揉入温润宣白与飞白
      float topPaperWash = topMask * (0.42 + 0.32 * smoothstep(0.2, 0.85, fbm(vWorldPos.xz * 0.9 + 1.5)));
      rockCol = mix(rockCol, paperMist * 0.94, topPaperWash * 0.68);
      rockCol = mix(rockCol, paperMist, smoothstep(0.68, 0.94, feibai) * (1.0 - topMask * 0.4) * 0.32);

      // 流动云雾自崖脚与外缘漫涌，将崖石无缝溶入宣纸云海
      float mistDrift = fbm(vec2(vWorldPos.x * 0.55 + uTime * 0.08, vWorldPos.y * 0.85 + vWorldPos.z * 0.45));
      float bottomFade = smoothstep(-2.95, -1.55, vWorldPos.y + (mistDrift - 0.5) * 0.85);
      float rimMist = smoothstep(1.95, 3.45, radial + (mistDrift - 0.5) * 0.95);
      float mistCover = clamp((1.0 - bottomFade) * 0.92 + rimMist * 0.78, 0.0, 1.0);

      vec3 finalCol = mix(rockCol, paperMist, mistCover);
      finalCol += (noise(gl_FragCoord.xy * 0.32) - 0.5) * 0.025;

      // 边缘与底部完全羽化透明，彻底消除多边形硬轮廓
      float radialAlpha = smoothstep(3.65, 2.35, radial + (mistDrift - 0.5) * 0.85);
      float heightAlpha = smoothstep(-3.05, -1.78, vWorldPos.y + (mistDrift - 0.5) * 0.65);
      float alpha = clamp(radialAlpha * heightAlpha * (0.86 + 0.14 * splash), 0.0, 0.90);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(finalCol, alpha);
    }
  `;

  /* 3D 地面手绘书法「破墨太极环」着色器（毛笔轻重粗细 + 飞白枯笔 + 柔墨外晕 + 流云太极气韵） */
  const ARRAY_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform float uPulse;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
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
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);

      // 缓慢流转的书法破墨主环（带毛笔顿挫粗细 + 留白收锋缺口）
      float rotA = ang + uTime * 0.24;
      float brushWobble = (fbm(vec2(cos(rotA) * 2.6 + 1.2, sin(rotA) * 2.6 + 4.1)) - 0.5) * 0.055;
      float rMain = r + brushWobble;

      // 笔压轻重变化（起笔浑厚、行笔流转、收笔飞白留白）
      float pressure = 0.55 + 0.45 * sin(rotA * 2.0 - 0.6) * cos(rotA * 1.0 + 0.4);
      float ensoGap = smoothstep(-0.88, -0.35, sin(rotA * 0.5 + 0.3));
      float strokeW = (0.022 + 0.044 * pressure) * (0.85 + uPulse * 0.25);

      // 干笔飞白笔丝纹理
      float bristle = noise(vec2(rotA * 9.5, rMain * 42.0));
      float feibaiCut = mix(1.0, smoothstep(0.28, 0.78, bristle), 0.38 + (1.0 - pressure) * 0.42);
      float mainRing = smoothstep(strokeW, strokeW * 0.14, abs(rMain - 0.78)) * feibaiCut * (0.25 + 0.75 * ensoGap);

      // 湿墨渗化柔晕
      float bleedGlow = smoothstep(0.14, 0.0, abs(rMain - 0.78)) * (0.20 + 0.16 * pressure) * (0.4 + 0.6 * ensoGap);

      // 内层游丝墨韵次环（逆向轻缓流转）
      float rotB = -ang + uTime * 0.38;
      float innerWobble = (noise(vec2(cos(rotB) * 3.2, sin(rotB) * 3.2)) - 0.5) * 0.045;
      float innerW = 0.014 + 0.020 * (0.5 + 0.5 * sin(rotB * 3.0));
      float innerBristle = smoothstep(0.32, 0.80, noise(vec2(rotB * 11.0, r * 36.0)));
      float innerRing = smoothstep(innerW, innerW * 0.12, abs(r + innerWobble - 0.50)) * (0.45 + 0.55 * innerBristle) * 0.68;

      // 太极流云气丝（双股旋舞淡墨灵气，飘逸柔美）
      float swirlField = sin(ang * 2.0 - r * 6.8 + uTime * 0.95 + brushWobble * 12.0);
      float swirlWisp = smoothstep(0.34, 0.96, swirlField) * smoothstep(0.68, 0.12, r) * smoothstep(0.04, 0.22, r);
      float mistN = fbm(p * 3.2 + vec2(uTime * 0.18, -uTime * 0.14));
      float qiFilaments = swirlWisp * smoothstep(0.32, 0.76, mistN) * (0.42 + uPulse * 0.35);

      float mask = clamp(mainRing + innerRing + qiFilaments, 0.0, 1.0);
      float softCenter = smoothstep(0.88, 0.05, r) * (0.07 + uPulse * 0.16);
      vec3 inkWash = mix(uColor * 0.72, uColor, smoothstep(0.25, 0.85, bristle));
      vec3 col = mix(inkWash, uAccent, clamp(uPulse * 0.60 + qiFilaments * 0.55 + innerRing * 0.35, 0.0, 1.0));
      float alpha = clamp(mask * (0.56 + uPulse * 0.34) + bleedGlow + softCenter, 0.0, 0.86);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 3D 狂草泼墨书法剑弧着色器（飞白枯笔拉丝 + 湿墨浓芯 + 石青/朱砂晕边 + 飞墨散点） */
  const SLASH_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uProgress; // 0 -> 1
    uniform vec3 uColor1;
    uniform vec3 uColor2;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 2; i++) {
        v += a * noise(p);
        p = p * 2.07 + vec2(4.3, 1.9);
        a *= 0.5;
      }
      return v * 1.25;
    }

    void main() {
      // u = 沿弧线长度(0..1), v = 剑气宽度(0..1)
      float head = clamp(uProgress * 1.58, 0.0, 1.18);
      float tail = clamp((uProgress - 0.16) * 1.36, 0.0, 1.05);
      float along = smoothstep(tail, tail + 0.24, vUv.x) * smoothstep(head + 0.04, head - 0.11, vUv.x);
      if (along < 0.01) discard;

      // 狂草笔锋顿挫：起笔蓄势、腰腹泼墨张扬、收笔锐尖拖丝
      float uClamped = clamp(vUv.x, 0.0, 1.0);
      float pressureWave = 0.78 + 0.28 * sin(uClamped * 9.4 + 0.8);
      float taper = pow(sin(uClamped * 3.14159), 0.76) * smoothstep(0.0, 0.10, uClamped) * smoothstep(1.0, 0.80, uClamped) * pressureWave;

      // 沿弧向干笔飞白笔毫拉丝（高纵横比噪声模拟狼毫分叉）
      float bristleStreak = noise(vec2(vUv.x * 13.0, vUv.y * 24.0));
      float splashEdge = fbm(vec2(vUv.x * 16.0, vUv.y * 7.5));
      float centerDist = abs(vUv.y - 0.5) * 2.0;

      // 湿墨浓芯 + 飞白拉丝主体
      float outerShape = smoothstep(taper * 0.96, taper * 0.14, centerDist - (splashEdge - 0.5) * 0.34);
      float dryCut = mix(1.0, smoothstep(0.24, 0.74, bristleStreak), smoothstep(0.18, 0.85, centerDist) * 0.65 + (1.0 - uClamped) * 0.28);
      float brushMask = outerShape * dryCut;

      // 尾随飞墨散点（泼墨甩出的细碎水墨珠）
      vec2 dropCell = floor(vec2(vUv.x * 26.0, vUv.y * 11.0));
      vec2 dropLocal = fract(vec2(vUv.x * 26.0, vUv.y * 11.0)) - 0.5;
      float dropRand = hash(dropCell);
      float dropR = 0.16 + 0.14 * hash(dropCell + 17.3);
      float dropMask = step(0.84, dropRand) * smoothstep(dropR, dropR * 0.35, length(dropLocal))
                     * smoothstep(0.25, 0.88, centerDist) * smoothstep(0.98, 0.62, centerDist) * taper;

      // 浓墨聚锋 -> 石青/朱砂晕边 -> 宣白剑气寒芯
      float core = smoothstep(0.30, 0.02, centerDist) * taper;
      float wetRim = smoothstep(0.24, 0.78, centerDist) * (0.65 + 0.35 * splashEdge);
      vec3 col = mix(uColor2, uColor1, clamp(wetRim, 0.0, 1.0));
      col = mix(col, vec3(0.99, 0.96, 0.90), core * 0.70);
      // 墨点偏深墨/主色调
      col = mix(col, mix(uColor2, uColor1, 0.45), dropMask * 0.85);

      float fadeOut = 1.0 - smoothstep(0.56, 1.0, uProgress);
      float alpha = along * clamp(brushMask + dropMask * 0.82, 0.0, 1.0) * fadeOut;
      if (alpha < 0.025) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
    }
  `;

  /* 人剑合一飘逸水墨仙绸灵带着色器（半透游丝墨晕 + 飞白流光，令高阶飞剑轻灵鲜活） */
  const SILK_TRAIL_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uPulse;
    uniform vec3 uInkColor;
    uniform vec3 uAccentColor;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
    }

    void main() {
      // 沿绸带长度两头收尖，中部随风流动水墨飞白
      float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
      float across = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
      float flow = noise(vec2(vUv.x * 7.5 - uTime * uSpeed, vUv.y * 4.5));
      float wisp = noise(vec2(vUv.x * 16.0 - uTime * uSpeed * 1.4, vUv.y * 9.0));
      float ribbon = pow(across, 1.45) * ends * (0.48 + 0.52 * smoothstep(0.22, 0.82, flow));
      float streak = pow(across, 2.6) * ends * smoothstep(0.45, 0.88, wisp);

      vec3 col = mix(uInkColor, uAccentColor, clamp(0.32 + 0.55 * flow + uPulse * 0.42, 0.0, 1.0));
      col = mix(col, vec3(0.88, 0.85, 0.79), streak * (0.36 + uPulse * 0.26));
      vec3 luma = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
      col = mix(col, mix(luma, vec3(0.82, 0.79, 0.73), 0.14), 0.26);

      float alpha = clamp(ribbon * (0.28 + uPulse * 0.28) + streak * 0.22, 0.0, 0.68);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* 3D 环绕剑气灵带光环着色器（双交错斜环 + 流动灵光飞白 shimmer） */
  const QI_RIBBON_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uPulse;
    uniform vec3 uColor;
    uniform vec3 uAccent;

    void main() {
      // 沿环向流淌的剑气波纹（双谐波错相营造连绵游丝收尖气韵）
      float flow1 = sin((vUv.x * 6.28318 * 2.0) - uTime * uSpeed) * 0.5 + 0.5;
      float flow2 = sin((vUv.x * 6.28318 * 5.0) + uTime * uSpeed * 1.45) * 0.5 + 0.5;
      float ribbon = smoothstep(0.24, 0.94, flow1 * 0.65 + flow2 * 0.35);

      // 丝带横向中心锐利剑气丝线、两侧收尖留白
      float across = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
      float core = pow(across, 2.05) * (0.55 + 0.45 * ribbon);

      // 间歇流动的古金/素宣流光节点
      float shimmer = pow(smoothstep(0.58, 1.0, flow1 * flow2), 1.9);
      vec3 col = mix(uColor, uAccent, clamp(shimmer * 0.68 + uPulse * 0.42, 0.0, 1.0));
      col = mix(col, vec3(0.88, 0.85, 0.79), core * shimmer * 0.42);
      vec3 luma = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
      col = mix(col, mix(luma, vec3(0.82, 0.79, 0.73), 0.14), 0.26);

      float alpha = core * (0.20 + ribbon * 0.46 + uPulse * 0.22);
      if (alpha < 0.025) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.76));
    }
  `;

  /* 3D-to-2D 仙侠神兵剑身专属着色器（寒钢三阶色块 + 剑脊流光寒芒 + 铭文灵纹 + 刃口寒芒 + 宣纸墨韵） */
  const BLADE_NPR_FRAG = `
    precision highp float;
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec3 vWorldPos;
    varying vec2 vUv;

    uniform vec3 uLitColor;
    uniform vec3 uMidColor;
    uniform vec3 uShadowColor;
    uniform vec3 uInkColor;
    uniform vec3 uRimColor;
    uniform vec3 uRuneColor;
    uniform vec3 uLightDir;
    uniform float uTime;
    uniform float uRimStrength;
    uniform float uSlashFlare;
    uniform float uOpacity;
    uniform float uFogDepth;
    uniform vec3 uFogColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(vViewPos);
      vec3 L = normalize(uLightDir);
      vec3 H = normalize(L + V);

      // 1. 水墨国画剑身设色（柔和笔染晕开，弱化 3D 硬金属棱面反差）
      float ndl = dot(N, L) * 0.5 + 0.5;
      float band1 = smoothstep(0.22, 0.52, ndl);
      float band2 = smoothstep(0.48, 0.82, ndl);
      vec3 bShadow = mix(uShadowColor, uMidColor, 0.24);
      vec3 bLit = mix(uLitColor, uMidColor, 0.22);
      vec3 col = mix(bShadow, uMidColor, band1);
      col = mix(col, bLit, band2);
      col = mix(col, uMidColor, 0.12);

      // 2. 温润素银宣光轻掠（收敛刺眼 3D 金属高光，保留纸本画意剑气）
      float anisoSpec = pow(max(dot(N, H), 0.0), 18.0);
      float crispSpec = smoothstep(0.28, 0.56, anisoSpec);
      float sweepPhase = fract(uTime * 0.34);
      float sweepPos = sweepPhase * 1.65 - 0.32;
      float diagCoord = vUv.y + (vUv.x - 0.5) * 0.26;
      float sweepMain = exp(-pow((diagCoord - sweepPos) * 10.5, 2.0));
      float sweepEcho = exp(-pow((diagCoord - sweepPos + 0.13) * 22.0, 2.0)) * 0.42;
      float steelSheen = clamp((sweepMain + sweepEcho) * (0.36 + 0.44 * ndl) + crispSpec * 0.28, 0.0, 0.82);
      vec3 antiqueSilver = mix(bLit, vec3(0.86, 0.85, 0.80), 0.62);
      col = mix(col, antiqueSilver, steelSheen * 0.38);

      // 3. 剑脊淡雅铭文灵纹（石青/古金微韵，不抢画卷素雅主调）
      float centerDist = abs(vUv.x - 0.5);
      float fullerMask = smoothstep(0.082, 0.016, centerDist);
      float fullerBounds = smoothstep(0.03, 0.11, vUv.y) * smoothstep(0.95, 0.80, vUv.y);
      float dashWave = sin(vUv.y * 38.0 - uTime * 3.2);
      float glyphRhythm = smoothstep(-0.18, 0.55, dashWave) * (0.68 + 0.32 * cos(vUv.y * 16.0 - uTime * 1.6));
      float runeGlow = fullerMask * fullerBounds * (0.24 + 0.64 * glyphRhythm);
      float spineCore = smoothstep(0.028, 0.0, centerDist) * fullerBounds * (0.36 + 0.48 * glyphRhythm);
      col = mix(col, uRuneColor, clamp(runeGlow * (0.56 + uSlashFlare * 0.28), 0.0, 0.78));
      col = mix(col, vec3(0.88, 0.86, 0.80), clamp(spineCore * 0.34, 0.0, 0.56));

      // 4. 刃口素宣寒芒（收敛荧光刃线，化作工笔银宣勾锋）
      float edgeMask = smoothstep(0.35, 0.465, centerDist);
      float tipGleam = smoothstep(0.84, 0.99, vUv.y) * 0.44;
      float razorGlow = clamp(edgeMask * 0.78 + tipGleam, 0.0, 1.0);
      vec3 razorCol = mix(uRimColor, vec3(0.86, 0.85, 0.80), 0.64);
      col = mix(col, razorCol, razorGlow * (0.32 + 0.18 * steelSheen + uSlashFlare * 0.24));

      // 5. 降饱和 ~30% 收敛至国风矿物玉青 / 淡靛 / 沉金水墨画意 + 古绢肌理
      vec3 luma = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
      col = mix(col, mix(luma, vec3(0.84, 0.81, 0.75), 0.16), 0.30);
      col = mix(col, min(col, vec3(0.88, 0.86, 0.81)), 0.42);

      float silkH = (noise2(gl_FragCoord.xy * vec2(0.42, 0.18)) - 0.5) * 0.026;
      float silkV = (noise2(gl_FragCoord.xy * vec2(0.18, 0.42)) - 0.5) * 0.020;
      col += silkH + silkV;

      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);
      float inkEdge = smoothstep(0.48, 0.82, fresnel) * (1.0 - razorGlow * 0.52);
      col = mix(col, uInkColor, inkEdge * 0.46);

      vec3 calmRim = mix(uRimColor, vec3(0.85, 0.83, 0.77), 0.34);
      float qiRim = smoothstep(0.46, 0.88, fresnel) * (uRimStrength * 0.50);
      col = mix(col, calmRim, clamp(qiRim * (0.48 + uSlashFlare * 0.36), 0.0, 0.52));

      if (uSlashFlare > 0.01) {
        col = mix(col, mix(uRuneColor, vec3(0.89, 0.86, 0.79), 0.55), clamp(uSlashFlare * 0.24, 0.0, 0.36));
      }

      col = mix(col, uFogColor, 0.07);

      if (uFogDepth > 0.001) {
        float dist = length(vViewPos);
        float fogAmt = smoothstep(7.5, uFogDepth, dist);
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.85));
      }

      gl_FragColor = vec4(col, uOpacity);
    }
  `;

  /* 本命主飞剑极薄流光剑气外芒着色器（仅主飞剑挂载，挥斩时骤燃） */
  const BLADE_AURA_FRAG = `
    precision highp float;
    varying vec3 vNormalW;
    varying vec3 vViewPos;
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform float uTime;
    uniform float uPulse;

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(vViewPos);
      float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);
      float edgeBand = smoothstep(0.32, 0.50, abs(vUv.x - 0.5));
      float flow = 0.62 + 0.38 * sin(vUv.y * 14.0 - uTime * 5.2);
      float baseFade = smoothstep(0.0, 0.10, vUv.y);
      float mask = clamp(fresnel * 0.78 + edgeBand * 0.52, 0.0, 1.0) * flow * baseFade;
      vec3 col = mix(uColor, uAccent, clamp(edgeBand * 0.45 + uPulse * 0.55, 0.0, 1.0));
      vec3 luma = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
      col = mix(col, mix(luma, vec3(0.84, 0.81, 0.75), 0.16), 0.30);
      float alpha = mask * (0.10 + uPulse * 0.30);
      if (alpha < 0.015) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
    }
  `;

  /* --------------------------------------------------------------------------
     2. 工具函数：水墨材质工厂 + 背面描边辅助 + 3D 几何体构建器
     -------------------------------------------------------------------------- */
  const LIGHT_DIR = new THREE.Vector3(0.55, 0.85, 0.62).normalize();
  const INK_DARK = new THREE.Color('#1a1815');
  const FOG_PEACE = new THREE.Color('#d8d2c3');
  const FOG_DANGER = new THREE.Color('#5a3931');

  // 预分配模块级复写向量/颜色，彻底消除主循环 GC 分配
  const _fogCol = new THREE.Color();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _v4 = new THREE.Vector3();
  const _v5 = new THREE.Vector3();
  const _v6 = new THREE.Vector3();
  const _embryoRestPos = new THREE.Vector3(-1.02, 1.84, -0.34);
  const _heroTarget = new THREE.Vector3(0, 0.15, 0.35);
  const _upAxis = new THREE.Vector3(0, 1, 0);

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

  // 扁平化追踪所有水墨/描边材质，避免每帧全场景树遍历
  const trackedMats = [];
  function trackShaderMat(mat) {
    mat._disposed = false;
    mat.addEventListener('dispose', () => { mat._disposed = true; });
    trackedMats.push(mat);
    return mat;
  }

  function disposeGroupResources(obj) {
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

  function makeInkMat(opts = {}) {
    return trackShaderMat(new THREE.ShaderMaterial({
      vertexShader: INK_NPR_VERT,
      fragmentShader: INK_NPR_FRAG,
      transparent: opts.opacity !== undefined && opts.opacity < 1,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: {
        uLitColor:    { value: new THREE.Color(opts.lit || '#f4eee2') },
        uMidColor:    { value: new THREE.Color(opts.mid || '#c7d6cf') },
        uShadowColor: { value: new THREE.Color(opts.shadow || '#4e635d') },
        uInkColor:    { value: new THREE.Color(opts.ink || '#1b1815') },
        uRimColor:    { value: new THREE.Color(opts.rim || '#7ad4b8') },
        uLightDir:    { value: LIGHT_DIR.clone() },
        uTime:        { value: 0 },
        uWindAmp:     { value: opts.windAmp || 0 },
        uRimStrength: { value: opts.rimStrength !== undefined ? opts.rimStrength : 0.45 },
        uCunfa:       { value: opts.cunfa || 0 },
        uHitFlash:    { value: 0 },
        uOpacity:     { value: opts.opacity !== undefined ? opts.opacity : 1.0 },
        uFogDepth:    { value: opts.fogDepth || 0 },
        uFogColor:    { value: FOG_PEACE.clone() },
      },
    }));
  }

  function makeOutlineMat(width = 0.032, color = '#191613', windAmp = 0, opacity = 1.0) {
    return trackShaderMat(new THREE.ShaderMaterial({
      vertexShader: OUTLINE_VERT,
      fragmentShader: OUTLINE_FRAG,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uOutlineWidth: { value: width },
        uOutlineColor: { value: new THREE.Color(color) },
        uTime:         { value: 0 },
        uWindAmp:      { value: windAmp },
        uOpacity:      { value: opacity },
      },
    }));
  }

  function makeOutlinedMesh(geo, inkOpts, outlineWidth = 0.028, outlineColor = '#191613') {
    const group = new THREE.Group();
    const mainMat = makeInkMat(inkOpts);
    const mesh = new THREE.Mesh(geo, mainMat);
    group.add(mesh);
    if (outlineWidth > 0) {
      const outMat = makeOutlineMat(outlineWidth, outlineColor, inkOpts.windAmp || 0, inkOpts.opacity !== undefined ? inkOpts.opacity : 1.0);
      const outMesh = new THREE.Mesh(geo, outMat);
      group.add(outMesh);
      group.userData.outlineMat = outMat;
    }
    group.userData.inkMat = mainMat;
    group.userData.mesh = mesh;
    return group;
  }

  function makeBladeMat(opts = {}) {
    return trackShaderMat(new THREE.ShaderMaterial({
      vertexShader: INK_NPR_VERT,
      fragmentShader: BLADE_NPR_FRAG,
      transparent: opts.opacity !== undefined && opts.opacity < 1,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: {
        uLitColor:    { value: new THREE.Color(opts.lit || '#f4faf8') },
        uMidColor:    { value: new THREE.Color(opts.mid || '#4c8e7c') },
        uShadowColor: { value: new THREE.Color(opts.shadow || '#1d3430') },
        uInkColor:    { value: new THREE.Color(opts.ink || '#12100e') },
        uRimColor:    { value: new THREE.Color(opts.rim || '#84ebd0') },
        uRuneColor:   { value: new THREE.Color(opts.rune || opts.rim || '#84ebd0') },
        uLightDir:    { value: LIGHT_DIR.clone() },
        uTime:        { value: 0 },
        uWindAmp:     { value: 0 },
        uRimStrength: { value: opts.rimStrength !== undefined ? opts.rimStrength : 0.86 },
        uSlashFlare:  { value: 0 },
        uOpacity:     { value: opts.opacity !== undefined ? opts.opacity : 1.0 },
        uFogDepth:    { value: opts.fogDepth || 0 },
        uFogColor:    { value: FOG_PEACE.clone() },
      },
    }));
  }

  function makeBladeAuraMat(color = '#6ad3b7', accent = '#fff4c8') {
    return trackShaderMat(new THREE.ShaderMaterial({
      vertexShader: INK_NPR_VERT,
      fragmentShader: BLADE_AURA_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uColor:   { value: new THREE.Color(color) },
        uAccent:  { value: new THREE.Color(accent) },
        uTime:    { value: 0 },
        uWindAmp: { value: 0 },
        uPulse:   { value: 0 },
      },
    }));
  }

  function makeBladeOutlinedMesh(geo, bladeOpts, outlineWidth = 0.028, outlineColor = '#12100e') {
    const group = new THREE.Group();
    const bladeMat = makeBladeMat(bladeOpts);
    const mesh = new THREE.Mesh(geo, bladeMat);
    group.add(mesh);
    if (outlineWidth > 0) {
      const outMat = makeOutlineMat(outlineWidth, outlineColor, 0, bladeOpts.opacity !== undefined ? bladeOpts.opacity : 1.0);
      const outMesh = new THREE.Mesh(geo, outMat);
      group.add(outMesh);
      group.userData.outlineMat = outMat;
    }
    group.userData.bladeMat = bladeMat;
    group.userData.mesh = mesh;
    return group;
  }

  /* 真正带中脊棱线的国风古剑「宽根微收腰再放阔锋」3D 八面菱脊叶刃几何体 */
  function createBeveledBladeGeo(length = 2.0, width = 0.24, thickness = 0.085, tipRatio = 0.25) {
    const hw = width * 0.5;
    const ht = thickness * 0.5;
    const shRatio = Math.max(0.55, Math.min(0.86, 1.0 - tipRatio));

    // 4 段截面（剑根宽 -> 下腰微收 -> 剑腹放展 -> 锋肩放阔）+ 锐利剑尖
    const stations = [
      { y: 0.0,               w: hw * 1.06, t: ht * 1.24 }, // 0: 剑根（吞口咬合处）
      { y: length * 0.28,     w: hw * 0.84, t: ht * 1.02 }, // 1: 收腰（优雅古剑弧线）
      { y: length * 0.58,     w: hw * 0.96, t: ht * 0.92 }, // 2: 中腹微展
      { y: length * shRatio,  w: hw * 1.04, t: ht * 0.80 }, // 3: 放阔剑肩（叶刃蓄势）
    ];

    const positions = [];
    const uvs = [];

    function pushTri(pA, uvA, pB, uvB, pC, uvC) {
      positions.push(pA[0], pA[1], pA[2], pB[0], pB[1], pB[2], pC[0], pC[1], pC[2]);
      uvs.push(uvA[0], uvA[1], uvB[0], uvB[1], uvC[0], uvC[1]);
    }

    function ringVerts(st) {
      const vNorm = st.y / length;
      return {
        p: [
          [0, st.y, st.t],   // 0: 前脊
          [st.w, st.y, 0],   // 1: 右刃
          [0, st.y, -st.t],  // 2: 后脊
          [-st.w, st.y, 0],  // 3: 左刃
        ],
        // 精确按各截面局部半宽归一化 UV.x，使铭文灵纹与刃口寒芒严密贴合收腰曲线
        uv: [
          [0.5, vNorm],
          [1.0, vNorm],
          [0.5, vNorm],
          [0.0, vNorm],
        ],
      };
    }

    const ringsData = stations.map(ringVerts);

    // 剑身三节共 12 组菱脊斜面（每节 4 面 x 2 三角）
    for (let s = 0; s < ringsData.length - 1; s++) {
      const lo = ringsData[s];
      const hi = ringsData[s + 1];
      for (let f = 0; f < 4; f++) {
        const nf = (f + 1) % 4;
        pushTri(hi.p[f], hi.uv[f], lo.p[f], lo.uv[f], lo.p[nf], lo.uv[nf]);
        pushTri(hi.p[f], hi.uv[f], lo.p[nf], lo.uv[nf], hi.p[nf], hi.uv[nf]);
      }
    }

    // 锋锐四面剑尖
    const topRing = ringsData[ringsData.length - 1];
    const tipP = [0, length, 0];
    const tipUv = [0.5, 1.0];
    for (let f = 0; f < 4; f++) {
      const nf = (f + 1) % 4;
      pushTri(tipP, tipUv, topRing.p[f], topRing.uv[f], topRing.p[nf], topRing.uv[nf]);
    }

    // 剑根封底
    const baseRing = ringsData[0];
    const botCenter = [0, 0, 0];
    const botUv = [0.5, 0.0];
    for (let f = 0; f < 4; f++) {
      const nf = (f + 1) % 4;
      pushTri(botCenter, botUv, baseRing.p[nf], baseRing.uv[nf], baseRing.p[f], baseRing.uv[f]);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  /* 3D 弧形剑气飘带几何体（供书法飞白斩击使用） */
  function createSlashRibbonGeo(radius = 2.4, width = 0.72, arcAngle = Math.PI * 0.92, segs = 28) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const halfArc = arcAngle * 0.5;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = -halfArc + t * arcAngle;
      const rIn = radius - width * 0.5;
      const rOut = radius + width * 0.5;
      const c = Math.cos(a), s = Math.sin(a);
      positions.push(c * rIn, 0, s * rIn);
      uvs.push(t, 0);
      positions.push(c * rOut, 0.08 * Math.sin(t * Math.PI), s * rOut);
      uvs.push(t, 1);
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

  /* 3D 喀斯特山水剑峰几何体 */
  function createMountainPeakGeo(radius = 3.0, height = 6.5, seed = 1.0) {
    const geo = new THREE.ConeGeometry(radius, height, 14, 7, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const hNorm = (y + height * 0.5) / height; // 0..1
      const ang = Math.atan2(z, x);
      const ridge = 1.0 + 0.28 * Math.sin(ang * 3.0 + seed) + 0.16 * Math.cos(ang * 5.0 - seed * 1.7 + hNorm * 3.2);
      const twist = Math.sin(hNorm * 3.14 + seed) * 0.28;
      pos.setX(i, x * ridge + twist);
      pos.setZ(i, z * ridge * 0.65);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 构建 6 大战法牧专精 + 经典引仙剑 真 3D 仙侠神兵（专属寒钢符文着色器 + 吞口 + 飞翼剑格 + 缠丝剑柄 + 灵珠剑首 + 双段飘动朱砂剑穗） */
  function build3DSword(shape = 'classic', pal = {}, opts = {}) {
    const group = new THREE.Group();
    const withAura = Boolean(opts && opts.withAura);
    const bladeLit = pal.blade || '#f0f8f5';
    const bladeMid = pal.edge || '#3a7e6e';
    const bladeShd = '#1b302c';
    const guardMid = pal.guard || '#c49338';
    const rimCol = pal.vfx || '#76e8c8';
    const animated = [];

    let len = 2.22, wid = 0.26, thk = 0.09, tipRatio = 0.26;
    let bLit = bladeLit, bMid = bladeMid, bShd = bladeShd, bRune = rimCol, bRim = rimCol;
    let gLit = '#f4dc98', gMid = guardMid, gShd = '#3d2a12';
    let collarGemCol = { lit: '#b8ffea', mid: '#3da88c', shadow: '#164538', rim: '#dcfff4' };
    let pommelCol = { lit: '#ffbe82', mid: '#b5382a', shadow: '#4a140e', rim: '#ffdc9e' };
    let auraCol = rimCol, auraAccent = '#fff5cf';

    if (shape === 'heavy') {
      len = 2.48; wid = 0.50; thk = 0.15; tipRatio = 0.20;
      bLit = '#e9dcc6'; bMid = '#5c493a'; bShd = '#1d1511'; bRune = '#ff8c38'; bRim = '#ffb552';
      gLit = '#e2b05c'; gMid = '#733126'; gShd = '#24110e';
      collarGemCol = { lit: '#ffe08a', mid: '#d94826', shadow: '#54150a', rim: '#fff0b2' };
      pommelCol = { lit: '#ffd478', mid: '#c43a24', shadow: '#4a120a', rim: '#ffea9c' };
      auraCol = '#ff7b32'; auraAccent = '#ffe8a3';
    } else if (shape === 'shield') {
      len = 2.18; wid = 0.36; thk = 0.12; tipRatio = 0.24;
      bLit = '#fcf3de'; bMid = '#c29038'; bShd = '#382812'; bRune = '#ffe388'; bRim = '#ffe79e';
      gLit = '#fae4a8'; gMid = '#a87b28'; gShd = '#36260e';
      collarGemCol = { lit: '#ff9c82', mid: '#c43426', shadow: '#4d130d', rim: '#ffd2c2' };
      pommelCol = { lit: '#fff0b5', mid: '#c99430', shadow: '#4a330e', rim: '#fff7d4' };
      auraCol = '#f2c352'; auraAccent = '#fff8d4';
    } else if (shape === 'thunder') {
      len = 2.45; wid = 0.22; thk = 0.085; tipRatio = 0.28;
      bLit = '#f5eeff'; bMid = '#7a4bc2'; bShd = '#23133d'; bRune = '#e8a8ff'; bRim = '#d59eff';
      gLit = '#f4d98c'; gMid = '#6b3ca6'; gShd = '#211138';
      collarGemCol = { lit: '#f4d8ff', mid: '#9e5cf0', shadow: '#351463', rim: '#ffffff' };
      pommelCol = { lit: '#ecc4ff', mid: '#8446cf', shadow: '#2b134d', rim: '#f8e6ff' };
      auraCol = '#b87cff'; auraAccent = '#ffe89c';
    } else if (shape === 'bagua') {
      len = 2.30; wid = 0.25; thk = 0.09; tipRatio = 0.26;
      bLit = '#edf7ff'; bMid = '#366d9c'; bShd = '#152940'; bRune = '#8ce2ff'; bRim = '#a2ecff';
      gLit = '#f5dea0'; gMid = '#36658c'; gShd = '#15293d';
      collarGemCol = { lit: '#d2f5ff', mid: '#4aa0d6', shadow: '#163854', rim: '#ffffff' };
      pommelCol = { lit: '#ffe8a3', mid: '#c99434', shadow: '#45300e', rim: '#fff5cf' };
      auraCol = '#66ccff'; auraAccent = '#fff0b8';
    } else if (shape === 'talisman') {
      len = 2.26; wid = 0.25; thk = 0.09; tipRatio = 0.26;
      bLit = '#fbf0dc'; bMid = '#b84232'; bShd = '#421712'; bRune = '#ffca52'; bRim = '#ff8c5e';
      gLit = '#f0cc7c'; gMid = '#9e6b24'; gShd = '#38230e';
      collarGemCol = { lit: '#ffe48a', mid: '#cf402c', shadow: '#4f150e', rim: '#fff2b8' };
      pommelCol = { lit: '#ffe28c', mid: '#c93e2b', shadow: '#4d150e', rim: '#fff0b8' };
      auraCol = '#eb5e38'; auraAccent = '#ffe896';
    } else if (shape === 'lotus') {
      len = 2.28; wid = 0.24; thk = 0.085; tipRatio = 0.27;
      bLit = '#f6fffb'; bMid = '#4ead90'; bShd = '#194538'; bRune = '#b8ffe6'; bRim = '#a8fae0';
      gLit = '#f6fffb'; gMid = '#4fa68b'; gShd = '#1a473a';
      collarGemCol = { lit: '#f5fffb', mid: '#63d6b4', shadow: '#1c5444', rim: '#ffffff' };
      pommelCol = { lit: '#d4ffef', mid: '#42a386', shadow: '#174235', rim: '#f0fff9' };
      auraCol = '#6ef0c8'; auraAccent = '#fff5cf';
    }

    // 1. 立体八面菱脊神兵剑身（定制仙侠寒钢符文着色器 + 徽墨反壳描边）
    const bladeGeo = createBeveledBladeGeo(len, wid, thk, tipRatio);
    const blade = makeBladeOutlinedMesh(
      bladeGeo,
      { lit: bLit, mid: bMid, shadow: bShd, rune: bRune, rim: bRim, rimStrength: 0.90, ink: '#12100e' },
      0.028,
      '#12100e'
    );
    blade.position.y = 0.08;
    group.add(blade);
    group.userData.bladeMat = blade.userData.bladeMat;

    // 1b. 本命主飞剑极薄流光剑气外芒（仅 withAura 开启，挥斩时骤燃，副剑不挂载以保持 60fps 极速干净）
    if (withAura) {
      const auraMat = makeBladeAuraMat(auraCol, auraAccent);
      const auraMesh = new THREE.Mesh(bladeGeo, auraMat);
      auraMesh.position.y = 0.06;
      auraMesh.scale.set(1.24, 1.045, 1.48);
      group.add(auraMesh);
      group.userData.bladeAuraMat = auraMat;
    }

    // 2. 雕花鎏金青铜吞口（阶梯式咬合剑根 + 中央镶嵌灵珠）
    const collarGeo = new THREE.CylinderGeometry(wid * 0.56, wid * 0.76, 0.20, 6);
    const collar = makeOutlinedMesh(
      collarGeo,
      { lit: gLit, mid: gMid, shadow: gShd, rim: '#fff0bd', rimStrength: 0.72 },
      0.018
    );
    collar.scale.set(1.0, 1.0, Math.max(0.46, (thk * 1.65) / (wid * 0.76)));
    collar.position.y = 0.16;
    group.add(collar);

    const collarRim = makeOutlinedMesh(
      new THREE.BoxGeometry(wid * 1.18, 0.055, thk * 1.48),
      { lit: '#fff0bc', mid: '#c99636', shadow: '#422d0e', rim: '#fff8d6' },
      0.012
    );
    collarRim.position.y = 0.25;
    group.add(collarRim);

    const collarGem = makeOutlinedMesh(
      new THREE.OctahedronGeometry(Math.min(0.088, wid * 0.28), 0),
      collarGemCol,
      0.011
    );
    collarGem.position.set(0, 0.16, thk * 0.92 + 0.03);
    group.add(collarGem);

    // 3. 六大专精 + 古剑胚 标志性 3D 飞翼剑格与环绕灵器
    if (shape === 'heavy') {
      // 巨阙重锋：厚重玄铁心核 + 双翼锯齿铁翅护手 + 分层青铜翼鳍 + 炽焰晶核 + 2 枚环绕熔铁剑片
      const centerBlock = makeOutlinedMesh(
        new THREE.BoxGeometry(0.62, 0.22, 0.24),
        { lit: '#7a685c', mid: '#3a2c24', shadow: '#16100d', rim: '#f0b254', rimStrength: 0.75 },
        0.022
      );
      centerBlock.position.y = 0.02;
      group.add(centerBlock);

      for (const side of [-1, 1]) {
        const wingMain = makeOutlinedMesh(
          new THREE.ConeGeometry(0.16, 0.64, 4),
          { lit: '#635348', mid: '#2b201b', shadow: '#120c09', rim: '#ffaa48', rimStrength: 0.8 },
          0.020
        );
        wingMain.position.set(side * 0.48, 0.16, 0);
        wingMain.rotation.z = -side * 1.12;
        wingMain.scale.set(0.85, 1.0, 0.48);
        group.add(wingMain);

        const bronzeFin = makeOutlinedMesh(
          new THREE.ConeGeometry(0.11, 0.44, 4),
          { lit: '#f0c66c', mid: '#9e5428', shadow: '#38190d', rim: '#ffe094' },
          0.014
        );
        bronzeFin.position.set(side * 0.42, -0.05, 0.02);
        bronzeFin.rotation.z = -side * 1.78;
        bronzeFin.scale.set(0.75, 1.0, 0.42);
        group.add(bronzeFin);
      }

      const coreFrame = makeOutlinedMesh(
        new THREE.TorusGeometry(0.16, 0.026, 6, 8),
        { lit: '#f7d47c', mid: '#b07b28', shadow: '#3d280d' },
        0.010
      );
      coreFrame.position.set(0, 0.04, 0.12);
      group.add(coreFrame);

      const core = makeOutlinedMesh(
        new THREE.OctahedronGeometry(0.135, 0),
        { lit: '#fff0a8', mid: '#e04a24', shadow: '#541309', rim: '#ffdc82', rimStrength: 1.1 },
        0.014
      );
      core.position.set(0, 0.04, 0.13);
      group.add(core);

      // 2 枚环绕熔铁剑片
      const shardOrbit = new THREE.Group();
      shardOrbit.position.y = 1.28;
      const shardGeo = createBeveledBladeGeo(0.56, 0.14, 0.045, 0.30);
      for (let i = 0; i < 2; i++) {
        const sd = i === 0 ? -1 : 1;
        const shard = makeBladeOutlinedMesh(
          shardGeo,
          { lit: '#f2dec2', mid: '#6e4934', shadow: '#21140e', rune: '#ff8a34', rim: '#ffbe5c' },
          0.014
        );
        shard.position.set(sd * 0.56, sd * 0.18, 0);
        shard.rotation.z = sd * 0.24;
        shardOrbit.add(shard);
      }
      group.add(shardOrbit);
      animated.push((t) => {
        shardOrbit.rotation.y = t * 1.9;
        shardOrbit.position.y = 1.28 + Math.sin(t * 2.8) * 0.10;
        core.rotation.y = t * 2.2;
      });
    } else if (shape === 'shield') {
      // 镇岳盾剑：三层雕花鎏金青铜鸢盾剑格（飞翼侧饰 + 外层六棱鸢盾 + 内层浮雕金盾 + 朱红宝珠）+ 2 枚中段环绕浮空小金盾
      for (const side of [-1, 1]) {
        const crest = makeOutlinedMesh(
          new THREE.ConeGeometry(0.14, 0.56, 4),
          { lit: '#fae3a4', mid: '#b5842c', shadow: '#3d2b0e', rim: '#fff2c4' },
          0.018
        );
        crest.position.set(side * 0.48, 0.16, -0.02);
        crest.rotation.z = -side * 0.98;
        crest.scale.set(0.8, 1.0, 0.42);
        group.add(crest);
      }

      const outerShieldGeo = new THREE.CylinderGeometry(0.42, 0.22, 0.13, 6);
      outerShieldGeo.rotateX(Math.PI * 0.5);
      const outerShield = makeOutlinedMesh(
        outerShieldGeo,
        { lit: '#f5dc9c', mid: '#8c6522', shadow: '#2d200c', rim: '#ffe79e', rimStrength: 0.78 },
        0.022
      );
      outerShield.scale.set(1.26, 1.06, 0.92);
      outerShield.position.set(0, 0.06, 0.01);
      group.add(outerShield);

      const innerShieldGeo = new THREE.CylinderGeometry(0.28, 0.14, 0.09, 6);
      innerShieldGeo.rotateX(Math.PI * 0.5);
      const innerShield = makeOutlinedMesh(
        innerShieldGeo,
        { lit: '#fff1c4', mid: '#d19e3c', shadow: '#4d3610', rim: '#fff8dc' },
        0.014
      );
      innerShield.scale.set(1.16, 1.04, 1.0);
      innerShield.position.set(0, 0.06, 0.06);
      group.add(innerShield);

      const bossGem = makeOutlinedMesh(
        new THREE.SphereGeometry(0.115, 10, 8),
        { lit: '#ff9e85', mid: '#c43224', shadow: '#4a120d', rim: '#ffd4c7', rimStrength: 0.9 },
        0.014
      );
      bossGem.position.set(0, 0.06, 0.13);
      group.add(bossGem);

      // 2 枚环绕中段悬浮小金盾
      const plateOrbit = new THREE.Group();
      plateOrbit.position.y = 1.15;
      const miniShieldGeo = new THREE.CylinderGeometry(0.16, 0.09, 0.045, 6);
      miniShieldGeo.rotateX(Math.PI * 0.5);
      for (let i = 0; i < 2; i++) {
        const ang = i * Math.PI;
        const mp = makeOutlinedMesh(
          miniShieldGeo,
          { lit: '#fff0be', mid: '#cf9b36', shadow: '#45300e', rim: '#fff8d6', rimStrength: 0.9 },
          0.012
        );
        mp.scale.set(0.92, 1.25, 1.0);
        mp.position.set(Math.cos(ang) * 0.48, 0, Math.sin(ang) * 0.48);
        mp.rotation.y = -ang + Math.PI * 0.5;
        plateOrbit.add(mp);
      }
      group.add(plateOrbit);
      animated.push((t) => {
        plateOrbit.rotation.y = t * 1.15;
        plateOrbit.position.y = 1.15 + Math.sin(t * 2.2) * 0.07;
      });
    } else if (shape === 'thunder') {
      // 紫霄灵剑：双叉飞翼雷电护手 + 3 道错倾逆转紫金雷环 + 环绕电光节点
      const guardHeart = makeOutlinedMesh(
        new THREE.OctahedronGeometry(0.14, 0),
        { lit: '#f5dcff', mid: '#8e4be0', shadow: '#2b1252', rim: '#ffffff', rimStrength: 1.0 },
        0.016
      );
      guardHeart.position.set(0, 0.05, 0.04);
      group.add(guardHeart);

      for (const side of [-1, 1]) {
        const upperFork = makeOutlinedMesh(
          new THREE.ConeGeometry(0.085, 0.58, 4),
          { lit: '#eed6ff', mid: '#7842bd', shadow: '#241242', rim: '#f8e6ff' },
          0.015
        );
        upperFork.position.set(side * 0.34, 0.16, 0);
        upperFork.rotation.z = -side * 0.96;
        upperFork.scale.set(0.85, 1.0, 0.45);
        group.add(upperFork);

        const lowerFork = makeOutlinedMesh(
          new THREE.ConeGeometry(0.062, 0.42, 4),
          { lit: '#fae094', mid: '#c49234', shadow: '#422e0e', rim: '#fff4c4' },
          0.012
        );
        lowerFork.position.set(side * 0.32, -0.02, 0.02);
        lowerFork.rotation.z = -side * 1.48;
        lowerFork.scale.set(0.8, 1.0, 0.42);
        group.add(lowerFork);
      }

      const ringSpecs = [
        { y: 0.78, r: 0.44, tube: 0.024, col: '#c68eff', rx: 1.24, ry: 0.32, spd: 2.9, sparkCol: '#ffe694' },
        { y: 1.26, r: 0.38, tube: 0.020, col: '#f2ca68', rx: 1.08, ry: -0.45, spd: -3.6, sparkCol: '#e4b5ff' },
        { y: 1.72, r: 0.29, tube: 0.018, col: '#d4a6ff', rx: 1.32, ry: 0.52, spd: 4.3, sparkCol: '#ffffff' },
      ];
      const sparkGeo = new THREE.OctahedronGeometry(0.052, 0);
      const thunderPivots = [];
      for (let i = 0; i < ringSpecs.length; i++) {
        const rs = ringSpecs[i];
        const piv = new THREE.Group();
        piv.position.y = rs.y;
        piv.rotation.set(rs.rx, rs.ry, 0);
        const rMesh = new THREE.Mesh(
          new THREE.TorusGeometry(rs.r, rs.tube, 6, 24),
          new THREE.MeshBasicMaterial({ color: rs.col, transparent: true, opacity: 0.86 })
        );
        piv.add(rMesh);
        const sparkMat = new THREE.MeshBasicMaterial({ color: rs.sparkCol });
        for (let k = 0; k < 2; k++) {
          const sa = k * Math.PI;
          const spk = new THREE.Mesh(sparkGeo, sparkMat);
          spk.position.set(Math.cos(sa) * rs.r, Math.sin(sa) * rs.r, 0);
          piv.add(spk);
        }
        group.add(piv);
        thunderPivots.push({ piv, spd: rs.spd, baseRy: rs.ry });
      }
      animated.push((t) => {
        for (let i = 0; i < thunderPivots.length; i++) {
          const tp = thunderPivots[i];
          tp.piv.rotation.z = t * tp.spd;
          tp.piv.rotation.y = tp.baseRy + Math.sin(t * 1.6 + i * 1.8) * 0.35;
        }
      });
    } else if (shape === 'bagua') {
      // 八卦星剑：北斗七星镶嵌剑脊金星 + 双环逆转鎏金玄蓝太虚星仪剑格
      const dipperStars = [
        [0.00, 0.44],
        [0.016, 0.68],
        [-0.012, 0.92],
        [0.018, 1.16],
        [-0.018, 1.38],
        [0.014, 1.60],
        [-0.010, 1.82],
      ];
      const starGeo = new THREE.OctahedronGeometry(0.044, 0);
      const starMat = new THREE.MeshBasicMaterial({ color: '#ffe58a' });
      const starMeshes = [];
      for (let i = 0; i < dipperStars.length; i++) {
        const [sx, sy] = dipperStars[i];
        const zOff = thk * 0.56 + 0.012;
        for (const zSign of [1, -1]) {
          const star = new THREE.Mesh(starGeo, starMat);
          star.position.set(sx, sy, zSign * zOff);
          group.add(star);
          starMeshes.push(star);
        }
      }

      // 外环鎏金八角星仪 + 四方金针
      const outerAstro = new THREE.Group();
      outerAstro.position.set(0, 0.06, -0.02);
      const baguaOuter = makeOutlinedMesh(
        new THREE.TorusGeometry(0.48, 0.040, 6, 8),
        { lit: '#f7e4a8', mid: '#c49334', shadow: '#3d2a0d', rim: '#fff5d4', rimStrength: 0.85 },
        0.016
      );
      outerAstro.add(baguaOuter);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 0.5) * i;
        const needle = makeOutlinedMesh(
          new THREE.ConeGeometry(0.045, 0.18, 4),
          { lit: '#fff0bd', mid: '#cf9c38', shadow: '#45300e' },
          0.008
        );
        needle.position.set(Math.cos(ang) * 0.54, Math.sin(ang) * 0.54, 0);
        needle.rotation.z = ang - Math.PI * 0.5;
        outerAstro.add(needle);
      }
      group.add(outerAstro);

      // 内环玄蓝逆转卦盘
      const innerAstro = new THREE.Group();
      innerAstro.position.set(0, 0.06, -0.01);
      const baguaInner = makeOutlinedMesh(
        new THREE.TorusGeometry(0.32, 0.026, 6, 8),
        { lit: '#bde8ff', mid: '#326794', shadow: '#13273b', rim: '#e6f8ff' },
        0.012
      );
      innerAstro.add(baguaInner);
      const astroDisc = new THREE.Mesh(
        new THREE.RingGeometry(0.16, 0.30, 8),
        new THREE.MeshBasicMaterial({ color: '#6cb8eb', side: THREE.DoubleSide, transparent: true, opacity: 0.44 })
      );
      innerAstro.add(astroDisc);
      group.add(innerAstro);

      animated.push((t) => {
        outerAstro.rotation.z = t * 1.15;
        innerAstro.rotation.z = -t * 1.95;
        for (let i = 0; i < starMeshes.length; i++) {
          const pulse = 0.86 + 0.24 * Math.sin(t * 4.2 + i * 0.7);
          starMeshes[i].scale.setScalar(pulse);
        }
      });
    } else if (shape === 'talisman') {
      // 诛邪符剑：古铜钱翼剑格 + 4 枚螺旋环绕飘动镇魔金符
      const coinGuard = makeOutlinedMesh(
        new THREE.TorusGeometry(0.24, 0.052, 6, 16),
        { lit: '#f0cf80', mid: '#9e6b22', shadow: '#38220c', rim: '#ffe8a8' },
        0.016
      );
      coinGuard.position.set(0, 0.04, 0);
      group.add(coinGuard);

      for (const side of [-1, 1]) {
        const wingBar = makeOutlinedMesh(
          new THREE.ConeGeometry(0.085, 0.44, 4),
          { lit: '#ecd088', mid: '#8c5d1e', shadow: '#33200a', rim: '#ffe49e' },
          0.015
        );
        wingBar.position.set(side * 0.36, 0.08, 0);
        wingBar.rotation.z = -side * 1.32;
        wingBar.scale.set(0.8, 1.0, 0.45);
        group.add(wingBar);
      }

      const talGroup = new THREE.Group();
      const talGeo = new THREE.BoxGeometry(0.15, 0.40, 0.020, 1, 4, 1);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 2 * i) / 4;
        const r = 0.46 - i * 0.03;
        const slip = makeOutlinedMesh(
          talGeo,
          { lit: '#fae596', mid: '#d89b34', shadow: '#8c2d1e', rim: '#ffe896', windAmp: 0.08 },
          0.014,
          '#8a2016'
        );
        slip.position.set(Math.cos(ang) * r, 0.56 + i * 0.38, Math.sin(ang) * r);
        slip.rotation.y = -ang + Math.PI * 0.5;
        slip.rotation.z = 0.24;
        slip.rotation.x = 0.16;
        talGroup.add(slip);
      }
      group.add(talGroup);
      animated.push((t) => {
        talGroup.rotation.y = t * 1.85;
        talGroup.position.y = Math.sin(t * 3.0) * 0.08;
      });
    } else if (shape === 'lotus') {
      // 青莲玉剑：双层十瓣绽放 3D 青玉莲花剑格（6 外瓣 + 4 内瓣 + 金蕊环）+ 4 枚环绕悬浮青金莲瓣
      const outerPetalGeo = new THREE.ConeGeometry(0.135, 0.44, 5);
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const pMesh = makeOutlinedMesh(
          outerPetalGeo,
          { lit: '#f5fffb', mid: '#56b599', shadow: '#1c5242', rim: '#c4ffec', rimStrength: 0.9 },
          0.015
        );
        pMesh.scale.set(1.0, 1.0, 0.55);
        pMesh.position.set(Math.cos(ang) * 0.23, 0.06, Math.sin(ang) * 0.23);
        pMesh.rotation.z = -Math.cos(ang) * 0.98;
        pMesh.rotation.x = Math.sin(ang) * 0.98;
        group.add(pMesh);
      }

      const innerPetalGeo = new THREE.ConeGeometry(0.105, 0.36, 5);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 2 * i) / 4 + Math.PI * 0.25;
        const ip = makeOutlinedMesh(
          innerPetalGeo,
          { lit: '#ffffff', mid: '#8ce6ca', shadow: '#266b58', rim: '#e8fff7', rimStrength: 0.95 },
          0.012
        );
        ip.scale.set(0.95, 1.0, 0.5);
        ip.position.set(Math.cos(ang) * 0.15, 0.16, Math.sin(ang) * 0.15);
        ip.rotation.z = -Math.cos(ang) * 0.52;
        ip.rotation.x = Math.sin(ang) * 0.52;
        group.add(ip);
      }

      const stamenRing = makeOutlinedMesh(
        new THREE.TorusGeometry(0.17, 0.022, 5, 14),
        { lit: '#fff0ad', mid: '#d9a438', shadow: '#543b0e' },
        0.008
      );
      stamenRing.rotation.x = Math.PI * 0.5;
      stamenRing.position.y = 0.10;
      group.add(stamenRing);

      // 4 枚环绕悬浮青金玉莲瓣
      const petalOrbit = new THREE.Group();
      const floatPetalGeo = new THREE.ConeGeometry(0.085, 0.24, 4);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 2 * i) / 4;
        const fp = makeOutlinedMesh(
          floatPetalGeo,
          { lit: '#f8fffc', mid: i % 2 === 0 ? '#74e6c4' : '#f2d074', shadow: '#22594a', rim: '#ffffff', rimStrength: 1.0 },
          0.010
        );
        fp.scale.set(1.0, 1.0, 0.36);
        fp.position.set(Math.cos(ang) * 0.48, 0.68 + i * 0.34, Math.sin(ang) * 0.48);
        fp.rotation.set(0.55, -ang, 0.42);
        petalOrbit.add(fp);
      }
      group.add(petalOrbit);
      animated.push((t) => {
        petalOrbit.rotation.y = t * 1.45;
        petalOrbit.position.y = Math.sin(t * 2.4) * 0.08;
      });
    } else {
      // 经典引仙剑 / 古剑胚：祥云飞翼青铜剑格 + 中央玉饰
      const guardCenter = makeOutlinedMesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.16),
        { lit: gLit, mid: gMid, shadow: gShd, rim: '#fff0bd' },
        0.020
      );
      guardCenter.position.y = 0.04;
      group.add(guardCenter);

      for (const side of [-1, 1]) {
        const cloudWing = makeOutlinedMesh(
          new THREE.ConeGeometry(0.095, 0.44, 4),
          { lit: gLit, mid: gMid, shadow: gShd, rim: '#fff2c4' },
          0.016
        );
        cloudWing.position.set(side * 0.34, 0.12, 0);
        cloudWing.rotation.z = -side * 1.08;
        cloudWing.scale.set(0.82, 1.0, 0.48);
        group.add(cloudWing);

        const scrollCurl = makeOutlinedMesh(
          new THREE.TorusGeometry(0.068, 0.020, 5, 10),
          { lit: '#fff0bd', mid: gMid, shadow: gShd },
          0.009
        );
        scrollCurl.position.set(side * 0.46, 0.18, 0);
        group.add(scrollCurl);
      }
    }

    // 4. 缠丝剑柄（深墨木柄 + 3 道鎏金束环）
    const hilt = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.052, 0.062, 0.60, 8),
      { lit: '#544538', mid: '#2b221c', shadow: '#14100d', rim: '#8f7d6a', rimStrength: 0.4 },
      0.016
    );
    hilt.position.y = -0.32;
    group.add(hilt);

    const gripRingGeo = new THREE.TorusGeometry(0.062, 0.013, 5, 10);
    gripRingGeo.rotateX(Math.PI * 0.5);
    for (const ry of [-0.14, -0.32, -0.50]) {
      const gRing = makeOutlinedMesh(
        gripRingGeo,
        { lit: '#fae4a4', mid: '#b8862c', shadow: '#422d0d' },
        0.008
      );
      gRing.position.y = ry;
      group.add(gRing);
    }

    // 5. 鎏金剑首 + 灵珠晶核
    const pommelCap = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.075, 0.056, 0.08, 8),
      { lit: '#fae4a4', mid: '#b5842c', shadow: '#402c0d' },
      0.012
    );
    pommelCap.position.y = -0.63;
    group.add(pommelCap);

    const pommel = makeOutlinedMesh(
      new THREE.OctahedronGeometry(0.098, 0),
      pommelCol,
      0.015
    );
    pommel.position.y = -0.73;
    group.add(pommel);

    // 6. 双段飘动朱砂丝绒剑穗（金珠结 + 上段丝穗 + 下段长飘尾）
    const tasselKnot = makeOutlinedMesh(
      new THREE.SphereGeometry(0.044, 7, 6),
      { lit: '#fae4a4', mid: '#c49232', shadow: '#45300d' },
      0.009
    );
    tasselKnot.position.y = -0.84;
    group.add(tasselKnot);

    const tasselUpper = makeOutlinedMesh(
      new THREE.ConeGeometry(0.052, 0.28, 6, 4),
      { lit: '#f06e5a', mid: '#b5382a', shadow: '#521812', windAmp: 0.14 },
      0.010
    );
    tasselUpper.rotation.z = Math.PI;
    tasselUpper.position.y = -0.99;
    group.add(tasselUpper);

    const tasselLower = makeOutlinedMesh(
      new THREE.ConeGeometry(0.044, 0.34, 6, 5),
      { lit: '#f77d6a', mid: '#c43d2e', shadow: '#591a12', windAmp: 0.24 },
      0.009
    );
    tasselLower.rotation.z = Math.PI;
    tasselLower.position.set(0.01, -1.24, -0.02);
    group.add(tasselLower);

    // 将质心微移至剑身中段以便优雅悬浮旋转
    group.children.forEach((c) => { c.position.y -= 0.74; });
    group.userData.animated = animated;
    return group;
  }

  /* 3D 弧曲风动布片几何体（供分片袍摆、猎猎墨色披风、飘逸墨发使用，uv.y=1 固定顶端，uv.y=0 随风鼓荡） */
  function createSweptPanelGeo(topW, botW, len, curveZ = -0.18, curveX = 0, segY = 6) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segY; i++) {
      const t = i / segY;
      const y = -t * len;
      const hw = (topW + (botW - topW) * t) * 0.5;
      const zCurve = curveZ * t * t;
      const xCurve = curveX * t * t;
      const camber = 0.032 * (0.4 + 0.6 * t);
      // 左、中、右三点构建微拱立体布面，呈现国画衣褶光影
      positions.push(xCurve - hw, y, zCurve);
      uvs.push(0.0, 1.0 - t);
      positions.push(xCurve, y, zCurve + camber);
      uvs.push(0.5, 1.0 - t);
      positions.push(xCurve + hw, y, zCurve);
      uvs.push(1.0, 1.0 - t);

      if (i < segY) {
        const b = i * 3;
        indices.push(b, b + 3, b + 1,  b + 1, b + 3, b + 4);
        indices.push(b + 1, b + 4, b + 2,  b + 2, b + 4, b + 5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /* 构建形态 A：修长飘逸 3D 三渲二仙侠剑修（总高 ~2.35，3/4 飒爽侧身架势 + 劲装长靴 + 紧束玉带 + 四片分叉风动袍摆 + 飞翼肩甲 + 猎猎墨色披风 + 飘逸墨发/斜压斗笠或鎏金玉冠 + 左广袖剑指灵气 + 右护腕执剑） */
  function build3DSwordsman(pal = {}, realmStage = 0) {
    const rStage = Math.max(0, Math.min(2, Number(realmStage) || 0));
    const rootG = new THREE.Group();
    rootG.rotation.y = 0.42;

    // 1. 修长玄墨劲装长裤与金边云履战靴（前开衩下摆间若隐若现，彻底告别矮胖锥裙）
    for (const side of [-1, 1]) {
      const legGroup = new THREE.Group();
      legGroup.position.set(side * 0.145, 0, side === -1 ? 0.06 : -0.05);
      legGroup.rotation.x = side === -1 ? -0.07 : 0.07;

      // 玄墨紧腿武裤（膝至胯）
      const thigh = makeOutlinedMesh(
        new THREE.CylinderGeometry(0.086, 0.064, 0.56, 8),
        { lit: '#323c3a', mid: '#1a2020', shadow: '#0d1010', rim: '#6ba392', rimStrength: 0.42 },
        0.016
      );
      thigh.position.y = 0.68;
      legGroup.add(thigh);

      // 劲装长靴筒
      const boot = makeOutlinedMesh(
        new THREE.CylinderGeometry(0.068, 0.054, 0.42, 8),
        { lit: '#2c2f30', mid: '#141617', shadow: '#090a0b', rim: '#90c2b2', rimStrength: 0.45 },
        0.016
      );
      boot.position.y = 0.23;
      legGroup.add(boot);

      // 战靴鎏金护胫边环
      const bootTrim = makeOutlinedMesh(
        new THREE.TorusGeometry(0.068, 0.012, 5, 10),
        { lit: '#f7dfa0', mid: '#b8882e', shadow: '#422e0e' },
        0.008
      );
      bootTrim.rotation.x = Math.PI * 0.5;
      bootTrim.position.y = 0.41;
      legGroup.add(bootTrim);

      // 翘尖武靴足部
      const foot = makeOutlinedMesh(
        new THREE.BoxGeometry(0.11, 0.095, 0.23),
        { lit: '#2d3032', mid: '#151718', shadow: '#090a0b', rim: '#88b5a8' },
        0.014
      );
      foot.position.set(0, 0.05, 0.045);
      legGroup.add(foot);

      rootG.add(legGroup);
    }

    // 2. 挺拔倒三角肩胸与极细束腰（总躯干 0.94 -> 1.72，束腰半径 0.18）
    const hipTunic = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.178, 0.215, 0.24, 10),
      { lit: '#fbf7ef', mid: '#d6e3dd', shadow: '#465e57', rim: '#c4ecde', rimStrength: 0.55 },
      0.022
    );
    hipTunic.scale.set(1.06, 1.0, 0.80);
    hipTunic.position.y = 0.97;
    rootG.add(hipTunic);

    const torso = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.275, 0.175, 0.66, 10, 3),
      { lit: '#fdf9f2', mid: '#d5e3dd', shadow: '#425953', rim: '#c8f0e2', rimStrength: 0.64, cunfa: 0.18, ink: '#12100e' },
      0.028,
      '#12100e'
    );
    torso.scale.set(1.12, 1.0, 0.78);
    torso.position.y = 1.38;
    rootG.add(torso);

    // 胸前玄青鎏金「交领右衽」V 字剑修衣襟
    for (const side of [-1, 1]) {
      const lapel = makeOutlinedMesh(
        new THREE.BoxGeometry(0.072, 0.52, 0.028),
        { lit: '#3c5a52', mid: '#1c2d29', shadow: '#0d1514', rim: '#8cd4be', rimStrength: 0.6 },
        0.010
      );
      lapel.position.set(side * 0.088, 1.41, 0.188 + (side === -1 ? 0.012 : 0));
      lapel.rotation.z = side * 0.32;
      lapel.rotation.y = -side * 0.22;
      rootG.add(lapel);

      const goldPiping = makeOutlinedMesh(
        new THREE.BoxGeometry(0.018, 0.50, 0.020),
        { lit: '#fae4a4', mid: '#c49334', shadow: '#422e0d' },
        0.005
      );
      goldPiping.position.set(side * 0.056, 1.41, 0.198 + (side === -1 ? 0.012 : 0));
      goldPiping.rotation.z = side * 0.32;
      goldPiping.rotation.y = -side * 0.22;
      rootG.add(goldPiping);
    }

    // 剑修高立领
    const standCollar = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.115, 0.135, 0.11, 10, 1, true),
      { lit: '#334d47', mid: '#192623', shadow: '#0c1211', rim: '#8fd4be', doubleSide: true },
      0.012
    );
    standCollar.position.y = 1.72;
    rootG.add(standCollar);

    // 3. 紧束墨玉腰带（0.185 精干腰围）+ 鎏金玉带扣 + 左腰青玉佩与朱砂络子
    const belt = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.185, 0.195, 0.15, 12),
      { lit: '#2d4741', mid: '#14221f', shadow: '#09100e', rim: '#7ad4b8', rimStrength: 0.56 },
      0.018
    );
    belt.scale.set(1.08, 1.0, 0.82);
    belt.position.y = 1.06;
    rootG.add(belt);

    const beltClasp = makeOutlinedMesh(
      new THREE.BoxGeometry(0.105, 0.115, 0.044),
      { lit: '#fff0bc', mid: '#cf9b36', shadow: '#47310e', rim: '#fff8db', rimStrength: 0.88 },
      0.010
    );
    beltClasp.position.set(0, 1.06, 0.175);
    rootG.add(beltClasp);

    const claspJade = makeOutlinedMesh(
      new THREE.OctahedronGeometry(0.036, 0),
      { lit: '#ccfff0', mid: '#45b596', shadow: '#164538', rim: '#ffffff' },
      0.006
    );
    claspJade.position.set(0, 1.06, 0.205);
    rootG.add(claspJade);

    // 左腰青玉佩 + 朱砂络子
    const pendantGroup = new THREE.Group();
    pendantGroup.position.set(-0.22, 0.96, 0.12);
    const jadeDisc = makeOutlinedMesh(
      new THREE.TorusGeometry(0.056, 0.018, 6, 12),
      { lit: '#ccfcef', mid: '#4db093', shadow: '#18473a', rim: '#e8fff7', rimStrength: 0.9 },
      0.009
    );
    pendantGroup.add(jadeDisc);
    const jadeTassel = makeOutlinedMesh(
      new THREE.ConeGeometry(0.025, 0.22, 5, 3),
      { lit: '#f06854', mid: '#b53628', shadow: '#4f1610', windAmp: 0.18 },
      0.007
    );
    jadeTassel.rotation.z = Math.PI;
    jadeTassel.position.y = -0.17;
    pendantGroup.add(jadeTassel);
    rootG.add(pendantGroup);

    // 4. 前/后/侧 4 片分叉飘逸长袍下摆（露出前开衩修长武腿，随山风猎猎翻卷）
    const coatSkirtGroup = new THREE.Group();
    coatSkirtGroup.position.y = 1.00;

    // 后片大幅玄青外摆（随风向后扬起）
    const backPanel = makeOutlinedMesh(
      createSweptPanelGeo(0.36, 0.64, 0.94, -0.34, -0.06, 6),
      { lit: '#2f4540', mid: '#182422', shadow: '#0b1110', rim: '#7ac4ae', rimStrength: 0.58, windAmp: 0.14, cunfa: 0.28, doubleSide: true },
      0.016
    );
    backPanel.position.set(0, 0, -0.15);
    coatSkirtGroup.add(backPanel);

    // 左右分叉飘逸侧摆（宣白素绸 + 青黛墨边）
    for (const side of [-1, 1]) {
      const sidePanel = makeOutlinedMesh(
        createSweptPanelGeo(0.22, 0.36, 0.88, -0.22, side * 0.16, 6),
        { lit: '#faf6ee', mid: '#cbdcd5', shadow: '#3d544d', rim: '#9be0ca', rimStrength: 0.56, windAmp: 0.14, doubleSide: true },
        0.014
      );
      sidePanel.position.set(side * 0.20, 0, -0.02);
      sidePanel.rotation.y = side * 1.18;
      coatSkirtGroup.add(sidePanel);

      const trimStrip = makeOutlinedMesh(
        createSweptPanelGeo(0.055, 0.085, 0.86, -0.24, side * 0.17, 6),
        { lit: '#36524b', mid: '#1a2825', shadow: '#0c1211', rim: '#82cbb5', windAmp: 0.14, doubleSide: true },
        0.008
      );
      trimStrip.position.set(side * 0.215, 0, 0.04);
      trimStrip.rotation.y = side * 1.05;
      coatSkirtGroup.add(trimStrip);
    }

    // 前中纤窄垂带飘片（优雅垂落两腿间，不遮挡修长劲装线条）
    const frontStrip = makeOutlinedMesh(
      createSweptPanelGeo(0.115, 0.155, 0.72, 0.06, -0.04, 5),
      { lit: '#488c79', mid: '#214d42', shadow: '#0e241e', rim: '#9ae2cb', windAmp: 0.15, doubleSide: true },
      0.010
    );
    frontStrip.position.set(0.0, 0.02, 0.165);
    coatSkirtGroup.add(frontStrip);

    rootG.add(coatSkirtGroup);

    // 5. 宽阔飞翼云纹墨玉肩甲 + 左肩不对称猎猎长风墨色披风
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Group();
      pauldron.position.set(side * 0.33, 1.66, 0.01);
      pauldron.rotation.z = -side * 0.28;

      const plate = makeOutlinedMesh(
        new THREE.ConeGeometry(0.145, 0.32, 5),
        { lit: '#3c5750', mid: '#1b2926', shadow: '#0c1312', rim: '#8cd4be', rimStrength: 0.72, cunfa: 0.32 },
        0.016
      );
      plate.rotation.z = -side * 1.18;
      plate.scale.set(0.85, 1.0, 0.62);
      pauldron.add(plate);

      const trim = makeOutlinedMesh(
        new THREE.TorusGeometry(0.11, 0.015, 5, 10, Math.PI * 1.25),
        { lit: '#fae4a4', mid: '#c49234', shadow: '#422e0e' },
        0.008
      );
      trim.position.set(side * 0.02, -0.02, 0.05);
      trim.rotation.z = side === -1 ? 0.3 : -1.2;
      pauldron.add(trim);
      rootG.add(pauldron);
    }

    // 左肩不对称猎猎墨色披风（斜披向左后方狂风扬卷）
    const capeGroup = new THREE.Group();
    capeGroup.position.set(-0.24, 1.69, -0.12);
    const capeMesh = makeOutlinedMesh(
      createSweptPanelGeo(0.32, 0.84, 1.48, -0.58, -0.44, 7),
      { lit: '#2c3938', mid: '#151c1c', shadow: '#090c0c', rim: '#80c4b0', rimStrength: 0.68, windAmp: 0.22, cunfa: 0.36, doubleSide: true, ink: '#0b0a0a' },
      0.018,
      '#0c0a0a'
    );
    capeMesh.rotation.y = 0.24;
    capeGroup.add(capeMesh);
    rootG.add(capeGroup);

    // 6. 背后斜负玄漆金箍剑鞘
    const sheathGroup = new THREE.Group();
    sheathGroup.position.set(-0.04, 1.36, -0.23);
    sheathGroup.rotation.set(0.08, 0.12, 0.54);
    const sheathBody = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.054, 0.042, 1.62, 6),
      { lit: '#363c3e', mid: '#171a1c', shadow: '#090b0c', rim: '#8faea6', rimStrength: 0.50, cunfa: 0.35 },
      0.016
    );
    sheathBody.scale.set(1.35, 1.0, 0.68);
    sheathGroup.add(sheathBody);
    for (const bandY of [-0.62, -0.05, 0.52, 0.76]) {
      const band = makeOutlinedMesh(
        new THREE.BoxGeometry(0.145, 0.052, 0.072),
        { lit: '#fae4a2', mid: '#c49234', shadow: '#422e0e', rim: '#fff5cf' },
        0.008
      );
      band.position.y = bandY;
      sheathGroup.add(band);
    }
    rootG.add(sheathGroup);

    // 7. 俊朗头颅 + 飘逸长墨发（3 缕风动长发）+ 双条 1.25 飘扬朱砂抹额飘带 + 境界进化冠饰
    const neck = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.068, 0.082, 0.14, 8),
      { lit: '#fcf2e3', mid: '#e6d4bc', shadow: '#96836e' },
      0.014
    );
    neck.position.y = 1.77;
    rootG.add(neck);

    const head = makeOutlinedMesh(
      new THREE.SphereGeometry(0.165, 12, 10),
      { lit: '#fdf5e8', mid: '#e8d7be', shadow: '#998672', rim: '#fff8ec', rimStrength: 0.38 },
      0.020
    );
    head.scale.set(0.93, 1.08, 0.96);
    head.position.y = 1.94;
    rootG.add(head);

    // 墨发发冠罩 + 鬓角碎发
    const hairCap = makeOutlinedMesh(
      new THREE.SphereGeometry(0.172, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      { lit: '#2d2d32', mid: '#141418', shadow: '#08080a', rim: '#789894', rimStrength: 0.50 },
      0.016
    );
    hairCap.scale.set(0.96, 1.06, 1.02);
    hairCap.position.set(0, 1.96, -0.015);
    hairCap.rotation.x = -0.18;
    rootG.add(hairCap);

    // 3 缕风动长墨发（向后左翻卷飘逸）
    const hairLockSpecs = [
      { x: -0.04, y: 1.92, z: -0.14, topW: 0.15, botW: 0.045, len: 0.86, cz: -0.32, cx: -0.26, amp: 0.22 },
      { x: -0.12, y: 1.89, z: -0.10, topW: 0.10, botW: 0.032, len: 0.72, cz: -0.24, cx: -0.32, amp: 0.26 },
      { x:  0.07, y: 1.90, z: -0.13, topW: 0.11, botW: 0.036, len: 0.76, cz: -0.36, cx: -0.14, amp: 0.20 },
    ];
    for (let i = 0; i < hairLockSpecs.length; i++) {
      const hl = hairLockSpecs[i];
      const lock = makeOutlinedMesh(
        createSweptPanelGeo(hl.topW, hl.botW, hl.len, hl.cz, hl.cx, 6),
        { lit: '#2d2e34', mid: '#141418', shadow: '#070709', rim: '#7ba6a0', rimStrength: 0.55, windAmp: hl.amp, doubleSide: true },
        0.012
      );
      lock.position.set(hl.x, hl.y, hl.z);
      rootG.add(lock);
    }

    // 朱砂抹额 + 双条长 1.25 飘扬朱砂飘带
    const headband = makeOutlinedMesh(
      new THREE.TorusGeometry(0.162, 0.018, 5, 16),
      { lit: '#f06450', mid: '#b53426', shadow: '#4f150f', rim: '#ff9e8a' },
      0.008
    );
    headband.rotation.x = Math.PI * 0.5 + 0.12;
    headband.position.set(0, 2.00, 0.0);
    rootG.add(headband);

    const ribbon1 = makeOutlinedMesh(
      createSweptPanelGeo(0.068, 0.038, 1.25, -0.52, -0.52, 7),
      { lit: '#f2624e', mid: '#b53628', shadow: '#521710', rim: '#ffa894', windAmp: 0.30, doubleSide: true },
      0.010
    );
    ribbon1.position.set(-0.12, 1.98, -0.14);
    rootG.add(ribbon1);

    const ribbon2 = makeOutlinedMesh(
      createSweptPanelGeo(0.048, 0.024, 1.08, -0.44, -0.64, 7),
      { lit: '#fa7c68', mid: '#cc4233', shadow: '#591a12', rim: '#ffb8a6', windAmp: 0.36, doubleSide: true },
      0.008
    );
    ribbon2.position.set(-0.15, 1.96, -0.12);
    rootG.add(ribbon2);

    // 境界进化头饰：0=凡胎斜压玄竹侠客斗笠；>=1=脱笠露鎏金束发玉冠 + 冲天墨发高马尾！
    if (rStage === 0) {
      const hatGroup = new THREE.Group();
      hatGroup.position.set(-0.02, 2.13, 0.03);
      hatGroup.rotation.set(0.24, 0.10, -0.22);

      const hatGeo = new THREE.ConeGeometry(0.58, 0.24, 18, 3);
      const hp = hatGeo.attributes.position;
      for (let i = 0; i < hp.count; i++) {
        const y = hp.getY(i), x = hp.getX(i), z = hp.getZ(i);
        const t = (0.12 - y) / 0.24;
        const flare = 1.0 + t * t * 0.14;
        hp.setX(i, x * flare);
        hp.setZ(i, z * flare);
        hp.setY(i, y + Math.sin(t * Math.PI) * 0.022);
      }
      hatGeo.computeVertexNormals();
      const hat = makeOutlinedMesh(
        hatGeo,
        { lit: '#615446', mid: '#2d261f', shadow: '#13100d', rim: '#d9c298', rimStrength: 0.65, cunfa: 0.56, ink: '#0e0c0a' },
        0.026,
        '#0e0c0a'
      );
      hatGroup.add(hat);

      const hatRimGold = makeOutlinedMesh(
        new THREE.TorusGeometry(0.65, 0.014, 5, 22),
        { lit: '#f5dc98', mid: '#b5842e', shadow: '#422e0e' },
        0.006
      );
      hatRimGold.rotation.x = Math.PI * 0.5;
      hatRimGold.position.y = -0.115;
      hatGroup.add(hatRimGold);

      const hatTop = makeOutlinedMesh(
        new THREE.CylinderGeometry(0.065, 0.12, 0.055, 10),
        { lit: '#f2d68e', mid: '#a87828', shadow: '#3a270d' },
        0.012
      );
      hatTop.position.y = 0.115;
      hatGroup.add(hatTop);
      rootG.add(hatGroup);
    } else {
      // 炼体/炼气仙侠玉冠：高束发髻 + 鎏金雕花束发玉冠 + 青玉横簪 + 冲风墨发高马尾
      const topknot = makeOutlinedMesh(
        new THREE.CylinderGeometry(0.055, 0.072, 0.15, 8),
        { lit: '#2d2e34', mid: '#141418', shadow: '#070709', rim: '#82aba4' },
        0.014
      );
      topknot.position.set(0, 2.18, -0.02);
      rootG.add(topknot);

      const crown = makeOutlinedMesh(
        new THREE.CylinderGeometry(0.088, 0.074, 0.12, 8, 1, true),
        { lit: '#fff0bc', mid: '#cf9a34', shadow: '#47310d', rim: '#fff9de', rimStrength: 0.92, doubleSide: true },
        0.012
      );
      crown.position.set(0, 2.16, -0.02);
      rootG.add(crown);

      const crownJewel = makeOutlinedMesh(
        new THREE.OctahedronGeometry(0.042, 0),
        { lit: '#d4fff2', mid: '#48c4a0', shadow: '#164d3e', rim: '#ffffff' },
        0.008
      );
      crownJewel.position.set(0, 2.18, 0.062);
      rootG.add(crownJewel);

      const hairpin = makeOutlinedMesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6),
        { lit: '#c8ffed', mid: '#4ab898', shadow: '#184a3c', rim: '#ffffff' },
        0.006
      );
      hairpin.rotation.z = Math.PI * 0.5 + 0.12;
      hairpin.position.set(0, 2.18, -0.02);
      rootG.add(hairpin);

      const highPonytail = makeOutlinedMesh(
        createSweptPanelGeo(0.11, 0.032, 0.96, -0.46, -0.34, 7),
        { lit: '#2f3138', mid: '#14151a', shadow: '#070709', rim: '#88bdb4', rimStrength: 0.62, windAmp: 0.30, doubleSide: true },
        0.012
      );
      highPonytail.position.set(0, 2.25, -0.06);
      rootG.add(highPonytail);
    }

    // 8. 左广袖剑指臂（优雅舒展前探 + 广袖垂落 + 道门双指剑诀 + 脉动青金指尖剑气）
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.34, 1.58, 0.04);

    const leftUpperArm = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.072, 0.135, 0.46, 8, 3),
      { lit: '#fcf8f0', mid: '#d1dfd9', shadow: '#425852', windAmp: 0.06 },
      0.018
    );
    leftUpperArm.position.set(-0.18, -0.04, 0.14);
    leftUpperArm.rotation.set(0.55, 0.18, 0.88);
    leftArmPivot.add(leftUpperArm);

    const leftWideSleeve = makeOutlinedMesh(
      createSweptPanelGeo(0.18, 0.34, 0.56, -0.08, -0.10, 5),
      { lit: '#faf5ec', mid: '#cadad4', shadow: '#384d47', rim: '#9ae0ca', windAmp: 0.16, doubleSide: true },
      0.014
    );
    leftWideSleeve.position.set(-0.24, -0.06, 0.18);
    leftWideSleeve.rotation.y = 0.48;
    leftArmPivot.add(leftWideSleeve);

    const leftHand = makeOutlinedMesh(
      new THREE.SphereGeometry(0.052, 7, 6),
      { lit: '#fdf4e6', mid: '#e6d4bc', shadow: '#96836e' },
      0.010
    );
    leftHand.position.set(-0.36, 0.02, 0.32);
    leftArmPivot.add(leftHand);

    // 双指并竖剑指（食指+中指斜指前方）
    const swordSealFingers = makeOutlinedMesh(
      new THREE.BoxGeometry(0.030, 0.17, 0.020),
      { lit: '#fdf4e6', mid: '#e6d4bc', shadow: '#96836e' },
      0.008
    );
    swordSealFingers.position.set(-0.38, 0.12, 0.37);
    swordSealFingers.rotation.set(0.32, 0, 0.18);
    leftArmPivot.add(swordSealFingers);

    // 指尖青金剑气灵芒（在 loop 中脉动呼吸）
    const fingerSpark = new THREE.Group();
    fingerSpark.position.set(-0.40, 0.21, 0.42);
    const sparkCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.052, 0),
      new THREE.MeshBasicMaterial({ color: '#b4ffea', transparent: true, opacity: 0.92 })
    );
    fingerSpark.add(sparkCore);
    const sparkRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.012, 5, 14),
      new THREE.MeshBasicMaterial({ color: '#f5d478', transparent: true, opacity: 0.80 })
    );
    sparkRing.rotation.set(0.7, 0.4, 0);
    fingerSpark.add(sparkRing);
    leftArmPivot.add(fingerSpark);
    rootG.add(leftArmPivot);

    // 9. 右臂玄铁金纹护腕 + 执剑手 + 0.82 比例华丽神兵（斜举亮出完整剑身与剑格）
    const armPivot = new THREE.Group();
    armPivot.position.set(0.34, 1.58, 0.04);

    const rightUpperSleeve = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.076, 0.115, 0.36, 8),
      { lit: '#fbf7ef', mid: '#cfdcd7', shadow: '#405650' },
      0.018
    );
    rightUpperSleeve.rotation.set(0.24, 0, -0.88);
    rightUpperSleeve.position.set(0.14, -0.05, 0.08);
    armPivot.add(rightUpperSleeve);

    const bracer = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.062, 0.076, 0.30, 8),
      { lit: '#425753', mid: '#1c2625', shadow: '#0b1010', rim: '#8ed4be', rimStrength: 0.65 },
      0.014
    );
    bracer.rotation.set(0.32, 0.14, -1.02);
    bracer.position.set(0.34, -0.10, 0.18);
    armPivot.add(bracer);

    const bracerTrim = makeOutlinedMesh(
      new THREE.TorusGeometry(0.066, 0.013, 5, 12),
      { lit: '#fae4a2', mid: '#c49234', shadow: '#422e0e' },
      0.008
    );
    bracerTrim.position.set(0.42, -0.12, 0.22);
    bracerTrim.rotation.y = Math.PI * 0.45;
    armPivot.add(bracerTrim);

    const rightFist = makeOutlinedMesh(
      new THREE.SphereGeometry(0.058, 7, 6),
      { lit: '#fdf4e6', mid: '#e6d4bc', shadow: '#96836e' },
      0.010
    );
    rightFist.position.set(0.47, -0.11, 0.26);
    armPivot.add(rightFist);

    const handSword = build3DSword('classic', pal);
    handSword.scale.setScalar(0.82);
    handSword.position.set(0.935, 0.610, 0.404);
    handSword.rotation.set(0.34, 0.22, -0.58);
    armPivot.add(handSword);
    rootG.add(armPivot);

    // 10. 境界联动伴身灵剑 + 炼气境青金灵识莲珠
    const embryoOrbit = new THREE.Group();
    let companionPal = { blade: '#eef6f2', edge: '#6d5e48', guard: '#9e7538', vfx: '#d6a442' };
    let companionShape = 'classic';
    if (rStage === 1) {
      companionPal = { blade: '#f2fcf7', edge: '#348c74', guard: '#cf9e3e', vfx: '#6ce2be' };
    } else if (rStage >= 2) {
      companionPal = { blade: '#f5fffb', edge: '#3ba38a', guard: '#e3b44c', vfx: '#82f2d2' };
      companionShape = 'lotus';
    }
    const embryoSword = build3DSword(companionShape, companionPal);
    embryoSword.scale.setScalar(rStage >= 1 ? 0.56 : 0.52);
    embryoSword.position.set(-1.02, 1.84, -0.34);
    embryoSword.rotation.set(0.10, 0.22, 0.28);

    if (rStage >= 1) {
      const qiHaloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.024, 6, 26),
        new THREE.MeshBasicMaterial({ color: rStage >= 2 ? '#80efd0' : '#64d8b5', transparent: true, opacity: 0.78 })
      );
      qiHaloRing.position.set(0, 0.25, 0);
      qiHaloRing.rotation.set(Math.PI * 0.42, 0.2, 0);
      embryoSword.add(qiHaloRing);
      rootG.userData.qiHaloRing = qiHaloRing;
    }
    embryoOrbit.add(embryoSword);
    rootG.add(embryoOrbit);

    // 炼气境及以上：右肩畔环绕青金灵识莲珠（Spirit-Sense Lotus Orb）
    if (rStage >= 2) {
      const senseOrb = new THREE.Group();
      senseOrb.position.set(0.88, 2.02, -0.20);
      const orbCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#a8ffea', transparent: true, opacity: 0.94 })
      );
      senseOrb.add(orbCore);
      const orbOuter = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.018, 6, 20),
        new THREE.MeshBasicMaterial({ color: '#f5ce6e', transparent: true, opacity: 0.88 })
      );
      orbOuter.rotation.set(0.9, 0.3, 0);
      senseOrb.add(orbOuter);
      const orbInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.155, 0.012, 5, 16),
        new THREE.MeshBasicMaterial({ color: '#6ae6c8', transparent: true, opacity: 0.76 })
      );
      orbInner.rotation.set(-0.8, 0.6, 0.4);
      senseOrb.add(orbInner);

      const miniLotusGeo = new THREE.ConeGeometry(0.042, 0.11, 4);
      const miniLotusMat = new THREE.MeshBasicMaterial({ color: '#9cf7df', transparent: true, opacity: 0.85 });
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 0.5) * i;
        const lp = new THREE.Mesh(miniLotusGeo, miniLotusMat);
        lp.position.set(Math.cos(a) * 0.14, -0.05, Math.sin(a) * 0.14);
        lp.rotation.z = -Math.cos(a) * 0.85;
        lp.rotation.x = Math.sin(a) * 0.85;
        senseOrb.add(lp);
      }

      senseOrb.userData.orbOuter = orbOuter;
      senseOrb.userData.orbInner = orbInner;
      rootG.add(senseOrb);
      rootG.userData.senseOrb = senseOrb;
    }

    rootG.userData.armPivot = armPivot;
    rootG.userData.leftArmPivot = leftArmPivot;
    rootG.userData.coatSkirtGroup = coatSkirtGroup;
    rootG.userData.capeGroup = capeGroup;
    rootG.userData.fingerSpark = fingerSpark;
    rootG.userData.embryoSword = embryoSword;
    rootG.userData.handSword = handSword;
    rootG.userData.realmStage = rStage;
    return rootG;
  }

  /* ==========================================================================
     7 大 3D 三渲二水墨妖物图鉴共享几何体与材质缓存（零战斗创建/销毁卡顿）
     1. wraith (幽墨妖魅)   2. beast (墨影妖狼/灵狸)  3. golem (玄铁石傀)
     4. sword_ghost (残剑古魂)
     5. [SPECIAL] treasure (金墨聚宝蟾)
     6. [SPECIAL] shield (玄甲魔将)
     7. [SPECIAL] split (裂魂墨影) + mini (分裂墨影)  + boss (剑冢妖王)
     ========================================================================== */
  const demonSharedGeos = {};
  const demonSharedMats = {};

  function getDemonBasicMat(key, color, opacity = 1.0, doubleSide = false) {
    if (!demonSharedMats[key]) {
      demonSharedMats[key] = markSharedMat(new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 1.0,
        opacity,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        depthWrite: opacity >= 1.0,
      }));
    }
    return demonSharedMats[key];
  }

  function getDemonSharedGeos(species = 'wraith') {
    if (demonSharedGeos[species]) return demonSharedGeos[species];
    let geos = {};

    if (species === 'beast') {
      // 低伏弓背墨影妖狼/灵狸
      const torsoGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.92, 9, 4);
      torsoGeo.rotateX(Math.PI * 0.5);
      const bp = torsoGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const z = bp.getZ(i);
        const y = bp.getY(i);
        // 弓背脊线
        bp.setY(i, y + Math.cos(z * 2.2) * 0.08);
      }
      torsoGeo.computeVertexNormals();
      const tailGeo = new THREE.ConeGeometry(0.11, 0.78, 6, 4);
      tailGeo.translate(0, 0.36, 0);
      geos = {
        torsoGeo: markSharedGeo(torsoGeo),
        ruffGeo: markSharedGeo(new THREE.DodecahedronGeometry(0.27, 0)),
        headGeo: markSharedGeo(new THREE.DodecahedronGeometry(0.20, 0)),
        snoutGeo: markSharedGeo(new THREE.ConeGeometry(0.11, 0.30, 5)),
        earGeo: markSharedGeo(new THREE.ConeGeometry(0.068, 0.24, 4)),
        legGeo: markSharedGeo(new THREE.CylinderGeometry(0.068, 0.046, 0.42, 6)),
        tailGeo: markSharedGeo(tailGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.042, 6, 6)),
      };
    } else if (species === 'golem') {
      // 玄铁石傀：厚重块面石躯 + 棱角肩甲 + 悬浮双石拳 + 胸口符文晶核
      geos = {
        torsoGeo: markSharedGeo(new THREE.BoxGeometry(0.76, 0.86, 0.52)),
        waistGeo: markSharedGeo(new THREE.CylinderGeometry(0.26, 0.14, 0.40, 6)),
        pauldronGeo: markSharedGeo(new THREE.BoxGeometry(0.36, 0.34, 0.42)),
        headGeo: markSharedGeo(new THREE.BoxGeometry(0.36, 0.28, 0.34)),
        crestGeo: markSharedGeo(new THREE.ConeGeometry(0.09, 0.26, 4)),
        fistGeo: markSharedGeo(new THREE.DodecahedronGeometry(0.21, 0)),
        coreGeo: markSharedGeo(new THREE.OctahedronGeometry(0.16, 0)),
        eyeGeo: markSharedGeo(new THREE.BoxGeometry(0.09, 0.04, 0.04)),
      };
    } else if (species === 'sword_ghost') {
      // 残剑古魂：残破披甲墨袍 + 歪斜破斗笠 + 悬浮暗红墨剑
      const cloakGeo = new THREE.ConeGeometry(0.38, 1.24, 10, 5);
      const cp = cloakGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        const y = cp.getY(i);
        const ang = Math.atan2(cp.getZ(i), cp.getX(i));
        const tat = y < -0.15 ? (1.0 + 0.24 * Math.sin(ang * 6.0)) : 1.0;
        cp.setX(i, cp.getX(i) * tat);
        cp.setZ(i, cp.getZ(i) * tat);
      }
      cloakGeo.computeVertexNormals();
      const hatGeo = new THREE.ConeGeometry(0.56, 0.22, 12, 2);
      const hp = hatGeo.attributes.position;
      for (let i = 0; i < hp.count; i++) {
        const x = hp.getX(i), z = hp.getZ(i), y = hp.getY(i);
        if (y < 0 && x > 0.25 && z > 0.0) {
          hp.setX(i, x * 0.72); // 残破缺口
        }
      }
      hatGeo.computeVertexNormals();
      geos = {
        cloakGeo: markSharedGeo(cloakGeo),
        pauldronGeo: markSharedGeo(new THREE.BoxGeometry(0.28, 0.14, 0.28)),
        headGeo: markSharedGeo(new THREE.SphereGeometry(0.18, 9, 8)),
        hatGeo: markSharedGeo(hatGeo),
        bladeGeo: markSharedGeo(createBeveledBladeGeo(1.42, 0.20, 0.065, 0.28)),
        guardGeo: markSharedGeo(new THREE.BoxGeometry(0.46, 0.09, 0.11)),
        hiltGeo: markSharedGeo(new THREE.CylinderGeometry(0.036, 0.04, 0.34, 6)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.044, 6, 6)),
      };
    } else if (species === 'treasure') {
      // [SPECIAL] 金墨聚宝蟾：圆润丰满金蟾 + 头顶旋转古钱金环（外圆内方）
      geos = {
        bodyGeo: markSharedGeo(new THREE.SphereGeometry(0.46, 12, 10)),
        bellyGeo: markSharedGeo(new THREE.SphereGeometry(0.36, 10, 8)),
        cheekGeo: markSharedGeo(new THREE.SphereGeometry(0.16, 8, 7)),
        legGeo: markSharedGeo(new THREE.SphereGeometry(0.19, 8, 7)),
        crownGemGeo: markSharedGeo(new THREE.OctahedronGeometry(0.11, 0)),
        coinRingGeo: markSharedGeo(new THREE.TorusGeometry(0.44, 0.075, 7, 24)),
        coinBarGeo: markSharedGeo(new THREE.BoxGeometry(0.30, 0.065, 0.065)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.058, 7, 6)),
      };
    } else if (species === 'shield') {
      // [SPECIAL] 玄甲魔将：重甲红黑魔躯 + 双层旋转玄墨朱砂护盾环
      geos = {
        torsoGeo: markSharedGeo(new THREE.CylinderGeometry(0.38, 0.44, 1.05, 8, 4)),
        chestPlateGeo: markSharedGeo(new THREE.BoxGeometry(0.66, 0.52, 0.44)),
        pauldronGeo: markSharedGeo(new THREE.DodecahedronGeometry(0.25, 0)),
        headGeo: markSharedGeo(new THREE.DodecahedronGeometry(0.24, 0)),
        hornGeo: markSharedGeo(new THREE.ConeGeometry(0.075, 0.44, 5)),
        shieldOuterGeo: markSharedGeo(new THREE.TorusGeometry(0.96, 0.044, 6, 28)),
        shieldInnerGeo: markSharedGeo(new THREE.TorusGeometry(0.76, 0.032, 6, 6)),
        shieldPlateGeo: markSharedGeo(new THREE.BoxGeometry(0.20, 0.32, 0.045)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.052, 6, 6)),
      };
    } else if (species === 'split') {
      // [SPECIAL] 裂魂墨影：修长紫墨双角魅影 + 环绕双紫墨符片
      const bodyGeo = new THREE.ConeGeometry(0.30, 1.32, 9, 6);
      const sp = bodyGeo.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        const y = sp.getY(i);
        const x = sp.getX(i), z = sp.getZ(i);
        const ang = Math.atan2(z, x);
        const pinch = 1.0 - 0.18 * Math.sin((y + 0.66) * 2.4);
        const tat = y < -0.2 ? (1.0 + 0.25 * Math.sin(ang * 4.0)) : 1.0;
        sp.setX(i, x * pinch * tat);
        sp.setZ(i, z * pinch * tat);
      }
      bodyGeo.computeVertexNormals();
      geos = {
        bodyGeo: markSharedGeo(bodyGeo),
        headGeo: markSharedGeo(new THREE.OctahedronGeometry(0.22, 0)),
        hornGeo: markSharedGeo(new THREE.ConeGeometry(0.055, 0.48, 5)),
        talismanGeo: markSharedGeo(new THREE.BoxGeometry(0.16, 0.42, 0.028)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.048, 6, 6)),
      };
    } else if (species === 'mini') {
      // 分裂敏捷小墨影
      geos = {
        bodyGeo: markSharedGeo(new THREE.ConeGeometry(0.26, 0.88, 7, 3)),
        headGeo: markSharedGeo(new THREE.OctahedronGeometry(0.18, 0)),
        hornGeo: markSharedGeo(new THREE.ConeGeometry(0.042, 0.24, 4)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.042, 6, 6)),
      };
    } else {
      // wraith (幽墨妖魅) & boss (剑冢妖王)
      const isBoss = species === 'boss';
      const bodyGeo = new THREE.ConeGeometry(0.34, 1.22, 10, 6);
      const bp = bodyGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const y = bp.getY(i);
        const x = bp.getX(i);
        const z = bp.getZ(i);
        const ang = Math.atan2(z, x);
        const tatter = y < -0.15 ? (1.0 + 0.22 * Math.sin(ang * 5.0)) : 1.0;
        bp.setX(i, x * tatter);
        bp.setZ(i, z * tatter);
      }
      bodyGeo.computeVertexNormals();
      geos = {
        bodyGeo: markSharedGeo(bodyGeo),
        tendrilGeo: markSharedGeo(new THREE.ConeGeometry(0.085, isBoss ? 0.95 : 0.72, 6, 5)),
        wispGeo: markSharedGeo(new THREE.BoxGeometry(0.075, isBoss ? 0.88 : 0.62, 0.024, 1, 6, 1)),
        headGeo: markSharedGeo(new THREE.DodecahedronGeometry(0.24, 0)),
        hornGeo: markSharedGeo(new THREE.ConeGeometry(0.065, isBoss ? 0.56 : 0.32, 5)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.044, 6, 6)),
      };
    }

    demonSharedGeos[species] = geos;
    return geos;
  }

  /* 构建 7 大 3D 三渲二水墨妖物（兼容旧版 'normal' / 'elite' / 'boss' 调用） */
  function build3DInkDemon(kind = 'wraith', eliteFlag = false) {
    let species = kind;
    let isElite = Boolean(eliteFlag);
    if (kind === 'normal') { species = 'wraith'; isElite = false; }
    else if (kind === 'elite') { species = 'wraith'; isElite = true; }
    const isBoss = species === 'boss';

    const g = new THREE.Group();
    const geos = getDemonSharedGeos(species);
    let sc = isBoss ? 2.15 : isElite ? 1.24 : 0.94;
    const rimCol = isBoss ? '#ff3c28' : isElite ? '#f24e38' : '#d45242';
    const rimStr = isBoss ? 1.18 : isElite ? 0.96 : 0.78;

    if (species === 'beast') {
      // 2. 墨影妖狼 / 灵狸
      sc = isElite ? 1.24 : 0.98;
      const bLit = isElite ? '#4b2526' : '#302d32';
      const bRim = isElite ? '#ff5938' : '#e69b3e';
      const torso = makeOutlinedMesh(
        geos.torsoGeo,
        { lit: bLit, mid: '#1a181c', shadow: '#0a090b', rim: bRim, rimStrength: 0.86, cunfa: 0.45, windAmp: 0.05 },
        0.030,
        '#0b0909'
      );
      torso.position.set(0, 0.50, -0.02);
      g.add(torso);

      const ruff = makeOutlinedMesh(
        geos.ruffGeo,
        { lit: isElite ? '#572826' : '#393236', mid: '#1b181c', shadow: '#0a090b', rim: bRim, rimStrength: 0.9, cunfa: 0.5 },
        0.024
      );
      ruff.position.set(0, 0.58, 0.28);
      ruff.scale.set(1.12, 0.95, 0.9);
      g.add(ruff);

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#362e32', mid: '#1a171a', shadow: '#0a090a', rim: bRim, rimStrength: 0.9 },
        0.024
      );
      head.position.set(0, 0.64, 0.50);
      g.add(head);

      const snout = makeOutlinedMesh(
        geos.snoutGeo,
        { lit: '#2d262a', mid: '#171417', shadow: '#090809', rim: bRim, rimStrength: 0.8 },
        0.018
      );
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, 0.60, 0.68);
      g.add(snout);

      for (const side of [-1, 1]) {
        const ear = makeOutlinedMesh(
          geos.earGeo,
          { lit: isElite ? '#a83326' : '#3b2e30', mid: '#191416', shadow: '#0a0809', rim: bRim, rimStrength: 0.88 },
          0.016
        );
        ear.position.set(side * 0.13, 0.84, 0.46);
        ear.rotation.z = -side * 0.25;
        ear.rotation.x = 0.18;
        g.add(ear);

        // 前后伏低四肢
        const fLeg = makeOutlinedMesh(geos.legGeo, { lit: '#29262a', mid: '#151316', shadow: '#090809', rim: bRim, rimStrength: 0.6 }, 0.018);
        fLeg.position.set(side * 0.20, 0.24, 0.30);
        fLeg.rotation.x = -0.26;
        g.add(fLeg);

        const bLeg = makeOutlinedMesh(geos.legGeo, { lit: '#29262a', mid: '#151316', shadow: '#090809', rim: bRim, rimStrength: 0.6 }, 0.018);
        bLeg.position.set(side * 0.21, 0.24, -0.32);
        bLeg.rotation.x = 0.30;
        g.add(bLeg);
      }

      // 琥珀灵瞳
      const eyeMat = getDemonBasicMat(isElite ? 'eye_crimson' : 'eye_amber', isElite ? '#ff4028' : '#ffba38');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.088, 0.68, 0.65);
        g.add(eye);
      }

      // 甩动弧形墨影长尾
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.56, -0.44);
      const tailMesh = makeOutlinedMesh(
        geos.tailGeo,
        { lit: isElite ? '#612725' : '#382f35', mid: '#19161a', shadow: '#09080a', rim: bRim, rimStrength: 0.95, windAmp: 0.18 },
        0.018
      );
      tailMesh.rotation.x = -0.82;
      tailPivot.add(tailMesh);
      g.add(tailPivot);
      g.userData.tailPivot = tailPivot;
    } else if (species === 'golem') {
      // 3. 玄铁石傀 / 枯木剑傀
      sc = isElite ? 1.28 : 1.02;
      const gRim = isElite ? '#ff6c38' : '#7ae0be';
      const torso = makeOutlinedMesh(
        geos.torsoGeo,
        { lit: '#565c58', mid: '#2d3230', shadow: '#131615', rim: gRim, rimStrength: 0.72, cunfa: 0.88, ink: '#0e0d0c' },
        0.034,
        '#0e0d0c'
      );
      torso.position.set(0, 0.88, 0);
      g.add(torso);

      const waist = makeOutlinedMesh(
        geos.waistGeo,
        { lit: '#424744', mid: '#232726', shadow: '#111312', rim: gRim, rimStrength: 0.55, cunfa: 0.8 },
        0.024
      );
      waist.position.set(0, 0.30, 0);
      g.add(waist);

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#505652', mid: '#282d2b', shadow: '#121413', rim: gRim, rimStrength: 0.72, cunfa: 0.75 },
        0.026
      );
      head.position.set(0, 1.44, 0.04);
      g.add(head);

      const crest = makeOutlinedMesh(
        geos.crestGeo,
        { lit: '#b58732', mid: '#63481a', shadow: '#261b0a', rim: '#f5cb6e', rimStrength: 0.8 },
        0.016
      );
      crest.position.set(0, 1.66, 0.02);
      g.add(crest);

      // 棱角双肩石甲 + 悬浮石拳
      const hoverFists = [];
      for (const side of [-1, 1]) {
        const pauldron = makeOutlinedMesh(
          geos.pauldronGeo,
          { lit: '#5c625e', mid: '#313634', shadow: '#141716', rim: gRim, rimStrength: 0.75, cunfa: 0.85 },
          0.026
        );
        pauldron.position.set(side * 0.54, 1.18, 0);
        pauldron.rotation.z = -side * 0.24;
        g.add(pauldron);

        const fist = makeOutlinedMesh(
          geos.fistGeo,
          { lit: '#4f5551', mid: '#272c2a', shadow: '#111413', rim: gRim, rimStrength: 0.85, cunfa: 0.8 },
          0.026
        );
        fist.position.set(side * 0.68, 0.68, 0.34);
        g.add(fist);
        hoverFists.push({ mesh: fist, side, baseY: 0.68, baseZ: 0.34 });
      }
      g.userData.hoverFists = hoverFists;

      // 胸口发光碧玉/琥珀符文晶核
      const coreMat = getDemonBasicMat(isElite ? 'core_amber' : 'core_jade', isElite ? '#ffaa3b' : '#5ef2c2');
      const runeCore = new THREE.Mesh(geos.coreGeo, coreMat);
      runeCore.position.set(0, 0.88, 0.28);
      g.add(runeCore);
      g.userData.runeCore = runeCore;

      const eyeMat = getDemonBasicMat(isElite ? 'eye_amber' : 'eye_jade', isElite ? '#ffba38' : '#7ef7d0');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.095, 1.44, 0.22);
        g.add(eye);
      }
    } else if (species === 'sword_ghost') {
      // 4. 残剑古魂（破斗笠 + 残甲墨袍 + 悬浮暗红3D墨剑）
      sc = isElite ? 1.24 : 0.98;
      const sgRim = isElite ? '#ff4232' : '#d9483b';
      const cloak = makeOutlinedMesh(
        geos.cloakGeo,
        { lit: '#3b2b2c', mid: '#1e1719', shadow: '#0b090a', rim: sgRim, rimStrength: 0.88, windAmp: 0.14, cunfa: 0.45 },
        0.030,
        '#0c0909'
      );
      cloak.position.y = 0.62;
      g.add(cloak);

      for (const side of [-1, 1]) {
        const pauldron = makeOutlinedMesh(
          geos.pauldronGeo,
          { lit: '#4b3b3b', mid: '#231b1c', shadow: '#0e0b0c', rim: sgRim, rimStrength: 0.8 },
          0.020
        );
        pauldron.position.set(side * 0.32, 1.04, 0);
        pauldron.rotation.z = -side * 0.34;
        g.add(pauldron);
      }

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#2d2325', mid: '#151012', shadow: '#090708', rim: sgRim, rimStrength: 0.85 },
        0.022
      );
      head.position.y = 1.26;
      g.add(head);

      // 歪斜破斗笠
      const hat = makeOutlinedMesh(
        geos.hatGeo,
        { lit: '#59483c', mid: '#2b221c', shadow: '#120e0b', rim: sgRim, rimStrength: 0.72, cunfa: 0.65 },
        0.024
      );
      hat.position.set(0.03, 1.44, 0.02);
      hat.rotation.set(0.18, 0.12, -0.22);
      g.add(hat);

      const eyeMat = getDemonBasicMat('eye_crimson', '#ff3c26');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.075, 1.25, 0.17);
        g.add(eye);
      }

      // 悬浮暗红 3D 墨剑
      const phantomBlade = new THREE.Group();
      const bMesh = makeOutlinedMesh(
        geos.bladeGeo,
        { lit: '#ff8a75', mid: '#9e231c', shadow: '#260908', rim: '#ff4f3a', rimStrength: 1.12, ink: '#140606' },
        0.022,
        '#1a0808'
      );
      bMesh.position.y = 0.04;
      phantomBlade.add(bMesh);
      const gd = makeOutlinedMesh(geos.guardGeo, { lit: '#543532', mid: '#261414', shadow: '#120808', rim: '#ff664d' }, 0.014);
      phantomBlade.add(gd);
      const ht = makeOutlinedMesh(geos.hiltGeo, { lit: '#332524', mid: '#1a1212', shadow: '#0c0808' }, 0.012);
      ht.position.y = -0.20;
      phantomBlade.add(ht);
      phantomBlade.position.set(0.56, 0.78, 0.24);
      phantomBlade.rotation.set(0.32, -0.22, -0.35);
      g.add(phantomBlade);
      g.userData.phantomBlade = phantomBlade;
    } else if (species === 'treasure') {
      // 5. [SPECIAL] 金墨聚宝蟾（圆润金蟾 + 头顶旋转古钱金环）
      sc = 1.08;
      const body = makeOutlinedMesh(
        geos.bodyGeo,
        { lit: '#fff0ad', mid: '#cf922a', shadow: '#52320e', rim: '#fff4b8', rimStrength: 1.15, cunfa: 0.35, ink: '#241608' },
        0.032,
        '#241608'
      );
      body.scale.set(1.18, 0.84, 1.12);
      body.position.set(0, 0.42, 0);
      g.add(body);

      const belly = makeOutlinedMesh(
        geos.bellyGeo,
        { lit: '#fff8d6', mid: '#e8bd5e', shadow: '#7d5418', rim: '#fff8d6', rimStrength: 0.7 },
        0.016
      );
      belly.scale.set(1.05, 0.78, 0.92);
      belly.position.set(0, 0.34, 0.18);
      g.add(belly);

      for (const side of [-1, 1]) {
        const cheek = makeOutlinedMesh(
          geos.cheekGeo,
          { lit: '#ffe68c', mid: '#c48322', shadow: '#4f2f0c', rim: '#fff2b0', rimStrength: 0.9 },
          0.016
        );
        cheek.position.set(side * 0.34, 0.46, 0.30);
        g.add(cheek);

        const leg = makeOutlinedMesh(
          geos.legGeo,
          { lit: '#f0c458', mid: '#a86f1c', shadow: '#42270a', rim: '#ffe694', rimStrength: 0.8 },
          0.018
        );
        leg.scale.set(0.85, 0.75, 1.25);
        leg.position.set(side * 0.44, 0.22, -0.10);
        g.add(leg);
      }

      // 额头红宝石 + 金红宝瞳
      const gemMat = getDemonBasicMat('gem_ruby', '#ff4733');
      const crownGem = new THREE.Mesh(geos.crownGemGeo, gemMat);
      crownGem.position.set(0, 0.76, 0.30);
      g.add(crownGem);

      const eyeMat = getDemonBasicMat('eye_gold_bright', '#fff3a8');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.21, 0.66, 0.38);
        g.add(eye);
      }

      // 标志性旋转 3D 古钱金环（外圆内方铜钱）
      const coinRing = new THREE.Group();
      coinRing.position.set(0, 1.26, -0.02);
      const coinOuter = makeOutlinedMesh(
        geos.coinRingGeo,
        { lit: '#fff4b5', mid: '#e0a42e', shadow: '#63400e', rim: '#fff8cc', rimStrength: 1.2 },
        0.020,
        '#291908'
      );
      coinRing.add(coinOuter);
      const barMat = getDemonBasicMat('coin_gold_glow', '#ffe27a');
      const sqOffsets = [
        [0, 0.14, 0, 0],
        [0, -0.14, 0, 0],
        [0.14, 0, 0, Math.PI * 0.5],
        [-0.14, 0, 0, Math.PI * 0.5],
      ];
      for (let i = 0; i < sqOffsets.length; i++) {
        const bar = new THREE.Mesh(geos.coinBarGeo, barMat);
        bar.position.set(sqOffsets[i][0], sqOffsets[i][1], sqOffsets[i][2]);
        bar.rotation.z = sqOffsets[i][3];
        coinRing.add(bar);
      }
      g.add(coinRing);
      g.userData.coinRing = coinRing;
    } else if (species === 'shield') {
      // 6. [SPECIAL] 玄甲魔将（重甲魔将 + 2 层可见旋转玄墨朱砂金护盾环）
      sc = 1.36;
      const torso = makeOutlinedMesh(
        geos.torsoGeo,
        { lit: '#592020', mid: '#261112', shadow: '#0d0708', rim: '#ff5238', rimStrength: 1.05, cunfa: 0.55, ink: '#0d0808' },
        0.036,
        '#0d0808'
      );
      torso.position.y = 0.60;
      g.add(torso);

      const chest = makeOutlinedMesh(
        geos.chestPlateGeo,
        { lit: '#4a2626', mid: '#1f1214', shadow: '#0c0809', rim: '#f2b852', rimStrength: 0.9, cunfa: 0.6 },
        0.024
      );
      chest.position.set(0, 0.86, 0.06);
      g.add(chest);

      for (const side of [-1, 1]) {
        const pauldron = makeOutlinedMesh(
          geos.pauldronGeo,
          { lit: '#632624', mid: '#291213', shadow: '#0e0708', rim: '#ff7048', rimStrength: 0.95 },
          0.024
        );
        pauldron.position.set(side * 0.46, 1.08, 0.02);
        g.add(pauldron);
      }

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#3b1c1d', mid: '#190e0f', shadow: '#090607', rim: '#ff5c42', rimStrength: 1.0 },
        0.026
      );
      head.position.y = 1.28;
      g.add(head);

      for (const side of [-1, 1]) {
        const horn = makeOutlinedMesh(
          geos.hornGeo,
          { lit: '#f0b858', mid: '#a83324', shadow: '#380e0a', rim: '#ffd98a', rimStrength: 1.0 },
          0.018
        );
        horn.position.set(side * 0.19, 1.50, 0.02);
        horn.rotation.z = -side * 0.36;
        g.add(horn);
      }

      const eyeMat = getDemonBasicMat('eye_crimson', '#ff3c26');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.095, 1.30, 0.22);
        g.add(eye);
      }

      // 2 层旋转 3D 朱砂金玄墨护盾环
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(0, 0.78, 0);

      const shieldLayer1 = new THREE.Group();
      const innerRing = new THREE.Mesh(
        geos.shieldInnerGeo,
        getDemonBasicMat('shield_gold', '#f2bd52', 0.84, true)
      );
      innerRing.rotation.x = Math.PI * 0.5;
      shieldLayer1.add(innerRing);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 2 * i) / 4;
        const plate = new THREE.Mesh(
          geos.shieldPlateGeo,
          getDemonBasicMat('shield_cinnabar_plate', '#e0422b', 0.72, true)
        );
        plate.position.set(Math.cos(ang) * 0.76, 0, Math.sin(ang) * 0.76);
        plate.rotation.y = -ang + Math.PI * 0.5;
        shieldLayer1.add(plate);
      }
      shieldGroup.add(shieldLayer1);

      const shieldLayer2 = new THREE.Mesh(
        geos.shieldOuterGeo,
        getDemonBasicMat('shield_cinnabar_outer', '#ff6438', 0.78, true)
      );
      shieldLayer2.rotation.set(Math.PI * 0.36, 0.25, 0);
      shieldGroup.add(shieldLayer2);

      g.add(shieldGroup);
      g.userData.shieldGroup = shieldGroup;
      g.userData.shieldLayer1 = shieldLayer1;
      g.userData.shieldLayer2 = shieldLayer2;
    } else if (species === 'split') {
      // 7. [SPECIAL] 裂魂墨影（修长紫墨双角魅影 + 2 枚环绕紫墨符片）
      sc = 1.06;
      const body = makeOutlinedMesh(
        geos.bodyGeo,
        { lit: '#6d47a3', mid: '#2c1947', shadow: '#10081c', rim: '#cb94ff', rimStrength: 1.15, windAmp: 0.16, cunfa: 0.42, ink: '#12081c' },
        0.032,
        '#12081c'
      );
      body.position.y = 0.66;
      g.add(body);

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#5b398c', mid: '#24143b', shadow: '#0d0717', rim: '#d9adff', rimStrength: 1.1 },
        0.024
      );
      head.position.y = 1.32;
      g.add(head);

      for (const side of [-1, 1]) {
        const horn = makeOutlinedMesh(
          geos.hornGeo,
          { lit: '#cfa0ff', mid: '#6f3ab0', shadow: '#220e3d', rim: '#f0d8ff', rimStrength: 1.1 },
          0.016
        );
        horn.position.set(side * 0.14, 1.56, 0.02);
        horn.rotation.z = -side * 0.30;
        g.add(horn);
      }

      const eyeMat = getDemonBasicMat('eye_violet', '#ea9eff');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.08, 1.34, 0.19);
        g.add(eye);
      }

      // 2 枚环绕悬浮紫墨符片
      const talismanOrbit = new THREE.Group();
      talismanOrbit.position.set(0, 0.84, 0);
      for (const side of [-1, 1]) {
        const shard = makeOutlinedMesh(
          geos.talismanGeo,
          { lit: '#e0bcff', mid: '#7e42c2', shadow: '#261042', rim: '#f5e0ff', rimStrength: 1.1 },
          0.014,
          '#1b092e'
        );
        shard.position.set(side * 0.56, side * 0.12, 0);
        shard.rotation.z = side * 0.22;
        talismanOrbit.add(shard);
      }
      g.add(talismanOrbit);
      g.userData.talismanOrbit = talismanOrbit;
    } else if (species === 'mini') {
      // 分裂敏捷小墨影
      sc = 0.66;
      const body = makeOutlinedMesh(
        geos.bodyGeo,
        { lit: '#644096', mid: '#281642', shadow: '#0e071a', rim: '#d19eff', rimStrength: 1.05, windAmp: 0.20 },
        0.026,
        '#12081c'
      );
      body.position.y = 0.44;
      g.add(body);

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#51317d', mid: '#211236', shadow: '#0b0614', rim: '#d9adff', rimStrength: 1.0 },
        0.020
      );
      head.position.y = 0.92;
      g.add(head);

      for (const side of [-1, 1]) {
        const horn = makeOutlinedMesh(
          geos.hornGeo,
          { lit: '#c694ff', mid: '#63339e', shadow: '#1d0c33' },
          0.012
        );
        horn.position.set(side * 0.10, 1.08, 0.02);
        horn.rotation.z = -side * 0.34;
        g.add(horn);
      }

      const eyeMat = getDemonBasicMat('eye_violet', '#ea9eff');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.068, 0.93, 0.16);
        g.add(eye);
      }
    } else {
      // 1. wraith (幽墨妖魅) & boss (剑冢妖王)
      const body = makeOutlinedMesh(
        geos.bodyGeo,
        {
          lit: isBoss ? '#521e1d' : isElite ? '#472525' : '#353133',
          mid: isBoss ? '#241011' : '#1d1b1d',
          shadow: '#0c0b0c',
          rim: rimCol,
          rimStrength: rimStr,
          windAmp: 0.14,
          cunfa: 0.45,
        },
        0.032,
        '#0b0909'
      );
      body.position.y = 0.60;
      g.add(body);

      for (const side of [-1, 1]) {
        const tendril = makeOutlinedMesh(
          geos.tendrilGeo,
          {
            lit: isBoss ? '#4a1b1b' : '#2f2728',
            mid: '#181415',
            shadow: '#090809',
            rim: rimCol,
            rimStrength: rimStr * 0.95,
            windAmp: 0.24,
            doubleSide: true,
          },
          0.018,
          '#0c0a0a'
        );
        tendril.position.set(side * 0.34, 0.96, -0.06);
        tendril.rotation.z = -side * 1.18;
        tendril.rotation.x = -0.28;
        g.add(tendril);

        const wisp = makeOutlinedMesh(
          geos.wispGeo,
          {
            lit: '#362224',
            mid: '#191416',
            shadow: '#0a0809',
            rim: rimCol,
            rimStrength: rimStr * 0.85,
            windAmp: 0.30,
            opacity: 0.9,
            doubleSide: true,
          },
          0.012,
          '#0e0b0b'
        );
        wisp.position.set(side * 0.28, 0.64, -0.14);
        wisp.rotation.z = -side * 0.46;
        wisp.rotation.y = side * 0.32;
        g.add(wisp);
      }

      const head = makeOutlinedMesh(
        geos.headGeo,
        { lit: '#332829', mid: '#1b1617', shadow: '#0a0909', rim: rimCol, rimStrength: rimStr },
        0.026
      );
      head.position.y = 1.20;
      g.add(head);

      for (const side of [-1, 1]) {
        const horn = makeOutlinedMesh(
          geos.hornGeo,
          { lit: '#c93e2c', mid: '#5c1a14', shadow: '#1a0807', rim: '#ff6e54', rimStrength: 0.9 },
          0.016
        );
        horn.position.set(side * 0.17, 1.41, 0.02);
        horn.rotation.z = -side * 0.42;
        g.add(horn);
      }

      const eyeMat = (isBoss || isElite)
        ? getDemonBasicMat('eye_crimson', '#ff3c26')
        : getDemonBasicMat('eye_orange', '#ff6b3d');
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(geos.eyeGeo, eyeMat);
        eye.position.set(side * 0.085, 1.22, 0.21);
        g.add(eye);
      }

      // 妖王专属：背后双层逆转朱砂魔环
      if (isBoss) {
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.86, 0.034, 6, 32),
          new THREE.MeshBasicMaterial({ color: '#d63222', transparent: true, opacity: 0.84 })
        );
        halo.position.set(0, 1.10, -0.22);
        g.add(halo);
        g.userData.bossHalo = halo;

        const innerHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.020, 6, 24),
          new THREE.MeshBasicMaterial({ color: '#ff7048', transparent: true, opacity: 0.65 })
        );
        innerHalo.position.set(0, 1.10, -0.18);
        g.add(innerHalo);
        g.userData.bossInnerHalo = innerHalo;
      }
    }

    const poolKey = (species === 'treasure' || species === 'shield' || species === 'split' || species === 'mini' || species === 'boss')
      ? species
      : `${species}${isElite ? '_elite' : ''}`;
    g.scale.setScalar(sc);
    g.userData.baseScale = sc;
    g.userData.species = species;
    g.userData.poolKind = poolKey;
    g.userData.inkMats = [];
    g.traverse((o) => {
      if (o.material && o.material.uniforms && o.material.uniforms.uHitFlash) {
        g.userData.inkMats.push(o.material);
      }
    });
    return g;
  }

  /* --------------------------------------------------------------------------
     3. 主 WebGL 舞台控制器（完全兼容原 InkVfx 全部 11 个调用接口）
     -------------------------------------------------------------------------- */
  const WebGLInkStage = (() => {
    let canvas = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let width = 380;
    let height = 340;
    let ready = false;
    let paused = false;
    let rafId = 0;
    let clockTime = 0;
    let lastFrameMs = 0;

    // 场景关键组
    let skyMesh = null;
    let skyMat = null;
    let mountainMats = [];
    let mistMeshes = [];
    let cliffMat = null;
    let arrayMat = null;
    let arrayMesh = null;
    let heroAnchor = null;
    let swordsmanGroup = null;
    let flyingSwordGroup = null;
    let incarnateSilkGroup = null;
    let incarnateSilkMats = [];
    let partyGroup = null;
    let bossMesh = null;
    let wheelGroup = null;
    let ambientPoints = null;
    let ambientPos = null;
    let qiHaloGroup = null;
    let qiRibbonMats = [];
    let qiRibbons = [];
    const inkCranes = [];
    const mistPeaceColor = new THREE.Color('#d9d3c5');
    const mistDangerColor = new THREE.Color('#8e5c4c');
    const petalMotes = [];
    const petalPeaceColors = [
      new THREE.Color('#e8b2ac'),
      new THREE.Color('#f4dcd6'),
      new THREE.Color('#8ac4ad'),
    ];
    const petalDangerColors = [
      new THREE.Color('#ff5530'),
      new THREE.Color('#f5a638'),
      new THREE.Color('#d42f1e'),
    ];
    const tmpMoteColor = new THREE.Color();

    // 同步状态
    let cfgBaseHp = 40;
    let cfgEliteWave = false;
    let cfgBossMode = false;
    let cfgTrialMode = false;
    let cfgArcUnlocked = false;
    let cfgWheelEnabled = false;
    let cfgBladeColor = '#2b6b5c';
    let cfgPartyAllies = [];
    let cfgPartySig = '';
    let cfgIsIncarnate = false;
    let cfgSwordShape = 'classic';
    let cfgPalette = { blade: '#eef5f1', edge: '#2b6b5c', guard: '#b58732', vfx: '#2b6b5c' };
    let cfgHeroSig = '';
    let cfgRealmStage = 0;
    let cfgAreaId = '';
    let cfgAreaName = '';
    let cfgOnSpecialSpawn = null;
    let activeSpecialNotice = null;

    // 3 段武侠连招状态 + 顿帧打击感
    let comboSwingIdx = 0;
    let activeComboForm = 0;
    let hitstopSec = 0;

    // 动态战斗对象池
    const horde = [];         // 3D 水墨妖潮
    const slashFX = [];       // 3D 书法剑气弧
    const streaks = [];       // 3D 穿刺剑虹
    const rainSwords = [];    // 3D 万剑归宗/陨火天降
    const particles = [];     // 3D 墨点/莲瓣/火星
    const rings = [];         // 3D 扩散墨环
    const orbs = [];          // 3D 飞向主角的灵珠

    let spawnCooldown = 0;
    let partyFreezeFrames = 0;
    let mobSlowFrames = 0;
    let shakeAmt = 0;
    let slashSwing = 0;
    let embryoStrikeT = 0;
    let embryoTargetPos = new THREE.Vector3(0, 0.5, -2.5);
    let dangerLerp = 0;
    let flashVal = 0;
    let flashColor = new THREE.Color('#f4d27c');
    let arrayPulse = 0;

    // 共享轻量几何体与预分配战斗 VFX 材质池（零战斗中材质创建/销毁与着色器卡顿）
    let sharedSlashGeo = null;
    let sharedDropGeo = null;
    let sharedOrbGeo = null;
    let sharedPetalGeo = null;
    let sharedRingGeo = null;
    let sharedStreakGeo = null;

    const vfxBasicMatCache = new Map();
    const ringMatPool = [];
    const slashMatPool = [];
    const demonPool = {};
    const rainSwordPool = [];
    let rainSwordGeos = null;

    function getSharedBasicMat(color, doubleSide = false, opacity = 0.92) {
      const key = `${color}|${doubleSide ? 1 : 0}|${opacity}`;
      let mat = vfxBasicMatCache.get(key);
      if (!mat) {
        mat = markSharedMat(new THREE.MeshBasicMaterial({
          color: color || '#2b6b5c',
          transparent: opacity < 1,
          opacity,
          side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
          depthWrite: false,
        }));
        vfxBasicMatCache.set(key, mat);
      }
      return mat;
    }

    function acquireRingMat(color) {
      let mat = ringMatPool.pop();
      if (!mat) {
        mat = markSharedMat(new THREE.MeshBasicMaterial({
          color: color || '#2b6b5c',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        }));
      } else {
        mat.color.set(color || '#2b6b5c');
        mat.opacity = 0.78;
      }
      return mat;
    }

    function releaseRingMat(mat) {
      if (!mat) return;
      if (ringMatPool.length < 24) ringMatPool.push(mat);
      else mat.dispose();
    }

    function acquireSlashMat(color1, color2) {
      let mat = slashMatPool.pop();
      if (!mat) {
        mat = markSharedMat(new THREE.ShaderMaterial({
          vertexShader: SKY_VERT,
          fragmentShader: SLASH_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uProgress: { value: 0 },
            uColor1:   { value: new THREE.Color(color1 || '#2b6b5c') },
            uColor2:   { value: new THREE.Color(color2 || '#1a1815') },
          },
        }));
      } else {
        mat.uniforms.uProgress.value = 0;
        mat.uniforms.uColor1.value.set(color1 || '#2b6b5c');
        mat.uniforms.uColor2.value.set(color2 || '#1a1815');
      }
      return mat;
    }

    function releaseSlashMat(mat) {
      if (!mat) return;
      if (slashMatPool.length < 12) slashMatPool.push(mat);
      else mat.dispose();
    }

    function acquireDemonMesh(species = 'wraith', elite = false) {
      let sp = species;
      let isElite = Boolean(elite);
      if (sp === 'normal') { sp = 'wraith'; isElite = false; }
      else if (sp === 'elite') { sp = 'wraith'; isElite = true; }
      const isSpecialOrFixed = (sp === 'treasure' || sp === 'shield' || sp === 'split' || sp === 'mini' || sp === 'boss');
      const poolKey = isSpecialOrFixed ? sp : `${sp}${isElite ? '_elite' : ''}`;
      if (!demonPool[poolKey]) demonPool[poolKey] = [];
      const pool = demonPool[poolKey];
      let mesh = pool.pop();
      if (!mesh) {
        mesh = build3DInkDemon(sp, isElite);
      } else {
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(mesh.userData.baseScale || (isElite ? 1.24 : 0.96));
        const ims = mesh.userData.inkMats;
        if (ims) {
          for (let i = 0; i < ims.length; i++) ims[i].uniforms.uHitFlash.value = 0;
        }
        if (mesh.userData.shieldGroup) {
          mesh.userData.shieldGroup.visible = true;
          mesh.userData.shieldGroup.scale.setScalar(1.0);
          if (mesh.userData.shieldLayer1) mesh.userData.shieldLayer1.visible = true;
          if (mesh.userData.shieldLayer2) mesh.userData.shieldLayer2.visible = true;
        }
      }
      return mesh;
    }

    function releaseDemonMesh(mesh) {
      if (!mesh) return;
      const k = (mesh.userData && mesh.userData.poolKind) ? mesh.userData.poolKind : 'wraith';
      const ims = mesh.userData.inkMats;
      if (ims) {
        for (let i = 0; i < ims.length; i++) ims[i].uniforms.uHitFlash.value = 0;
      }
      if (!demonPool[k]) demonPool[k] = [];
      if (demonPool[k].length < 10) {
        demonPool[k].push(mesh);
      } else {
        disposeGroupResources(mesh);
      }
    }

    function getRainSwordSharedGeos() {
      if (rainSwordGeos) return rainSwordGeos;
      rainSwordGeos = {
        blade: markSharedGeo(createBeveledBladeGeo(2.15, 0.26, 0.09, 0.26)),
        guard: markSharedGeo(new THREE.BoxGeometry(0.72, 0.13, 0.15)),
        hilt: markSharedGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.58, 8)),
        pommel: markSharedGeo(new THREE.OctahedronGeometry(0.10, 0)),
        tassel: markSharedGeo(new THREE.ConeGeometry(0.055, 0.46, 6, 4)),
      };
      return rainSwordGeos;
    }

    function buildPooledRainSword() {
      const geos = getRainSwordSharedGeos();
      const group = new THREE.Group();
      const blade = makeOutlinedMesh(
        geos.blade,
        { lit: '#fff6e4', mid: '#a93629', shadow: '#213632', rim: '#a93629', rimStrength: 0.84, ink: '#12100e' },
        0.026,
        '#12100e'
      );
      blade.position.y = 0.05;
      group.add(blade);

      const guard = makeOutlinedMesh(geos.guard, { lit: '#ebd294', mid: '#d49e38', shadow: '#3d2c14' }, 0.022);
      guard.position.y = 0.03;
      group.add(guard);

      const hilt = makeOutlinedMesh(geos.hilt, { lit: '#5b4b3c', mid: '#322922', shadow: '#181410' }, 0.018);
      hilt.position.y = -0.32;
      group.add(hilt);

      const pommel = makeOutlinedMesh(geos.pommel, { lit: '#f0b878', mid: '#a93629', shadow: '#471510' }, 0.016);
      pommel.position.y = -0.65;
      group.add(pommel);

      const tassel = makeOutlinedMesh(
        geos.tassel,
        { lit: '#e66452', mid: '#a93629', shadow: '#521912', windAmp: 0.14 },
        0.012
      );
      tassel.rotation.z = Math.PI;
      tassel.position.y = -0.94;
      group.add(tassel);

      group.children.forEach((c) => { c.position.y -= 0.72; });
      group.userData.bladeInkMat = blade.userData.inkMat;
      return group;
    }

    function acquireRainSwordMesh(color) {
      let sw = rainSwordPool.pop();
      if (!sw) sw = buildPooledRainSword();
      const bMat = sw.userData.bladeInkMat;
      if (bMat && bMat.uniforms) {
        const col = color || '#a93629';
        bMat.uniforms.uMidColor.value.set(col);
        bMat.uniforms.uRimColor.value.set(col);
      }
      return sw;
    }

    function releaseRainSwordMesh(sw) {
      if (!sw) return;
      if (rainSwordPool.length < 28) {
        rainSwordPool.push(sw);
      } else {
        disposeGroupResources(sw);
      }
    }

    function initSharedGeos() {
      sharedSlashGeo = markSharedGeo(createSlashRibbonGeo(2.55, 0.88, Math.PI * 0.96, 26));
      sharedDropGeo = markSharedGeo(new THREE.IcosahedronGeometry(0.085, 0));
      sharedOrbGeo = markSharedGeo(new THREE.SphereGeometry(0.11, 8, 8));
      sharedPetalGeo = markSharedGeo(new THREE.CircleGeometry(0.22, 5));
      sharedRingGeo = markSharedGeo(new THREE.RingGeometry(0.84, 1.0, 32));
      sharedRingGeo.rotateX(-Math.PI * 0.5);
      sharedStreakGeo = markSharedGeo(new THREE.CylinderGeometry(0.032, 0.012, 1.0, 5));
      sharedStreakGeo.rotateX(Math.PI * 0.5);

      // 预热常用战斗粒子/灵珠/莲瓣/墨环/剑气材质池
      const warmDropCols = ['#1b1815', '#a93629', '#2b6b5c', '#c83b2b', '#4eb89a', '#e6b84c', '#b83628', '#9b7b44', '#b58732', '#d84632', '#7e49b8', '#d49e38', '#f2c258', '#ffe896', '#9b5ce6', '#d63222'];
      for (let i = 0; i < warmDropCols.length; i++) getSharedBasicMat(warmDropCols[i], false, 0.92);
      getSharedBasicMat('#e3b046', false, 0.95);
      getSharedBasicMat('#ffe47a', false, 0.96);
      getSharedBasicMat('#4ab596', false, 0.95);
      getSharedBasicMat('#74cca8', true, 0.90);
      getSharedBasicMat('#e6f7f0', true, 0.90);

      for (let i = 0; i < 12; i++) {
        ringMatPool.push(markSharedMat(new THREE.MeshBasicMaterial({
          color: '#2b6b5c',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        })));
      }
      for (let i = 0; i < 6; i++) {
        slashMatPool.push(markSharedMat(new THREE.ShaderMaterial({
          vertexShader: SKY_VERT,
          fragmentShader: SLASH_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uProgress: { value: 0 },
            uColor1:   { value: new THREE.Color('#2b6b5c') },
            uColor2:   { value: new THREE.Color('#1a1815') },
          },
        })));
      }
      // 预热 7 大水墨妖物图鉴与万剑归宗对象池，确保首战切换物种零卡顿
      const warmSpecies = [
        ['wraith', false, 4],
        ['wraith', true, 2],
        ['beast', false, 3],
        ['golem', false, 2],
        ['sword_ghost', false, 2],
        ['treasure', false, 1],
        ['shield', false, 1],
        ['split', false, 1],
        ['mini', false, 2],
      ];
      for (let w = 0; w < warmSpecies.length; w++) {
        const [sp, el, cnt] = warmSpecies[w];
        for (let i = 0; i < cnt; i++) {
          const dm = build3DInkDemon(sp, el);
          const pk = dm.userData.poolKind;
          if (!demonPool[pk]) demonPool[pk] = [];
          demonPool[pk].push(dm);
        }
      }
      for (let i = 0; i < 16; i++) rainSwordPool.push(buildPooledRainSword());
    }

    /* 弧弯锥形书法竹竿几何体（沿 CatmullRomCurve3 柔弯收细，uv.y 映射为 1->0 令竹梢自然随风摇曳） */
    function createCurvedBambooGeo(curve, segs = 18, baseR = 0.052, tipR = 0.022, radialSegs = 7) {
      const geo = new THREE.TubeGeometry(curve, segs, 1.0, radialSegs, false);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      const center = new THREE.Vector3();
      const offset = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        curve.getPointAt(t, center);
        const rad = baseR + (tipR - baseR) * Math.pow(t, 0.85);
        for (let j = 0; j <= radialSegs; j++) {
          const idx = i * (radialSegs + 1) + j;
          offset.set(pos.getX(idx), pos.getY(idx), pos.getZ(idx)).sub(center);
          offset.multiplyScalar(rad).add(center);
          pos.setXYZ(idx, offset.x, offset.y, offset.z);
          // 将 uv.y 设为 1-t，使 INK_NPR_VERT 中的 clamp(1.0-uv.y) 从根部 0 渐变到梢端 1
          uv.setXY(idx, j / radialSegs, 1.0 - t);
        }
      }
      geo.computeVertexNormals();
      return geo;
    }

    /* 人剑合一专用：螺旋飘逸水墨仙绸丝带几何体 */
    function createSilkRibbonGeo(turns = 1.35, radius = 0.72, height = 2.55, width = 0.24, phase = 0, segs = 36) {
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const ang = phase + t * Math.PI * 2 * turns;
        const r = radius * (0.68 + 0.42 * Math.sin(t * Math.PI)) + Math.sin(t * 9.0 + phase) * 0.08;
        const cx = Math.cos(ang) * r;
        const cz = Math.sin(ang) * r - 0.12 - t * 0.28;
        const cy = -0.65 + t * height + Math.sin(t * 5.2 + phase) * 0.14;
        const halfW = width * 0.5 * Math.sin(t * Math.PI);
        const nx = -Math.sin(ang) * 0.25;
        const nz = Math.cos(ang) * 0.25;
        positions.push(cx + nx * halfW, cy - halfW, cz + nz * halfW);
        uvs.push(t, 0);
        positions.push(cx - nx * halfW, cy + halfW, cz - nz * halfW);
        uvs.push(t, 1);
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

    /* 远空写意水墨孤鹤构建器（无生硬描边，双翼独立枢轴轻缓舒展掠云） */
    function buildInkCrane(scale = 1.0) {
      const g = new THREE.Group();
      const whiteMat = new THREE.MeshBasicMaterial({ color: '#faf6ec', side: THREE.DoubleSide, transparent: true, opacity: 0.90, depthWrite: false });
      const inkTipMat = new THREE.MeshBasicMaterial({ color: '#24292b', side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
      const crownMat = new THREE.MeshBasicMaterial({ color: '#c43b2c', transparent: true, opacity: 0.92, depthWrite: false });

      // 修长鹤身与伸展颈喙
      const bodyGeo = new THREE.BufferGeometry();
      bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.46,  0.00, 0.00,
        -0.12,  0.06, 0.00,
         0.26,  0.04, 0.00,
         0.56,  0.07, 0.00,
         0.24, -0.02, 0.00,
        -0.14, -0.05, 0.00,
      ], 3));
      bodyGeo.setIndex([0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4]);
      g.add(new THREE.Mesh(bodyGeo, whiteMat));

      // 丹顶一点朱砂
      const crown = new THREE.Mesh(new THREE.CircleGeometry(0.032, 6), crownMat);
      crown.position.set(0.45, 0.08, 0.01);
      g.add(crown);

      // 舒展双翼（内羽宣白 + 翼梢徽墨）
      function makeWing(dirSign) {
        const piv = new THREE.Group();
        const innerGeo = new THREE.BufferGeometry();
        innerGeo.setAttribute('position', new THREE.Float32BufferAttribute([
          0.12,  0.02, 0.0,
          -0.06, 0.00, 0.0,
          0.02,  0.22 * dirSign, 0.08,
          -0.22, 0.16 * dirSign, 0.05,
        ], 3));
        innerGeo.setIndex([0, 1, 2, 1, 3, 2]);
        piv.add(new THREE.Mesh(innerGeo, whiteMat));

        const tipGeo = new THREE.BufferGeometry();
        tipGeo.setAttribute('position', new THREE.Float32BufferAttribute([
          0.02,  0.22 * dirSign, 0.08,
          -0.22, 0.16 * dirSign, 0.05,
          -0.16, 0.44 * dirSign, 0.14,
          -0.36, 0.34 * dirSign, 0.10,
        ], 3));
        tipGeo.setIndex([0, 1, 2, 1, 3, 2]);
        piv.add(new THREE.Mesh(tipGeo, inkTipMat));
        return piv;
      }

      const wingL = makeWing(1);
      const wingR = makeWing(-1);
      g.add(wingL);
      g.add(wingR);
      g.scale.setScalar(scale);
      g.userData.wingL = wingL;
      g.userData.wingR = wingR;
      return g;
    }

    function buildEnvironment() {
      // 1. 陈年生宣纸泼墨云岚天空大幕
      skyMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        depthWrite: false,
        uniforms: {
          uTime:       { value: 0 },
          uDanger:     { value: 0 },
          uFlash:      { value: 0 },
          uFlashColor: { value: flashColor },
        },
      });
      skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 25), skyMat);
      skyMesh.position.set(0, -1.6, -21);
      skyMesh.renderOrder = -6;
      scene.add(skyMesh);

      // 2. 四层宋画淡墨青岚山水幕墙（低反差古绢墨色 + 淡黛微岚 + 山腰断云，适配 30° 长焦立轴镜头）
      const ranges = [
        { y: 2.85, z: -18.8, w: 44, h: 13.8, seed: 9.2, crest: '#87938f', body: '#b8bdb4', mineral: '#7f9390', mist: '#d7d1c3', danger: '#563431', gossamer: 1.0 },
        { y: 1.85, z: -15.6, w: 38, h: 12.6, seed: 1.3, crest: '#5d6e6a', body: '#929e97', mineral: '#5c7c77', mist: '#d7d1c3', danger: '#452624', gossamer: 0.46 },
        { y: 0.60, z: -11.6, w: 32, h: 10.8, seed: 4.1, crest: '#354844', body: '#63756e', mineral: '#446861', mist: '#d6d0c2', danger: '#341c1b', gossamer: 0.18 },
        { y: -0.65, z: -7.9, w: 26, h: 9.0,  seed: 7.4, crest: '#222f2d', body: '#41524c', mineral: '#365851', mist: '#d5cfc0', danger: '#221312', gossamer: 0.04 },
      ];
      ranges.forEach((rg, idx) => {
        const geo = new THREE.PlaneGeometry(rg.w, rg.h, 40, 12);
        // 轻微 3D 曲面景深起伏，让相机呼吸摆动时产生真实 3D 视差
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const px = p.getX(i);
          p.setZ(i, Math.sin(px * 0.34 + rg.seed) * 0.85);
        }
        geo.computeVertexNormals();
        const mat = new THREE.ShaderMaterial({
          vertexShader: MOUNTAIN_VERT,
          fragmentShader: MOUNTAIN_FRAG,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uCrestColor:   { value: new THREE.Color(rg.crest) },
            uBodyColor:    { value: new THREE.Color(rg.body) },
            uMineralColor: { value: new THREE.Color(rg.mineral) },
            uMistColor:    { value: new THREE.Color(rg.mist) },
            uDangerTint:   { value: new THREE.Color(rg.danger) },
            uGossamer:     { value: rg.gossamer },
            uDanger:       { value: 0 },
            uTime:         { value: 0 },
            uSeed:         { value: rg.seed },
          },
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, rg.y, rg.z);
        mesh.renderOrder = -5 + idx * 0.1;
        scene.add(mesh);
        mountainMats.push(mat);
      });

      // 2b. 远空孤鹤掠云（2 只轻盈水墨仙鹤缓掠天际，强化山水画卷飘逸生机）
      const craneSpecs = [
        { x: -4.2, y: 4.15, z: -12.6, speed: 0.34, scale: 0.62, phase: 0.4, dir: 1 },
        { x: -5.8, y: 3.55, z: -14.8, speed: 0.27, scale: 0.46, phase: 2.3, dir: 1 },
      ];
      craneSpecs.forEach((cs) => {
        const cm = buildInkCrane(cs.scale);
        cm.position.set(cs.x, cs.y, cs.z);
        cm.rotation.z = 0.08;
        scene.add(cm);
        inkCranes.push({ mesh: cm, baseY: cs.y, z: cs.z, speed: cs.speed, phase: cs.phase, x: cs.x });
      });

      // 3. 体积流动水墨云海（古绢淡岚色温，柔和托浮立轴山水与仙崖）
      const mistConfigs = [
        { y: -0.72, z: -10.5, w: 32,   h: 5.8, sp: 0.048,  seed: 1.8, alpha: 0.50, col: '#d9d3c5', ro: -3 },
        { y: -1.42, z: -4.6,  w: 24,   h: 4.6, sp: -0.062, seed: 6.4, alpha: 0.42, col: '#dbd5c7', ro: -2.5 },
        { y: -1.65, z: 1.30,  w: 16.5, h: 2.6, sp: 0.056,  seed: 3.9, alpha: 0.34, col: '#dad4c6', ro: 2 },
      ];
      mistConfigs.forEach((mc) => {
        const mat = new THREE.ShaderMaterial({
          vertexShader: SKY_VERT,
          fragmentShader: MIST_FRAG,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uTime:  { value: 0 },
            uSpeed: { value: mc.sp },
            uSeed:  { value: mc.seed },
            uColor: { value: new THREE.Color(mc.col) },
            uAlpha: { value: mc.alpha },
          },
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mc.w, mc.h), mat);
        mesh.position.set(0, mc.y, mc.z);
        mesh.renderOrder = mc.ro;
        scene.add(mesh);
        mistMeshes.push(mat);
      });

      // 4. 云端泼墨仙崖（28 段有机起伏崖峰 + 泼墨青绿着色器无缝消融进宣纸云海，零硬黑多边形框）
      const cliffGeo = new THREE.CylinderGeometry(3.45, 2.25, 2.65, 28, 8);
      const cp = cliffGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
        const ang = Math.atan2(z, x);
        const hNorm = (y + 1.325) / 2.65; // 0(底)..1(顶)
        const organic = 1.0
          + 0.14 * Math.sin(ang * 3.0 + 0.6)
          + 0.09 * Math.cos(ang * 5.0 - 1.1)
          + 0.05 * Math.sin(ang * 7.0 + hNorm * 2.4);
        const pinch = 0.78 + 0.22 * Math.sin(hNorm * Math.PI * 0.85);
        cp.setX(i, x * organic * pinch);
        cp.setZ(i, z * organic * pinch * 0.92);
        if (hNorm > 0.88) {
          // 崖顶柔和微拱且带自然岩脊起伏，摒弃生硬平板切割感
          const rDist = Math.hypot(x, z) / 3.45;
          const dome = Math.max(0, 1.0 - rDist * rDist) * 0.12;
          const ripple = 0.06 * Math.sin(x * 1.15 + z * 0.85) + 0.04 * Math.cos(x * 2.1 - z * 1.5);
          cp.setY(i, 1.24 + dome + ripple - rDist * rDist * 0.26);
        }
      }
      cliffGeo.computeVertexNormals();
      cliffMat = new THREE.ShaderMaterial({
        vertexShader: CLIFF_SPLASH_VERT,
        fragmentShader: CLIFF_SPLASH_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime:   { value: 0 },
          uDanger: { value: 0 },
        },
      });
      const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
      cliffMesh.position.set(0, -2.68, 0.2);
      cliffMesh.renderOrder = -2;
      scene.add(cliffMesh);

      // 4b. 断崖写意 S 弯书法墨竹修篁（CatmullRomCurve3 弧弯竹竿 + 零黑描边 + 多层「个/介」字垂叶 + 远雾淡竹剪影）
      const bambooLeafGeo = markSharedGeo((() => {
        const g = new THREE.BufferGeometry();
        // 细长弧弯披针形墨竹叶（起笔轻灵、中腹舒展、叶尖飘逸下垂）
        const verts = new Float32Array([
          0.0,    0.0,   0.0,
          -0.058, 0.24,  0.03,
          0.058,  0.24,  0.03,
          -0.038, 0.54, -0.02,
          0.038,  0.54, -0.02,
          0.0,    0.84, -0.14,
        ]);
        const uvs = new Float32Array([
          0.5, 1.0,
          0.0, 0.7,
          1.0, 0.7,
          0.1, 0.35,
          0.9, 0.35,
          0.5, 0.0,
        ]);
        g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        g.setIndex([0, 2, 1,  1, 2, 4,  1, 4, 3,  3, 4, 5]);
        g.computeVertexNormals();
        return g;
      })());
      const bambooNodeGeo = markSharedGeo(new THREE.TorusGeometry(0.044, 0.008, 5, 10));
      bambooNodeGeo.rotateX(Math.PI * 0.5);

      const leafClusterSpecs = [
        { t: 0.42, leaves: [
          { rz: 1.15, rx: 0.22, ry: 0.16, sc: 0.86 },
          { rz: 1.56, rx: -0.14, ry: -0.22, sc: 1.02 },
          { rz: 1.96, rx: 0.18, ry: 0.24, sc: 0.78 },
        ]},
        { t: 0.64, leaves: [
          { rz: 0.96, rx: -0.18, ry: 0.22, sc: 0.96 },
          { rz: 1.42, rx: 0.14, ry: -0.16, sc: 1.12 },
          { rz: 1.82, rx: -0.10, ry: 0.18, sc: 0.92 },
          { rz: 2.22, rx: 0.20, ry: -0.26, sc: 0.76 },
        ]},
        { t: 0.82, leaves: [
          { rz: 0.82, rx: 0.16, ry: -0.18, sc: 0.94 },
          { rz: 1.30, rx: -0.14, ry: 0.20, sc: 1.06 },
          { rz: 1.74, rx: 0.12, ry: -0.14, sc: 0.84 },
        ]},
        { t: 0.95, leaves: [
          { rz: 0.58, rx: -0.10, ry: 0.16, sc: 0.82 },
          { rz: 1.10, rx: 0.16, ry: -0.18, sc: 0.96 },
          { rz: 1.58, rx: -0.12, ry: 0.22, sc: 0.80 },
        ]},
      ];

      function addCalligraphyBamboo(side, opts) {
        const {
          baseX, baseY, baseZ, height, bendIn, bendOut, baseR, tipR,
          lit, mid, shadow, rim, opacity, windAmp, withDetailLeaves,
        } = opts;
        const bGroup = new THREE.Group();
        bGroup.position.set(baseX, baseY, baseZ);

        // 柔美 S 形书法竹竿曲线（根部微外展 -> 中腹轻向画心倾揖 -> 竹梢飘逸微挑）
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * bendOut * 0.45, height * 0.28, 0.08),
          new THREE.Vector3(-side * bendIn * 0.55, height * 0.62, -0.06),
          new THREE.Vector3(-side * bendIn * 1.12, height * 0.88, 0.05),
          new THREE.Vector3(-side * (bendIn * 1.38), height, 0.12),
        ]);
        const stalkGeo = createCurvedBambooGeo(curve, 18, baseR, tipR, 7);
        const stalkMat = makeInkMat({
          lit, mid, shadow, rim,
          rimStrength: opacity < 0.8 ? 0.16 : 0.36,
          windAmp,
          opacity,
          fogDepth: opacity < 0.8 ? 24 : 0,
        });
        if (opacity < 0.98) stalkMat.depthWrite = false;
        const stalkMesh = new THREE.Mesh(stalkGeo, stalkMat);
        bGroup.add(stalkMesh);

        // 沿曲线切向点缀淡墨竹节（无黑描边）
        const nodeTList = [0.24, 0.48, 0.70, 0.88];
        const tmpPt = new THREE.Vector3();
        const tmpTan = new THREE.Vector3();
        const nodeMat = makeInkMat({ lit, mid: shadow, shadow, windAmp, opacity });
        if (opacity < 0.98) nodeMat.depthWrite = false;
        for (let ni = 0; ni < nodeTList.length; ni++) {
          const nt = nodeTList[ni];
          curve.getPointAt(nt, tmpPt);
          curve.getTangentAt(nt, tmpTan).normalize();
          const nMesh = new THREE.Mesh(bambooNodeGeo, nodeMat);
          nMesh.position.copy(tmpPt);
          nMesh.quaternion.setFromUnitVectors(_upAxis, tmpTan);
          nMesh.scale.setScalar(1.05 - nt * 0.42);
          bGroup.add(nMesh);
        }

        // 多层次「个/介」字垂落水墨竹叶（零硬描边，浓淡交错，风吹飘曳）
        const clusters = withDetailLeaves ? leafClusterSpecs : leafClusterSpecs.slice(1);
        for (let c = 0; c < clusters.length; c++) {
          const cl = clusters[c];
          curve.getPointAt(cl.t, tmpPt);
          const tuft = new THREE.Group();
          tuft.position.copy(tmpPt);
          for (let li = 0; li < cl.leaves.length; li++) {
            const lf = cl.leaves[li];
            const isDark = li % 2 === 1;
            const leafMat = makeInkMat({
              lit: isDark ? mid : lit,
              mid: isDark ? shadow : mid,
              shadow,
              rim,
              rimStrength: opacity < 0.8 ? 0.12 : 0.32,
              windAmp: windAmp + 0.08,
              opacity: opacity * (isDark ? 0.92 : 0.78),
              doubleSide: true,
              fogDepth: opacity < 0.8 ? 24 : 0,
            });
            leafMat.depthWrite = false;
            const leafMesh = new THREE.Mesh(bambooLeafGeo, leafMat);
            leafMesh.rotation.set(lf.rx, side * lf.ry, side * lf.rz);
            leafMesh.scale.setScalar(lf.sc * (withDetailLeaves ? 1.0 : 1.15));
            tuft.add(leafMesh);
          }
          bGroup.add(tuft);
        }

        scene.add(bGroup);
      }

      for (const side of [-1, 1]) {
        // 前景主修篁：苍翠青黛 S 弯书法竹
        addCalligraphyBamboo(side, {
          baseX: side * 3.12,
          baseY: -2.05,
          baseZ: -0.95,
          height: 3.45,
          bendIn: 0.48,
          bendOut: 0.18,
          baseR: 0.048,
          tipR: 0.018,
          lit: '#4c7163',
          mid: '#29423a',
          shadow: '#162420',
          rim: '#8ccbb4',
          opacity: 0.94,
          windAmp: 0.14,
          withDetailLeaves: true,
        });
        // 远景淡雾幽篁剪影：营造国画留白与虚实层次
        addCalligraphyBamboo(side, {
          baseX: side * 3.72,
          baseY: -1.85,
          baseZ: -2.95,
          height: 3.95,
          bendIn: 0.62,
          bendOut: 0.12,
          baseR: 0.042,
          tipR: 0.015,
          lit: '#9ab3aa',
          mid: '#708e84',
          shadow: '#506a62',
          rim: '#d4e4dc',
          opacity: 0.44,
          windAmp: 0.16,
          withDetailLeaves: false,
        });
      }

      // 5. 崖顶手绘书法「破墨太极环」剑阵
      arrayMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: ARRAY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime:   { value: 0 },
          uColor:  { value: new THREE.Color('#2b6b5c') },
          uAccent: { value: new THREE.Color('#d49e38') },
          uPulse:  { value: 0 },
        },
      });
      arrayMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), arrayMat);
      arrayMesh.rotation.x = -Math.PI * 0.5;
      arrayMesh.position.set(0, -1.40, 0.2);
      arrayMesh.renderOrder = -1;
      scene.add(arrayMesh);

      // 6. 漂浮在画卷空间的细腻灵气微粒与墨点
      const cnt = 30;
      ambientPos = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        ambientPos[i * 3]     = (Math.random() - 0.5) * 9.5;
        ambientPos[i * 3 + 1] = -1.5 + Math.random() * 6.5;
        ambientPos[i * 3 + 2] = -5.5 + Math.random() * 7.5;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(ambientPos, 3));
      const pMat = new THREE.PointsMaterial({
        color: '#2b6b5c',
        size: 0.085,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      ambientPoints = new THREE.Points(pGeo, pMat);
      scene.add(ambientPoints);

      // 6b. 飘落水墨落花 / 妖劫赤红余烬（和平模式为青玉/桃绯花瓣斜飘，Boss/试炼模式转为赤红火星）
      const petalGeo = new THREE.Shape();
      petalGeo.moveTo(0, 0.14);
      petalGeo.quadraticCurveTo(0.08, 0.05, 0.04, -0.09);
      petalGeo.quadraticCurveTo(0, -0.14, -0.04, -0.09);
      petalGeo.quadraticCurveTo(-0.08, 0.05, 0, 0.14);
      const moteShapeGeo = new THREE.ShapeGeometry(petalGeo, 5);
      for (let i = 0; i < 14; i++) {
        const cIdx = i % 3;
        const mMat = new THREE.MeshBasicMaterial({
          color: petalPeaceColors[cIdx].clone(),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
        });
        const mMesh = new THREE.Mesh(moteShapeGeo, mMat);
        mMesh.position.set(
          (Math.random() - 0.5) * 11.5,
          -1.6 + Math.random() * 6.8,
          -5.2 + Math.random() * 7.8
        );
        const sc = 0.65 + Math.random() * 0.72;
        mMesh.scale.setScalar(sc);
        scene.add(mMesh);
        petalMotes.push({
          mesh: mMesh,
          mat: mMat,
          colorIdx: cIdx,
          baseScale: sc,
          vx: 0.012 + Math.random() * 0.014,
          vy: -(0.010 + Math.random() * 0.013),
          phase: Math.random() * Math.PI * 2,
          spinX: (Math.random() - 0.5) * 0.05,
          spinY: (Math.random() - 0.5) * 0.06,
          spinZ: (Math.random() - 0.5) * 0.04,
        });
      }

      // 7. 主角/飞剑挂载点 + 环绕剑气灵带光环 + 五人剑阵组 + 回旋剑轮
      heroAnchor = new THREE.Group();
      heroAnchor.position.set(0, -1.35, 0.35);
      scene.add(heroAnchor);

      // 双条交错 3D 环绕剑气灵带光环（GLSL 流动灵光）
      qiHaloGroup = new THREE.Group();
      qiHaloGroup.position.set(0, 0.12, 0.35);
      qiHaloGroup.scale.setScalar(0.84);
      const ribbonSpecs = [
        { r: 1.24, tube: 0.032, speed: 2.3, rx: 1.18, ry: 0.38, rz: 0.14, accent: '#f0d488' },
        { r: 1.44, tube: 0.024, speed: -1.85, rx: -1.12, ry: -0.46, rz: -0.26, accent: '#d8f5eb' },
      ];
      ribbonSpecs.forEach((sp) => {
        const rGeo = new THREE.TorusGeometry(sp.r, sp.tube, 8, 64);
        const rMat = new THREE.ShaderMaterial({
          vertexShader: SKY_VERT,
          fragmentShader: QI_RIBBON_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime:   { value: 0 },
            uSpeed:  { value: sp.speed },
            uPulse:  { value: 0 },
            uColor:  { value: new THREE.Color(cfgPalette.vfx || '#2b6b5c') },
            uAccent: { value: new THREE.Color(sp.accent) },
          },
        });
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.rotation.set(sp.rx, sp.ry, sp.rz);
        qiHaloGroup.add(rMesh);
        qiRibbonMats.push(rMat);
        qiRibbons.push({ mesh: rMesh, baseRx: sp.rx, baseRy: sp.ry, baseRz: sp.rz, speed: sp.speed });
      });
      scene.add(qiHaloGroup);

      partyGroup = new THREE.Group();
      partyGroup.position.set(0, 0.35, -0.35);
      scene.add(partyGroup);

      // 回旋剑轮（炼体七层/运剑解锁后显现）
      wheelGroup = new THREE.Group();
      wheelGroup.position.set(0, -0.45, 0.2);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 2 * i) / 4;
        const mini = new THREE.Mesh(
          createBeveledBladeGeo(0.75, 0.12, 0.04, 0.28),
          makeInkMat({ lit: '#f4faf6', mid: '#2b6b5c', shadow: '#1a3830', rim: '#7fe3c5', rimStrength: 0.8 })
        );
        mini.position.set(Math.cos(ang) * 2.15, 0, Math.sin(ang) * 2.15);
        mini.rotation.order = 'YXZ';
        mini.rotation.y = -ang;
        mini.rotation.x = Math.PI * 0.5;
        wheelGroup.add(mini);
      }
      wheelGroup.visible = false;
      scene.add(wheelGroup);

      // 剑冢妖王 3D 巨型魔影（仅 Boss 模式显现）
      bossMesh = build3DInkDemon('boss');
      bossMesh.position.set(0, -0.95, -4.4);
      bossMesh.visible = false;
      scene.add(bossMesh);

      rebuildHeroModel();
    }

    function rebuildHeroModel() {
      if (!heroAnchor) return;
      const visualStage = cfgIsIncarnate ? 'fly' : `mortal_${Math.min(2, Math.max(0, cfgRealmStage | 0))}`;
      const sig = `${visualStage}|${cfgSwordShape}|${cfgPalette.edge || ''}|${cfgPalette.blade || ''}`;
      if (sig === cfgHeroSig) return;
      cfgHeroSig = sig;

      while (heroAnchor.children.length) {
        const old = heroAnchor.children[0];
        heroAnchor.remove(old);
        disposeGroupResources(old);
      }
      swordsmanGroup = null;
      flyingSwordGroup = null;
      incarnateSilkGroup = null;
      incarnateSilkMats = [];

      if (cfgIsIncarnate) {
        flyingSwordGroup = build3DSword(cfgSwordShape, cfgPalette, { withAura: true });
        flyingSwordGroup.scale.setScalar(0.90);
        flyingSwordGroup.position.set(0, 1.72, 0.08);
        flyingSwordGroup.rotation.set(0.16, 0.36, -0.14);
        heroAnchor.add(flyingSwordGroup);

        // 人剑合一飘逸水墨仙绸双流带（环绕神剑流转的半透书法墨韵绸纱，灵动不呆板）
        incarnateSilkGroup = new THREE.Group();
        incarnateSilkGroup.position.set(0, 1.38, -0.02);
        incarnateSilkGroup.scale.setScalar(0.84);
        const inkTone = cfgPalette.edge || '#2b6b5c';
        const accTone = cfgPalette.vfx || '#84e8cb';
        const silkConfigs = [
          { turns: 1.30, radius: 0.78, height: 2.45, width: 0.26, phase: 0.2, speed: 1.45, ink: '#1e2c2a', acc: accTone },
          { turns: -1.15, radius: 0.96, height: 2.25, width: 0.20, phase: 2.4, speed: 1.15, ink: inkTone, acc: '#f0d794' },
        ];
        for (let si = 0; si < silkConfigs.length; si++) {
          const sc = silkConfigs[si];
          const sGeo = createSilkRibbonGeo(sc.turns, sc.radius, sc.height, sc.width, sc.phase, 34);
          const sMat = new THREE.ShaderMaterial({
            vertexShader: SKY_VERT,
            fragmentShader: SILK_TRAIL_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
              uTime:        { value: clockTime },
              uSpeed:       { value: sc.speed },
              uPulse:       { value: 0 },
              uInkColor:    { value: new THREE.Color(sc.ink) },
              uAccentColor: { value: new THREE.Color(sc.acc) },
            },
          });
          const sMesh = new THREE.Mesh(sGeo, sMat);
          incarnateSilkGroup.add(sMesh);
          incarnateSilkMats.push(sMat);
        }
        heroAnchor.add(incarnateSilkGroup);
      } else {
        swordsmanGroup = build3DSwordsman(cfgPalette, cfgRealmStage);
        swordsmanGroup.scale.setScalar(0.88);
        heroAnchor.add(swordsmanGroup);
      }
    }

    function rebuildPartySwords() {
      if (!partyGroup) return;
      const sig = cfgPartyAllies.map((a) => `${a.id}:${a.sword_shape || a.spec_id}:${a.color || ''}`).join('|');
      if (sig === cfgPartySig) return;
      cfgPartySig = sig;

      while (partyGroup.children.length) {
        const old = partyGroup.children[0];
        partyGroup.remove(old);
        disposeGroupResources(old);
      }
      // 和谐 V 型月牙五剑阵站位（内双高悬护翼、外双展锋前倾）
      const slots = [
        { x: -1.62, y: 1.18, z: -1.05, rz: 0.24 },
        { x:  1.62, y: 1.18, z: -1.05, rz: -0.24 },
        { x: -2.38, y: 0.42, z: -0.32, rz: 0.38 },
        { x:  2.38, y: 0.42, z: -0.32, rz: -0.38 },
      ];
      cfgPartyAllies.slice(0, 4).forEach((ally, idx) => {
        const slot = slots[idx % slots.length];
        const col = ally.color || '#2b6b5c';
        const sw = build3DSword(ally.sword_shape || 'classic', {
          blade: '#f2f7f4', edge: col, guard: '#b58732', vfx: col,
        }, { withAura: false });
        sw.scale.setScalar(0.42);
        sw.position.set(slot.x, slot.y, slot.z);
        sw.rotation.set(0.14, idx % 2 === 0 ? 0.22 : -0.22, slot.rz);
        sw.userData.basePos = sw.position.clone();
        sw.userData.phase = idx * 1.45;
        sw.userData.lunge = 0;
        partyGroup.add(sw);
      });
    }

    const SPECIAL_LABELS = {
      treasure: '金墨聚宝蟾',
      shield: '玄甲魔将',
      split: '裂魂墨影',
    };
    const SPECIAL_KINDS = ['treasure', 'shield', 'split'];

    function pickOrdinarySpecies() {
      const zoneStr = `${cfgAreaName || ''} ${cfgAreaId || ''}`;
      const r = Math.random();
      if (/傀|槐|木|石|碑|藤|古树|林石/i.test(zoneStr)) {
        return r < 0.55 ? 'golem' : r < 0.85 ? 'wraith' : 'beast';
      }
      if (/狸|狼|蛛|蟾|妖兽|狐|猿|蛇|虎|林莽|荒野|山谷/i.test(zoneStr)) {
        return r < 0.55 ? 'beast' : r < 0.85 ? 'wraith' : 'golem';
      }
      if (/骨|剑|魔|渊|冢|幽冥|血|煞|狱|魂|殿/i.test(zoneStr)) {
        return r < 0.52 ? 'sword_ghost' : r < 0.76 ? 'golem' : 'wraith';
      }
      return r < 0.35 ? 'wraith' : r < 0.60 ? 'beast' : r < 0.80 ? 'golem' : 'sword_ghost';
    }

    function countActiveSpecials() {
      let c = 0;
      for (let i = 0; i < horde.length; i++) {
        if (horde[i].specialKind) c++;
      }
      return c;
    }

    function spawnMiniSplitMob(ox, oz, dirSign) {
      if (!scene) return;
      const mesh = acquireDemonMesh('mini', false);
      const x = Math.max(-4.5, Math.min(4.5, ox + dirSign * 0.42));
      const z = Math.max(-5.2, Math.min(1.2, oz + (Math.random() - 0.5) * 0.36));
      const y = -1.35;
      mesh.position.set(x, y, z);
      scene.add(mesh);
      const hp = Math.max(12, Math.round(cfgBaseHp * 0.36));
      horde.push({
        mesh,
        species: 'mini',
        specialKind: null,
        isMiniSplit: true,
        shieldHits: 0,
        shieldFlash: 0,
        scurryDir: 0,
        x, y, z,
        vx: dirSign * 0.14,
        vz: (Math.random() - 0.5) * 0.08,
        hp, maxHp: hp,
        elite: false,
        hitFlash: 0.45,
        phase: Math.random() * Math.PI * 2,
        speed: 0.034 + Math.random() * 0.010,
      });
    }

    function spawnHordeMob(initial = false) {
      if (!scene) return;
      let species = pickOrdinarySpecies();
      let specialKind = null;
      let elite = cfgEliteWave || Math.random() < 0.16;

      // 非 Boss 场景约 20% 概率刷出 3 大特殊机制妖物（场上同时最多 2 只）
      if (!initial && !cfgBossMode && countActiveSpecials() < 2 && Math.random() < 0.20) {
        specialKind = SPECIAL_KINDS[Math.floor(Math.random() * SPECIAL_KINDS.length)];
        species = specialKind;
        elite = (specialKind === 'shield');
        const label = SPECIAL_LABELS[specialKind] || specialKind;
        activeSpecialNotice = { kind: specialKind, label, ts: Date.now(), until: clockTime + 3.2 };
        if (typeof cfgOnSpecialSpawn === 'function') {
          try { cfgOnSpecialSpawn(specialKind, label); } catch (_) {}
        }
      }

      const mesh = acquireDemonMesh(species, elite);

      // 从崖壁左、右、后方云海涌出，留出中间主角视觉重心
      const side = Math.floor(Math.random() * 3);
      let x, z;
      let scurryDir = 0;
      if (species === 'treasure') {
        // 金墨聚宝蟾自崖侧窜出，横向疾掠崖台
        const fromLeft = Math.random() < 0.5;
        x = fromLeft ? -4.5 : 4.5;
        z = -1.65 - Math.random() * 1.55;
        scurryDir = fromLeft ? 1 : -1;
      } else if (initial) {
        const ang = (Math.random() - 0.5) * Math.PI * 1.15 - Math.PI * 0.5;
        const r = 2.5 + Math.random() * 2.6;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r - 0.8;
      } else if (side === 0) {
        x = -4.6 - Math.random() * 1.2;
        z = -1.2 - Math.random() * 3.4;
      } else if (side === 1) {
        x = 4.6 + Math.random() * 1.2;
        z = -1.2 - Math.random() * 3.4;
      } else {
        x = (Math.random() - 0.5) * 6.4;
        z = -5.4 - Math.random() * 1.5;
      }

      const y = -1.35;
      mesh.position.set(x, y, z);
      scene.add(mesh);

      const baseSpeed = (elite ? 0.018 : 0.024) + Math.random() * 0.012;
      let hpMult = elite ? 1.55 : (0.78 + Math.random() * 0.35);
      let spd = baseSpeed;
      if (species === 'golem') { hpMult *= 1.25; spd *= 0.82; }
      else if (species === 'beast') { hpMult *= 0.88; spd *= 1.22; }
      else if (species === 'treasure') { hpMult = 0.95; spd = baseSpeed * 1.45; }
      else if (species === 'shield') { hpMult = 1.60; spd = baseSpeed * 0.85; }
      else if (species === 'split') { hpMult = 1.12; spd = baseSpeed * 1.08; }

      const hp = Math.max(24, Math.round(cfgBaseHp * hpMult));
      horde.push({
        mesh,
        species,
        specialKind,
        isMiniSplit: false,
        shieldHits: species === 'shield' ? 2 : 0,
        shieldFlash: 0,
        scurryDir,
        x, y, z,
        vx: 0, vz: 0,
        hp, maxHp: hp,
        elite,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        speed: spd,
      });
    }

    function removeMobAt(idx) {
      const m = horde[idx];
      if (!m) return;
      if (scene && m.mesh) {
        scene.remove(m.mesh);
        releaseDemonMesh(m.mesh);
      }
      horde.splice(idx, 1);
    }

    /* 3D 书法剑气横扫弧（支持沿手势滑动弧角 swipeAngle 精准定向挥斩） */
    function spawn3DSlash(color1, color2, scale = 1.0, tiltZ = null, swipeAngle = null) {
      if (!scene || !sharedSlashGeo) return;
      const mat = acquireSlashMat(color1, color2);
      const mesh = new THREE.Mesh(sharedSlashGeo, mat);
      mesh.position.set(0, -0.05, 0.15);
      if (Number.isFinite(swipeAngle)) {
        const flip = Math.abs(swipeAngle) > Math.PI * 0.5 ? -1 : 1;
        mesh.scale.set(scale * flip, scale, scale);
        mesh.rotation.set(0.14, -Math.PI * 0.5, -swipeAngle);
      } else {
        mesh.scale.setScalar(scale);
        mesh.rotation.set(
          0.18 + (Math.random() - 0.5) * 0.36,
          -Math.PI * 0.5 + (Math.random() - 0.5) * 1.1,
          tiltZ !== null ? tiltZ : (Math.random() - 0.5) * 0.65
        );
      }
      scene.add(mesh);
      slashFX.push({ mesh, mat, t: 0, speed: 0.055 });
    }

    /* 3D 扩散墨环 */
    function spawn3DRing(x, y, z, maxScale, color) {
      if (!scene || !sharedRingGeo) return;
      const mat = acquireRingMat(color);
      const mesh = new THREE.Mesh(sharedRingGeo, mat);
      mesh.position.set(x, y + 0.08, z);
      mesh.scale.setScalar(0.25);
      scene.add(mesh);
      rings.push({ mesh, mat, maxScale, life: 1.0 });
    }

    /* 3D 穿刺剑虹连线（复用单位柱几何体 + 共享材质池，零创建零销毁） */
    function spawn3DStreak(p1, p2, color) {
      if (!scene || !sharedStreakGeo) return;
      _v1.subVectors(p2, p1);
      const len = Math.max(0.2, _v1.length());
      const mat = getSharedBasicMat(color || '#2b6b5c', false, 0.92);
      const mesh = new THREE.Mesh(sharedStreakGeo, mat);
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.lookAt(p2);
      mesh.scale.set(1, 1, len);
      scene.add(mesh);
      streaks.push({ mesh, len, life: 1.0 });
    }

    /* 妖物溃散成 3D 飞墨 + 灵珠磁吸（针对聚宝蟾/裂魂墨影/玄甲魔将定制专属爆裂特效） */
    function spawnDeathBurst(m, color1) {
      const sp = m.species || 'wraith';
      const isTreasure = sp === 'treasure';
      const isSplit = sp === 'split';
      const isShield = sp === 'shield';
      const isMini = sp === 'mini';

      const col = isTreasure ? '#f2c258'
        : isSplit ? '#9b5ce6'
        : isShield ? '#d63222'
        : m.elite ? '#a93629'
        : (color1 || '#2b6b5c');

      if (isTreasure) {
        // 金墨聚宝蟾：双层金墨扩散环
        spawn3DRing(m.x, m.y, m.z, 1.95, '#f2c258');
        spawn3DRing(m.x, m.y + 0.06, m.z, 1.30, '#ffe896');
      } else if (isShield) {
        spawn3DRing(m.x, m.y, m.z, 1.85, '#d63222');
        spawn3DRing(m.x, m.y + 0.05, m.z, 1.30, '#f2c258');
      } else if (isSplit) {
        spawn3DRing(m.x, m.y, m.z, 1.65, '#9b5ce6');
      } else {
        spawn3DRing(m.x, m.y, m.z, isMini ? 0.78 : (m.elite ? 1.55 : 1.05), col);
      }

      const dCnt = isTreasure ? 10 : isShield ? 12 : isSplit ? 9 : isMini ? 4 : (m.elite ? 10 : 6);
      const inkMat = getSharedBasicMat(isTreasure ? '#ffe896' : '#1b1815', false, 0.92);
      const colMat = getSharedBasicMat(col, false, 0.92);
      for (let i = 0; i < dCnt; i++) {
        const baseScale = (isMini ? 0.50 : 0.65) + Math.random() * (isMini ? 0.45 : 0.9);
        const p = new THREE.Mesh(sharedDropGeo, i % 3 === 0 ? inkMat : colMat);
        p.position.set(m.x, m.y + 0.65, m.z);
        p.scale.setScalar(baseScale);
        scene.add(p);
        const a = Math.random() * Math.PI * 2;
        const speedP = 0.06 + Math.random() * 0.11;
        particles.push({
          mesh: p,
          baseScale,
          vx: Math.cos(a) * speedP,
          vy: 0.07 + Math.random() * 0.10,
          vz: Math.sin(a) * speedP,
          g: -0.0045,
          life: 1.0,
          spin: 0.14,
        });
      }

      // 爆出 3D 灵珠，抛飞后弧线飞回主角/飞剑吸收（金墨聚宝蟾必爆 8 颗璀璨金灵珠！）
      const orbCnt = isTreasure ? 8 : isShield ? 4 : isMini ? 1 : (m.elite ? 3 : 2);
      const orbGoldBrightMat = getSharedBasicMat('#ffe47a', false, 0.96);
      const orbGoldMat = getSharedBasicMat('#e3b046', false, 0.95);
      const orbJadeMat = getSharedBasicMat('#4ab596', false, 0.95);
      for (let k = 0; k < orbCnt; k++) {
        const oMat = isTreasure
          ? (k % 2 === 0 ? orbGoldBrightMat : orbGoldMat)
          : (k === 0 ? orbGoldMat : orbJadeMat);
        const orb = new THREE.Mesh(sharedOrbGeo, oMat);
        orb.position.set(m.x, m.y + 0.55, m.z);
        scene.add(orb);
        const a = isTreasure ? ((Math.PI * 2 * k) / orbCnt + Math.random() * 0.35) : (Math.random() * Math.PI * 2);
        const spread = isTreasure ? (0.11 + Math.random() * 0.05) : 0.08;
        orbs.push({
          mesh: orb,
          vx: Math.cos(a) * spread,
          vy: (isTreasure ? 0.12 : 0.09) + Math.random() * 0.07,
          vz: Math.sin(a) * spread,
          delay: 10 + Math.floor(Math.random() * 10),
        });
      }
    }

    /* 统一伤害结算：处理玄甲魔将双层护盾碎裂、裂魂墨影分裂与聚宝蟾击杀统计 */
    function applyDamageToMob(m, rawDmg, color1, specialSlain, flags, ignoreShield = false) {
      if (!m) return false;
      if (!ignoreShield && m.shieldHits > 0) {
        m.hp -= rawDmg * 0.25;
        m.shieldHits -= 1;
        m.shieldFlash = 1.0;
        m.hitFlash = 0.85;
        const ud = m.mesh && m.mesh.userData;
        if (m.shieldHits > 0) {
          // 护盾龟裂：外层破碎，弹出金红抵挡波纹
          if (ud && ud.shieldLayer2) ud.shieldLayer2.visible = false;
          spawn3DRing(m.x, m.y + 0.35, m.z, 1.35, '#f2c258');
        } else {
          // 护盾彻底碎裂：剧烈朱砂金冲击波 + 碎甲飞溅 + 顿帧打击感
          if (ud && ud.shieldGroup) ud.shieldGroup.visible = false;
          spawn3DRing(m.x, m.y + 0.20, m.z, 2.25, '#d63222');
          spawn3DRing(m.x, m.y + 0.26, m.z, 1.65, '#f2c258');
          const shardGold = getSharedBasicMat('#f2c258', false, 0.92);
          const shardRed = getSharedBasicMat('#d63222', false, 0.92);
          for (let i = 0; i < 10; i++) {
            const p = new THREE.Mesh(sharedDropGeo, i % 2 === 0 ? shardGold : shardRed);
            p.position.set(m.x, m.y + 0.78, m.z);
            const bs = 0.8 + Math.random() * 0.6;
            p.scale.setScalar(bs);
            scene.add(p);
            const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
            const spd = 0.10 + Math.random() * 0.08;
            particles.push({
              mesh: p,
              baseScale: bs,
              vx: Math.cos(a) * spd,
              vy: 0.08 + Math.random() * 0.09,
              vz: Math.sin(a) * spd,
              g: -0.0045,
              life: 1.0,
              spin: 0.22,
            });
          }
          shakeAmt = Math.max(shakeAmt, 0.28);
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
        const idx = horde.indexOf(m);
        if (idx >= 0) removeMobAt(idx);
        if (shouldSplit) {
          spawnMiniSplitMob(deathX, deathZ, -1);
          spawnMiniSplitMob(deathX, deathZ, 1);
        }
        return true;
      }
      return false;
    }

    /* 3D 天降万剑 / 赤霄陨剑雨（全池化共享几何与材质，零创建零销毁） */
    function spawn3DRainSword(tx, ty, tz, color, delay, scale = 0.72) {
      if (!scene) return;
      const col = color || '#a93629';
      const sw = acquireRainSwordMesh(col);
      sw.scale.setScalar(scale);
      if (!sw.userData._rainStart) sw.userData._rainStart = new THREE.Vector3();
      if (!sw.userData._rainTarget) sw.userData._rainTarget = new THREE.Vector3();
      const start = sw.userData._rainStart;
      const target = sw.userData._rainTarget;
      target.set(tx, ty, tz);
      start.set(tx - 1.2 + (Math.random() - 0.5) * 1.4, 6.2 + Math.random() * 1.8, tz - 1.2);
      sw.position.copy(start);
      // 剑尖朝下指向落点
      _v1.subVectors(target, start).normalize();
      sw.quaternion.setFromUnitVectors(_upAxis, _v1);
      sw.visible = false;
      scene.add(sw);
      rainSwords.push({ mesh: sw, start, target, progress: -delay, color: col, hit: false });
    }

    /* --------------------------------------------------------------------------
       4. 公共接口（100% 兼容原 InkVfx + 新增 3D 英雄形态同步）
       -------------------------------------------------------------------------- */
    function resize() {
      if (!canvas || !renderer || !camera) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = rect.width;
      height = rect.height;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function setPaused(flag) {
      const next = Boolean(flag);
      if (paused === next) return;
      paused = next;
      if (paused) {
        lastFrameMs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (ready && !document.hidden && !rafId) {
        lastFrameMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function handleVisibilityChange() {
      if (!ready) return;
      if (document.hidden) {
        lastFrameMs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!paused && !rafId) {
        lastFrameMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function createResilientWebGLRenderer(targetCanvas) {
      const probe = document.createElement('canvas');
      const glProbe =
        probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
        probe.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
        probe.getContext('experimental-webgl');
      if (!glProbe || (typeof glProbe.isContextLost === 'function' && glProbe.isContextLost())) {
        return null;
      }
      try {
        const loseExt = glProbe.getExtension('WEBGL_lose_context');
        if (loseExt) loseExt.loseContext();
      } catch (_) {}

      const attempts = [
        () => new THREE.WebGLRenderer({
          canvas: targetCanvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
        }),
        () => new THREE.WebGLRenderer({
          canvas: targetCanvas,
          antialias: false,
          alpha: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        }),
        () => {
          const gl =
            targetCanvas.getContext('webgl2', { antialias: false, failIfMajorPerformanceCaveat: false }) ||
            targetCanvas.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: false }) ||
            targetCanvas.getContext('experimental-webgl');
          if (!gl) throw new Error('No WebGL context available');
          return new THREE.WebGLRenderer({
            canvas: targetCanvas,
            context: gl,
            antialias: false,
            alpha: false,
          });
        },
      ];
      let lastErr = null;
      for (let i = 0; i < attempts.length; i++) {
        try {
          const r = attempts[i]();
          if (r && typeof r.getContext === 'function' && r.getContext()) return r;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error('WebGLRenderer creation failed');
    }

    function init() {
      canvas = document.getElementById('ink-vfx-canvas');
      if (!canvas || !THREE) return false;
      try {
        renderer = createResilientWebGLRenderer(canvas);
        if (!renderer) {
          ready = false;
          return false;
        }
        renderer.setPixelRatio(Math.min(1.35, root.devicePixelRatio || 1));
        renderer.outputEncoding = THREE.sRGBEncoding;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(30, 1.0, 0.1, 70);
        camera.position.set(0, 2.08, 13.8);
        camera.lookAt(0, 0.30, -0.50);

        initSharedGeos();
        buildEnvironment();
        resize();
        root.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        for (let i = 0; i < 6; i++) spawnHordeMob(true);
        ready = true;
        if (!paused && !document.hidden) {
          loop();
        }
        return true;
      } catch (err) {
        console.warn('[WebGLInkStage] WebGL init failed:', err);
        ready = false;
        return false;
      }
    }

    function syncQiRibbonColors() {
      if (!cfgPalette.vfx) return;
      if (arrayMat) arrayMat.uniforms.uColor.value.set(cfgPalette.vfx);
      qiRibbonMats.forEach((m) => {
        m.uniforms.uColor.value.set(cfgPalette.vfx);
      });
    }

    function syncHeroVisual(opts = {}) {
      if (opts.isIncarnate !== undefined) cfgIsIncarnate = Boolean(opts.isIncarnate);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(6, Number(opts.realmStage) || 0));
      if (opts.palette) cfgPalette = { ...cfgPalette, ...opts.palette };
      syncQiRibbonColors();
      if (ready) rebuildHeroModel();
    }

    function syncHordeConfig(opts = {}) {
      if (opts.baseHp) cfgBaseHp = Math.max(20, Number(opts.baseHp));
      if (opts.elite !== undefined) cfgEliteWave = Boolean(opts.elite);
      if (opts.eliteWave !== undefined) cfgEliteWave = Boolean(opts.eliteWave);
      if (opts.bossMode !== undefined) cfgBossMode = Boolean(opts.bossMode);
      if (opts.trialMode !== undefined) cfgTrialMode = Boolean(opts.trialMode);
      if (opts.arcUnlocked !== undefined) cfgArcUnlocked = Boolean(opts.arcUnlocked);
      if (opts.wheelEnabled !== undefined) cfgWheelEnabled = Boolean(opts.wheelEnabled);
      if (opts.bladeColor) cfgBladeColor = opts.bladeColor;
      if (Array.isArray(opts.partyAllies)) cfgPartyAllies = opts.partyAllies.slice(0, 4);
      if (opts.isIncarnate !== undefined) cfgIsIncarnate = Boolean(opts.isIncarnate);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(6, Number(opts.realmStage) || 0));
      if (opts.areaId !== undefined) cfgAreaId = String(opts.areaId || '');
      if (opts.areaName !== undefined) cfgAreaName = String(opts.areaName || '');
      if (opts.onSpecialSpawn !== undefined) {
        cfgOnSpecialSpawn = typeof opts.onSpecialSpawn === 'function' ? opts.onSpecialSpawn : null;
      }
      if (opts.palette) {
        cfgPalette = { ...cfgPalette, ...opts.palette };
        syncQiRibbonColors();
      }

      if (ready) {
        rebuildHeroModel();
        rebuildPartySwords();
        if (wheelGroup) wheelGroup.visible = cfgWheelEnabled;
        if (bossMesh) bossMesh.visible = cfgBossMode;
      }
    }

    function getActiveSpecialNotice() {
      if (!activeSpecialNotice) return null;
      if (clockTime > activeSpecialNotice.until) {
        activeSpecialNotice = null;
        return null;
      }
      return {
        kind: activeSpecialNotice.kind,
        label: activeSpecialNotice.label,
        remaining: Math.max(0, activeSpecialNotice.until - clockTime),
      };
    }

    function cleaveHorde(dmg, crit, isIncarnate, color1, color2, swipeAngle) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready) return { slain: 0, hitCount: 0, specialSlain, shieldBroken: false };
      const targetCnt = cfgBossMode ? 4 : cfgTrialMode ? 13 : 8;
      while (horde.length < Math.min(cfgTrialMode ? 7 : 4, targetCnt)) spawnHordeMob(true);

      // 3 段武侠连招轮换：0=横斩, 1=劈砍, 2=回身旋斩
      activeComboForm = comboSwingIdx;
      comboSwingIdx = (comboSwingIdx + 1) % 3;

      slashSwing = 1.0;
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : 0.55);
      if (crit) {
        shakeAmt = Math.max(shakeAmt, 0.24);
        hitstopSec = Math.max(hitstopSec, 0.032);
      } else {
        shakeAmt = Math.max(shakeAmt, 0.08);
      }

      const c1 = crit ? '#c83b2b' : (color1 || cfgBladeColor || '#2b6b5c');
      const c2 = crit ? '#f2c258' : (color2 || '#1a1815');
      const sc = isIncarnate ? (crit ? 1.35 : 1.15) : (cfgArcUnlocked ? 1.08 : 0.92);
      const hasSwipe = Number.isFinite(swipeAngle);
      const formTilt = activeComboForm === 0
        ? (Math.random() - 0.5) * 0.24
        : activeComboForm === 1
          ? 1.24 + (Math.random() - 0.5) * 0.22
          : -0.52 + (Math.random() - 0.5) * 0.22;

      spawn3DSlash(c1, c2, sc, hasSwipe ? null : formTilt, hasSwipe ? swipeAngle : null);
      if (crit || isIncarnate) {
        spawn3DSlash(
          c2,
          c1,
          sc * 0.85,
          hasSwipe ? null : (formTilt + (Math.random() < 0.5 ? 0.55 : -0.55)),
          hasSwipe ? (swipeAngle + 0.28) : null
        );
      }

      const sorted = horde
        .map((m) => ({ m, d: Math.hypot(m.x, m.z) }))
        .sort((a, b) => a.d - b.d);
      const arcBonus = cfgArcUnlocked ? 2 : 0;
      const maxTargets = isIncarnate ? (crit ? 8 : 6) : (crit ? 4 + arcBonus : 3 + arcBonus);
      const victims = sorted.slice(0, maxTargets).map((x) => x.m);

      let slain = 0;
      const flags = { shieldBroken: false };
      _v2.set(0, 0.2, 0.2);
      for (const m of victims) {
        const ang = Math.atan2(m.z, m.x);
        const kb = crit ? 0.26 : 0.16;
        m.vx += Math.cos(ang) * kb;
        m.vz += Math.sin(ang) * kb;

        if (isIncarnate) {
          _v3.set(m.x, m.y + 0.7, m.z);
          spawn3DStreak(_v2, _v3, c1);
        }

        if (applyDamageToMob(m, dmg * (isIncarnate ? 1.25 : 1.0), c1, specialSlain, flags, false)) {
          slain += 1;
        }
      }
      return { slain, hitCount: victims.length, specialSlain, shieldBroken: flags.shieldBroken };
    }

    function clearHordeWithWanJian(color1) {
      if (!ready) return 0;
      const victims = horde.slice();
      const total = Math.max(14, victims.length + 6);
      shakeAmt = Math.max(shakeAmt, 0.42);
      flashColor.set('#f4d27c');
      flashVal = 0.35;
      arrayPulse = 1.2;

      for (let i = 0; i < total; i++) {
        const mob = victims.length ? victims[i % victims.length] : null;
        const tx = mob ? mob.x : (Math.random() - 0.5) * 5.2;
        const tz = mob ? mob.z : -0.5 - Math.random() * 3.6;
        spawn3DRainSword(tx, -1.25, tz, i % 2 === 0 ? '#b83628' : (color1 || '#2b6b5c'), i * 0.055, 0.76);
      }

      const slain = victims.length;
      victims.forEach((m) => spawnDeathBurst(m, color1 || '#b83628'));
      while (horde.length) removeMobAt(0);
      return slain;
    }

    function spawnSpiritBurst() {
      if (!ready) return;
      arrayPulse = 1.1;
      spawn3DRing(0, -1.35, 0.2, 3.0, cfgPalette.vfx || '#2b6b5c');
      spawn3DRing(0, -1.35, 0.2, 2.1, '#d8a43e');
      const jadeMat = getSharedBasicMat('#4eb89a', false, 0.92);
      const goldMat = getSharedBasicMat('#e6b84c', false, 0.92);
      for (let i = 0; i < 14; i++) {
        const p = new THREE.Mesh(sharedDropGeo, i % 2 === 0 ? jadeMat : goldMat);
        p.position.set(0, -0.2, 0.2);
        scene.add(p);
        const a = (Math.PI * 2 * i) / 14;
        particles.push({
          mesh: p,
          baseScale: 1.0,
          vx: Math.cos(a) * 0.11,
          vy: 0.08 + Math.random() * 0.08,
          vz: Math.sin(a) * 0.11,
          g: -0.0028,
          life: 1.0,
          spin: 0.12,
        });
      }
    }

    function triggerEmbryoAssist(dmg, color1) {
      if (!ready || !horde.length) return { slain: 0, hit: false };
      const sorted = horde.map((m) => ({ m, d: Math.hypot(m.x, m.z) })).sort((a, b) => a.d - b.d);
      const tgt = sorted[0]?.m;
      if (!tgt) return { slain: 0, hit: false };

      embryoStrikeT = 1.0;
      embryoTargetPos.set(tgt.x, tgt.y + 0.7, tgt.z);
      _v2.set(-0.7, 0.2, 0.1);
      spawn3DStreak(_v2, embryoTargetPos, color1 || '#9b7b44');
      spawn3DRing(tgt.x, tgt.y, tgt.z, 1.1, color1 || '#b58732');

      const slain = applyDamageToMob(tgt, dmg, color1 || '#b58732', null, null, false) ? 1 : 0;
      return { slain, hit: true };
    }

    function triggerDragonPierce(dmg, color1) {
      if (!ready || !horde.length) return { slain: 0, hitCount: 0 };
      const victims = horde
        .map((m) => ({ m, d: Math.hypot(m.x, m.z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .map((x) => x.m);
      _v4.set(0, 0.25, 0.2);
      let slain = 0;
      for (const m of victims) {
        _v5.set(m.x, m.y + 0.72, m.z);
        spawn3DStreak(_v4, _v5, color1 || '#2b6b5c');
        spawn3DRing(m.x, m.y, m.z, 1.2, color1 || '#2b6b5c');
        _v4.copy(_v5);
        if (applyDamageToMob(m, dmg, color1 || '#2b6b5c', null, null, false)) {
          slain += 1;
        }
      }
      return { slain, hitCount: victims.length };
    }

    function tickSwordWheel(dmg, color1) {
      if (!ready || !cfgWheelEnabled || !horde.length) return { slain: 0 };
      let slain = 0;
      const snap = horde.slice();
      for (let i = 0; i < snap.length; i++) {
        const m = snap[i];
        if (Math.hypot(m.x, m.z) <= 2.95) {
          if (applyDamageToMob(m, dmg, color1 || '#2b6b5c', null, null, false)) {
            slain += 1;
          }
        }
      }
      return { slain };
    }

    function triggerPartyCoop(dmgBase) {
      if (!ready || !cfgPartyAllies.length || !horde.length) return { slain: 0, label: '' };
      const idx = Math.floor(Math.random() * cfgPartyAllies.length);
      const ally = cfgPartyAllies[idx];
      const sw = partyGroup && partyGroup.children[idx];
      if (sw) sw.userData.lunge = 1.0;
      const col = ally.color || '#2b6b5c';

      if (ally.spec_id === 'war_tank') {
        spawn3DRing(0, -1.35, 0.2, 3.4, '#d49e38');
        for (const m of horde) {
          const ang = Math.atan2(m.z, m.x);
          m.vx += Math.cos(ang) * 0.22;
          m.vz += Math.sin(ang) * 0.22;
        }
        return { slain: 0, label: `${ally.name} · 玄盾嘲讽!` };
      }
      if (ally.spec_id === 'mage_ctrl') {
        partyFreezeFrames = 95;
        spawn3DRing(0, -1.35, 0.2, 4.2, '#3a6e9c');
        for (const m of horde) {
          m.hp -= dmgBase * 0.45;
          m.hitFlash = 0.85;
        }
        return { slain: 0, label: `${ally.name} · 太虚定身阵!` };
      }
      if (ally.spec_id === 'priest_heal') {
        spawn3DRing(0, -1.35, 0.2, 3.0, '#4da88c');
        spawnSpiritBurst();
        return { slain: 0, label: `${ally.name} · 青莲灵泉护盾!` };
      }

      if (sw) sw.getWorldPosition(_v4);
      else _v4.set(0, 0.4, 0);
      const victims = horde
        .map((m) => ({ m, d: Math.hypot(m.x - _v4.x, m.z - _v4.z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, ally.spec_id === 'mage_dps' ? 3 : 2)
        .map((x) => x.m);

      _v5.copy(_v4);
      let slain = 0;
      for (const m of victims) {
        _v6.set(m.x, m.y + 0.7, m.z);
        spawn3DStreak(_v5, _v6, col);
        spawn3DRing(m.x, m.y, m.z, 1.15, col);
        _v5.copy(_v6);
        if (applyDamageToMob(m, dmgBase * 1.15, col, null, null, false)) {
          slain += 1;
        }
      }
      return { slain, label: `${ally.name} · ${ally.skill_name}!` };
    }

    function triggerSpiritUltimate(form, color1, freezeSec = 0) {
      if (!ready) return 0;
      let slain = 0;
      const f = String(form || 'embryo');
      shakeAmt = Math.max(shakeAmt, 0.36);
      arrayPulse = 1.3;

      if (f === 'lotus') {
        mobSlowFrames = Math.max(mobSlowFrames, 130);
        flashColor.set('#7cd4b8');
        flashVal = 0.28;
        spawn3DRing(0, -1.35, 0.2, 4.6, '#2b6b5c');
        spawn3DRing(0, -1.35, 0.2, 3.2, '#7cd4b8');
        const petalMatA = getSharedBasicMat('#74cca8', true, 0.90);
        const petalMatB = getSharedBasicMat('#e6f7f0', true, 0.90);
        for (let i = 0; i < 24; i++) {
          const p = new THREE.Mesh(sharedPetalGeo, i % 2 === 0 ? petalMatA : petalMatB);
          p.position.set(0, -0.3, 0.2);
          scene.add(p);
          const a = (Math.PI * 2 * i) / 24;
          const sp = 0.08 + Math.random() * 0.09;
          particles.push({ mesh: p, baseScale: 1.0, vx: Math.cos(a) * sp, vy: 0.06 + Math.random() * 0.08, vz: Math.sin(a) * sp, g: -0.0018, life: 1.25, spin: 0.16 });
        }
        const snap = horde.slice();
        for (let i = 0; i < snap.length; i++) {
          const m = snap[i];
          if (applyDamageToMob(m, m.maxHp * 0.72, '#2b6b5c', null, null, true)) slain++;
        }
      } else if (f === 'crimson') {
        flashColor.set('#e86c42');
        flashVal = 0.34;
        spawn3DRing(0, -1.35, 0.2, 4.2, '#c84230');
        const targets = horde.slice();
        const cnt = Math.max(12, targets.length * 2);
        for (let i = 0; i < cnt; i++) {
          const m = targets.length ? targets[i % targets.length] : null;
          const tx = m ? m.x : (Math.random() - 0.5) * 5.0;
          const tz = m ? m.z : -0.5 - Math.random() * 3.5;
          spawn3DRainSword(tx, -1.25, tz, i % 2 === 0 ? '#d84632' : '#f0a642', i * 0.04, 0.85);
        }
        for (let i = 0; i < targets.length; i++) {
          const m = targets[i];
          if (applyDamageToMob(m, m.maxHp * 0.92, '#d84632', null, null, true)) slain++;
        }
      } else if (f === 'void') {
        partyFreezeFrames = Math.max(partyFreezeFrames, freezeSec > 0 ? Math.round(freezeSec * 60) : 140);
        flashColor.set('#9662d4');
        flashVal = 0.32;
        spawn3DRing(0, -1.35, 0.2, 5.0, '#7240a8');
        spawn3DSlash('#7e49b8', '#e8d0ff', 1.75, 0.55);
        spawn3DSlash('#b27ee8', '#1a1426', 1.65, -0.55);
        const snap = horde.slice();
        for (let i = 0; i < snap.length; i++) {
          const m = snap[i];
          if (applyDamageToMob(m, m.maxHp * 0.78, '#7e49b8', null, null, true)) slain++;
        }
      } else if (f === 'primordial') {
        flashColor.set('#f5d784');
        flashVal = 0.48;
        spawn3DRing(0, -1.35, 0.2, 5.6, '#d49e38');
        spawn3DRing(0, -1.35, 0.2, 4.0, '#1a1815');
        spawn3DSlash('#d8a238', '#fff8e2', 2.05, 0.65);
        spawn3DSlash('#a93629', '#f5d784', 1.85, -0.45);
        const victims = horde.slice();
        slain = victims.length;
        victims.forEach((m) => spawnDeathBurst(m, '#d49e38'));
        while (horde.length) removeMobAt(0);
      } else {
        // embryo: 古胚震岳
        flashColor.set('#dfc28c');
        flashVal = 0.25;
        spawn3DRing(0, -1.35, 0.2, 3.8, '#9b7b44');
        spawn3DSlash('#a88344', '#262018', 1.35, 0.15);
        const snap = horde.slice();
        for (let i = 0; i < snap.length; i++) {
          const m = snap[i];
          if (applyDamageToMob(m, m.maxHp * 0.62, '#9b7b44', null, null, true)) slain++;
        }
      }
      return { slain };
    }

    /* --------------------------------------------------------------------------
       5. 60fps 主渲染与动画循环（零全场景树遍历、零每帧分配、隐屏零耗电）
       -------------------------------------------------------------------------- */
    function loop() {
      rafId = 0;
      if (!ready || !renderer || !scene || !camera) return;
      if (paused || document.hidden) {
        lastFrameMs = 0;
        return;
      }
      rafId = requestAnimationFrame(loop);
      if (!canvas || canvas.offsetParent === null) {
        lastFrameMs = 0;
        return;
      }

      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (!lastFrameMs) lastFrameMs = now;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
      lastFrameMs = now;
      let dt = rawDt;
      if (hitstopSec > 0) {
        hitstopSec = Math.max(0, hitstopSec - rawDt);
        dt = rawDt * 0.06;
      }
      const dtNorm = dt * 60.0;
      clockTime += dt;

      // 更新全局着色器时间与危险氛围平滑过渡
      const targetDanger = (cfgBossMode || cfgTrialMode) ? 1.0 : 0.0;
      dangerLerp += (targetDanger - dangerLerp) * (1 - Math.pow(1 - 0.05, dtNorm));
      flashVal = Math.max(0, flashVal - 0.022 * dtNorm);
      arrayPulse = Math.max(0, arrayPulse - 0.025 * dtNorm);

      if (skyMat) {
        skyMat.uniforms.uTime.value = clockTime;
        skyMat.uniforms.uDanger.value = dangerLerp;
        skyMat.uniforms.uFlash.value = flashVal;
      }
      for (let i = 0; i < mountainMats.length; i++) {
        const u = mountainMats[i].uniforms;
        u.uTime.value = clockTime;
        u.uDanger.value = dangerLerp;
      }
      for (let i = 0; i < mistMeshes.length; i++) {
        mistMeshes[i].uniforms.uTime.value = clockTime;
        mistMeshes[i].uniforms.uColor.value.copy(mistPeaceColor).lerp(mistDangerColor, dangerLerp * 0.55);
      }
      if (cliffMat) {
        cliffMat.uniforms.uTime.value = clockTime;
        cliffMat.uniforms.uDanger.value = dangerLerp;
      }
      if (inkCranes.length) {
        for (let i = 0; i < inkCranes.length; i++) {
          const cr = inkCranes[i];
          cr.x += cr.speed * dt;
          if (cr.x > 8.6) cr.x = -8.6;
          const flap = Math.sin(clockTime * 3.1 + cr.phase);
          cr.mesh.position.set(cr.x, cr.baseY + Math.sin(clockTime * 0.72 + cr.phase) * 0.24, cr.z);
          if (cr.mesh.userData.wingL) cr.mesh.userData.wingL.rotation.x = flap * 0.42;
          if (cr.mesh.userData.wingR) cr.mesh.userData.wingR.rotation.x = -flap * 0.42;
        }
      }
      if (arrayMat) {
        arrayMat.uniforms.uTime.value = clockTime;
        arrayMat.uniforms.uPulse.value = arrayPulse;
      }

      // 3D 环绕剑气灵带光环流转动画
      if (qiHaloGroup) {
        const targetHaloY = cfgIsIncarnate ? 0.56 : -0.02;
        qiHaloGroup.position.y += (targetHaloY - qiHaloGroup.position.y) * (1 - Math.pow(1 - 0.08, dtNorm));
        qiHaloGroup.rotation.y = clockTime * 0.42;
        for (let idx = 0; idx < qiRibbons.length; idx++) {
          const rb = qiRibbons[idx];
          rb.mesh.rotation.x = rb.baseRx + Math.sin(clockTime * 0.9 + idx * 2.1) * 0.14;
          rb.mesh.rotation.z = rb.baseRz + Math.cos(clockTime * 0.75 + idx * 1.7) * 0.16;
        }
        for (let i = 0; i < qiRibbonMats.length; i++) {
          const u = qiRibbonMats[i].uniforms;
          u.uTime.value = clockTime;
          u.uPulse.value = arrayPulse;
        }
      }

      // 摄像机呼吸感 + 震屏打击反馈（俯视 3/4 武侠长镜头，全幅收尽 5 剑阵、八卦崖顶与连绵墨山）
      let sx = 0, sy = 0;
      if (shakeAmt > 0.005) {
        sx = (Math.random() - 0.5) * shakeAmt;
        sy = (Math.random() - 0.5) * shakeAmt;
        shakeAmt *= Math.pow(0.84, dtNorm);
      }
      camera.position.x = Math.sin(clockTime * 0.35) * 0.16 + sx;
      camera.position.y = 2.08 + Math.sin(clockTime * 0.52) * 0.05 + sy;
      camera.position.z = 13.8;
      camera.lookAt(0, 0.30, -0.50);

      // 扁平化批量同步所有已追踪水墨/描边材质的 uTime 与雾色（零场景遍历）
      _fogCol.copy(FOG_PEACE).lerp(FOG_DANGER, dangerLerp);
      for (let i = trackedMats.length - 1; i >= 0; i--) {
        const m = trackedMats[i];
        if (!m || m._disposed) {
          trackedMats[i] = trackedMats[trackedMats.length - 1];
          trackedMats.pop();
          continue;
        }
        const u = m.uniforms;
        if (u.uTime) u.uTime.value = clockTime;
        if (u.uFogColor) u.uFogColor.value.copy(_fogCol);
      }

      // 主角/飞剑动态呼吸与挥斩姿态
      if (slashSwing > 0) slashSwing = Math.max(0, slashSwing - 0.085 * dtNorm);
      const swingCurve = Math.sin(slashSwing * Math.PI);

      if (flyingSwordGroup) {
        flyingSwordGroup.position.y = 1.72 + Math.sin(clockTime * 2.4) * 0.12 + swingCurve * 0.22;
        flyingSwordGroup.rotation.x = 0.16 + Math.sin(clockTime * 1.4) * 0.04 + swingCurve * 0.18;
        flyingSwordGroup.rotation.y = 0.36 + Math.sin(clockTime * 0.9) * 0.28 + swingCurve * 1.52;
        flyingSwordGroup.rotation.z = -0.14 - swingCurve * 0.58;
        const fUd = flyingSwordGroup.userData;
        if (fUd.bladeMat && fUd.bladeMat.uniforms && fUd.bladeMat.uniforms.uSlashFlare) {
          fUd.bladeMat.uniforms.uSlashFlare.value = swingCurve;
        }
        if (fUd.bladeAuraMat && fUd.bladeAuraMat.uniforms && fUd.bladeAuraMat.uniforms.uPulse) {
          fUd.bladeAuraMat.uniforms.uPulse.value = Math.min(1.4, swingCurve * 1.18 + arrayPulse * 0.42);
        }
        const anims = fUd.animated;
        if (anims) {
          for (let i = 0; i < anims.length; i++) anims[i](clockTime);
        }
        if (incarnateSilkGroup) {
          incarnateSilkGroup.position.y = 1.38 + Math.sin(clockTime * 2.0) * 0.10;
          incarnateSilkGroup.rotation.y = clockTime * 0.52 + swingCurve * 0.85;
          incarnateSilkGroup.rotation.z = Math.sin(clockTime * 1.1) * 0.10;
          const silkPulse = Math.min(1.2, swingCurve * 0.95 + arrayPulse * 0.45);
          for (let i = 0; i < incarnateSilkMats.length; i++) {
            incarnateSilkMats[i].uniforms.uTime.value = clockTime;
            incarnateSilkMats[i].uniforms.uPulse.value = silkPulse;
          }
        }
      } else if (swordsmanGroup) {
        const ud = swordsmanGroup.userData;
        const arm = ud.armPivot;
        const leftArm = ud.leftArmPivot;
        const coatSkirt = ud.coatSkirtGroup;
        const cape = ud.capeGroup;
        const baseYaw = 0.42;
        const idleBob = Math.sin(clockTime * 2.2) * 0.045;

        // 3 段仙侠踏罡步法连招（0=踏罡横斩, 1=御风跃劈, 2=回风旋斩）
        if (slashSwing > 0.001) {
          const p = 1.0 - slashSwing; // 0 -> 1
          if (activeComboForm === 0) {
            // 第一式：踏罡横斩（疾步前踏突进 + 拧腰阔斩 + 墨披风猎猎飞卷）
            swordsmanGroup.position.y = idleBob + swingCurve * 0.08;
            swordsmanGroup.position.z = -swingCurve * 0.55;
            swordsmanGroup.rotation.x = swingCurve * 0.16;
            swordsmanGroup.rotation.y = baseYaw + (0.68 - p * 1.52) * swingCurve;
            if (arm) {
              arm.rotation.x = -0.28 - swingCurve * 0.78;
              arm.rotation.y = (0.56 - p) * 1.75 * swingCurve;
              arm.rotation.z = -swingCurve * 0.46;
            }
            if (leftArm) {
              leftArm.rotation.y = -swingCurve * 0.72;
              leftArm.rotation.x = -swingCurve * 0.28;
            }
            if (coatSkirt) coatSkirt.scale.set(1.0 + swingCurve * 0.12, 1.0, 1.0 + swingCurve * 0.14);
            if (cape) {
              cape.rotation.x = swingCurve * 0.46;
              cape.rotation.z = -swingCurve * 0.24;
            }
          } else if (activeComboForm === 1) {
            // 第二式：御风跃劈（凌空拔升 +0.38y 高举神兵，势若开天裂岳）
            const rise = p < 0.36 ? Math.sin((p / 0.36) * Math.PI * 0.5) : Math.cos(((p - 0.36) / 0.64) * Math.PI * 0.5);
            const chop = p < 0.36 ? -rise * 1.28 : Math.sin(((p - 0.36) / 0.64) * Math.PI) * 1.72;
            swordsmanGroup.position.y = idleBob + Math.max(0, rise) * 0.38;
            swordsmanGroup.position.z = -swingCurve * 0.42;
            swordsmanGroup.rotation.x = p < 0.36 ? -rise * 0.20 : Math.max(0, chop) * 0.18;
            swordsmanGroup.rotation.y = baseYaw + swingCurve * 0.22;
            if (arm) {
              arm.rotation.x = -chop;
              arm.rotation.y = swingCurve * 0.32;
              arm.rotation.z = p < 0.36 ? 0.36 * rise : -0.26 * swingCurve;
            }
            if (leftArm) {
              leftArm.rotation.y = swingCurve * 0.52;
              leftArm.rotation.x = p < 0.36 ? -0.45 * rise : 0.28 * swingCurve;
            }
            if (coatSkirt) coatSkirt.scale.set(1.0 + swingCurve * 0.08, 1.0, 1.0 + swingCurve * 0.14);
            if (cape) {
              cape.rotation.x = p < 0.36 ? 0.22 * rise : 0.58 * swingCurve;
              cape.rotation.z = 0.12 * swingCurve;
            }
          } else {
            // 第三式：回风旋斩（360° 凌空旋身剑气龙卷，宽袖披风全面鼓荡）
            swordsmanGroup.position.y = idleBob + swingCurve * 0.26;
            swordsmanGroup.position.z = -swingCurve * 0.36;
            swordsmanGroup.rotation.x = swingCurve * 0.14;
            swordsmanGroup.rotation.y = baseYaw + p * Math.PI * 2.0;
            if (arm) {
              arm.rotation.x = -0.42 * swingCurve;
              arm.rotation.y = -0.84 * swingCurve;
              arm.rotation.z = -0.82 * swingCurve;
            }
            if (leftArm) {
              leftArm.rotation.y = 0.72 * swingCurve;
              leftArm.rotation.z = 0.38 * swingCurve;
            }
            if (coatSkirt) coatSkirt.scale.set(1.0 + swingCurve * 0.22, 1.0, 1.0 + swingCurve * 0.22);
            if (cape) {
              cape.rotation.x = 0.42 * swingCurve;
              cape.rotation.z = -0.48 * swingCurve;
            }
          }
        } else {
          swordsmanGroup.position.y = idleBob;
          swordsmanGroup.position.z = 0;
          swordsmanGroup.rotation.x = 0;
          swordsmanGroup.rotation.y = baseYaw + Math.sin(clockTime * 0.75) * 0.06;
          if (arm) {
            arm.rotation.set(Math.sin(clockTime * 1.9) * 0.04, 0, Math.cos(clockTime * 1.7) * 0.03);
          }
          if (leftArm) {
            leftArm.rotation.set(Math.sin(clockTime * 2.1 + 1.0) * 0.05, Math.sin(clockTime * 1.3) * 0.06, 0);
          }
          if (coatSkirt) coatSkirt.scale.set(1.0, 1.0, 1.0);
          if (cape) {
            cape.rotation.x = 0.05 + Math.sin(clockTime * 2.3) * 0.05;
            cape.rotation.z = Math.cos(clockTime * 1.9) * 0.04;
          }
        }

        // 执剑寒芒挥斩增幅 + 左指尖青金剑气脉动
        if (ud.handSword && ud.handSword.userData.bladeMat) {
          ud.handSword.userData.bladeMat.uniforms.uSlashFlare.value = swingCurve;
        }
        if (ud.fingerSpark) {
          const spPulse = 0.85 + Math.sin(clockTime * 5.6) * 0.22 + swingCurve * 0.45;
          ud.fingerSpark.scale.setScalar(spPulse);
          ud.fingerSpark.rotation.y = clockTime * 3.4;
          ud.fingerSpark.rotation.z = clockTime * 2.1;
        }

        // 背后灵伴剑胚/灵剑 + 剑气环 + 炼气灵识莲珠动画
        const emb = ud.embryoSword;
        if (emb) {
          if (embryoStrikeT > 0) {
            embryoStrikeT = Math.max(0, embryoStrikeT - 0.07 * dtNorm);
            const k = Math.sin(embryoStrikeT * Math.PI);
            emb.position.lerpVectors(_embryoRestPos, embryoTargetPos, k * 0.72);
            emb.rotation.x = k * 1.4;
          } else {
            emb.position.set(-1.02, 1.84 + Math.sin(clockTime * 3.1) * 0.12, -0.34);
            emb.rotation.set(0.10, clockTime * 0.5, 0.28);
          }
          const embAnims = emb.userData.animated;
          if (embAnims) {
            for (let i = 0; i < embAnims.length; i++) embAnims[i](clockTime);
          }
          if (ud.qiHaloRing) {
            ud.qiHaloRing.rotation.z = clockTime * 2.1;
          }
        }
        if (ud.senseOrb) {
          const orbAng = clockTime * 1.35;
          ud.senseOrb.position.set(
            0.88 + Math.cos(orbAng) * 0.20,
            2.02 + Math.sin(clockTime * 2.8) * 0.10,
            -0.20 + Math.sin(orbAng) * 0.22
          );
          if (ud.senseOrb.userData.orbOuter) ud.senseOrb.userData.orbOuter.rotation.z = clockTime * 2.4;
          if (ud.senseOrb.userData.orbInner) ud.senseOrb.userData.orbInner.rotation.y = -clockTime * 3.1;
        }
      }

      // 五人剑阵副剑呼吸与突刺
      if (partyGroup) {
        const pChildren = partyGroup.children;
        for (let i = 0; i < pChildren.length; i++) {
          const sw = pChildren[i];
          const bp = sw.userData.basePos;
          const ph = sw.userData.phase || 0;
          if (sw.userData.lunge > 0) sw.userData.lunge = Math.max(0, sw.userData.lunge - 0.075 * dtNorm);
          const lg = Math.sin((sw.userData.lunge || 0) * Math.PI);
          sw.position.set(bp.x, bp.y + Math.sin(clockTime * 2.5 + ph) * 0.12, bp.z - lg * 1.85);
          sw.rotation.x = 0.15 + lg * 1.15;
          const anims = sw.userData.animated;
          if (anims) {
            for (let j = 0; j < anims.length; j++) anims[j](clockTime);
          }
        }
      }

      // 回旋剑轮
      if (wheelGroup && wheelGroup.visible) {
        wheelGroup.rotation.y = clockTime * 2.4;
      }

      // 剑冢妖王悬浮压迫感
      if (bossMesh && bossMesh.visible) {
        bossMesh.position.y = -0.92 + Math.sin(clockTime * 1.9) * 0.15;
        if (bossMesh.userData.bossHalo) {
          bossMesh.userData.bossHalo.rotation.z = clockTime * 1.1;
        }
        if (bossMesh.userData.bossInnerHalo) {
          bossMesh.userData.bossInnerHalo.rotation.z = -clockTime * 1.75;
          bossMesh.userData.bossInnerHalo.rotation.y = Math.sin(clockTime * 1.2) * 0.35;
        }
      }

      // 飘浮灵气微粒
      if (ambientPoints && ambientPos) {
        for (let i = 0; i < ambientPos.length; i += 3) {
          ambientPos[i + 1] += 0.008 * dtNorm;
          ambientPos[i] += Math.sin(clockTime + i) * 0.002 * dtNorm;
          if (ambientPos[i + 1] > 4.6) ambientPos[i + 1] = -1.5;
        }
        ambientPoints.geometry.attributes.position.needsUpdate = true;
      }

      // 飘落水墨落花 / 妖劫余烬斜向漂移
      if (petalMotes.length) {
        const isHot = dangerLerp > 0.45;
        for (let i = 0; i < petalMotes.length; i++) {
          const pm = petalMotes[i];
          const sway = Math.sin(clockTime * 1.6 + pm.phase) * 0.012;
          pm.mesh.position.x += (pm.vx + sway) * dtNorm;
          // 和平模式轻盈飘落；Boss/试炼模式化作炽热余烬斜向上升
          pm.mesh.position.y += (isHot ? (-pm.vy * 1.15) : pm.vy) * dtNorm;
          pm.mesh.rotation.x += pm.spinX * dtNorm;
          pm.mesh.rotation.y += pm.spinY * dtNorm;
          pm.mesh.rotation.z += pm.spinZ * dtNorm;

          if (pm.mesh.position.x > 6.0) pm.mesh.position.x = -6.0;
          if (!isHot && pm.mesh.position.y < -1.8) {
            pm.mesh.position.y = 5.1;
            pm.mesh.position.x = -5.5 + Math.random() * 9.5;
          } else if (isHot && pm.mesh.position.y > 5.2) {
            pm.mesh.position.y = -1.7;
            pm.mesh.position.x = -5.5 + Math.random() * 9.5;
          }

          tmpMoteColor.copy(petalPeaceColors[pm.colorIdx]).lerp(petalDangerColors[pm.colorIdx], dangerLerp);
          pm.mat.color.copy(tmpMoteColor);
          const emberScale = pm.baseScale * (1.0 - dangerLerp * 0.35);
          pm.mesh.scale.setScalar(emberScale);
          pm.mat.opacity = 0.56 + 0.22 * Math.sin(clockTime * 2.4 + pm.phase) + dangerLerp * 0.14;
        }
      }

      // 妖潮补怪与推进
      if (partyFreezeFrames > 0) partyFreezeFrames = Math.max(0, partyFreezeFrames - dtNorm);
      if (mobSlowFrames > 0) mobSlowFrames = Math.max(0, mobSlowFrames - dtNorm);
      const maxMobs = cfgBossMode ? 4 : cfgTrialMode ? 13 : 8;
      spawnCooldown += dtNorm;
      const spawnThresh = cfgTrialMode ? 8 : 16;
      if (horde.length < maxMobs && spawnCooldown >= spawnThresh) {
        spawnCooldown = 0;
        spawnHordeMob(false);
      }

      const frozen = partyFreezeFrames > 0;
      const slowMult = mobSlowFrames > 0 ? 0.32 : 1.0;
      const damp = Math.pow(0.82, dtNorm);
      for (let hi = 0; hi < horde.length; hi++) {
        const m = horde[hi];
        const sp = m.species || 'wraith';
        if (!frozen) {
          if (sp === 'treasure') {
            // 金墨聚宝蟾：沿崖台横向疾掠游走，撞边折返
            if (!m.scurryDir) m.scurryDir = 1;
            m.x += m.scurryDir * m.speed * slowMult * dtNorm;
            m.z += Math.sin(clockTime * 2.6 + m.phase) * m.speed * 0.35 * slowMult * dtNorm;
            if (m.x > 4.25) m.scurryDir = -1;
            else if (m.x < -4.25) m.scurryDir = 1;
            m.z = Math.max(-3.6, Math.min(-0.85, m.z));
          } else {
            const dx = 0 - m.x;
            const dz = 0.1 - m.z;
            const dist = Math.hypot(dx, dz) || 1;
            if (dist > 1.75) {
              m.x += (dx / dist) * m.speed * slowMult * dtNorm;
              m.z += (dz / dist) * m.speed * slowMult * dtNorm;
            } else {
              const tang = Math.atan2(dz, dx) + Math.PI * 0.5;
              m.x += Math.cos(tang) * m.speed * 0.45 * slowMult * dtNorm;
              m.z += Math.sin(tang) * m.speed * 0.45 * slowMult * dtNorm;
            }
          }
        }
        m.x += m.vx * dtNorm; m.z += m.vz * dtNorm;
        m.vx *= damp; m.vz *= damp;
        m.x = Math.max(-4.8, Math.min(4.8, m.x));
        m.z = Math.max(-5.8, Math.min(1.6, m.z));

        // 7 大妖物差异化律动（零场景遍历、零每帧分配）
        let bob = 0;
        if (!frozen) {
          if (sp === 'treasure') {
            bob = Math.abs(Math.sin(clockTime * 7.8 + m.phase)) * 0.30;
          } else if (sp === 'beast') {
            bob = Math.abs(Math.sin(clockTime * 6.4 + m.phase)) * 0.18;
          } else if (sp === 'golem') {
            bob = Math.sin(clockTime * 2.3 + m.phase) * 0.06;
          } else if (sp === 'mini') {
            bob = Math.abs(Math.sin(clockTime * 7.2 + m.phase)) * 0.16;
          } else {
            bob = Math.sin(clockTime * 3.8 + m.phase) * 0.08;
          }
        }
        m.mesh.position.set(m.x, m.y + bob, m.z);
        if (sp === 'treasure') {
          m.mesh.lookAt(m.x + (m.scurryDir || 1) * 1.8, m.y + bob, m.z + 1.6);
        } else {
          m.mesh.lookAt(0, m.y + bob, 0.35);
        }

        const ud = m.mesh.userData;
        if (ud.tailPivot && !frozen) {
          ud.tailPivot.rotation.y = Math.sin(clockTime * 8.5 + m.phase) * 0.52;
        }
        if (ud.hoverFists && !frozen) {
          for (let fi = 0; fi < ud.hoverFists.length; fi++) {
            const hf = ud.hoverFists[fi];
            hf.mesh.position.y = hf.baseY + Math.sin(clockTime * 3.2 + m.phase + fi * 2.2) * 0.11;
            hf.mesh.position.z = hf.baseZ + Math.cos(clockTime * 2.6 + m.phase + fi * 1.8) * 0.07;
          }
        }
        if (ud.runeCore) {
          ud.runeCore.rotation.y = clockTime * 2.4 + m.phase;
          const pulse = 0.92 + Math.sin(clockTime * 4.5 + m.phase) * 0.16;
          ud.runeCore.scale.setScalar(pulse);
        }
        if (ud.phantomBlade && !frozen) {
          ud.phantomBlade.position.y = 0.78 + Math.sin(clockTime * 4.2 + m.phase) * 0.10;
          ud.phantomBlade.rotation.z = -0.35 + Math.sin(clockTime * 3.4 + m.phase) * 0.18;
        }
        if (ud.coinRing) {
          ud.coinRing.rotation.y = clockTime * 3.6 + m.phase;
          ud.coinRing.position.y = 1.26 + Math.sin(clockTime * 5.0 + m.phase) * 0.06;
        }
        if (ud.shieldGroup && ud.shieldGroup.visible) {
          if (ud.shieldLayer1) ud.shieldLayer1.rotation.y = clockTime * 1.9 + m.phase;
          if (ud.shieldLayer2 && ud.shieldLayer2.visible) {
            ud.shieldLayer2.rotation.z = -clockTime * 2.5 + m.phase;
          }
          if (m.shieldFlash > 0) {
            m.shieldFlash = Math.max(0, m.shieldFlash - 0.14 * dtNorm);
            ud.shieldGroup.scale.setScalar(1.0 + m.shieldFlash * 0.18);
          } else {
            ud.shieldGroup.scale.setScalar(1.0);
          }
        }
        if (ud.talismanOrbit) {
          ud.talismanOrbit.rotation.y = clockTime * 3.4 + m.phase;
          ud.talismanOrbit.rotation.z = Math.sin(clockTime * 2.2 + m.phase) * 0.18;
        }

        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - 0.12 * dtNorm);
        const ims = ud.inkMats;
        if (ims) {
          for (let j = 0; j < ims.length; j++) {
            ims[j].uniforms.uHitFlash.value = m.hitFlash;
          }
        }
      }

      // 3D 剑气弧更新（归还着色器材质池）
      for (let i = slashFX.length - 1; i >= 0; i--) {
        const s = slashFX[i];
        s.t += s.speed * dtNorm;
        s.mat.uniforms.uProgress.value = s.t;
        if (s.t >= 1.0) {
          scene.remove(s.mesh);
          releaseSlashMat(s.mat);
          slashFX.splice(i, 1);
        }
      }

      // 3D 穿刺剑虹更新（共享几何体与材质，通过横截缩放衰减）
      for (let i = streaks.length - 1; i >= 0; i--) {
        const st = streaks[i];
        st.life -= 0.085 * dtNorm;
        if (st.life <= 0) {
          scene.remove(st.mesh);
          streaks.splice(i, 1);
        } else {
          st.mesh.scale.set(st.life, st.life, st.len);
        }
      }

      // 3D 万剑天降更新（归还飞剑对象池，零销毁）
      for (let i = rainSwords.length - 1; i >= 0; i--) {
        const rs = rainSwords[i];
        rs.progress += 0.095 * dtNorm;
        if (rs.progress < 0) continue;
        rs.mesh.visible = true;
        const p = Math.min(1.0, rs.progress);
        rs.mesh.position.lerpVectors(rs.start, rs.target, p * p);
        if (p >= 1.0 && !rs.hit) {
          rs.hit = true;
          spawn3DRing(rs.target.x, rs.target.y, rs.target.z, 1.35, rs.color);
        }
        if (rs.progress >= 1.38) {
          scene.remove(rs.mesh);
          releaseRainSwordMesh(rs.mesh);
          rainSwords.splice(i, 1);
        }
      }

      // 3D 扩散墨环更新（归还墨环材质池）
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= 0.045 * dtNorm;
        const sc = 0.25 + (1.0 - r.life) * r.maxScale;
        r.mesh.scale.setScalar(sc);
        r.mat.opacity = Math.max(0, r.life * 0.72);
        if (r.life <= 0) {
          scene.remove(r.mesh);
          releaseRingMat(r.mat);
          rings.splice(i, 1);
        }
      }

      // 3D 飞墨/莲瓣粒子更新（共享材质池，使用 scale 缩放平滑淡出，零销毁）
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.x += p.vx * dtNorm;
        p.mesh.position.y += p.vy * dtNorm;
        p.mesh.position.z += p.vz * dtNorm;
        p.vy += p.g * dtNorm;
        p.mesh.rotation.x += p.spin * dtNorm;
        p.mesh.rotation.y += p.spin * dtNorm;
        p.life -= 0.032 * dtNorm;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
        } else {
          p.mesh.scale.setScalar(p.baseScale * Math.min(1.0, p.life));
        }
      }

      // 3D 灵珠弧线吸附回主角（共享材质池，零分配零销毁）
      const orbLerp = 1 - Math.pow(1 - 0.16, dtNorm);
      const orbDamp = Math.pow(0.90, dtNorm);
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (o.delay > 0) {
          o.delay -= dtNorm;
          o.mesh.position.x += o.vx * dtNorm;
          o.mesh.position.y += o.vy * dtNorm;
          o.mesh.position.z += o.vz * dtNorm;
          o.vx *= orbDamp; o.vy *= orbDamp; o.vz *= orbDamp;
        } else {
          o.mesh.position.lerp(_heroTarget, orbLerp);
          if (o.mesh.position.distanceTo(_heroTarget) < 0.25) {
            scene.remove(o.mesh);
            orbs.splice(i, 1);
          }
        }
      }

      renderer.render(scene, camera);
    }

    return {
      init,
      resize,
      isReady: () => ready,
      setPaused,
      syncHeroVisual,
      syncHordeConfig,
      getActiveSpecialNotice,
      cleaveHorde,
      clearHordeWithWanJian,
      spawnSpiritBurst,
      triggerEmbryoAssist,
      triggerDragonPierce,
      tickSwordWheel,
      triggerPartyCoop,
      triggerSpiritUltimate,
      // 供仪式引擎与网页端大世界复用的三渲二水墨建模工具
      build3DSword,
      build3DSwordsman,
      build3DInkDemon,
      createBeveledBladeGeo,
      createSlashRibbonGeo,
      makeInkMat,
      makeBladeMat,
      makeOutlineMat,
      makeOutlinedMesh,
      shaders: {
        INK_NPR_VERT,
        SKY_VERT,
        SLASH_FRAG,
        ARRAY_FRAG,
        CLIFF_SPLASH_FRAG,
        SILK_TRAIL_FRAG,
      },
    };
  })();

  root.WebGLInkStage = WebGLInkStage;
})(window);
