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
    precision highp float;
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
    uniform vec3 uHemColor;
    uniform float uHemBlend;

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

      // 袍摆/广袖/披风底部水墨渐染（素宣渐入青黛淡墨，边缘呈宣纸水晕）
      if (uHemBlend > 0.001) {
        float hemWash = smoothstep(0.60, 0.04, vUv.y + (brushNoise - 0.5) * 0.22);
        col = mix(col, uHemColor, clamp(hemWash * uHemBlend, 0.0, 0.92));
      }

      // 皴法干笔纹理（山石/袍褶暗部飞白笔触，强化前景崖石与远山层次分离）
      if (uCunfa > 0.01) {
        vec2 strokeUv = vec2(vWorldPos.x * 5.6 + vWorldPos.y * 2.6, vWorldPos.y * 1.6);
        float stroke = noise2(strokeUv * vec2(1.0, 4.2));
        float fineChisel = noise2(strokeUv * vec2(2.6, 8.5));
        float dryBrush = (smoothstep(0.42, 0.84, stroke) * 0.72 + smoothstep(0.55, 0.90, fineChisel) * 0.28) * (1.0 - band2 * 0.85) * uCunfa;
        col = mix(col, uInkColor, clamp(dryBrush * 0.44, 0.0, 0.56));
      }

      // 适度收敛饱和，保留松烟焦墨与青绿矿物对比（避免前景在宣纸底上显得灰虚）
      vec3 luma = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
      col = mix(col, mix(luma, vec3(0.84, 0.80, 0.73), 0.10), 0.15);
      col = mix(col, min(col, vec3(0.90, 0.87, 0.81)), 0.18);

      // 屏幕空间细微古绢宣纸经纬纤维肌理，令 3D 模型融入 2D 纸本画卷
      float silkH = (noise2(gl_FragCoord.xy * vec2(0.42, 0.18)) - 0.5) * 0.024;
      float silkV = (noise2(gl_FragCoord.xy * vec2(0.18, 0.42)) - 0.5) * 0.018;
      col += silkH + silkV;

      // 视向菲涅尔：柔润墨晕边缘 + 淡雅水墨灵韵（收敛 3D 光泽感轮廓光）
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);
      float inkEdge = smoothstep(0.46, 0.82, fresnel);
      vec3 softInkTint = mix(uInkColor, vec3(0.10, 0.13, 0.15), 0.42);
      col = mix(col, softInkTint, inkEdge * 0.44);

      vec3 calmRim = mix(uRimColor, mix(vec3(dot(uRimColor, vec3(0.299, 0.587, 0.114))), vec3(0.84, 0.80, 0.73), 0.14), 0.24);
      float qiRim = smoothstep(0.50, 0.90, fresnel) * smoothstep(0.22, 0.86, ndl) * (uRimStrength * 0.56);
      col = mix(col, calmRim, clamp(qiRim, 0.0, 0.54));

      // 受击朱砂/暖宣闪回
      if (uHitFlash > 0.01) {
        col = mix(col, vec3(0.92, 0.87, 0.78), uHitFlash * 0.72);
      }

      // 极轻画卷色温融合，杜绝前景白雾发虚
      col = mix(col, uFogColor, 0.025);

      // 远近山水空气透视（仅作用于中远景，保持战斗前景墨色浓实）
      if (uFogDepth > 0.001) {
        float dist = length(vViewPos);
        float fogAmt = smoothstep(9.5, uFogDepth, dist);
        // 山脚额外云雾淡化，营造“山脚断雾”国画构图
        float lowMist = smoothstep(1.2, -2.8, vWorldPos.y) * 0.28;
        col = mix(col, uFogColor, clamp(fogAmt + lowMist, 0.0, 0.88));
      }

      gl_FragColor = vec4(col, uOpacity);
    }
  `;

  const OUTLINE_VERT = `
    precision highp float;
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
    precision highp float;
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
      // 1. 陈年熟宣纸本基底（温润明朗古宣留白，与松烟浓墨山脊和立体墨兽拉开笔墨对比）
      vec3 topPeace = vec3(0.818, 0.792, 0.732);
      vec3 midPeace = vec3(0.888, 0.860, 0.800);
      vec3 botPeace = vec3(0.854, 0.828, 0.770);

      vec3 topDanger = vec3(0.20, 0.11, 0.12);
      vec3 midDanger = vec3(0.42, 0.22, 0.19);
      vec3 botDanger = vec3(0.64, 0.48, 0.40);

      vec3 topC = mix(topPeace, topDanger, uDanger);
      vec3 midC = mix(midPeace, midDanger, uDanger);
      vec3 botC = mix(botPeace, botDanger, uDanger);

      vec3 col = mix(botC, midC, smoothstep(0.0, 0.48, uv.y));
      col = mix(col, topC, smoothstep(0.44, 1.0, uv.y));

      // 陈宣茶渍微晕（低频温润古绢斑驳感）
      float teaMottle = fbm(uv * vec2(3.2, 2.4) + vec2(1.7, 4.1));
      vec3 teaCol = mix(vec3(0.768, 0.732, 0.658), vec3(0.26, 0.14, 0.14), uDanger);
      col = mix(col, teaCol, smoothstep(0.38, 0.82, teaMottle) * 0.16);

      // 2. 宋画泼墨青岚云气：域扭曲湿墨在天际自然晕散，带墨晕水痕
      vec2 washCoord = vec2(uv.x * 2.35 + uTime * 0.011, uv.y * 2.85);
      vec2 warp = vec2(
        fbm(washCoord + vec2(0.0, 2.1)),
        fbm(washCoord + vec2(4.6, -1.4) - vec2(uTime * 0.008, 0.0))
      );
      float splashA = fbm(washCoord + 1.55 * warp);
      float splashB = fbm(washCoord * 1.45 - 1.15 * warp + vec2(2.3, 6.1));

      // 上天与左天泼墨青黛云岚（右下留白呼吸感）
      float skyZone = smoothstep(0.26, 0.92, uv.y) * (0.62 + 0.38 * smoothstep(0.95, 0.15, uv.x));
      float cloudInk = smoothstep(0.40, 0.78, splashA * 0.68 + splashB * 0.32) * skyZone;
      float waterRim = smoothstep(0.36, 0.47, splashA) * smoothstep(0.60, 0.47, splashA) * skyZone;

      vec3 cyanMistWash = mix(vec3(0.55, 0.62, 0.61), vec3(0.15, 0.08, 0.10), uDanger);
      vec3 deepInkWash  = mix(vec3(0.30, 0.38, 0.41), vec3(0.08, 0.04, 0.05), uDanger);
      col = mix(col, cyanMistWash, cloudInk * mix(0.30, 0.52, uDanger));
      col = mix(col, deepInkWash, smoothstep(0.58, 0.86, splashA) * skyZone * mix(0.22, 0.44, uDanger));
      // 湿墨渗纸外晕水痕
      col = mix(col, mix(vec3(0.40, 0.49, 0.50), vec3(0.30, 0.13, 0.12), uDanger), waterRim * 0.22);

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
    precision highp float;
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
      vec3 deepPool = mix(vec3(0.058, 0.072, 0.092), vec3(0.12, 0.05, 0.06), uDanger);
      float solidFactor = 1.0 - uGossamer * 0.72;

      // 基底浓墨山脊向山体青绿水墨过渡
      vec3 col = mix(crest, body, smoothstep(0.04, 0.62, depthFromCrest));

      // 泼墨浓染（沿山脊棱线与幽谷重笔积松烟碳墨，告别灰淡发虚）
      float crestPool = smoothstep(0.34, 0.0, depthFromCrest) * (0.52 + 0.48 * splashField);
      float ridgeLine = smoothstep(0.14, 0.0, depthFromCrest) * solidFactor;
      col = mix(col, deepPool, clamp((crestPool * 0.62 + ravineInk * 0.34 + ridgeLine * 0.32) * solidFactor, 0.0, 0.82));

      // 石青 / 石绿矿物泼彩沿湿墨边沿渗化流淌 + 墨晕水痕收边
      float mineralWash = smoothstep(0.34, 0.74, splashField) * smoothstep(0.03, 0.34, depthFromCrest) * smoothstep(0.90, 0.28, depthFromCrest);
      float pigmentEdge = smoothstep(0.32, 0.42, splashField) * smoothstep(0.52, 0.42, splashField) * solidFactor;
      col = mix(col, mineral, mineralWash * mix(0.54, 0.22, uGossamer));
      col = mix(col, deepPool, pigmentEdge * 0.32);

      // 干笔飞白拉丝（斜向苍劲皴擦，露出宣纸呼吸感）
      float feibaiN = noise(vec2(vUv.x * 26.0 + vUv.y * 12.0 + uSeed, vUv.y * 44.0 - vUv.x * 9.0));
      float feibaiStreak = smoothstep(0.68, 0.93, feibaiN) * smoothstep(0.06, 0.44, depthFromCrest) * (1.0 - uGossamer * 0.75);
      col = mix(col, mist, feibaiStreak * 0.28);

      // 近中景山脊焦墨苔点（米氏/张大千式聚簇松烟点苔，厚重有骨力）
      if (uGossamer < 0.55) {
        vec2 dotGrid = vec2(vUv.x * 38.0 + uSeed * 3.1, vUv.y * 22.0);
        vec2 dCell = floor(dotGrid);
        vec2 dLoc = fract(dotGrid) - 0.5;
        float dRand = hash(dCell);
        float clusterMask = smoothstep(0.46, 0.72, noise(dCell * 0.28 + uSeed));
        float dotZone = smoothstep(0.02, 0.16, depthFromCrest) * smoothstep(0.42, 0.16, depthFromCrest);
        float dotSpot = step(0.62, dRand) * clusterMask * dotZone
                      * smoothstep(0.28, 0.08, length(dLoc * vec2(1.0, 1.35)));
        col = mix(col, deepPool * 0.78, dotSpot * (1.0 - uGossamer) * 0.62);
      }

      // 古绢纤维微粒
      col += (noise(gl_FragCoord.xy * 0.32) - 0.5) * 0.020;

      // 3. 山脚断雾留白（干净暖宣云岚仅在山脚截断，上方六成峰峦浓墨挺立）
      vec2 mistP = vec2(vUv.x * 4.4 + uTime * 0.024 + uSeed, vUv.y * 3.4);
      float driftMist = fbm(mistP + 0.75 * vec2(noise(mistP * 1.5), noise(mistP * 1.5 + 3.7)));
      float waistBand = smoothstep(0.46, 0.07, vUv.y + (driftMist - 0.5) * 0.24);
      col = mix(col, mist, waistBand * 0.94);

      // 顶部晕边柔和渗宣，山脚干净溶入宣纸云海
      float softTopFade = smoothstep(0.01, 0.42, silAlpha);
      float finalAlpha = softTopFade * smoothstep(0.0, 0.24, vUv.y) * mix(0.96, 0.58, uGossamer);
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
    precision highp float;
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
      float topMask = smoothstep(0.30, 0.76, N.y);
      float radial = length(vLocalPos.xz);

      // 域扭曲泼墨积染肌理（中央陈宣战台 + 外圈松烟/花青/石绿重笔泼墨 + 墨晕水痕 + 飞白 + 焦墨苔点）
      vec2 rockP = vWorldPos.xz * 0.64 + vec2(vWorldPos.y * 0.42, -vWorldPos.y * 0.32);
      vec2 warp = vec2(fbm(rockP + vec2(2.1, 1.3)), fbm(rockP + vec2(-3.4, 4.2)));
      float splash = fbm(rockP + 1.55 * warp);
      float splashDetail = fbm(rockP * 1.85 - 0.95 * warp + vec2(4.2, -1.7));
      float feibai = noise(vec2(vWorldPos.x * 5.4 + vWorldPos.y * 2.4, vWorldPos.y * 10.5 + vWorldPos.z * 3.4));
      float topFeibai = noise(vec2(vWorldPos.x * 8.5 + vWorldPos.z * 3.2, vWorldPos.z * 2.1 - vWorldPos.x * 1.8));

      vec3 pineSoot  = mix(vec3(0.145, 0.215, 0.248), vec3(0.18, 0.09, 0.10), uDanger);
      vec3 indigoInk = mix(vec3(0.285, 0.425, 0.478), vec3(0.36, 0.17, 0.17), uDanger);
      vec3 jadeWash  = mix(vec3(0.455, 0.635, 0.585), vec3(0.52, 0.28, 0.22), uDanger);
      vec3 agedPaper = mix(vec3(0.945, 0.922, 0.872), vec3(0.70, 0.50, 0.42), uDanger);
      vec3 warmTea   = mix(vec3(0.892, 0.862, 0.802), vec3(0.58, 0.38, 0.32), uDanger);
      vec3 paperMist = mix(vec3(0.922, 0.898, 0.848), vec3(0.60, 0.40, 0.34), uDanger);

      // 1. 清透泼墨崖体（青黛花青与石绿流晕，明澈不发脏）
      vec3 rockCol = mix(pineSoot, indigoInk, smoothstep(0.22, 0.68, splash));
      rockCol = mix(rockCol, jadeWash, smoothstep(0.42, 0.80, splash) * (0.55 + 0.38 * topMask));
      float cliffPigmentRing = smoothstep(0.38, 0.46, splash) * smoothstep(0.55, 0.46, splash);
      rockCol = mix(rockCol, pineSoot * 0.88, cliffPigmentRing * 0.28);

      // 2. 崖顶明净生宣战斗主坪 + 舒展清润泼墨围边
      float rimNoise = (splash - 0.5) * 1.05 + (splashDetail - 0.5) * 0.30;
      float rWarped = radial + rimNoise;
      float paperArena = topMask * smoothstep(2.85, 1.48, rWarped);
      float inkFrameBand = topMask * smoothstep(1.52, 2.72, rWarped);
      float watercolorRing = topMask * smoothstep(1.66, 2.16, rWarped) * smoothstep(2.68, 2.16, rWarped);

      float teaWash = fbm(vWorldPos.xz * 0.58 + vec2(1.9, -2.4));
      vec3 arenaPaper = mix(agedPaper, warmTea, smoothstep(0.38, 0.84, teaWash) * 0.22);
      vec3 col = mix(rockCol, arenaPaper, paperArena * 0.96);

      vec3 frameTint = mix(jadeWash, indigoInk, smoothstep(0.38, 0.78, splashDetail));
      frameTint = mix(frameTint, pineSoot, smoothstep(0.60, 0.88, splash) * 0.44);
      col = mix(col, frameTint, inkFrameBand * 0.52);
      col = mix(col, mix(pineSoot, indigoInk, 0.55), watercolorRing * 0.24);

      // 3. 崖壁轻逸宣白飞白（仅留崖侧，绝不污染台面）
      float wallFeibai = smoothstep(0.72, 0.94, feibai) * (1.0 - topMask * 0.72);
      col = mix(col, agedPaper, clamp(wallFeibai * 0.28, 0.0, 0.32));

      // 4. 崖脚与极外缘清雅白岚收敛
      float mistDrift = fbm(vec2(vWorldPos.x * 0.48 + uTime * 0.08, vWorldPos.y * 0.78 + vWorldPos.z * 0.42));
      float bottomFade = smoothstep(-3.05, -2.05, vWorldPos.y + (mistDrift - 0.5) * 0.65);
      float rimMist = smoothstep(3.15, 4.35, radial + (mistDrift - 0.5) * 0.75);
      float mistCover = clamp((1.0 - bottomFade) * 0.88 + rimMist * 0.62, 0.0, 0.96);

      vec3 finalCol = mix(col, paperMist, mistCover);

      // 战斗主台坚实不虚，仅外缘与崖底自然羽化溶入宣纸云海
      float radialAlpha = smoothstep(4.45, 3.35, radial + (mistDrift - 0.5) * 0.70);
      float heightAlpha = smoothstep(-3.15, -2.18, vWorldPos.y + (mistDrift - 0.5) * 0.55);
      float alpha = clamp(radialAlpha * heightAlpha * (0.94 + 0.06 * splash), 0.0, 0.98);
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
    uniform vec3 uHemColor;
    uniform float uHemBlend;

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

      col = mix(col, uFogColor, 0.02);

      if (uFogDepth > 0.001) {
        float dist = length(vViewPos);
        float fogAmt = smoothstep(9.5, uFogDepth, dist);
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

  /* 御剑飞行流线羽化灵气流光着色器（首尾渐隐 + 双侧羽化 + 丝绸波纹，彻底消除硬矩形） */
  const SLIPSTREAM_VERT = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uSpeed;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float t = vUv.y;
      float t2 = t * t;
      float spdBoost = 0.72 + clamp(uSpeed, 0.0, 2.2) * 0.42;
      pos.x += sin(t * 5.2 - uTime * 7.2) * t2 * 0.16 * spdBoost;
      pos.y += cos(t * 3.9 - uTime * 5.4) * t2 * 0.048 * spdBoost;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const SLIPSTREAM_FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAlpha;
    uniform float uSpeed;
    uniform vec3 uCoreColor;
    uniform vec3 uMistColor;
    void main() {
      float y = vUv.y;
      float xCenter = 1.0 - abs(vUv.x * 2.0 - 1.0);

      // 首端无硬切淡入 + 尾端丝绸拉长淡出 + 左右双侧柔和羽化
      float headFade = smoothstep(0.0, 0.14, y);
      float tailFade = pow(max(0.0, 1.0 - y), 1.85);
      float edgeFade = smoothstep(0.0, 0.42, xCenter);
      float softBody = smoothstep(0.0, 0.80, xCenter);

      // 双股灵气流丝随御剑速度向后游动
      float flowPhase = y * 8.2 - uTime * (4.8 + clamp(uSpeed, 0.0, 2.2) * 2.4);
      float sway = sin(flowPhase * 0.62) * 0.11 * y;
      float uS = vUv.x + sway;
      float coreDist = abs(uS - 0.50);
      float wingDistL = abs(uS - 0.30);
      float wingDistR = abs(uS - 0.70);

      float coreFilament = smoothstep(0.24, 0.015, coreDist) * (0.76 + 0.24 * sin(flowPhase + coreDist * 5.0));
      float sideFilaments = (smoothstep(0.13, 0.01, wingDistL) + smoothstep(0.13, 0.01, wingDistR))
        * (0.56 + 0.44 * sin(flowPhase * 1.28 + 1.5)) * (1.0 - y * 0.34);
      float silkGrain = 0.74 + 0.26 * sin(y * 12.6 - uTime * 6.4 + vUv.x * 5.2);

      float density = (softBody * 0.24 + coreFilament * 0.60 + sideFilaments * 0.34) * silkGrain;
      float alpha = headFade * tailFade * edgeFade * density * uAlpha * 0.65;
      if (alpha < 0.004) discard;

      vec3 col = mix(uMistColor, uCoreColor, clamp(coreFilament * 0.84 + 0.16, 0.0, 1.0));
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
    }
  `;

  /* 异兽环绕流墨烟缕共享着色器（全妖物共享单材质，以世界坐标相位错开自然游弋） */
  const DEMON_WISP_VERT = `
    precision highp float;
    varying vec2 vUv;
    varying float vPhase;
    uniform float uTime;
    void main() {
      vUv = uv;
      vec4 wp0 = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float ph = wp0.x * 0.85 + wp0.z * 0.73;
      vPhase = ph;
      vec3 pos = position;
      float t = vUv.y;
      float t2 = t * t;
      pos.x += sin(t * 4.6 - uTime * 3.6 + ph) * t2 * 0.14;
      pos.y += cos(t * 3.8 - uTime * 2.9 + ph * 1.3) * t2 * 0.11;
      pos.z += sin(t * 4.2 - uTime * 3.2 - ph) * t2 * 0.12;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const DEMON_WISP_FRAG = `
    precision highp float;
    varying vec2 vUv;
    varying float vPhase;
    uniform float uTime;
    uniform vec3 uInkColor;
    uniform vec3 uTintColor;
    uniform float uOpacity;
    void main() {
      float y = vUv.y;
      float xCenter = 1.0 - abs(vUv.x * 2.0 - 1.0);
      float headFade = smoothstep(0.0, 0.18, y);
      float tailFade = pow(max(0.0, 1.0 - y), 1.65);
      float edgeFade = smoothstep(0.0, 0.48, xCenter);
      float flow = y * 6.8 - uTime * 3.4 + vPhase;
      float brushWisp = 0.62 + 0.38 * sin(flow + sin(vUv.x * 6.2831 + flow * 0.5) * 1.2);
      float coreRibbon = smoothstep(0.32, 0.02, abs(vUv.x - 0.5 + sin(flow * 0.7) * 0.09));
      float alpha = headFade * tailFade * edgeFade * (0.42 + coreRibbon * 0.58) * brushWisp * uOpacity;
      if (alpha < 0.008) discard;
      vec3 col = mix(uInkColor, uTintColor, clamp((1.0 - xCenter) * 0.55 + y * 0.35, 0.0, 1.0));
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
    }
  `;

  /* 手绘宣纸渗化水墨妖兽广告牌着色器（有机湿墨边韵微颤 + 受击暖宣朱砂闪白 + 左右镜像，严格 highp） */
  const PAINTED_MOB_VERT = `
    precision highp float;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const PAINTED_MOB_FRAG = `
    precision highp float;
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uPhase;
    uniform float uHitFlash;
    uniform float uFlipX;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      if (uFlipX < 0.0) uv.x = 1.0 - uv.x;
      vec2 centered = uv - vec2(0.5, 0.5);
      float edgeDist = length(centered);
      float edgeFactor = smoothstep(0.15, 0.48, edgeDist);
      float waveX = sin(uv.y * 12.0 - uTime * 2.5 + uPhase) * 0.0095;
      float waveY = cos(uv.x * 9.0 + uTime * 2.1 + uPhase * 1.37) * 0.0062;
      vec2 sampleUv = clamp(uv + vec2(waveX, waveY) * edgeFactor, 0.002, 0.998);
      vec4 tex = texture2D(uMap, sampleUv);
      float breathAlpha = 1.0 - 0.08 * edgeFactor * (0.5 + 0.5 * sin(uTime * 2.7 + uPhase + uv.y * 6.5));
      float alpha = tex.a * uOpacity * breathAlpha;
      if (alpha < 0.015) discard;
      vec3 col = tex.rgb;
      if (uHitFlash > 0.01) {
        vec3 flashCol = mix(vec3(0.97, 0.93, 0.85), vec3(0.96, 0.42, 0.28), 0.30);
        col = mix(col, flashCol, clamp(uHitFlash * 0.78, 0.0, 0.86));
      }
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* --------------------------------------------------------------------------
     2. 工具函数：水墨材质工厂 + 背面描边辅助 + 3D 几何体构建器
     -------------------------------------------------------------------------- */
  const LIGHT_DIR = new THREE.Vector3(0.55, 0.85, 0.62).normalize();
  const INK_DARK = new THREE.Color('#1a1815');
  const FOG_PEACE = new THREE.Color('#ded7c7');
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
  const _mobQInv = new THREE.Quaternion();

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
  // 电脑端复用建模器但不运行手机舞台循环，换装时必须立即解除引用。
  const trackedMats = new Set();
  function trackShaderMat(mat) {
    mat._disposed = false;
    mat.addEventListener('dispose', () => { mat._disposed = true; trackedMats.delete(mat); });
    trackedMats.add(mat);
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
        uHemColor:    { value: new THREE.Color(opts.hemColor || '#3c4e4a') },
        uHemBlend:    { value: opts.hemBlend || 0 },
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
    if (outlineWidth > 0.008) {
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
        uHemColor:    { value: new THREE.Color(opts.hemColor || '#3c4e4a') },
        uHemBlend:    { value: opts.hemBlend || 0 },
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
    const handHeld = Boolean(opts?.handHeld);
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
    group.userData.footing = thk * .51;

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
      handHeld ? 0.007 : 0.016
    );
    hilt.position.y = -0.32;
    group.add(hilt);
    const gripParts = [hilt];

    const gripRingGeo = new THREE.TorusGeometry(0.062, 0.013, 5, 10);
    gripRingGeo.rotateX(Math.PI * 0.5);
    for (const ry of [-0.14, -0.32, -0.50]) {
      // 握持段中部留给指腹，两端束环保留。
      if (handHeld && ry === -0.32) continue;
      const gRing = makeOutlinedMesh(
        gripRingGeo,
        { lit: '#fae4a4', mid: '#b8862c', shadow: '#422d0d' },
        0.008
      );
      gRing.position.y = ry;
      group.add(gRing);
      gripParts.push(gRing);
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
    group.userData.gripY = hilt.position.y;
    if (handHeld) {
      group.userData.gripParts = gripParts;
      group.userData.gripWidth = .58;
      for (const part of gripParts) {
        part.scale.x = group.userData.gripWidth;
        part.scale.z = group.userData.gripWidth;
      }
    }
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

  /* 3D 仙气披帛/混天飘带曲面几何体（沿 CatmullRomCurve3 挤出微拱丝绸飘带，uv.y=1 贴近肩拱、uv.y=0 随风流曳） */
  function createPiboRibbonGeo(points, widthStart = 0.085, widthMid = 0.135, widthEnd = 0.085, segs = 28) {
    const curve = new THREE.CatmullRomCurve3(points);
    const pts = curve.getPoints(segs);
    const positions = [];
    const uvs = [];
    const indices = [];
    const tangent = new THREE.Vector3();
    const refUp = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();
    const binorm = new THREE.Vector3();

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getTangent(t, tangent).normalize();
      side.crossVectors(tangent, refUp);
      if (side.lengthSq() < 0.0001) side.set(1, 0, 0);
      side.normalize();
      binorm.crossVectors(side, tangent).normalize();

      // 拱顶略宽、两端优雅收束
      const archBell = Math.sin(t * Math.PI);
      const w = (widthStart + (widthEnd - widthStart) * t) * (1.0 - archBell * 0.35) + widthMid * archBell;
      const hw = w * 0.5;
      const camber = 0.024 * (0.45 + 0.55 * archBell);
      const p = pts[i];
      // uv.y: 0.25..1.0，使拱顶与肩部平滑受风，两端轻盈摇曳
      const vCoord = 0.35 + 0.65 * Math.sin(t * Math.PI);

      // 三点横截面（上缘、微拱丝心、下缘）以呈现国画丝绸光影
      positions.push(
        p.x - binorm.x * hw, p.y - binorm.y * hw, p.z - binorm.z * hw,
        p.x + side.x * camber, p.y + side.y * camber, p.z + side.z * camber,
        p.x + binorm.x * hw, p.y + binorm.y * hw, p.z + binorm.z * hw
      );
      uvs.push(t, Math.max(0, vCoord - 0.18), t, vCoord, t, Math.min(1, vCoord + 0.18));

      if (i < segs) {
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

  /* 御剑流线收尖风带几何体（自剑尾 z=0 平滑收束至末端 z=-length 极细针尖，vUv.y: 0首端 -> 1尾尖） */
  function createStreamlineRibbonGeo(width = 0.54, length = 2.35, segsZ = 18) {
    const cols = 4; // 5 顶点横截面，带轻盈中脊弧拱
    const stride = cols + 1;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segsZ; i++) {
      const t = i / segsZ;
      const z = -t * length;
      // 首端顺剑身微扩，随后如丝帛风笔平滑收尖至 0.02 * width 针尖
      const headEase = 0.66 + 0.34 * Math.sin(Math.min(1, t / 0.16) * Math.PI * 0.5);
      const taper = Math.max(0.02, Math.pow(1.0 - t, 1.28));
      const hw = width * 0.5 * headEase * taper;
      const tailDriftY = -0.05 * t * t + Math.sin(t * Math.PI) * 0.022;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const xNorm = u * 2.0 - 1.0; // -1 .. +1
        const camber = (1.0 - xNorm * xNorm) * 0.026 * (1.0 - t * 0.65);
        positions.push(xNorm * hw, tailDriftY + camber, z);
        uvs.push(u, t);
      }
      if (i < segsZ) {
        const row0 = i * stride;
        const row1 = (i + 1) * stride;
        for (let c = 0; c < cols; c++) {
          indices.push(row0 + c, row1 + c, row0 + c + 1);
          indices.push(row0 + c + 1, row1 + c, row1 + c + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /* 预烘焙羽化径向云雾贴图（全游戏仅生成一次，供御剑足下柔光云晕使用，杜绝硬椭圆边缘） */
  let _slipHaloTex = null;
  function getSlipHaloTex() {
    if (_slipHaloTex) return _slipHaloTex;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 128, 128);
    ctx.save();
    ctx.translate(64, 64);
    ctx.scale(0.84, 1.0);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
    g.addColorStop(0.0,  'rgba(236, 248, 242, 0.56)');
    g.addColorStop(0.28, 'rgba(186, 226, 214, 0.30)');
    g.addColorStop(0.62, 'rgba(148, 198, 186, 0.09)');
    g.addColorStop(0.92, 'rgba(130, 184, 172, 0.0)');
    g.addColorStop(1.0,  'rgba(130, 184, 172, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    _slipHaloTex = new THREE.CanvasTexture(c);
    _slipHaloTex.minFilter = THREE.LinearFilter;
    _slipHaloTex.magFilter = THREE.LinearFilter;
    _slipHaloTex.generateMipmaps = false;
    return _slipHaloTex;
  }

  const _sharedSlipMats = Object.create(null);
  function getSlipstreamMat(accentHex = '#2f6b5c', shared = false) {
    const key = String(accentHex || '#2f6b5c');
    if (shared && _sharedSlipMats[key]) return _sharedSlipMats[key];
    const mistCol = new THREE.Color('#b6dcd2').lerp(new THREE.Color(key), 0.30);
    const mat = trackShaderMat(new THREE.ShaderMaterial({
      vertexShader: SLIPSTREAM_VERT,
      fragmentShader: SLIPSTREAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime:      { value: 0 },
        uAlpha:     { value: shared ? 0.42 : 0.28 },
        uSpeed:     { value: shared ? 0.9 : 0.35 },
        uCoreColor: { value: new THREE.Color('#edf8f3') },
        uMistColor: { value: mistCol },
      },
    }));
    if (shared) {
      markSharedMat(mat);
      _sharedSlipMats[key] = mat;
    }
    return mat;
  }

  /* 仙风道骨剑修全套共享几何体池（一次创建、全局复用，支持 PC 同屏 5+ 道友 60fps 零卡顿） */
  let swordsmanSharedGeos = null;
  function getSwordsmanSharedGeos() {
    if (swordsmanSharedGeos) return swordsmanSharedGeos;

    // 雕塑化青竹斗笠几何体（优雅微弧翘檐）
    const hatGeo = new THREE.ConeGeometry(0.58, 0.22, 20, 3);
    const hp = hatGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const y = hp.getY(i), x = hp.getX(i), z = hp.getZ(i);
      const t = (0.11 - y) / 0.22;
      const flare = 1.0 + t * t * 0.18;
      hp.setX(i, x * flare);
      hp.setZ(i, z * flare);
      hp.setY(i, y + Math.sin(t * Math.PI) * 0.024);
    }
    hatGeo.computeVertexNormals();

    // 玉莲冠单片 sculpted 莲瓣几何体
    const lotusPetalGeo = new THREE.ConeGeometry(0.036, 0.135, 5, 2);
    const lp = lotusPetalGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const y = lp.getY(i), x = lp.getX(i), z = lp.getZ(i);
      const hNorm = (y + 0.0675) / 0.135;
      const belly = 1.0 + Math.sin(hNorm * Math.PI) * 0.34;
      lp.setX(i, x * belly);
      lp.setZ(i, z * 0.42 + Math.sin(hNorm * Math.PI) * 0.012);
    }
    lotusPetalGeo.computeVertexNormals();

    // 仙气披帛背部拱弧（自左肘绕肩背拱升至颈后、再垂向右侧肘弯）
    const piboArchGeo = createPiboRibbonGeo([
      new THREE.Vector3(-0.44, -0.18,  0.04),
      new THREE.Vector3(-0.39,  0.04, -0.14),
      new THREE.Vector3(-0.26,  0.29, -0.29),
      new THREE.Vector3( 0.00,  0.41, -0.35),
      new THREE.Vector3( 0.26,  0.29, -0.29),
      new THREE.Vector3( 0.39,  0.04, -0.14),
      new THREE.Vector3( 0.44, -0.18,  0.04),
    ], 0.074, 0.132, 0.074, 28);

    swordsmanSharedGeos = {
      castDiscGeo:       markSharedGeo(new THREE.PlaneGeometry(2.75, 2.75)),
      castOuterGeo:      markSharedGeo(new THREE.TorusGeometry(1.18, 0.020, 6, 36)),
      castInnerGeo:      markSharedGeo(new THREE.TorusGeometry(0.72, 0.014, 6, 28)),
      slipRibbonGeo:     markSharedGeo(createStreamlineRibbonGeo(0.54, 2.35, 18)),
      slipHaloGeo:       markSharedGeo(new THREE.PlaneGeometry(1.18, 1.56)),

      // 修长双腿与踏云翘头仙履
      thighGeo:          markSharedGeo(new THREE.CylinderGeometry(0.072, 0.056, 0.50, 8)),
      bootShaftGeo:      markSharedGeo(new THREE.CylinderGeometry(0.058, 0.046, 0.44, 8)),
      bootTrimGeo:       markSharedGeo(new THREE.TorusGeometry(0.058, 0.010, 5, 10)),
      footSoleGeo:       markSharedGeo(new THREE.BoxGeometry(0.092, 0.082, 0.21)),
      footToeGeo:        markSharedGeo(new THREE.ConeGeometry(0.044, 0.095, 5)),
      legHemFlapL:       markSharedGeo(createSweptPanelGeo(0.13, 0.20, 0.50, 0.045, -0.04, 4)),
      legHemFlapR:       markSharedGeo(createSweptPanelGeo(0.13, 0.20, 0.50, 0.045,  0.04, 4)),

      // 纤雅挺拔仙修身躯与交领玉带
      hipTunicGeo:       markSharedGeo(new THREE.CylinderGeometry(0.144, 0.188, 0.24, 10)),
      torsoGeo:          markSharedGeo(new THREE.CylinderGeometry(0.228, 0.142, 0.70, 12, 3)),
      lapelGeo:          markSharedGeo(new THREE.BoxGeometry(0.064, 0.52, 0.022)),
      goldPipingGeo:     markSharedGeo(new THREE.BoxGeometry(0.015, 0.50, 0.016)),
      standCollarGeo:    markSharedGeo(new THREE.CylinderGeometry(0.098, 0.118, 0.11, 10, 1, true)),
      beltGeo:           markSharedGeo(new THREE.CylinderGeometry(0.152, 0.162, 0.135, 12)),
      beltClaspGeo:      markSharedGeo(new THREE.BoxGeometry(0.094, 0.102, 0.036)),
      claspJadeGeo:      markSharedGeo(new THREE.OctahedronGeometry(0.030, 0)),
      jadeDiscGeo:       markSharedGeo(new THREE.TorusGeometry(0.048, 0.015, 6, 12)),
      jadeTasselGeo:     markSharedGeo(new THREE.ConeGeometry(0.020, 0.22, 5, 3)),

      // 分片鹤氅长袍下摆（前、侧、后开衩渐染墨摆）
      skirtSideL:        markSharedGeo(createSweptPanelGeo(0.20, 0.38, 0.92, -0.18, -0.15, 7)),
      skirtSideR:        markSharedGeo(createSweptPanelGeo(0.20, 0.38, 0.92, -0.18,  0.15, 7)),
      skirtTrimL:        markSharedGeo(createSweptPanelGeo(0.044, 0.072, 0.90, -0.19, -0.16, 6)),
      skirtTrimR:        markSharedGeo(createSweptPanelGeo(0.044, 0.072, 0.90, -0.19,  0.16, 6)),
      skirtFront:        markSharedGeo(createSweptPanelGeo(0.11, 0.155, 0.76, 0.055, 0.0, 6)),
      skirtBackL:        markSharedGeo(createSweptPanelGeo(0.17, 0.32, 0.94, -0.28, -0.10, 7)),
      skirtBackR:        markSharedGeo(createSweptPanelGeo(0.17, 0.32, 0.94, -0.28,  0.10, 7)),

      // 双层鹤氅云肩（轻逸翘檐，绝非笨重块状护肩）
      mantleLowerGeo:    markSharedGeo(new THREE.CylinderGeometry(0.135, 0.345, 0.175, 12, 1, true)),
      mantleUpperGeo:    markSharedGeo(new THREE.CylinderGeometry(0.115, 0.245, 0.105, 12, 1, true)),
      mantleRimGeo:      markSharedGeo(new THREE.TorusGeometry(0.335, 0.011, 5, 20)),
      craneWingLGeo:     markSharedGeo(createSweptPanelGeo(0.13, 0.22, 0.24, -0.06, -0.12, 4)),
      craneWingRGeo:     markSharedGeo(createSweptPanelGeo(0.13, 0.22, 0.24, -0.06,  0.12, 4)),

      // 背后古剑漆鞘与系带
      sheathBodyGeo:     markSharedGeo(new THREE.CylinderGeometry(0.042, 0.032, 1.54, 6)),
      sheathBandGeo:     markSharedGeo(new THREE.BoxGeometry(0.118, 0.040, 0.056)),
      sheathTipGeo:      markSharedGeo(new THREE.ConeGeometry(0.036, 0.12, 6)),
      sheathCordGeo:     markSharedGeo(createSweptPanelGeo(0.026, 0.014, 0.42, -0.14, 0.10, 4)),

      // 飘逸双层宣墨渐染披风 + 仙气披帛 + 双丝带
      cloakMainGeo:      markSharedGeo(createSweptPanelGeo(0.32, 0.86, 1.52, -0.46, -0.04, 8)),
      cloakLiningGeo:    markSharedGeo(createSweptPanelGeo(0.24, 0.66, 1.32, -0.35,  0.04, 7)),
      ribbonLGeo:        markSharedGeo(createSweptPanelGeo(0.058, 0.026, 1.32, -0.46, -0.34, 8)),
      ribbonRGeo:        markSharedGeo(createSweptPanelGeo(0.052, 0.024, 1.26, -0.44,  0.32, 8)),
      piboArchGeo:       markSharedGeo(piboArchGeo),
      piboTailLGeo:      markSharedGeo(createSweptPanelGeo(0.088, 0.036, 1.24, -0.36, -0.30, 8)),
      piboTailRGeo:      markSharedGeo(createSweptPanelGeo(0.088, 0.036, 1.24, -0.36,  0.30, 8)),

      // 头颈、青丝垂腰、青竹斗笠（带垂纱笠带）与白玉莲冠
      neckGeo:           markSharedGeo(new THREE.CylinderGeometry(0.058, 0.072, 0.14, 8)),
      headGeo:           markSharedGeo(new THREE.SphereGeometry(0.154, 12, 10)),
      hairCapGeo:        markSharedGeo(new THREE.SphereGeometry(0.162, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.64)),
      headbandGeo:       markSharedGeo(new THREE.TorusGeometry(0.150, 0.014, 5, 16)),
      hairLockGeos: [
        markSharedGeo(createSweptPanelGeo(0.14, 0.040, 0.96, -0.28, -0.10, 7)),
        markSharedGeo(createSweptPanelGeo(0.10, 0.028, 0.84, -0.24, -0.22, 6)),
        markSharedGeo(createSweptPanelGeo(0.10, 0.030, 0.86, -0.26,  0.18, 6)),
        markSharedGeo(createSweptPanelGeo(0.075, 0.022, 0.72, -0.16, -0.28, 5)),
        markSharedGeo(createSweptPanelGeo(0.075, 0.022, 0.72, -0.16,  0.26, 5)),
      ],
      hatGeo:            markSharedGeo(hatGeo),
      hatRimGeo:         markSharedGeo(new THREE.TorusGeometry(0.67, 0.012, 5, 24)),
      hatTopGeo:         markSharedGeo(new THREE.CylinderGeometry(0.056, 0.108, 0.052, 10)),
      hatGauzeGeo:       markSharedGeo(new THREE.CylinderGeometry(0.65, 0.70, 0.24, 20, 2, true, Math.PI * 0.22, Math.PI * 1.56)),
      hatTieLGeo:        markSharedGeo(createSweptPanelGeo(0.032, 0.014, 0.72, -0.26, -0.14, 5)),
      hatTieRGeo:        markSharedGeo(createSweptPanelGeo(0.032, 0.014, 0.68, -0.24,  0.14, 5)),
      topknotGeo:        markSharedGeo(new THREE.CylinderGeometry(0.050, 0.066, 0.155, 8)),
      lotusCrownBaseGeo: markSharedGeo(new THREE.CylinderGeometry(0.076, 0.066, 0.052, 10)),
      lotusPetalGeo:     markSharedGeo(lotusPetalGeo),
      crownJewelGeo:     markSharedGeo(new THREE.OctahedronGeometry(0.034, 0)),
      hairpinGeo:        markSharedGeo(new THREE.CylinderGeometry(0.010, 0.010, 0.38, 6)),
      hairpinTipGeo:     markSharedGeo(new THREE.SphereGeometry(0.020, 6, 6)),
      highPonytailGeo:   markSharedGeo(createSweptPanelGeo(0.115, 0.032, 1.08, -0.44, -0.16, 8)),

      // 飘逸广袖双臂与剑诀手
      upperArmGeo:       markSharedGeo(new THREE.CylinderGeometry(0.060, 0.082, 0.24, 8)),
      bellSleeveGeo:     markSharedGeo(new THREE.CylinderGeometry(0.074, 0.165, 0.36, 10, 2, true)),
      wideSleeveDrapeL:  markSharedGeo(createSweptPanelGeo(0.17, 0.36, 0.54, -0.14, -0.10, 6)),
      wideSleeveDrapeR:  markSharedGeo(createSweptPanelGeo(0.16, 0.33, 0.50, -0.14,  0.10, 6)),
      forearmGeo:        markSharedGeo(new THREE.CylinderGeometry(0.050, 0.044, 0.25, 8)),
      bracerTrimGeo:     markSharedGeo(new THREE.TorusGeometry(0.050, 0.009, 5, 10)),
      handGeo:           markSharedGeo(new THREE.SphereGeometry(0.044, 7, 6)),
      swordSealGeo:      markSharedGeo(new THREE.BoxGeometry(0.024, 0.145, 0.018)),
      sparkCoreGeo:      markSharedGeo(new THREE.OctahedronGeometry(0.042, 0)),
      sparkRingGeo:      markSharedGeo(new THREE.TorusGeometry(0.078, 0.009, 5, 14)),
    };
    return swordsmanSharedGeos;
  }

  /* 构建全关节 3D 三渲二「仙风道骨」仙侠剑修（素宣鹤氅水墨渐染 + 仙气披帛 + 广袖飘逸 + 白玉莲冠/垂纱斗笠，总高 ~2.50）：
     - 完整层次骨架：bodyPivot / torsoGroup / headGroup / leftLeg / rightLeg / leftArm / rightArm / cloakGroup / ribbonL / ribbonR / piboGroup / castRing
     - 单本命主剑双态无缝切换：
       * 早期持剑境 (!isYujian)：heldSwordAnchor 右手执单一主剑，双足踏地行走挥斩
       * 后期御剑境 (isYujian)：rideSwordAnchor 脚踏单一本命飞剑悬空御风，施法/挥斩时以右剑诀手凌空引剑弧斩后归足
     - 境界头饰演化：Stage 0/1 垂纱青竹斗笠；Stage 2+ 白玉莲冠横簪与高束青丝垂腰
     - 支持 opts.lite = true 供同屏道友轻量化复用（跳过 castRing / fingerSpark，共享全部几何体） */
  function build3DSwordsman(pal = {}, realmStage = 0, opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    if (o.lite) {
      return build3DPeerSwordsman(pal, realmStage, o);
    }
    const skin = root.HeroWardrobe?.resolve(o.skinId,o.dyes);
    const isLite = false;
    const swordShape = String(o.swordShape || 'classic');
    const isYujian = Boolean(o.isYujian);
    const rStage = Math.max(0, Math.min(6, Number(realmStage) || 0));
    const accentHex = (pal && (pal.edge || pal.vfx)) || '#2f6b5c';
    const hemInkHex = (pal && pal.hem) || '#3c4e4a';
    const piboTintHex = (pal && (pal.pibo || pal.vfx || pal.edge)) || '#588c7d';
    const inkLine = '#272420';
    const G = getSwordsmanSharedGeos();

    const rootG = new THREE.Group();
    rootG.rotation.y = 0.42;

    // 0. 脚下水墨太极符纹施法阵（完整主角挂载，lite 道友跳过以保持 60fps）
    let castRing = null;
    let castRingMat = null;
    let castOuterMat = null;
    let castOuterRing = null;
    if (!isLite) {
      castRing = new THREE.Group();
      castRing.position.set(0, 0.06, 0);
      castRing.visible = false;
      castRingMat = trackShaderMat(new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: ARRAY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime:   { value: 0 },
          uColor:  { value: new THREE.Color(accentHex) },
          uAccent: { value: new THREE.Color('#e6c26e') },
          uPulse:  { value: 0.75 },
        },
      }));
      const castDisc = new THREE.Mesh(G.castDiscGeo, castRingMat);
      castDisc.rotation.x = -Math.PI * 0.5;
      castRing.add(castDisc);

      castOuterMat = new THREE.MeshBasicMaterial({
        color: '#e8c978',
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      castOuterRing = new THREE.Mesh(G.castOuterGeo, castOuterMat);
      castOuterRing.rotation.x = Math.PI * 0.5;
      castOuterRing.position.y = 0.04;
      castRing.add(castOuterRing);

      const castInnerRing = new THREE.Mesh(
        G.castInnerGeo,
        new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.55, depthWrite: false })
      );
      castInnerRing.rotation.x = Math.PI * 0.5;
      castInnerRing.position.y = 0.08;
      castRing.add(castInnerRing);
      rootG.add(castRing);
    }

    // 1. 整体重心/御剑悬浮枢轴 bodyPivot
    const bodyPivot = new THREE.Group();
    rootG.add(bodyPivot);

    // 1b. 脚踏飞剑锚点 rideSwordAnchor（御剑境唯一本命灵剑，平悬足下、剑尖朝 +Z）
    const rideSwordAnchor = new THREE.Group();
    rideSwordAnchor.position.set(0, -0.02, 0.08);
    rideSwordAnchor.visible = isYujian;

    let rideSword = null;
    let rideSlipstream = null;
    let slipCoreMat = null;
    let slipHaloMat = null;
    if (!isLite || isYujian) {
      rideSword = build3DSword(swordShape, pal, { withAura: !isLite });
      rideSword.scale.setScalar(1.04);
      rideSword.rotation.set(Math.PI * 0.5, 0, 0);
      rideSword.position.set(0, -0.04, 0.06);
      rideSwordAnchor.userData.deckHeight = rideSword.position.y + rideSword.scale.z * rideSword.userData.footing;
      rideSwordAnchor.add(rideSword);

      rideSlipstream = new THREE.Group();
      rideSlipstream.position.set(0, -0.055, -0.14);
      slipCoreMat = getSlipstreamMat(accentHex, false);
      const slipRibbon = new THREE.Mesh(G.slipRibbonGeo, slipCoreMat);
      slipRibbon.position.set(0, 0, 0.14);
      rideSlipstream.add(slipRibbon);

      const haloTex = getSlipHaloTex();
      slipHaloMat = new THREE.MeshBasicMaterial({
        map: haloTex || null,
        color: '#dff2eb',
        transparent: true,
        opacity: haloTex ? 0.18 : 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const slipHalo = new THREE.Mesh(G.slipHaloGeo, slipHaloMat);
      slipHalo.rotation.x = -Math.PI * 0.5;
      slipHalo.position.set(0, -0.014, 0.16);
      rideSlipstream.add(slipHalo);
      rideSwordAnchor.add(rideSlipstream);
    }
    bodyPivot.add(rideSwordAnchor);

    // 2. 修长独立髋关节双腿（leftLeg / rightLeg，枢轴位于 y=1.00，搭配翘头踏云仙履）
    function buildLeg(side) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.118, 1.00, 0);

      const thigh = makeOutlinedMesh(
        G.thighGeo,
        { lit: '#424f4c', mid: '#283231', shadow: '#171d1d', rim: '#84b8a9', rimStrength: 0.30 },
        0.008,
        inkLine
      );
      thigh.position.y = -0.25;
      leg.add(thigh);

      const boot = makeOutlinedMesh(
        G.bootShaftGeo,
        { lit: '#363c3e', mid: '#1f2426', shadow: '#121516', rim: '#92bfb2', rimStrength: 0.32 },
        0.008,
        inkLine
      );
      boot.position.y = -0.71;
      leg.add(boot);

      if (!isLite) {
        const bootTrim = makeOutlinedMesh(
          G.bootTrimGeo,
          { lit: '#efe0b2', mid: '#b58a3a', shadow: '#4c3814' },
          0
        );
        bootTrim.rotation.x = Math.PI * 0.5;
        bootTrim.position.y = -0.51;
        leg.add(bootTrim);
      }

      const foot = makeOutlinedMesh(
        G.footSoleGeo,
        { lit: '#33393b', mid: '#1e2224', shadow: '#111415', rim: '#8bb5a8', rimStrength: 0.28 },
        0.007,
        inkLine
      );
      foot.position.set(0, -0.945, 0.042);
      leg.add(foot);

      // 踏云翘头靴尖
      const footToe = makeOutlinedMesh(
        G.footToeGeo,
        { lit: '#3b4544', mid: '#232a2a', shadow: '#121616', rim: '#9ac7ba', rimStrength: 0.30 },
        0.006,
        inkLine
      );
      footToe.rotation.x = Math.PI * 0.36;
      footToe.position.set(0, -0.930, 0.155);
      leg.add(footToe);

      // 随步履微动的宣白水墨渐染前开衩衣片
      const hemFlap = makeOutlinedMesh(
        side < 0 ? G.legHemFlapL : G.legHemFlapR,
        { lit: '#f4efe3', mid: '#eae5d8', shadow: '#7d8f89', hemColor: hemInkHex, hemBlend: 0.78, rim: '#b4ddd0', rimStrength: 0.34, windAmp: 0.07, doubleSide: true },
        0.006,
        inkLine
      );
      hemFlap.position.set(side * 0.018, -0.02, 0.068);
      leg.add(hemFlap);

      return leg;
    }

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    bodyPivot.add(leftLeg);
    bodyPivot.add(rightLeg);

    // 3. 纤雅修长躯干枢轴 torsoGroup（枢轴位于腰胯 y=1.00：束腰鹤氅仙修身段）
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.00, 0);
    bodyPivot.add(torsoGroup);

    const hipTunic = makeOutlinedMesh(
      G.hipTunicGeo,
      { lit: '#f4efe3', mid: '#eae5d8', shadow: '#80928c', hemColor: hemInkHex, hemBlend: 0.48, rim: '#bfe4d8', rimStrength: 0.40 },
      0.009,
      inkLine
    );
    hipTunic.scale.set(1.06, 1.0, 0.74);
    hipTunic.position.y = 0.02;
    torsoGroup.add(hipTunic);

    const torso = makeOutlinedMesh(
      G.torsoGeo,
      { lit: '#f6f1e6', mid: '#eae5d8', shadow: '#7e908a', hemColor: hemInkHex, hemBlend: 0.24, rim: '#c4e8dc', rimStrength: 0.44, cunfa: 0.12, ink: inkLine },
      0.010,
      inkLine
    );
    torso.scale.set(1.08, 1.0, 0.74);
    torso.position.y = 0.45;
    torsoGroup.add(torso);

    // 青黛交领右衽与淡金滚边
    for (const side of [-1, 1]) {
      const lapel = makeOutlinedMesh(
        G.lapelGeo,
        { lit: '#42625a', mid: '#263c37', shadow: '#14221f', rim: '#92cfbc', rimStrength: 0.40 },
        0.005,
        inkLine
      );
      lapel.position.set(side * 0.074, 0.48, 0.156 + (side === -1 ? 0.009 : 0));
      lapel.rotation.z = side * 0.30;
      lapel.rotation.y = -side * 0.22;
      torsoGroup.add(lapel);

      if (!isLite) {
        const goldPiping = makeOutlinedMesh(
          G.goldPipingGeo,
          { lit: '#f2dba0', mid: '#bd8f36', shadow: '#4b3614' },
          0
        );
        goldPiping.position.set(side * 0.048, 0.48, 0.165 + (side === -1 ? 0.009 : 0));
        goldPiping.rotation.z = side * 0.30;
        goldPiping.rotation.y = -side * 0.22;
        torsoGroup.add(goldPiping);
      }
    }

    // 剑修高立领
    const standCollar = makeOutlinedMesh(
      G.standCollarGeo,
      { lit: '#3f5e56', mid: '#233631', shadow: '#131f1c', rim: '#90cdb9', doubleSide: true },
      0.006,
      inkLine
    );
    standCollar.position.y = 0.80;
    torsoGroup.add(standCollar);

    // 束腰绣金玉带 + 玉带扣 + 左腰青玉佩与朱砂络子
    const belt = makeOutlinedMesh(
      G.beltGeo,
      { lit: '#3a5a52', mid: '#203430', shadow: '#111e1b', rim: '#84ccb6', rimStrength: 0.42 },
      0.008,
      inkLine
    );
    belt.scale.set(1.06, 1.0, 0.78);
    belt.position.y = 0.12;
    torsoGroup.add(belt);

    const beltClasp = makeOutlinedMesh(
      G.beltClaspGeo,
      { lit: '#f5e2ac', mid: '#c29238', shadow: '#4a3514', rim: '#faf0d2', rimStrength: 0.60 },
      0.004,
      inkLine
    );
    beltClasp.position.set(0, 0.12, 0.146);
    torsoGroup.add(beltClasp);

    if (!isLite) {
      const claspJade = makeOutlinedMesh(
        G.claspJadeGeo,
        { lit: '#d0faec', mid: '#4eb294', shadow: '#1b4a3c', rim: '#ffffff' },
        0
      );
      claspJade.position.set(0, 0.12, 0.168);
      torsoGroup.add(claspJade);

      const pendantGroup = new THREE.Group();
      pendantGroup.position.set(-0.185, 0.03, 0.095);
      const jadeDisc = makeOutlinedMesh(
        G.jadeDiscGeo,
        { lit: '#d0f8eb', mid: '#50ae92', shadow: '#1b483c', rim: '#e8fff7', rimStrength: 0.62 },
        0
      );
      pendantGroup.add(jadeDisc);
      const jadeTassel = makeOutlinedMesh(
        G.jadeTasselGeo,
        { lit: '#df6c5a', mid: '#a83c2e', shadow: '#4f1b14', windAmp: 0.18 },
        0
      );
      jadeTassel.rotation.z = Math.PI;
      jadeTassel.position.y = -0.15;
      pendantGroup.add(jadeTassel);
      torsoGroup.add(pendantGroup);
    }

    // 4. 分片鹤氅长袍下摆（素宣渐染青黛淡墨，前后左右四面层次分明，背视开衩露出仙履）
    const coatSkirtGroup = new THREE.Group();
    coatSkirtGroup.position.y = 0.08;

    for (const side of [-1, 1]) {
      const sidePanel = makeOutlinedMesh(
        side < 0 ? G.skirtSideL : G.skirtSideR,
        { lit: '#f5f0e4', mid: '#eae5d8', shadow: '#798b85', hemColor: hemInkHex, hemBlend: 0.88, rim: '#b2dfd1', rimStrength: 0.42, windAmp: 0.13, doubleSide: true },
        0.007,
        inkLine
      );
      sidePanel.position.set(side * 0.178, 0, -0.02);
      sidePanel.rotation.y = side * 1.18;
      coatSkirtGroup.add(sidePanel);

      const backSplit = makeOutlinedMesh(
        side < 0 ? G.skirtBackL : G.skirtBackR,
        { lit: '#f3eee2', mid: '#eae5d8', shadow: '#768882', hemColor: hemInkHex, hemBlend: 0.90, rim: '#aad8ca', rimStrength: 0.40, windAmp: 0.15, doubleSide: true },
        0.007,
        inkLine
      );
      backSplit.position.set(side * 0.108, 0.01, -0.118);
      backSplit.rotation.y = side * 0.24;
      coatSkirtGroup.add(backSplit);

      if (!isLite) {
        const trimStrip = makeOutlinedMesh(
          side < 0 ? G.skirtTrimL : G.skirtTrimR,
          { lit: '#426058', mid: '#243733', shadow: '#131f1c', rim: '#8cc9b6', windAmp: 0.13, doubleSide: true },
          0
        );
        trimStrip.position.set(side * 0.188, 0, 0.036);
        trimStrip.rotation.y = side * 1.06;
        coatSkirtGroup.add(trimStrip);
      }
    }

    const frontStrip = makeOutlinedMesh(
      G.skirtFront,
      { lit: '#568c7c', mid: '#2f594d', shadow: '#172e28', hemColor: '#1d2d2a', hemBlend: 0.55, rim: '#a2decb', windAmp: 0.14, doubleSide: true },
      0.005,
      inkLine
    );
    frontStrip.position.set(0.0, 0.02, 0.142);
    coatSkirtGroup.add(frontStrip);
    torsoGroup.add(coatSkirtGroup);

    // 5. 双层鹤氅云肩（素宣与青黛交叠的轻逸云肩，背影与俯视皆具仙气飘逸感）
    const mantleLower = makeOutlinedMesh(
      G.mantleLowerGeo,
      { lit: '#4a6960', mid: '#293e39', shadow: '#162320', hemColor: '#1b2b28', hemBlend: 0.55, rim: '#9ad6c3', rimStrength: 0.48, doubleSide: true },
      0.007,
      inkLine
    );
    mantleLower.scale.set(1.10, 1.0, 0.84);
    mantleLower.position.y = 0.72;
    torsoGroup.add(mantleLower);

    const mantleUpper = makeOutlinedMesh(
      G.mantleUpperGeo,
      { lit: '#f5f0e4', mid: '#eae5d8', shadow: '#80918b', hemColor: hemInkHex, hemBlend: 0.52, rim: '#cbece0', rimStrength: 0.44, doubleSide: true },
      0.006,
      inkLine
    );
    mantleUpper.scale.set(1.08, 1.0, 0.84);
    mantleUpper.position.y = 0.77;
    torsoGroup.add(mantleUpper);

    if (!isLite) {
      const mantleRim = makeOutlinedMesh(
        G.mantleRimGeo,
        { lit: '#f0daa0', mid: '#ba8c36', shadow: '#483412' },
        0
      );
      mantleRim.rotation.x = Math.PI * 0.5;
      mantleRim.scale.set(1.06, 0.82, 1.0);
      mantleRim.position.y = 0.645;
      torsoGroup.add(mantleRim);
    }

    // 轻盈微翘鹤翼云肩翼片
    for (const side of [-1, 1]) {
      const wing = makeOutlinedMesh(
        side < 0 ? G.craneWingLGeo : G.craneWingRGeo,
        { lit: '#f4efe3', mid: '#dce4de', shadow: '#5e756e', hemColor: hemInkHex, hemBlend: 0.78, rim: '#a8dccb', rimStrength: 0.46, windAmp: 0.05, doubleSide: true },
        0.006,
        inkLine
      );
      wing.position.set(side * 0.245, 0.775, -0.01);
      wing.rotation.z = side * 0.52;
      wing.rotation.y = side * 0.18;
      torsoGroup.add(wing);
    }

    // 背后斜负素雅玄漆金箍古剑鞘（背影点睛之笔）
    const sheathGroup = new THREE.Group();
    sheathGroup.position.set(-0.03, 0.46, -0.185);
    sheathGroup.rotation.set(0.08, 0.10, 0.52);
    const sheathBody = makeOutlinedMesh(
      G.sheathBodyGeo,
      { lit: '#3f4749', mid: '#212729', shadow: '#121516', rim: '#8fb2aa', rimStrength: 0.36, cunfa: 0.22 },
      0.007,
      inkLine
    );
    sheathBody.scale.set(1.28, 1.0, 0.64);
    sheathGroup.add(sheathBody);

    const sheathTip = makeOutlinedMesh(
      G.sheathTipGeo,
      { lit: '#f0daa0', mid: '#b88934', shadow: '#463312' },
      0
    );
    sheathTip.rotation.z = Math.PI;
    sheathTip.position.y = -0.82;
    sheathGroup.add(sheathTip);

    const bandYs = isLite ? [-0.46, 0.52] : [-0.58, -0.06, 0.48, 0.70];
    for (let bi = 0; bi < bandYs.length; bi++) {
      const band = makeOutlinedMesh(
        G.sheathBandGeo,
        { lit: '#f2dba0', mid: '#bc8d35', shadow: '#4a3513' },
        0
      );
      band.position.y = bandYs[bi];
      sheathGroup.add(band);
    }
    if (!isLite) {
      const sheathCord = makeOutlinedMesh(
        G.sheathCordGeo,
        { lit: '#df7260', mid: '#a83f32', shadow: '#4f1b14', windAmp: 0.20, doubleSide: true },
        0
      );
      sheathCord.position.set(0.04, 0.52, -0.02);
      sheathGroup.add(sheathCord);
    }
    torsoGroup.add(sheathGroup);

    // 6. 飘逸双层宣墨渐染鹤氅披风 cloakGroup（背向视角素宣渐变淡青墨，层次通透绝非黑块）
    const cloakGroup = new THREE.Group();
    cloakGroup.position.set(0, 0.74, -0.14);
    const cloakMain = makeOutlinedMesh(
      G.cloakMainGeo,
      { lit: '#f0ebe0', mid: '#cfd9d3', shadow: '#657c76', hemColor: '#293937', hemBlend: 0.90, rim: '#9fd8c6', rimStrength: 0.48, windAmp: 0.19, cunfa: 0.20, doubleSide: true, ink: inkLine },
      0.008,
      inkLine
    );
    cloakGroup.add(cloakMain);

    const cloakLining = makeOutlinedMesh(
      G.cloakLiningGeo,
      { lit: '#edf2ee', mid: '#b2ccc3', shadow: '#4c6961', hemColor: hemInkHex, hemBlend: 0.55, rim: '#d0f0e4', rimStrength: 0.36, windAmp: 0.17, doubleSide: true },
      0
    );
    cloakLining.position.set(0.015, -0.04, 0.022);
    cloakGroup.add(cloakLining);
    torsoGroup.add(cloakGroup);

    // 6b. 标志性「仙气披帛 / 混天飘带」piboGroup（绕肩拱起如敦煌仙绸，垂落双侧随风轻拂）
    const piboGroup = new THREE.Group();
    piboGroup.position.set(0, 0.72, -0.02);

    const piboArch = makeOutlinedMesh(
      G.piboArchGeo,
      { lit: '#f8f4ea', mid: '#e6ece8', shadow: '#8ea8a0', hemColor: piboTintHex, hemBlend: 0.46, rim: '#dff7ee', rimStrength: 0.62, windAmp: 0.12, opacity: 0.88, doubleSide: true },
      0
    );
    piboGroup.add(piboArch);

    const piboTailL = new THREE.Group();
    piboTailL.position.set(-0.44, -0.18, 0.04);
    const piboTailLMesh = makeOutlinedMesh(
      G.piboTailLGeo,
      { lit: '#f8f4ea', mid: '#e2ece7', shadow: '#7e9e95', hemColor: piboTintHex, hemBlend: 0.72, rim: '#e0f8ef', rimStrength: 0.56, windAmp: 0.26, opacity: 0.85, doubleSide: true },
      0
    );
    piboTailL.add(piboTailLMesh);
    piboGroup.add(piboTailL);

    const piboTailR = new THREE.Group();
    piboTailR.position.set(0.44, -0.18, 0.04);
    const piboTailRMesh = makeOutlinedMesh(
      G.piboTailRGeo,
      { lit: '#f8f4ea', mid: '#e2ece7', shadow: '#7e9e95', hemColor: piboTintHex, hemBlend: 0.72, rim: '#e0f8ef', rimStrength: 0.56, windAmp: 0.26, opacity: 0.85, doubleSide: true },
      0
    );
    piboTailR.add(piboTailRMesh);
    piboGroup.add(piboTailR);
    torsoGroup.add(piboGroup);

    // 6c. 双条飘逸仙侠肩腰丝带 ribbonL / ribbonR（朱砂与玉青淡雅丝绸）
    const ribbonL = new THREE.Group();
    ribbonL.position.set(-0.20, 0.68, -0.10);
    const ribbonLMesh = makeOutlinedMesh(
      G.ribbonLGeo,
      { lit: '#e57664', mid: '#b04436', shadow: '#592018', rim: '#f5b0a2', windAmp: 0.28, doubleSide: true },
      0
    );
    ribbonL.add(ribbonLMesh);
    torsoGroup.add(ribbonL);

    const ribbonR = new THREE.Group();
    ribbonR.position.set(0.20, 0.68, -0.10);
    const ribbonRMesh = makeOutlinedMesh(
      G.ribbonRGeo,
      { lit: '#bfe9da', mid: '#589d89', shadow: '#274d42', rim: '#e2faf1', windAmp: 0.28, doubleSide: true },
      0
    );
    ribbonR.add(ribbonRMesh);
    torsoGroup.add(ribbonR);

    // 7. 头部枢轴 headGroup（青丝垂腰 + Stage 0/1 垂纱青竹斗笠 / Stage 2+ 白玉莲冠横簪）
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.82, 0);
    torsoGroup.add(headGroup);

    if (skin && !o.peerLod) {
      headGroup.add(root.HeroWardrobe.buildFace(skin.id));
    } else {
      const neck = makeOutlinedMesh(
        G.neckGeo,
        { lit: '#f8efe0', mid: '#e0cfba', shadow: '#9c8b76' },
        0.006,
        inkLine
      );
      neck.position.y = 0.05;
      headGroup.add(neck);

      const head = makeOutlinedMesh(
        G.headGeo,
        { lit: '#faf2e5', mid: '#e2d2ba', shadow: '#9c8a76', rim: '#fff8ec', rimStrength: 0.28 },
        0.009,
        inkLine
      );
      head.scale.set(0.90, 1.07, 0.93);
      head.position.y = 0.20;
      headGroup.add(head);
    }

    const hairCap = makeOutlinedMesh(
      G.hairCapGeo,
      { lit: '#36383e', mid: '#1e2025', shadow: '#111215', rim: '#7c9f99', rimStrength: 0.36 },
      0.007,
      inkLine
    );
    hairCap.scale.set(0.94, 1.06, 1.00);
    hairCap.position.set(0, 0.22, -0.015);
    hairCap.rotation.x = skin ? -0.8 : -0.65;
    headGroup.add(hairCap);

    if (!skin) {
      // 5 缕青丝垂腰墨发（背向视角极具仙风飘逸层次）
      const hairPos = [
        { x:  0.00, y: 0.18, z: -0.135, amp: 0.21 },
        { x: -0.09, y: 0.16, z: -0.115, amp: 0.25 },
        { x:  0.09, y: 0.16, z: -0.115, amp: 0.24 },
        { x: -0.13, y: 0.14, z: -0.065, amp: 0.22 },
        { x:  0.13, y: 0.14, z: -0.065, amp: 0.22 },
      ];
      const lockCount = isLite ? 3 : hairPos.length;
      for (let i = 0; i < lockCount; i++) {
        const hpSpec = hairPos[i];
        const lock = makeOutlinedMesh(
          G.hairLockGeos[i],
          { lit: '#363942', mid: '#1d1f25', shadow: '#101114', rim: '#82aea7', rimStrength: 0.40, windAmp: hpSpec.amp, doubleSide: true },
          0
        );
        lock.position.set(hpSpec.x, hpSpec.y, hpSpec.z);
        headGroup.add(lock);
      }

      // 朱砂/素金抹额
      const headband = makeOutlinedMesh(
        G.headbandGeo,
        { lit: '#e47260', mid: '#ad3e30', shadow: '#541c15', rim: '#f7aba0' },
        0
      );
      headband.scale.set(.94,.96,.42);
      headband.rotation.x = Math.PI * 0.5 + 0.03;
      headband.position.set(0, 0.281, 0.0);
      headGroup.add(headband);

      if (rStage <= 1) {
        // Stage 0/1：飘逸垂纱青竹斗笠（宽檐微弧 + 半透轻纱帷幔 + 双垂笠带，背视与俯视辨识度拉满）
        const hatGroup = new THREE.Group();
        hatGroup.position.set(0, 0.402, 0.015);
        hatGroup.rotation.set(-0.045, 0.03, -0.075);
        hatGroup.scale.set(.89, 1, .89);

        const hat = makeOutlinedMesh(
          G.hatGeo,
          { lit: '#7d705c', mid: '#4b4135', shadow: '#262019', rim: '#ded0b0', rimStrength: 0.46, cunfa: 0.42, ink: inkLine },
          0.010,
          inkLine
        );
        hatGroup.add(hat);

        const hatRimGold = makeOutlinedMesh(
          G.hatRimGeo,
          { lit: '#ecd59a', mid: '#b08535', shadow: '#4a3513' },
          0
        );
        hatRimGold.rotation.x = Math.PI * 0.5;
        hatRimGold.position.y = -0.106;
        hatGroup.add(hatRimGold);

        const hatTop = makeOutlinedMesh(
          G.hatTopGeo,
          { lit: '#ecd494', mid: '#a87d30', shadow: '#443012' },
          0.005,
          inkLine
        );
        hatTop.position.y = 0.108;
        hatGroup.add(hatTop);

        // 半透白宣垂纱（后侧与双侧若隐若现仙气帷纱）
        const hatGauze = makeOutlinedMesh(
          G.hatGauzeGeo,
          { lit: '#f6f2e8', mid: '#e2e6e0', shadow: '#9aaea8', rim: '#ffffff', rimStrength: 0.52, windAmp: 0.14, opacity: 0.40, doubleSide: true },
          0
        );
        hatGauze.position.y = -0.22;
        hatGroup.add(hatGauze);

        // 双条背垂丝质笠带
        if (!isLite) {
          const hatTieL = makeOutlinedMesh(
            G.hatTieLGeo,
            { lit: '#f2ece0', mid: '#c6d6cf', shadow: '#5e7a72', windAmp: 0.24, doubleSide: true },
            0
          );
          hatTieL.position.set(-0.18, -0.10, -0.18);
          hatGroup.add(hatTieL);

          const hatTieR = makeOutlinedMesh(
            G.hatTieRGeo,
            { lit: '#f2ece0', mid: '#c6d6cf', shadow: '#5e7a72', windAmp: 0.24, doubleSide: true },
            0
          );
          hatTieR.position.set(0.18, -0.10, -0.18);
          hatGroup.add(hatTieR);
        }

        headGroup.add(hatGroup);
      } else {
        // Stage 2+：雕塑级白玉莲冠（六瓣白玉莲座 + 鎏金托环 + 横贯碧玉云簪 + 高束青丝垂腰）
        const topknot = makeOutlinedMesh(
          G.topknotGeo,
          { lit: '#363840', mid: '#1c1e22', shadow: '#101114', rim: '#82aba4' },
          0.006,
          inkLine
        );
        topknot.position.set(0, 0.43, -0.02);
        headGroup.add(topknot);

        const crownBase = makeOutlinedMesh(
          G.lotusCrownBaseGeo,
          { lit: '#f6e4ae', mid: '#c49336', shadow: '#4b3512', rim: '#fff8dc', rimStrength: 0.68 },
          0.005,
          inkLine
        );
        crownBase.position.set(0, 0.375, -0.02);
        headGroup.add(crownBase);

        // 六瓣环绕白玉莲冠
        const petalCount = isLite ? 4 : 6;
        for (let pi = 0; pi < petalCount; pi++) {
          const ang = (pi / petalCount) * Math.PI * 2;
          const petal = makeOutlinedMesh(
            G.lotusPetalGeo,
            { lit: '#fbf9f2', mid: '#e8ede9', shadow: '#8ca8a0', rim: '#ffffff', rimStrength: 0.64 },
            0.004,
            inkLine
          );
          petal.position.set(Math.sin(ang) * 0.068, 0.435, -0.02 + Math.cos(ang) * 0.068);
          petal.rotation.y = ang;
          petal.rotation.x = 0.24;
          headGroup.add(petal);
        }

        const crownJewel = makeOutlinedMesh(
          G.crownJewelGeo,
          { lit: '#d4fff2', mid: '#4ec09e', shadow: '#194d3f', rim: '#ffffff' },
          0
        );
        crownJewel.position.set(0, 0.425, 0.062);
        headGroup.add(crownJewel);

        // 横贯青玉簪与云珠簪首
        const hairpin = makeOutlinedMesh(
          G.hairpinGeo,
          { lit: '#d6fff2', mid: '#56be9e', shadow: '#1c4d3e', rim: '#ffffff' },
          0
        );
        hairpin.rotation.z = Math.PI * 0.5 + 0.09;
        hairpin.position.set(0, 0.435, -0.02);
        headGroup.add(hairpin);

        for (const sgn of [-1, 1]) {
          const tip = makeOutlinedMesh(
            G.hairpinTipGeo,
            { lit: '#f6e6b4', mid: '#c8983c', shadow: '#4b3512' },
            0
          );
          tip.position.set(sgn * 0.19, 0.435 + sgn * 0.017, -0.02);
          headGroup.add(tip);
        }

        // 高束飞瀑墨发马尾
        const highPonytail = makeOutlinedMesh(
          G.highPonytailGeo,
          { lit: '#373a42', mid: '#1c1e24', shadow: '#101114', rim: '#88bdb4', rimStrength: 0.48, windAmp: 0.28, doubleSide: true },
          0
        );
        highPonytail.position.set(0, 0.495, -0.065);
        headGroup.add(highPonytail);
      }

    }

    // 8. 左臂 leftArm（精雅瘦削肩枢 (-0.265, 0.68, 0.01)，飘逸广袖渐染 + 剑诀手）
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.265, 0.68, 0.01);

    const leftUpperArm = makeOutlinedMesh(
      G.upperArmGeo,
      { lit: '#f6f1e6', mid: '#eae5d8', shadow: '#7c8e88', rim: '#bee4d7', rimStrength: 0.34 },
      0.007,
      inkLine
    );
    leftUpperArm.position.set(-0.015, -0.12, 0.005);
    leftArm.add(leftUpperArm);

    // 飘逸广袖喇叭袖口（素宣渐染青黛）
    const leftBellSleeve = makeOutlinedMesh(
      G.bellSleeveGeo,
      { lit: '#f5f0e4', mid: '#eae5d8', shadow: '#7b8d87', hemColor: hemInkHex, hemBlend: 0.82, rim: '#bee4d7', rimStrength: 0.40, windAmp: 0.09, doubleSide: true },
      0.007,
      inkLine
    );
    leftBellSleeve.position.set(-0.022, -0.26, 0.01);
    leftArm.add(leftBellSleeve);

    const leftWideSleeve = makeOutlinedMesh(
      G.wideSleeveDrapeL,
      { lit: '#f5f0e4', mid: '#eae5d8', shadow: '#768882', hemColor: hemInkHex, hemBlend: 0.86, rim: '#a8dccb', windAmp: 0.18, doubleSide: true },
      0.006,
      inkLine
    );
    leftWideSleeve.position.set(-0.04, -0.21, -0.02);
    leftWideSleeve.rotation.y = 0.32;
    leftArm.add(leftWideSleeve);

    const leftForearm = makeOutlinedMesh(
      G.forearmGeo,
      { lit: '#425d56', mid: '#233430', shadow: '#131d1b', rim: '#8ecdb9', rimStrength: 0.38 },
      0.006,
      inkLine
    );
    leftForearm.name = 'swordsman-left-bracer';
    leftForearm.position.set(-0.018, -0.40, 0.03);
    leftForearm.rotation.x = -0.18;
    leftArm.add(leftForearm);

    const leftHand = makeOutlinedMesh(
      G.handGeo,
      { lit: '#faf1e3', mid: '#e2d1b9', shadow: '#9c8a76' },
      0.005,
      inkLine
    );
    leftHand.position.set(-0.018, -0.53, 0.052);
    leftArm.add(leftHand);

    // 左手双指剑诀（剑诀手）
    const swordSealFingers = makeOutlinedMesh(
      G.swordSealGeo,
      { lit: '#faf1e3', mid: '#e2d1b9', shadow: '#9c8a76' },
      0
    );
    swordSealFingers.position.set(-0.018, -0.61, 0.072);
    swordSealFingers.rotation.x = -0.22;
    leftArm.add(swordSealFingers);

    // 指尖温润青金剑气灵芒（仅完整主角挂载）
    let fingerSpark = null;
    if (!isLite) {
      fingerSpark = new THREE.Group();
      fingerSpark.position.set(-0.018, -0.69, 0.092);
      const sparkCore = new THREE.Mesh(
        G.sparkCoreGeo,
        new THREE.MeshBasicMaterial({ color: '#b8f7e4', transparent: true, opacity: 0.82, depthWrite: false })
      );
      fingerSpark.add(sparkCore);
      const sparkRing = new THREE.Mesh(
        G.sparkRingGeo,
        new THREE.MeshBasicMaterial({ color: '#efd080', transparent: true, opacity: 0.68, depthWrite: false })
      );
      sparkRing.rotation.set(0.7, 0.4, 0);
      fingerSpark.add(sparkRing);
      leftArm.add(fingerSpark);
    }
    torsoGroup.add(leftArm);

    // 9. 右臂 rightArm（精雅肩枢 (+0.265, 0.68, 0.01)，飘逸广袖 + 持剑手 + heldSwordAnchor 唯一主剑）
    const rightArm = new THREE.Group();
    rightArm.position.set(0.265, 0.68, 0.01);

    const rightUpperArm = makeOutlinedMesh(
      G.upperArmGeo,
      { lit: '#f6f1e6', mid: '#eae5d8', shadow: '#7c8e88', rim: '#bee4d7', rimStrength: 0.34 },
      0.007,
      inkLine
    );
    rightUpperArm.position.set(0.015, -0.12, 0.005);
    rightArm.add(rightUpperArm);

    const rightBellSleeve = makeOutlinedMesh(
      G.bellSleeveGeo,
      { lit: '#f5f0e4', mid: '#eae5d8', shadow: '#7b8d87', hemColor: hemInkHex, hemBlend: 0.80, rim: '#bee4d7', rimStrength: 0.40, windAmp: 0.09, doubleSide: true },
      0.007,
      inkLine
    );
    rightBellSleeve.position.set(0.022, -0.26, 0.01);
    rightArm.add(rightBellSleeve);

    const rightWideSleeve = makeOutlinedMesh(
      G.wideSleeveDrapeR,
      { lit: '#f5f0e4', mid: '#eae5d8', shadow: '#768882', hemColor: hemInkHex, hemBlend: 0.84, rim: '#a8dccb', windAmp: 0.17, doubleSide: true },
      0.006,
      inkLine
    );
    rightWideSleeve.position.set(0.04, -0.21, -0.02);
    rightWideSleeve.rotation.y = -0.32;
    rightArm.add(rightWideSleeve);

    const bracer = makeOutlinedMesh(
      G.forearmGeo,
      { lit: '#445e58', mid: '#233430', shadow: '#131d1b', rim: '#8ed0bc', rimStrength: 0.42 },
      0.006,
      inkLine
    );
    bracer.name = 'swordsman-right-bracer';
    bracer.position.set(0.018, -0.40, 0.03);
    bracer.rotation.x = -0.18;
    rightArm.add(bracer);

    if (!isLite) {
      const bracerTrim = makeOutlinedMesh(
        G.bracerTrimGeo,
        { lit: '#f2dba0', mid: '#bc8d35', shadow: '#4a3513' },
        0
      );
      bracerTrim.rotation.x = Math.PI * 0.5;
      bracerTrim.position.set(0.018, -0.49, 0.04);
      rightArm.add(bracerTrim);
    }

    const rightFist = makeOutlinedMesh(
      G.handGeo,
      { lit: '#faf1e3', mid: '#e2d1b9', shadow: '#9c8a76' },
      0.005,
      inkLine
    );
    rightFist.position.set(0.018, -0.53, 0.052);
    rightArm.add(rightFist);

    // 御剑境右手剑诀指（御剑状态显现，替代握剑拳势）
    const swordSealRight = makeOutlinedMesh(
      G.swordSealGeo,
      { lit: '#faf1e3', mid: '#e2d1b9', shadow: '#9c8a76' },
      0
    );
    swordSealRight.position.set(0.018, -0.61, 0.072);
    swordSealRight.rotation.x = -0.24;
    swordSealRight.visible = isYujian;
    rightArm.add(swordSealRight);

    // 持剑锚点 heldSwordAnchor（枢轴精准对齐剑柄握持中心，仅在 !isYujian 持剑境显现）
    const heldSwordAnchor = new THREE.Group();
    heldSwordAnchor.position.set(0.018, -0.53, 0.052);
    heldSwordAnchor.visible = !isYujian;

    let handSword = null;
    if (!isLite || !isYujian) {
      const handSwordWrap = new THREE.Group();
      handSwordWrap.rotation.set(Math.PI * 0.44, 0.06, -0.14);
      handSword = build3DSword(swordShape, pal, { withAura: false, handHeld: Boolean(skin) });
      handSword.scale.setScalar(0.78);
      handSword.position.y = -handSword.userData.gripY * handSword.scale.y;
      handSwordWrap.add(handSword);
      heldSwordAnchor.add(handSwordWrap);
    }
    rightArm.add(heldSwordAnchor);

    torsoGroup.add(rightArm);

    // 统一将所有关节与状态引用挂载至 rootG.userData（供 Mobile 与 PC 共享 animate3DSwordsman 驱动）
    rootG.userData.bodyPivot = bodyPivot;
    rootG.userData.torsoGroup = torsoGroup;
    rootG.userData.headGroup = headGroup;
    rootG.userData.leftArm = leftArm;
    rootG.userData.rightArm = rightArm;
    rootG.userData.leftLeg = leftLeg;
    rootG.userData.rightLeg = rightLeg;
    rootG.userData.heldSwordAnchor = heldSwordAnchor;
    rootG.userData.rideSwordAnchor = rideSwordAnchor;
    rootG.userData.yujianCommandSword = rideSwordAnchor;
    rootG.userData.swordMount = heldSwordAnchor;
    rootG.userData.cloakGroup = cloakGroup;
    rootG.userData.ribbonL = ribbonL;
    rootG.userData.ribbonR = ribbonR;
    rootG.userData.piboGroup = piboGroup;
    rootG.userData.piboArch = piboArch;
    rootG.userData.piboTailL = piboTailL;
    rootG.userData.piboTailR = piboTailR;
    rootG.userData.sheathGroup = sheathGroup;
    rootG.userData.castRing = castRing;
    rootG.userData.castRingMat = castRingMat;
    rootG.userData.castOuterMat = castOuterMat;
    rootG.userData.castOuterRing = castOuterRing;
    rootG.userData.coatSkirtGroup = coatSkirtGroup;
    rootG.userData.fingerSpark = fingerSpark;
    rootG.userData.swordSealRight = swordSealRight;
    rootG.userData.handSword = handSword;
    rootG.userData.rideSword = rideSword;
    rootG.userData.rideSlipstream = rideSlipstream;
    rootG.userData.slipCoreMat = slipCoreMat;
    rootG.userData.slipHaloMat = slipHaloMat;
    // 向后兼容旧字段名
    rootG.userData.armPivot = rightArm;
    rootG.userData.leftArmPivot = leftArm;
    rootG.userData.capeGroup = cloakGroup;
    rootG.userData.isYujian = isYujian;
    rootG.userData.swordShape = swordShape;
    rootG.userData.realmStage = rStage;
    rootG.userData.isLite = isLite;

    if (o.peerLod) rootG.userData._peerLod = true;
    if (skin) root.HeroWardrobe.dress(rootG, skin, G, makeInkMat);
    // 初始归位至标准待机姿态
    animate3DSwordsman(rootG, { mode: 'idle', time: 0, isYujian });
    return rootG;
  }

  /* 极速轻量化同屏仙友剑修构造器（~11 共享几何体网格 + 零新着色器编译，同屏 4+ 道友稳锁 60fps） */
  const _peerMatCache = Object.create(null);
  function getPeerBasicMat(hex, opacity = 1.0, doubleSide = false) {
    const k = `${hex}|${opacity}|${doubleSide ? 1 : 0}`;
    if (_peerMatCache[k]) return _peerMatCache[k];
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex),
      transparent: opacity < 0.99,
      opacity,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: opacity >= 0.95,
    });
    m.userData = { shared: true, _sharedMat: true };
    _peerMatCache[k] = m;
    return m;
  }

  function build3DPeerSwordsman(pal = {}, realmStage = 0, opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const isYujian = Boolean(o.isYujian);
    const rStage = Math.max(0, Math.min(6, Number(realmStage) || 0));
    const accentHex = (pal && (pal.edge || pal.vfx)) || '#2f6b5c';
    const G = getSwordsmanSharedGeos();

    const rootG = new THREE.Group();
    const bodyPivot = new THREE.Group();
    rootG.add(bodyPivot);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 1.00;
    bodyPivot.add(torsoGroup);

    const robeMat = getPeerBasicMat('#ede7d9', 1.0, true);
    const hemMat = getPeerBasicMat('#3f4f4c', 1.0, true);
    const cloakMat = getPeerBasicMat('#252d2c', 0.96, true);
    const accentMat = getPeerBasicMat(accentHex, 1.0, true);
    const piboMat = getPeerBasicMat('#f2efe6', 0.78, true);
    const hairMat = getPeerBasicMat('#1a1c1e', 1.0, true);
    const hatMat = getPeerBasicMat('#9f927a', 1.0, true);
    const bladeMat = getPeerBasicMat('#e6eeea', 1.0, true);
    const auraMat = getPeerBasicMat(accentHex, 0.28, true);

    const torso = new THREE.Mesh(G.torsoGeo, robeMat);
    torso.position.y = 0.28;
    torsoGroup.add(torso);

    const mantle = new THREE.Mesh(G.mantleLowerGeo, hemMat);
    mantle.position.y = 0.56;
    torsoGroup.add(mantle);

    const belt = new THREE.Mesh(G.beltGeo, accentMat);
    belt.position.y = -0.02;
    torsoGroup.add(belt);

    const skirt = new THREE.Mesh(G.skirtFront, robeMat);
    skirt.position.set(0, -0.08, 0.08);
    torsoGroup.add(skirt);

    const skirtL = new THREE.Mesh(G.skirtSideL, hemMat);
    skirtL.position.set(-0.08, -0.06, -0.02);
    torsoGroup.add(skirtL);

    const skirtR = new THREE.Mesh(G.skirtSideR, hemMat);
    skirtR.position.set(0.08, -0.06, -0.02);
    torsoGroup.add(skirtR);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.78, 0);
    torsoGroup.add(headGroup);
    headGroup.add(new THREE.Mesh(G.headGeo, getPeerBasicMat('#eadbc9')));
    if (rStage <= 1) {
      const hat = new THREE.Mesh(G.hatGeo, hatMat);
      hat.position.y = 0.14;
      headGroup.add(hat);
    } else {
      const hair = new THREE.Mesh(G.hairCapGeo, hairMat);
      hair.position.y = 0.04;
      headGroup.add(hair);
      const crown = new THREE.Mesh(G.lotusCrownBaseGeo, getPeerBasicMat('#dfd7c2'));
      crown.position.y = 0.19;
      headGroup.add(crown);
    }

    const cloakGroup = new THREE.Group();
    cloakGroup.position.set(0, 0.56, -0.14);
    torsoGroup.add(cloakGroup);
    const cloakMesh = new THREE.Mesh(G.cloakMainGeo, cloakMat);
    cloakGroup.add(cloakMesh);

    const piboGroup = new THREE.Group();
    piboGroup.position.set(0, 0.54, -0.02);
    torsoGroup.add(piboGroup);
    piboGroup.add(new THREE.Mesh(G.piboArchGeo, piboMat));

    const ribbonL = new THREE.Group();
    ribbonL.position.set(-0.26, 0.35, -0.12);
    torsoGroup.add(ribbonL);
    const ribbonR = new THREE.Group();
    ribbonR.position.set(0.26, 0.35, -0.12);
    torsoGroup.add(ribbonR);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.26, 0.52, 0.02);
    torsoGroup.add(leftArm);
    const laMesh = new THREE.Mesh(G.bellSleeveGeo, robeMat);
    laMesh.position.y = -0.22;
    leftArm.add(laMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.26, 0.52, 0.02);
    torsoGroup.add(rightArm);
    const raMesh = new THREE.Mesh(G.bellSleeveGeo, robeMat);
    raMesh.position.y = -0.22;
    rightArm.add(raMesh);

    const heldSwordAnchor = new THREE.Group();
    heldSwordAnchor.position.set(0.04, -0.44, 0.12);
    rightArm.add(heldSwordAnchor);
    const hBlade = new THREE.Mesh(G.sheathBodyGeo, bladeMat);
    hBlade.scale.set(1.15, 1.15, 0.65);
    hBlade.position.set(0, 0.52, 0);
    heldSwordAnchor.add(hBlade);
    heldSwordAnchor.visible = !isYujian;

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.10, 0.88, 0);
    bodyPivot.add(leftLeg);
    const llMesh = new THREE.Mesh(G.bootShaftGeo, hairMat);
    llMesh.position.y = -0.56;
    leftLeg.add(llMesh);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.10, 0.88, 0);
    bodyPivot.add(rightLeg);
    const rlMesh = new THREE.Mesh(G.bootShaftGeo, hairMat);
    rlMesh.position.y = -0.56;
    rightLeg.add(rlMesh);

    const rideSwordAnchor = new THREE.Group();
    rideSwordAnchor.position.set(0, 0.06, 0.15);
    bodyPivot.add(rideSwordAnchor);
    const rBlade = new THREE.Mesh(G.sheathBodyGeo, bladeMat);
    rBlade.scale.set(2.2, 1.55, 0.45);
    rBlade.rotation.x = Math.PI * 0.5;
    rideSwordAnchor.add(rBlade);
    const peerSlipMat = getSlipstreamMat(accentHex, true);
    const rideSlipstream = new THREE.Group();
    rideSlipstream.position.set(0, -0.04, -0.14);
    const rSlip = new THREE.Mesh(G.slipRibbonGeo, peerSlipMat);
    rSlip.position.set(0, 0, 0.12);
    rideSlipstream.add(rSlip);
    rideSwordAnchor.add(rideSlipstream);
    const rGuard = new THREE.Mesh(G.beltClaspGeo, accentMat);
    rGuard.scale.set(2.2, 0.5, 1.4);
    rGuard.position.set(0, 0.02, -0.65);
    rideSwordAnchor.add(rGuard);
    rideSwordAnchor.visible = isYujian;

    rootG.userData = {
      bodyPivot, torsoGroup, headGroup, leftArm, rightArm, leftLeg, rightLeg,
      heldSwordAnchor, swordMount: heldSwordAnchor, rideSwordAnchor, yujianCommandSword: rideSwordAnchor,
      rideSlipstream,
      cloakGroup, capeGroup: cloakGroup, ribbonL, ribbonR, piboGroup,
      armPivot: rightArm, leftArmPivot: leftArm, isYujian, realmStage: rStage, isLite: true,
    };
    return rootG;
  }

  /* 共享全关节仙侠剑修动作状态机（Mobile 3D 与 PC 等距大世界通用，零每帧内存分配）：
     state = {
       mode: 'idle'|'walk'|'dash'|'slash1'|'slash2'|'slash3'|'cast'|'yujian_ride',
       time: 0, speed: 0, slashProgress: 0, slashCombo: 0,
       castProgress: 0, dashProgress: 0, isYujian: false
     } */
  function animate3DSwordsman(rig, state = {}) {
    if (!rig || !rig.userData) return;
    const ud = rig.userData;
    const bodyPivot = ud.bodyPivot;
    const torsoGroup = ud.torsoGroup;
    const headGroup = ud.headGroup;
    const leftArm = ud.leftArm;
    const rightArm = ud.rightArm;
    const leftLeg = ud.leftLeg;
    const rightLeg = ud.rightLeg;
    const heldSwordAnchor = ud.heldSwordAnchor;
    const rideSwordAnchor = ud.rideSwordAnchor;
    const cloakGroup = ud.cloakGroup;
    const ribbonL = ud.ribbonL;
    const ribbonR = ud.ribbonR;
    const piboGroup = ud.piboGroup;
    const piboArch = ud.piboArch;
    const piboTailL = ud.piboTailL;
    const piboTailR = ud.piboTailR;
    const castRing = ud.castRing;

    const isYujian = state.isYujian !== undefined ? Boolean(state.isYujian) : Boolean(ud.isYujian);
    ud.isYujian = isYujian;

    let mode = state.mode || 'idle';
    if (mode === 'slash') {
      const c = ((Number(state.slashCombo) || 0) % 3 + 3) % 3;
      mode = c === 0 ? 'slash1' : c === 1 ? 'slash2' : 'slash3';
    }
    if (mode === 'walk' && isYujian) mode = 'yujian_ride';

    const showRideSword = isYujian || mode === 'yujian_mount' || mode === 'yujian_dismount';
    if (heldSwordAnchor) heldSwordAnchor.visible = !showRideSword;
    if (rideSwordAnchor) rideSwordAnchor.visible = showRideSword;
    if (ud.swordSealRight) ud.swordSealRight.visible = showRideSword;

    const t = Number(state.time) || 0;
    const spd = Math.max(0, Math.min(2.2, Number(state.speed) || 0));
    const sp = Math.max(0, Math.min(1, Number(state.slashProgress) || 0));
    const cp = Math.max(0, Math.min(1, Number(state.castProgress) || 0));
    const dp = Math.max(0, Math.min(1, Number(state.dashProgress) || 0));
    const mp = Math.max(0, Math.min(1, Number(state.mountProgress) || 0));
    const dmp = Math.max(0, Math.min(1, Number(state.dismountProgress) || 0));

    const breath = Math.sin(t * 2.2);
    const hoverY = isYujian ? (0.46 + Math.sin(t * 2.6) * 0.07) : 0;

    // 默认归位（杜绝状态切换残影漂移）
    if (bodyPivot) {
      bodyPivot.position.set(0, hoverY, 0);
      bodyPivot.rotation.set(0, 0, 0);
    }
    if (torsoGroup) {
      torsoGroup.position.set(0, 1.00, 0);
      torsoGroup.rotation.set(0, 0, 0);
    }
    if (piboGroup) {
      piboGroup.position.set(0, 0.72, -0.02);
      piboGroup.rotation.set(0, 0, 0);
    }
    if (piboArch) {
      piboArch.position.set(0, 0, 0);
      piboArch.scale.set(1, 1, 1);
    }
    if (piboTailL) piboTailL.rotation.set(0, 0, 0);
    if (piboTailR) piboTailR.rotation.set(0, 0, 0);
    if (headGroup) headGroup.rotation.set(0, 0, 0);
    if (heldSwordAnchor) heldSwordAnchor.rotation.set(0, 0, 0);
    if (rideSwordAnchor) {
      rideSwordAnchor.position.set(0, -0.02, 0.08);
      rideSwordAnchor.rotation.set(0, 0, 0);
      const swScale = showRideSword ? 1.16 : 1.0;
      rideSwordAnchor.scale.set(swScale, swScale, swScale);
    }
    if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1, 1, 1);

    let bladeFlare = 0;
    let auraPulse = isYujian ? 0.32 : 0;
    let slipLen = isYujian ? 0.88 : 0.6;
    let slipAlpha = isYujian ? 0.24 : 0;

    if (mode === 'walk') {
      // 持剑步履：利落交替迈步 + 对称摆臂 + 轻微上下颠簸 + 披风后扬
      const phase = t * 11.0;
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const strideAmp = (ud.anatomy ? .45 : .58) * Math.max(0.55, Math.min(1.18, spd || 0.92));

      if (bodyPivot) {
        const stepHeight = ud.anatomy ? .895 * (Math.cos(s * strideAmp) - 1) : Math.abs(s) * .075;
        bodyPivot.position.set(0, stepHeight, 0);
        bodyPivot.rotation.set(0, s * 0.045, -s * 0.028);
      }
      if (leftLeg) leftLeg.rotation.set(-s * strideAmp, 0, -0.03);
      if (rightLeg) rightLeg.rotation.set(s * strideAmp, 0, 0.03);
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00 + Math.abs(c) * 0.015, 0);
        torsoGroup.rotation.set(0.16 + Math.abs(c) * 0.03, -s * 0.14, s * 0.03);
      }
      if (headGroup) headGroup.rotation.set(-0.10, s * 0.09, 0);
      if (leftArm) leftArm.rotation.set(s * strideAmp * 0.80 - 0.08, 0.10, 0.20);
      if (rightArm) rightArm.rotation.set(-s * strideAmp * 0.48 - 0.16, 0.12, -0.30);

      const wind = 0.34 + Math.min(0.36, spd * 0.24);
      if (cloakGroup) cloakGroup.rotation.set(wind + Math.sin(phase) * 0.08, 0, Math.cos(phase * 0.5) * 0.05);
      if (ribbonL) ribbonL.rotation.set(wind * 1.42 + Math.sin(t * 8.2) * 0.14, 0, 0.26 + Math.cos(t * 7.2) * 0.10);
      if (ribbonR) ribbonR.rotation.set(wind * 1.42 + Math.cos(t * 8.4) * 0.14, 0, -0.26 - Math.sin(t * 7.0) * 0.10);
      if (piboGroup) piboGroup.rotation.set(wind * 0.55 + Math.sin(t * 4.5) * 0.05, 0, -s * 0.06);
      if (piboTailL) piboTailL.rotation.set(wind * 1.25 + Math.sin(t * 7.4) * 0.14, 0, 0.18 + Math.cos(t * 6.0) * 0.08);
      if (piboTailR) piboTailR.rotation.set(wind * 1.25 + Math.cos(t * 7.6) * 0.14, 0, -0.18 - Math.sin(t * 6.2) * 0.08);
      if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.04, 1.0, 1.10);
    } else if (mode === 'yujian_mount') {
      // sw226: 踏剑凌空（上飞剑专属起跃动作）：召剑自侧畔横掠脚底 -> 轻功腾跃 -> 稳踏剑脊升空
      const easeOut = 1 - Math.pow(1 - mp, 3);
      const swPhase = Math.min(1, mp / 0.58);
      const swEase = 1 - Math.pow(1 - swPhase, 3);
      const vault = Math.sin(Math.min(1, Math.max(0, (mp - 0.10) / 0.76)) * Math.PI);
      const crouch = mp < 0.22 ? Math.sin((mp / 0.22) * Math.PI) * 0.14 : 0;
      const settle = mp > 0.78 ? -Math.sin(((mp - 0.78) / 0.22) * Math.PI) * 0.07 : 0;
      const deckY = ud.anatomy ? (0.024 - ud.anatomy.deck) : -0.02;

      if (bodyPivot) {
        bodyPivot.position.set(0, 0.48 * easeOut + vault * 0.66 - crouch + settle, vault * 0.12);
        bodyPivot.rotation.set(0.14 * vault - 0.05 * crouch, (1 - swEase) * 0.22, -0.08 * vault);
      }
      if (rideSwordAnchor) {
        rideSwordAnchor.position.set(
          (1 - swEase) * 1.18,
          deckY - (1 - swEase) * 0.22 - settle * 0.5,
          0.08 - (1 - swEase) * 0.52
        );
        rideSwordAnchor.rotation.set(
          0.12 * (1 - swEase) + 0.06 * easeOut,
          -(1 - swEase) * 1.48,
          (1 - swEase) * 0.42
        );
        const scS = 0.45 + 0.71 * swEase;
        rideSwordAnchor.scale.set(scS, scS, scS);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 0.99 - crouch * 0.35, 0);
        torsoGroup.rotation.set(0.24 * vault + 0.16 * easeOut, -0.18 * easeOut + 0.24 * (1 - swEase), 0);
      }
      if (headGroup) headGroup.rotation.set(-0.18 * vault - 0.10 * easeOut, 0.16 * easeOut, 0);
      if (leftLeg) leftLeg.rotation.set(-0.46 * vault - 0.20 * easeOut, 0.18 * easeOut, -0.10);
      if (rightLeg) rightLeg.rotation.set(0.54 * vault + 0.20 * easeOut, -0.18 * easeOut, 0.10);
      if (leftArm) leftArm.rotation.set(0.64 * easeOut + 0.35 * vault, -0.36, 0.34 + 0.18 * vault);
      if (rightArm) rightArm.rotation.set(-1.38 * vault - 0.96 * easeOut, -0.26 * swEase + 0.35 * (1 - swEase), -0.22);
      if (cloakGroup) cloakGroup.rotation.set(0.78 * vault + 0.52 * easeOut + Math.sin(t * 12.0) * 0.08, 0, 0);
      if (ribbonL) ribbonL.rotation.set(1.05 * vault + 0.72 * easeOut, 0, 0.44 * vault + 0.26);
      if (ribbonR) ribbonR.rotation.set(1.05 * vault + 0.72 * easeOut, 0, -0.44 * vault - 0.26);
      if (piboGroup) piboGroup.rotation.set(0.46 * vault + 0.28 * easeOut, 0, 0);
      if (piboArch) piboArch.position.y = 0.08 * vault + 0.04 * easeOut;
      if (piboTailL) piboTailL.rotation.set(0.95 * vault + 0.65 * easeOut, 0, 0.38 * vault + 0.22);
      if (piboTailR) piboTailR.rotation.set(0.95 * vault + 0.65 * easeOut, 0, -0.38 * vault - 0.22);
      if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.0 + 0.14 * vault, 1.0, 1.0 + 0.18 * vault);
      bladeFlare = Math.max(0.25, 0.95 * Math.sin(mp * Math.PI));
      auraPulse = 1.15 * Math.sin(mp * Math.PI) + 0.45 * easeOut;
      slipLen = 1.10 + 0.55 * easeOut;
      slipAlpha = 0.68 * easeOut;
    } else if (mode === 'yujian_dismount') {
      // sw226: 收剑落地（从容御风降落，飞剑侧滑收归）
      const easeIn = 1 - Math.pow(1 - dmp, 2);
      const rem = 1 - easeIn;
      const stepArc = Math.sin(dmp * Math.PI) * 0.16;
      const deckY = ud.anatomy ? (0.024 - ud.anatomy.deck) : -0.02;

      if (bodyPivot) {
        bodyPivot.position.set(0, 0.46 * rem + stepArc, 0);
        bodyPivot.rotation.set(0.06 * rem, 0, 0);
      }
      if (rideSwordAnchor) {
        rideSwordAnchor.position.set(easeIn * 0.92, deckY + easeIn * 0.12, 0.08 - easeIn * 0.36);
        rideSwordAnchor.rotation.set(0.06 * rem, -easeIn * 1.15, easeIn * 0.25);
        const scS = Math.max(0.18, 1.0 - easeIn * 0.82);
        rideSwordAnchor.scale.set(scS, scS, scS);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00 - stepArc * 0.15, 0);
        torsoGroup.rotation.set(0.10 * rem + 0.03, -0.10 * rem, 0);
      }
      if (headGroup) headGroup.rotation.set(-0.06 * rem, 0.08 * rem, 0);
      if (leftLeg) leftLeg.rotation.set(-0.18 * rem - 0.08 * easeIn, 0.12 * rem, -0.06);
      if (rightLeg) rightLeg.rotation.set(0.18 * rem + 0.08 * easeIn, -0.12 * rem, 0.06);
      if (leftArm) leftArm.rotation.set(0.56 * rem - 0.36 * easeIn, -0.22 * rem + 0.18 * easeIn, 0.24);
      if (rightArm) rightArm.rotation.set(-0.78 * rem - 0.28 * easeIn, -0.16 * rem + 0.10 * easeIn, -0.20);
      if (cloakGroup) cloakGroup.rotation.set(0.32 * rem + 0.10, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.48 * rem + 0.16, 0, 0.22);
      if (ribbonR) ribbonR.rotation.set(0.48 * rem + 0.16, 0, -0.22);
      if (piboGroup) piboGroup.rotation.set(0.20 * rem + 0.06, 0, 0);
      if (piboTailL) piboTailL.rotation.set(0.42 * rem + 0.14, 0, 0.18);
      if (piboTailR) piboTailR.rotation.set(0.42 * rem + 0.14, 0, -0.18);
      auraPulse = 0.45 * rem;
      slipLen = 0.95 * rem + 0.35;
      slipAlpha = 0.36 * rem;
    } else if (mode === 'yujian_ride') {
      // 御剑凌空：脚踏飞剑踏浪姿势，微倾入风、左手负背、右手剑指前引、丝带猎猎
      const fInt = Math.max(0.65, Math.min(1.25, spd || 1.0));
      if (bodyPivot) {
        bodyPivot.position.set(0, 0.50 + Math.sin(t * 3.4) * 0.06, 0);
        bodyPivot.rotation.set(0.08 * fInt, 0, Math.sin(t * 2.2) * 0.04);
      }
      if (rideSwordAnchor) {
        rideSwordAnchor.position.set(0, -0.02, 0.10);
        rideSwordAnchor.rotation.set(0.07 * fInt, 0, Math.sin(t * 2.4) * 0.04);
      }
      if (leftLeg) leftLeg.rotation.set(-0.22, 0.20, -0.10);
      if (rightLeg) rightLeg.rotation.set(0.22, -0.20, 0.10);
      if (torsoGroup) {
        torsoGroup.position.set(0, 0.99, 0);
        torsoGroup.rotation.set(0.20 * fInt, -0.18, 0);
      }
      if (headGroup) headGroup.rotation.set(-0.15 * fInt, 0.18, 0);
      if (leftArm) leftArm.rotation.set(0.66, -0.40, 0.26);
      if (rightArm) rightArm.rotation.set(-1.10, -0.18, -0.14 + Math.sin(t * 3.0) * 0.04);
      if (cloakGroup) cloakGroup.rotation.set(0.62 + Math.sin(t * 9.5) * 0.09, 0, Math.cos(t * 7.0) * 0.06);
      if (ribbonL) ribbonL.rotation.set(0.92 + Math.sin(t * 11.0) * 0.16, 0, 0.30 + Math.cos(t * 9.2) * 0.10);
      if (ribbonR) ribbonR.rotation.set(0.92 + Math.cos(t * 11.2) * 0.16, 0, -0.30 - Math.sin(t * 9.0) * 0.10);
      if (piboGroup) piboGroup.rotation.set(0.36 * fInt + Math.sin(t * 6.0) * 0.06, 0, Math.sin(t * 3.2) * 0.05);
      if (piboArch) piboArch.position.y = 0.05 + Math.sin(t * 3.8) * 0.025;
      if (piboTailL) piboTailL.rotation.set(0.84 + Math.sin(t * 9.8) * 0.16, 0, 0.26 + Math.cos(t * 8.2) * 0.09);
      if (piboTailR) piboTailR.rotation.set(0.84 + Math.cos(t * 10.0) * 0.16, 0, -0.26 - Math.sin(t * 8.0) * 0.09);
      if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.06, 1.0, 1.14);
      auraPulse = 0.72 + Math.sin(t * 5.0) * 0.18;
      slipLen = 1.28 + fInt * 0.36;
      slipAlpha = 0.56;
    } else if (mode === 'dash') {
      // 疾风突进：低伏前扑（torso.x = 0.42）、双臂与披风大幅后掠
      const dAmp = dp > 0.001 ? Math.max(0.45, Math.sin(dp * Math.PI)) : 1.0;
      if (bodyPivot) {
        bodyPivot.position.set(0, isYujian ? 0.44 : 0.08 * dAmp, 0.18 * dAmp);
        bodyPivot.rotation.set(0, 0, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 0.96, 0);
        torsoGroup.rotation.set(0.42 * dAmp, 0, 0);
      }
      if (headGroup) headGroup.rotation.set(-0.30 * dAmp, 0, 0);
      if (leftLeg) leftLeg.rotation.set(-0.54 * dAmp, 0, -0.05);
      if (rightLeg) rightLeg.rotation.set(0.64 * dAmp, 0, 0.05);
      if (leftArm) leftArm.rotation.set(0.88 * dAmp, -0.18, 0.34);
      if (rightArm) rightArm.rotation.set(isYujian ? -0.95 * dAmp : 0.82 * dAmp, 0.12, -0.38);
      if (rideSwordAnchor && isYujian) {
        rideSwordAnchor.rotation.set(0.14 * dAmp, 0, 0);
      }
      if (cloakGroup) cloakGroup.rotation.set(0.86 * dAmp + Math.sin(t * 16.0) * 0.12, 0, 0);
      if (ribbonL) ribbonL.rotation.set(1.12 * dAmp + Math.sin(t * 18.0) * 0.18, 0, 0.36);
      if (ribbonR) ribbonR.rotation.set(1.12 * dAmp + Math.cos(t * 18.0) * 0.18, 0, -0.36);
      if (piboGroup) piboGroup.rotation.set(0.58 * dAmp, 0, 0);
      if (piboTailL) piboTailL.rotation.set(1.04 * dAmp + Math.sin(t * 15.0) * 0.16, 0, 0.34);
      if (piboTailR) piboTailR.rotation.set(1.04 * dAmp + Math.cos(t * 15.0) * 0.16, 0, -0.34);
      if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.10, 1.0, 1.18);
      auraPulse = 0.95;
      slipLen = 1.68;
      slipAlpha = 0.72;
    } else if (mode === 'slash1' || mode === 'slash2' || mode === 'slash3') {
      const env = Math.sin(sp * Math.PI);
      bladeFlare = env;
      auraPulse = Math.max(auraPulse, 0.95 * env);

      if (!isYujian) {
        // 持剑境 3 段实打实近身剑招
        if (mode === 'slash1') {
          // 第一式：横扫阔斩（右向蓄力 -> 凌厉横掠左前）
          const sweep = sp < 0.24 ? -0.88 * (sp / 0.24) : -0.88 + 2.38 * Math.min(1, (sp - 0.24) / 0.50);
          if (bodyPivot) {
            bodyPivot.position.set(0, env * 0.07, env * 0.34);
            bodyPivot.rotation.set(0.08 * env, sweep * 0.42 * env, 0);
          }
          if (torsoGroup) torsoGroup.rotation.set(0.16 * env, sweep * 0.65 * env, -0.08 * env);
          if (headGroup) headGroup.rotation.set(-0.08 * env, -sweep * 0.38 * env, 0);
          if (leftLeg) leftLeg.rotation.set(-0.38 * env, 0, -0.07);
          if (rightLeg) rightLeg.rotation.set(0.32 * env, 0, 0.07);
          if (rightArm) rightArm.rotation.set(-1.34 * env - 0.18, sweep * 0.92, -0.78 * env);
          if (heldSwordAnchor) heldSwordAnchor.rotation.set(0.28 * env, 0, -0.34 * env);
          if (leftArm) leftArm.rotation.set(0.24 * env, -sweep * 0.42, 0.40 * env);
          if (cloakGroup) cloakGroup.rotation.set(0.48 * env, 0, -0.24 * env);
        } else if (mode === 'slash2') {
          // 第二式：反手斜撩上挑（蓄势下沉 -> 破空上挑斜斩）
          const rise = sp < 0.34 ? Math.sin((sp / 0.34) * Math.PI * 0.5) : Math.cos(((sp - 0.34) / 0.66) * Math.PI * 0.5);
          const sweepUp = sp < 0.34 ? -0.45 * rise : (-0.45 + 2.15 * Math.min(1, (sp - 0.34) / 0.46));
          if (bodyPivot) {
            bodyPivot.position.set(0, Math.max(0, env) * 0.24, env * 0.28);
            bodyPivot.rotation.set(0, (-0.36 + sp * 0.78) * env, 0);
          }
          if (torsoGroup) torsoGroup.rotation.set(sp < 0.34 ? 0.20 * rise : -0.16 * env, (sp - 0.45) * 0.95 * env, 0.10 * env);
          if (headGroup) headGroup.rotation.set(-0.06, -(sp - 0.45) * 0.42 * env, 0);
          if (leftLeg) leftLeg.rotation.set(0.24 * env, 0, -0.07);
          if (rightLeg) rightLeg.rotation.set(-0.38 * env, 0, 0.07);
          if (rightArm) rightArm.rotation.set(-0.42 - sweepUp * 1.05, (-0.45 + sp * 1.10) * env, -0.34 - 0.32 * env);
          if (heldSwordAnchor) heldSwordAnchor.rotation.set(0.32 * env, 0, 0.24 * env);
          if (leftArm) leftArm.rotation.set(-0.48 * env, 0.46 * env, 0.44 * env);
          if (cloakGroup) cloakGroup.rotation.set(0.56 * env, 0, 0.18 * env);
        } else {
          // 第三式：重剑劈岳（双手蓄势举剑过顶 -> 沉腰斜劈斩落，稳立面敌不转陀螺）
          const windup = sp < 0.30 ? (sp / 0.30) : 1.0;
          const cleaveT = sp < 0.30 ? 0 : Math.min(1, (sp - 0.30) / 0.44);
          const cleaveEase = cleaveT * cleaveT * (3 - 2 * cleaveT);
          const bodyYaw = (-0.45 + cleaveEase * 0.97) * env;
          if (bodyPivot) {
            bodyPivot.position.set(0, (0.14 * windup - 0.08 * cleaveEase) * env, (0.08 + 0.32 * cleaveEase) * env);
            bodyPivot.rotation.set((-0.10 * windup + 0.28 * cleaveEase) * env, bodyYaw, 0);
          }
          if (torsoGroup) {
            torsoGroup.rotation.set((-0.18 * windup + 0.42 * cleaveEase) * env, (-0.36 + 0.84 * cleaveEase) * env, (-0.10 + 0.22 * cleaveEase) * env);
          }
          if (headGroup) headGroup.rotation.set((-0.06 + 0.10 * cleaveEase) * env, -bodyYaw * 0.48, 0);
          if (leftLeg) leftLeg.rotation.set((-0.24 - 0.22 * cleaveEase) * env, 0, -0.10);
          if (rightLeg) rightLeg.rotation.set((0.18 + 0.24 * cleaveEase) * env, 0, 0.10);
          const armRaise = -2.45 * windup + 2.75 * cleaveEase;
          if (rightArm) rightArm.rotation.set(armRaise * env - 0.20 * env, (-0.42 + 1.02 * cleaveEase) * env, (-0.28 - 0.42 * cleaveEase) * env);
          if (heldSwordAnchor) heldSwordAnchor.rotation.set((0.15 + 0.45 * cleaveEase) * env, 0, (-0.18 + 0.38 * cleaveEase) * env);
          if (leftArm) leftArm.rotation.set((armRaise * 0.88 - 0.12) * env, (0.52 - 0.26 * cleaveEase) * env, (0.36 - 0.18 * cleaveEase) * env);
          if (cloakGroup) cloakGroup.rotation.set((0.36 + 0.32 * cleaveEase) * env, 0, (-0.14 + 0.28 * cleaveEase) * env);
        }
        if (ribbonL) ribbonL.rotation.set(0.55 * env + 0.16, 0, 0.45 * env + 0.18);
        if (ribbonR) ribbonR.rotation.set(0.55 * env + 0.16, 0, -0.45 * env - 0.18);
        if (piboGroup) piboGroup.rotation.set(0.28 * env + 0.06, -0.22 * env, -0.16 * env);
        if (piboTailL) piboTailL.rotation.set(0.52 * env + 0.12, 0, 0.40 * env + 0.14);
        if (piboTailR) piboTailR.rotation.set(0.52 * env + 0.12, 0, -0.40 * env - 0.14);
        if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.0 + env * 0.16, 1.0, 1.0 + env * 0.18);
      } else {
        // 御剑境 3 式：身姿从容悬空，右手剑诀凌空挥引，足下唯一本命灵剑疾掠弧斩后平滑归足
        const yujianYaw = mode === 'slash3'
          ? ((-0.45 + sp * 0.97) * env)
          : ((0.42 - sp * 0.88) * env);
        if (bodyPivot) {
          bodyPivot.position.set(0, 0.45 + env * 0.16, env * 0.12);
          bodyPivot.rotation.set(0.06 * env, yujianYaw, 0);
        }
        if (torsoGroup) torsoGroup.rotation.set(0.12 * env, (0.40 - sp * 0.86) * env, 0);
        if (headGroup) headGroup.rotation.set(-0.06 * env, -(0.28 - sp * 0.58) * env, 0);
        if (leftLeg) leftLeg.rotation.set(-0.18, 0.14, -0.08);
        if (rightLeg) rightLeg.rotation.set(0.18, -0.14, 0.08);
        if (leftArm) leftArm.rotation.set(0.52 - 0.34 * env, -0.32, 0.28);

        if (mode === 'slash1') {
          if (rightArm) rightArm.rotation.set(-1.32 * env - 0.24, (0.92 - sp * 1.88) * env, -0.44 * env);
          if (rideSwordAnchor) {
            rideSwordAnchor.position.set(
              Math.sin((sp - 0.5) * Math.PI) * 1.22 * env,
              -0.02 + env * 0.94,
              0.08 + env * 1.54
            );
            rideSwordAnchor.rotation.set(0.18 * env, (0.85 - sp * 1.82) * env, -0.52 * env);
          }
        } else if (mode === 'slash2') {
          if (rightArm) rightArm.rotation.set(-0.68 - sp * 1.22 * env, (-0.52 + sp * 1.12) * env, -0.32 * env);
          if (rideSwordAnchor) {
            rideSwordAnchor.position.set(
              -Math.sin((sp - 0.5) * Math.PI) * 0.96 * env,
              -0.02 + env * (0.58 + sp * 0.92),
              0.08 + env * 1.48
            );
            rideSwordAnchor.rotation.set(-0.42 * env, (-0.65 + sp * 1.42) * env, 0.44 * env);
          }
        } else {
          // 第三式御剑劈斩：剑修沉身定立，灵剑自头顶凌空斜劈前方
          const cleaveT = sp < 0.28 ? 0 : Math.min(1, (sp - 0.28) / 0.46);
          const cleaveEase = cleaveT * cleaveT * (3 - 2 * cleaveT);
          if (rightArm) rightArm.rotation.set((-2.15 + cleaveEase * 2.10) * env - 0.16, (-0.42 + cleaveEase * 0.96) * env, -0.48 * env);
          if (rideSwordAnchor) {
            rideSwordAnchor.position.set(
              (-0.55 + cleaveEase * 1.15) * env,
              -0.02 + env * (1.58 - cleaveEase * 1.05),
              0.08 + env * (0.62 + cleaveEase * 1.18)
            );
            rideSwordAnchor.rotation.set((-0.78 + cleaveEase * 1.42) * env, (-0.45 + cleaveEase * 0.95) * env, (-0.28 + cleaveEase * 0.62) * env);
          }
        }
        if (cloakGroup) cloakGroup.rotation.set(0.46 * env + 0.12, 0, -0.22 * env);
        if (ribbonL) ribbonL.rotation.set(0.68 * env + 0.18, 0, 0.46 * env + 0.18);
        if (ribbonR) ribbonR.rotation.set(0.68 * env + 0.18, 0, -0.46 * env - 0.18);
        if (piboGroup) piboGroup.rotation.set(0.32 * env + 0.10, -0.18 * env, -0.14 * env);
        if (piboArch) piboArch.position.y = 0.06 * env;
        if (piboTailL) piboTailL.rotation.set(0.64 * env + 0.16, 0, 0.42 * env + 0.14);
        if (piboTailR) piboTailR.rotation.set(0.64 * env + 0.16, 0, -0.42 * env - 0.14);
        if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.0 + env * 0.14, 1.0, 1.0 + env * 0.16);
        slipLen = 1.35;
        slipAlpha = 0.56;
      }
    } else if (mode === 'cast') {
      // 掐诀引剑施法：微浮升空、双臂高举结剑诀、衣袂丝带向上鼓荡、脚下墨纹法阵绽放
      const cEnv = cp > 0.001 ? Math.sin(cp * Math.PI) : 1.0;
      const lift = (isYujian ? 0.28 : 0.34) * cEnv + Math.sin(t * 5.2) * 0.04 * cEnv;
      if (bodyPivot) {
        bodyPivot.position.set(0, hoverY + lift, 0);
        bodyPivot.rotation.set(-0.07 * cEnv, Math.sin(t * 2.6) * 0.08 * cEnv, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00, 0);
        torsoGroup.rotation.set(-0.14 * cEnv, 0, 0);
      }
      if (headGroup) headGroup.rotation.set(-0.18 * cEnv, 0, 0);
      if (leftLeg) leftLeg.rotation.set(0.14 * cEnv, 0, -0.08);
      if (rightLeg) rightLeg.rotation.set(0.24 * cEnv, 0, 0.08);
      if (leftArm) leftArm.rotation.set(-2.22 * cEnv, 0.24 * cEnv, 0.46 * cEnv);
      if (rightArm) rightArm.rotation.set(-2.34 * cEnv, -0.20 * cEnv, -0.40 * cEnv);
      if (heldSwordAnchor && !isYujian) heldSwordAnchor.rotation.set(-0.82 * cEnv, 0, 0);
      if (rideSwordAnchor && isYujian) {
        rideSwordAnchor.position.set(
          Math.sin(t * 5.0) * 0.44 * cEnv,
          0.14 * cEnv,
          0.12 + Math.cos(t * 5.0) * 0.44 * cEnv
        );
        rideSwordAnchor.rotation.set(-0.26 * cEnv, t * 4.4 * cEnv, 0.20 * cEnv);
      }
      if (cloakGroup) cloakGroup.rotation.set(0.60 * cEnv + Math.sin(t * 11.0) * 0.10, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.86 * cEnv, 0, 0.68 * cEnv + Math.sin(t * 10.0) * 0.14);
      if (ribbonR) ribbonR.rotation.set(0.86 * cEnv, 0, -0.68 * cEnv - Math.cos(t * 10.0) * 0.14);
      if (piboGroup) piboGroup.rotation.set(-0.14 * cEnv + Math.sin(t * 6.0) * 0.06, 0, 0);
      if (piboArch) {
        piboArch.position.y = 0.12 * cEnv + Math.sin(t * 5.5) * 0.03;
        piboArch.scale.set(1.0 + 0.14 * cEnv, 1.0 + 0.18 * cEnv, 1.0 + 0.10 * cEnv);
      }
      if (piboTailL) piboTailL.rotation.set(0.68 * cEnv, 0, 0.62 * cEnv + Math.sin(t * 9.0) * 0.14);
      if (piboTailR) piboTailR.rotation.set(0.68 * cEnv, 0, -0.62 * cEnv - Math.cos(t * 9.0) * 0.14);
      if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.0 + cEnv * 0.22, 1.0, 1.0 + cEnv * 0.22);
      bladeFlare = cEnv * 0.95;
      auraPulse = 1.15 * cEnv;
      slipLen = 1.4;
      slipAlpha = 0.58 * cEnv;
    } else if (mode === 'work_chop' || mode === 'work_mine' || mode === 'work_forge') {
      // sw235: 主城伐木 / 采矿 / 锻造专属挥斩/凿击/锻锤循环节拍动作
      const freq = mode === 'work_forge' ? 1.55 : (mode === 'work_mine' ? 1.15 : 1.05);
      const cyc = (t * freq) % 1.0;
      const windup = cyc < 0.48 ? Math.sin((cyc / 0.48) * Math.PI * 0.5) : 1.0;
      const strike = cyc < 0.48 ? 0 : Math.min(1, (cyc - 0.48) / 0.18);
      const strikeEase = strike * strike * (3 - 2 * strike);
      const recover = cyc > 0.66 ? Math.min(1, (cyc - 0.66) / 0.34) : 0;
      const hitPulse = (cyc >= 0.58 && cyc <= 0.74) ? Math.sin(((cyc - 0.58) / 0.16) * Math.PI) : 0;
      const armSwing = (-2.15 * windup + 2.48 * strikeEase) * (1 - recover * 0.85);
      const sideTwist = mode === 'work_chop' ? (-0.34 * windup + 0.62 * strikeEase) * (1 - recover * 0.85) : (-0.12 * windup + 0.18 * strikeEase) * (1 - recover * 0.85);
      if (bodyPivot) {
        bodyPivot.position.set(0, -0.05 * strikeEase * (1 - recover), 0.08 * strikeEase * (1 - recover));
        bodyPivot.rotation.set(0.08 * strikeEase * (1 - recover), sideTwist * 0.45, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00 - 0.04 * strikeEase * (1 - recover), 0);
        torsoGroup.rotation.set((-0.14 * windup + 0.36 * strikeEase) * (1 - recover * 0.82), sideTwist, 0);
      }
      if (headGroup) headGroup.rotation.set(0.14 + 0.08 * strikeEase * (1 - recover), -sideTwist * 0.35, 0);
      if (leftLeg) leftLeg.rotation.set(-0.22, 0.08, -0.06);
      if (rightLeg) rightLeg.rotation.set(0.24, -0.08, 0.06);
      if (rightArm) rightArm.rotation.set(armSwing - 0.25, sideTwist * 0.55, -0.26 - 0.16 * strikeEase * (1 - recover));
      if (leftArm) leftArm.rotation.set(armSwing * 0.65 - 0.22, 0.34, 0.28);
      if (heldSwordAnchor) heldSwordAnchor.rotation.set(0.18 + 0.42 * strikeEase * (1 - recover), 0, mode === 'work_chop' ? -0.35 : 0);
      if (cloakGroup) cloakGroup.rotation.set(0.22 + 0.28 * hitPulse, 0, -sideTwist * 0.28);
      if (ribbonL) ribbonL.rotation.set(0.28 + 0.32 * hitPulse, 0, 0.22 + 0.18 * hitPulse);
      if (ribbonR) ribbonR.rotation.set(0.28 + 0.32 * hitPulse, 0, -0.22 - 0.18 * hitPulse);
      bladeFlare = hitPulse * 0.65;
      auraPulse = 0.22 + hitPulse * 0.58;
    } else if (mode === 'work_gather') {
      // sw235: 主城采药俯身采撷动作（半蹲轻俯 + 双手交替采摘）
      const p1 = Math.sin(t * 3.4);
      const p2 = Math.cos(t * 3.4);
      if (bodyPivot) {
        bodyPivot.position.set(0, -0.22 + Math.abs(p1) * 0.03, 0.06);
        bodyPivot.rotation.set(0.12, p1 * 0.08, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 0.96, 0);
        torsoGroup.rotation.set(0.42 + p2 * 0.05, p1 * 0.12, 0);
      }
      if (headGroup) headGroup.rotation.set(0.24, -p1 * 0.10, 0);
      if (leftLeg) leftLeg.rotation.set(-0.52, 0.10, -0.08);
      if (rightLeg) rightLeg.rotation.set(0.44, -0.10, 0.08);
      if (leftArm) leftArm.rotation.set(-0.92 + p1 * 0.28, 0.32, 0.16);
      if (rightArm) rightArm.rotation.set(-0.88 - p1 * 0.28, -0.28, -0.16);
      if (heldSwordAnchor) heldSwordAnchor.visible = false;
      if (cloakGroup) cloakGroup.rotation.set(0.28 + Math.sin(t * 2.2) * 0.05, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.24, 0, 0.18 + p1 * 0.08);
      if (ribbonR) ribbonR.rotation.set(0.24, 0, -0.18 - p1 * 0.08);
      auraPulse = 0.24 + Math.max(0, p1) * 0.22;
    } else if (mode === 'work_fish') {
      // sw235: 主城临水垂钓动作（从容执竿 + 周期轻提鱼竿）
      const cyc = (t * 0.34) % 1.0;
      const tug = (cyc > 0.72 && cyc < 0.92) ? Math.sin(((cyc - 0.72) / 0.20) * Math.PI) : 0;
      if (bodyPivot) {
        bodyPivot.position.set(0, -0.04 + breath * 0.015, 0);
        bodyPivot.rotation.set(-0.06 * tug, 0.12, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00 + breath * 0.012, 0);
        torsoGroup.rotation.set(0.08 - 0.18 * tug, 0.08, 0);
      }
      if (headGroup) headGroup.rotation.set(0.14 - 0.12 * tug, -0.06, 0);
      if (leftLeg) leftLeg.rotation.set(-0.14, 0.08, -0.05);
      if (rightLeg) rightLeg.rotation.set(0.16, -0.08, 0.05);
      if (leftArm) leftArm.rotation.set(-0.82 - 0.56 * tug + breath * 0.04, 0.34, 0.18);
      if (rightArm) rightArm.rotation.set(-0.88 - 0.62 * tug + breath * 0.04, -0.28, -0.16);
      if (heldSwordAnchor) heldSwordAnchor.visible = false;
      if (cloakGroup) cloakGroup.rotation.set(0.16 + Math.sin(t * 2.0) * 0.04, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.18 + Math.sin(t * 2.4) * 0.08, 0, 0.18);
      if (ribbonR) ribbonR.rotation.set(0.18 + Math.cos(t * 2.4) * 0.08, 0, -0.18);
      auraPulse = 0.18 + tug * 0.38;
    } else if (mode === 'work_alchemy' || mode === 'work_cook') {
      // sw235: 主城炼丹控火 / 灵膳烹煮专属手诀与翻勺动作
      const isCook = mode === 'work_cook';
      const sw = Math.sin(t * (isCook ? 4.4 : 2.6));
      const cw = Math.cos(t * (isCook ? 4.4 : 2.6));
      if (bodyPivot) {
        bodyPivot.position.set(0, breath * 0.016, 0);
        bodyPivot.rotation.set(0, sw * 0.06, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00 + breath * 0.015, 0);
        torsoGroup.rotation.set(isCook ? 0.14 : 0.06, sw * 0.09, 0);
      }
      if (headGroup) headGroup.rotation.set(0.12 + breath * 0.02, -sw * 0.06, 0);
      if (leftLeg) leftLeg.rotation.set(-0.10, 0.06, -0.05);
      if (rightLeg) rightLeg.rotation.set(0.10, -0.06, 0.05);
      if (isCook) {
        if (leftArm) leftArm.rotation.set(-0.78 + sw * 0.10, 0.34, 0.22);
        if (rightArm) rightArm.rotation.set(-0.92 + sw * 0.36, -0.22 + cw * 0.16, -0.18);
      } else {
        // 炼丹双掌画圆控炉火
        if (leftArm) leftArm.rotation.set(-1.02 + sw * 0.22, 0.42 + cw * 0.22, 0.26);
        if (rightArm) rightArm.rotation.set(-1.02 - sw * 0.22, -0.42 + cw * 0.22, -0.26);
      }
      if (heldSwordAnchor) heldSwordAnchor.visible = false;
      if (cloakGroup) cloakGroup.rotation.set(0.24 + Math.sin(t * 4.2) * 0.06, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.32 + Math.sin(t * 4.8) * 0.10, 0, 0.26);
      if (ribbonR) ribbonR.rotation.set(0.32 + Math.cos(t * 4.8) * 0.10, 0, -0.26);
      auraPulse = 0.38 + Math.abs(sw) * 0.28;
    } else if (mode === 'work_talisman' || mode === 'work_treasure') {
      // sw235: 主城制符画箓 / 勘舆寻宝专属指诀推演动作
      const s1 = Math.sin(t * 3.8);
      const s2 = Math.sin(t * 7.6);
      if (bodyPivot) {
        bodyPivot.position.set(0, breath * 0.015, 0);
        bodyPivot.rotation.set(0, s1 * 0.05, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00, 0);
        torsoGroup.rotation.set(0.10, s1 * 0.08, 0);
      }
      if (headGroup) headGroup.rotation.set(0.14, s1 * 0.08, 0);
      if (leftLeg) leftLeg.rotation.set(-0.08, 0.05, -0.04);
      if (rightLeg) rightLeg.rotation.set(0.08, -0.05, 0.04);
      // 左手托符纸/罗盘，右手凌空画符推演
      if (leftArm) leftArm.rotation.set(-0.92, 0.52, 0.22);
      if (rightArm) rightArm.rotation.set(-1.18 + s2 * 0.22, -0.24 + s1 * 0.42, -0.22 - s1 * 0.18);
      if (heldSwordAnchor) heldSwordAnchor.visible = false;
      if (cloakGroup) cloakGroup.rotation.set(0.18 + Math.sin(t * 3.0) * 0.05, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.24, 0, 0.22 + s1 * 0.08);
      if (ribbonR) ribbonR.rotation.set(0.24, 0, -0.22 + s1 * 0.08);
      auraPulse = 0.34 + Math.abs(s2) * 0.26;
    } else if (mode === 'work_meditate') {
      // sw235: 主城静室吐纳打坐（盘膝凌空微浮 + 结印吐纳 + 灵气环绕）
      const medBreath = Math.sin(t * 1.85);
      if (bodyPivot) {
        bodyPivot.position.set(0, 0.24 + medBreath * 0.075, 0);
        bodyPivot.rotation.set(0, Math.sin(t * 0.7) * 0.04, 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 0.94 + medBreath * 0.018, 0);
        torsoGroup.rotation.set(-0.03 + medBreath * 0.015, 0, 0);
      }
      if (headGroup) headGroup.rotation.set(0.06 - medBreath * 0.02, 0, 0);
      if (leftLeg) leftLeg.rotation.set(-1.18, 0.48, -0.42);
      if (rightLeg) rightLeg.rotation.set(-1.18, -0.48, 0.42);
      if (leftArm) leftArm.rotation.set(-0.72 + medBreath * 0.03, 0.56, 0.28);
      if (rightArm) rightArm.rotation.set(-0.72 + medBreath * 0.03, -0.56, -0.28);
      if (heldSwordAnchor) heldSwordAnchor.visible = false;
      if (rideSwordAnchor) {
        rideSwordAnchor.visible = true;
        rideSwordAnchor.position.set(Math.cos(t * 1.1) * 0.78, 0.72 + medBreath * 0.08, Math.sin(t * 1.1) * 0.78);
        rideSwordAnchor.rotation.set(0.18, -t * 1.1 + Math.PI * 0.5, 0.12);
        rideSwordAnchor.scale.set(0.88, 0.88, 0.88);
      }
      if (cloakGroup) cloakGroup.rotation.set(0.28 + medBreath * 0.06, 0, 0);
      if (ribbonL) ribbonL.rotation.set(0.36 + Math.sin(t * 2.2) * 0.12, 0, 0.34 + medBreath * 0.08);
      if (ribbonR) ribbonR.rotation.set(0.36 + Math.cos(t * 2.2) * 0.12, 0, -0.34 - medBreath * 0.08);
      if (piboGroup) piboGroup.rotation.set(0.14 + medBreath * 0.04, 0, 0);
      if (piboArch) piboArch.position.y = 0.08 + medBreath * 0.03;
      if (ud.coatSkirtGroup) ud.coatSkirtGroup.scale.set(1.16, 0.82, 1.16);
      auraPulse = 0.48 + (medBreath * 0.5 + 0.5) * 0.36;
    } else {
      // idle 待机：从容吐纳呼吸、衣带轻拂；持剑境右手斜持长剑，御剑境负手剑指悬立飞剑之上
      if (bodyPivot) {
        bodyPivot.position.set(0, hoverY + (!isYujian ? breath * 0.015 : 0), 0);
      }
      if (torsoGroup) {
        torsoGroup.position.set(0, 1.00 + breath * 0.016, 0);
        torsoGroup.rotation.set(0.03 + breath * 0.014, isYujian ? -0.10 : 0.08, 0);
      }
      if (headGroup) headGroup.rotation.set(-0.02 - breath * 0.014, isYujian ? 0.10 : -0.06, Math.sin(t * 1.1) * 0.022);
      if (isYujian) {
        if (leftLeg) leftLeg.rotation.set(-0.16, 0.14, -0.08);
        if (rightLeg) rightLeg.rotation.set(0.16, -0.14, 0.08);
        if (leftArm) leftArm.rotation.set(0.58 + breath * 0.02, -0.35, 0.24);
        if (rightArm) rightArm.rotation.set(-0.78 + breath * 0.04, -0.22, -0.18 + Math.sin(t * 1.9) * 0.03);
      } else {
        if (leftLeg) leftLeg.rotation.set(-0.08, 0, -0.04);
        if (rightLeg) rightLeg.rotation.set(0.08, 0, 0.04);
        if (leftArm) leftArm.rotation.set(-0.46 + breath * 0.04, 0.24, 0.26 + Math.sin(t * 1.6) * 0.03);
        if (rightArm) rightArm.rotation.set(-0.28 + breath * 0.04, 0.14, -0.22 - Math.cos(t * 1.7) * 0.03);
      }
      if (cloakGroup) cloakGroup.rotation.set(0.08 + Math.sin(t * 2.1) * 0.05, 0, Math.cos(t * 1.6) * 0.04);
      if (ribbonL) ribbonL.rotation.set(0.16 + Math.sin(t * 2.5) * 0.10, 0, 0.18 + Math.cos(t * 2.1) * 0.08);
      if (ribbonR) ribbonR.rotation.set(0.16 + Math.cos(t * 2.4) * 0.10, 0, -0.18 - Math.sin(t * 2.0) * 0.08);
      if (piboGroup) piboGroup.rotation.set(0.06 + Math.sin(t * 1.8) * 0.04, 0, Math.cos(t * 1.4) * 0.03);
      if (piboArch) piboArch.position.y = 0.02 + Math.sin(t * 2.3) * 0.024;
      if (piboTailL) piboTailL.rotation.set(0.14 + Math.sin(t * 2.2) * 0.10, 0, 0.14 + Math.cos(t * 1.9) * 0.08);
      if (piboTailR) piboTailR.rotation.set(0.14 + Math.cos(t * 2.1) * 0.10, 0, -0.14 - Math.sin(t * 1.8) * 0.08);
    }

    if (ud.anatomy) {
      if (isYujian && (mode === 'idle' || mode === 'yujian_ride')) {
        rideSwordAnchor.position.set(0, .024 - ud.anatomy.deck, -.035);
      }
      root.HeroWardrobe.animateAnatomy(ud.anatomy, mode, isYujian, t);
    }
    if (ud.costumeLayers) {
      const strike = mode.startsWith('slash') ? Math.sin(Math.PI * sp) : 0;
      root.HeroWardrobe.animateFabric(ud.costumeLayers, t, mode, spd, strike);
    }

    // 脚下施法符环显隐与律动（仅在 cast 施法状态显现）
    if (castRing) {
      const castActive = mode === 'cast';
      castRing.visible = castActive;
      if (castActive) {
        const cEnv = cp > 0.001 ? Math.sin(cp * Math.PI) : 1.0;
        const sc = 0.52 + cEnv * 0.82;
        castRing.scale.setScalar(sc);
        castRing.rotation.y = t * 1.85;
        if (ud.castRingMat && ud.castRingMat.uniforms) {
          ud.castRingMat.uniforms.uTime.value = t;
          ud.castRingMat.uniforms.uPulse.value = 0.45 + cEnv * 0.95;
        }
        if (ud.castOuterMat) ud.castOuterMat.opacity = 0.25 + cEnv * 0.62;
      }
    }

    // 指尖剑气脉动
    if (ud.fingerSpark) {
      if (ud.anatomy) ud.fingerSpark.visible = ud.anatomy.leftSeal.visible;
      const spPulse = 0.80 + Math.sin(t * 5.2) * 0.20 + bladeFlare * 0.42;
      ud.fingerSpark.scale.setScalar(spPulse);
      ud.fingerSpark.rotation.y = t * 3.1;
      ud.fingerSpark.rotation.z = t * 2.0;
    }

    // 持剑 / 御剑主剑寒芒与专精剑格灵器动画
    const activeSword = showRideSword ? ud.rideSword : ud.handSword;
    if (activeSword && activeSword.userData) {
      const sUd = activeSword.userData;
      if (sUd.bladeMat && sUd.bladeMat.uniforms && sUd.bladeMat.uniforms.uSlashFlare) {
        sUd.bladeMat.uniforms.uSlashFlare.value = bladeFlare;
      }
      if (sUd.bladeAuraMat && sUd.bladeAuraMat.uniforms && sUd.bladeAuraMat.uniforms.uPulse) {
        sUd.bladeAuraMat.uniforms.uPulse.value = auraPulse;
      }
      if (sUd.animated) {
        for (let i = 0; i < sUd.animated.length; i++) sUd.animated[i](t);
      }
    }

    // 御剑流线灵光缩放、流动波纹与柔化淡出驱动
    if (ud.rideSlipstream && showRideSword) {
      ud.rideSlipstream.scale.set(1.0, 1.0, slipLen);
      const flowSpeed = Math.max(
        spd,
        mode === 'dash' ? 1.85 : (mode === 'yujian_ride' || mode === 'yujian_mount') ? 1.15 : (mode === 'cast' ? 1.2 : 0.38)
      );
      if (ud.slipCoreMat) {
        if (ud.slipCoreMat.uniforms) {
          if (ud.slipCoreMat.uniforms.uTime) ud.slipCoreMat.uniforms.uTime.value = t;
          if (ud.slipCoreMat.uniforms.uAlpha) ud.slipCoreMat.uniforms.uAlpha.value = slipAlpha;
          if (ud.slipCoreMat.uniforms.uSpeed) ud.slipCoreMat.uniforms.uSpeed.value = flowSpeed;
        } else {
          ud.slipCoreMat.opacity = slipAlpha;
        }
      }
      if (ud.slipHaloMat) {
        ud.slipHaloMat.opacity = ud.slipHaloMat.map ? (slipAlpha * 0.42) : 0.0;
      }
    }
  }

  /* ==========================================================================
     山海异兽 3D 三渲二水墨妖物图鉴共享几何体与材质缓存（零战斗创建/销毁卡顿）
     全系非人形异兽剪影 + 脚下熏朱妖阵环 + 醒目赤朱/琥珀妖瞳，彻底与青衫剑修区隔：
     - fox / beast (赤狐/山海妖兽：三至五尾朱白扇尾)
     - spider      (蚀骨玄蛛：黑曜鼓腹朱砂沙漏 + 六足关节外张)
     - boar        (赤鬃妖彘/山魈：巨型弯象牙獠牙 + 脊背骨刺)
     - serpent     (苍墨妖蟒：四节 S 曲青墨有角蛇躯 + 赤瞳)
     - sword_ghost (古冢剑骨：森白带角骷髅与肋骨 + 黑墨残烟 + 双浮锯齿妖刃)
     - golem       (玄铁石傀：宽肩青铜玄岩巨躯 + 浮空石拳 + 胸口炽朱裂隙)
     - wraith/split/mini (蝠翼影魔/裂魂墨影：双角宽展破败蝠翼 + 赤瞳)
     - lotus       (噬灵妖莲：六瓣熏红巨妖莲 + 莲心金瞳)
     - treasure    (金墨聚宝蟾：古金巨蟾 + 头顶巨型旋转古铜钱)
     - shield      (玄甲魔将：重甲双环护盾)
     - boss        (剑冢妖尊 1.9×：巨型弯象牙魔角 + 背后垂直旋转朱金妖轮)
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

  /* 共享曲线收尖管道几何体（高细分平滑有机曲面，支持中段柔润隆起，用于弯角、獠牙、狐尾、莲茎、妖翼骨刺） */
  function createTaperedCurveGeo(pts, segs = 14, rStart = 0.08, rEnd = 0.015, radialSegs = 12, belly = 0) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, segs, 1.0, radialSegs, false);
    const pos = geo.attributes.position;
    const center = new THREE.Vector3();
    const offset = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const baseR = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
      const r = Math.max(0.004, baseR + Math.sin(t * Math.PI) * belly);
      curve.getPointAt(t, center);
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        offset.set(pos.getX(idx) - center.x, pos.getY(idx) - center.y, pos.getZ(idx) - center.z);
        offset.multiplyScalar(r);
        pos.setXYZ(idx, center.x + offset.x, center.y + offset.y, center.z + offset.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 共享有机流墨球体/躯干雕塑几何体（彻底替代尖锐多面体与硬方盒，支持柔和弓背与前后收束） */
  function createOrganicEllipsoidGeo(radius, sx = 1, sy = 1, sz = 1, wSegs = 14, hSegs = 12, opts = {}) {
    const geo = new THREE.SphereGeometry(radius, wSegs, hSegs);
    const pos = geo.attributes.position;
    const archY = opts.archY || 0;
    const taperZ = opts.taperZ || 0;
    const taperY = opts.taperY || 0;
    const ripple = opts.ripple || 0;
    const invR = radius > 1e-4 ? (1.0 / radius) : 1.0;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const nx = x * invR;
      const ny = y * invR;
      const nz = z * invR;
      const zScale = 1.0 + taperZ * nz;
      const yScale = 1.0 + taperY * ny;
      const wMod = ripple ? (1.0 + ripple * Math.sin(Math.atan2(nz, nx) * 4.0 + ny * 3.0)) : 1.0;
      x = x * sx * zScale * yScale * wMod;
      z = z * sz * yScale * wMod;
      y = y * sy * zScale + (archY ? Math.cos(nz * 1.45) * archY : 0);
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 共享平滑有机曲线肢节几何体（带柔润肌理隆起与微弧弯曲，替代低边硬圆柱） */
  function createOrganicLimbGeo(rTop, rBot, len, radialSegs = 12, heightSegs = 6, bendZ = 0.03, swell = 0.14) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSegs, heightSegs);
    const pos = geo.attributes.position;
    const halfL = len * 0.5 || 0.5;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, (y + halfL) / (len || 1)));
      const arch = Math.sin(t * Math.PI);
      const radMod = 1.0 + swell * arch;
      pos.setXYZ(i, x * radMod, y, z * radMod + arch * bendZ);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 共享后掠流笔鳍刺/妖耳/冠羽几何体（平滑 12 边后掠柔弧，替代尖锐 4 边棱锥） */
  function createSweptFinGeo(radius, height, radialSegs = 12, heightSegs = 6, curveZ = -0.10, flattenX = 0.72) {
    const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs);
    const pos = geo.attributes.position;
    const halfH = height * 0.5 || 0.5;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, (y + halfH) / (height || 1)));
      const belly = 1.0 + Math.sin(t * Math.PI) * 0.24;
      pos.setXYZ(i, x * flattenX * belly, y, z * belly + t * t * curveZ);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 共享平滑流翼妖膜几何体（14×6 有机弧面，翼骨厚实而下缘渐变轻薄如泼墨蝉翼，零硬盒棱角） */
  function createBatWingGeo(span = 0.96, height = 0.56) {
    const segU = 14;
    const segV = 6;
    const geo = new THREE.BoxGeometry(span, height, 0.024, segU, segV, 1);
    geo.translate(span * 0.5, 0, 0);
    const pos = geo.attributes.position;
    const halfH = height * 0.5 || 0.28;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const u = Math.max(0, Math.min(1, x / span));
      const vNorm = Math.max(0, Math.min(1, (y + halfH) / height)); // 0 下缘 .. 1 上沿
      // 柔和鸥翼上扬弧线 + 下缘流墨波浪轻逸拖曳
      const upperArch = Math.sin(u * Math.PI * 0.80) * height * 0.44 + Math.pow(u, 1.35) * height * 0.22;
      const tipPinch = 1.0 - Math.pow(u, 2.2) * 0.62;
      const softScallop = (0.5 - 0.5 * Math.cos(u * Math.PI * 4.0)) * height * 0.20 * (1.0 - vNorm);
      const ny = (y * (0.58 + 0.48 * Math.sin(u * Math.PI * 0.88)) * tipPinch)
        + upperArch * (0.48 + 0.52 * vNorm)
        + softScallop;
      // 厚度自翼骨向后缘与翼尖丝滑减薄，且翼面轻盈后掠包裹
      const thickMod = (0.20 + 0.80 * vNorm) * (1.0 - u * 0.68);
      const camber = Math.sin(u * Math.PI) * Math.sin(vNorm * Math.PI) * 0.08;
      const nz = z * thickMod + camber - Math.pow(u, 1.5) * 0.26;
      pos.setXYZ(i, x, ny, nz);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 共享异兽环绕流墨烟缕几何体与材质（初始化仅建一次，每只异兽附着 2 道灵动飘逸墨雾丝） */
  function getDemonInkWispGeo() {
    if (demonSharedGeos._inkWisp) return demonSharedGeos._inkWisp;
    const segs = 16;
    const cols = 3;
    const stride = cols + 1;
    const pts = [
      new THREE.Vector3( 0.46, 0.26,  0.18),
      new THREE.Vector3( 0.58, 0.58, -0.18),
      new THREE.Vector3( 0.16, 0.96, -0.58),
      new THREE.Vector3(-0.34, 1.24, -0.44),
      new THREE.Vector3(-0.56, 1.54, -0.78),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const cPts = curve.getPoints(segs);
    const tangent = new THREE.Vector3();
    const refUp = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();
    const binorm = new THREE.Vector3();
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getTangent(t, tangent).normalize();
      side.crossVectors(tangent, refUp);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      binorm.crossVectors(side, tangent).normalize();
      const headEase = Math.sin(Math.min(1, t / 0.22) * Math.PI * 0.5);
      const tailTaper = Math.max(0.03, Math.pow(1.0 - t, 1.15));
      const hw = 0.145 * (0.45 + 0.55 * headEase) * tailTaper;
      const p = cPts[i];
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const xNorm = u * 2.0 - 1.0;
        const arch = (1.0 - xNorm * xNorm) * 0.024;
        positions.push(
          p.x + binorm.x * (xNorm * hw) + side.x * arch,
          p.y + binorm.y * (xNorm * hw) + side.y * arch,
          p.z + binorm.z * (xNorm * hw) + side.z * arch
        );
        uvs.push(u, t);
      }
      if (i < segs) {
        const r0 = i * stride;
        const r1 = (i + 1) * stride;
        for (let c = 0; c < cols; c++) {
          indices.push(r0 + c, r1 + c, r0 + c + 1);
          indices.push(r0 + c + 1, r1 + c, r1 + c + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    demonSharedGeos._inkWisp = markSharedGeo(geo);
    return demonSharedGeos._inkWisp;
  }

  function getDemonInkWispMat(variant = 'normal') {
    const isGold = variant === 'treasure';
    const isStrong = variant === 'boss' || variant === 'elite';
    const key = isGold ? '_wisp_gold' : isStrong ? '_wisp_crimson' : '_wisp_ink';
    if (demonSharedMats[key]) return demonSharedMats[key];
    const mat = markSharedMat(trackShaderMat(new THREE.ShaderMaterial({
      vertexShader: DEMON_WISP_VERT,
      fragmentShader: DEMON_WISP_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime:      { value: 0 },
        uInkColor:  { value: new THREE.Color(isGold ? '#7a5c22' : '#181416') },
        uTintColor: { value: new THREE.Color(isGold ? '#e5c56c' : isStrong ? '#b83824' : '#58302c') },
        uOpacity:   { value: isGold ? 0.44 : isStrong ? 0.50 : 0.40 },
      },
    })));
    demonSharedMats[key] = mat;
    return mat;
  }

  function attachDemonInkWisps(g, radiusScale = 1.0, variant = 'normal') {
    const wispGeo = getDemonInkWispGeo();
    const wispMat = getDemonInkWispMat(variant);
    const inkWisps = [];
    const sc = Math.max(0.75, radiusScale * 0.96);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(wispGeo, wispMat);
      const sign = i === 0 ? 1 : -1;
      const baseY = i === 0 ? 0.08 : 0.24;
      const baseRotY = i === 0 ? 0.25 : (Math.PI + 0.45);
      m.position.set(0, baseY, 0);
      m.rotation.set(i === 0 ? 0.08 : -0.10, baseRotY, sign * 0.12);
      m.scale.set(sign * sc, sc * (i === 0 ? 1.0 : 0.86), sc);
      g.add(m);
      inkWisps.push({
        mesh: m,
        baseY,
        baseRotY,
        dir: sign,
        speed: i === 0 ? 1.05 : -0.82,
        phase: i * 2.4,
      });
    }
    g.userData.inkWisps = inkWisps;
    return inkWisps;
  }

  /* 共享锯齿残妖剑几何体（sword_ghost 悬浮双刃） */
  function createJaggedBladeGeo(len = 1.28, width = 0.22) {
    const geo = createBeveledBladeGeo(len, width, 0.055, 0.28);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      if (Math.abs(x) > width * 0.26 && y > 0.14 && y < len * 0.84) {
        const notch = Math.sin(y * 19.0 + (x > 0 ? 0.0 : 1.5)) * 0.042;
        pos.setX(i, x + Math.sign(x) * notch);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* 共享妖魔脚下熏朱妖环几何体（全物种共享复用） */
  function getDemonFootRingGeos() {
    if (demonSharedGeos._footRing) return demonSharedGeos._footRing;
    const outerRing = new THREE.RingGeometry(0.56, 0.67, 26);
    outerRing.rotateX(-Math.PI * 0.5);
    const innerRing = new THREE.RingGeometry(0.39, 0.44, 18);
    innerRing.rotateX(-Math.PI * 0.5);
    const tickGeo = new THREE.BoxGeometry(0.046, 0.010, 0.14);
    demonSharedGeos._footRing = {
      outerRing: markSharedGeo(outerRing),
      innerRing: markSharedGeo(innerRing),
      tickGeo: markSharedGeo(tickGeo),
    };
    return demonSharedGeos._footRing;
  }

  function attachDemonFootRing(g, radiusScale = 1.0, variant = 'normal') {
    const fg = getDemonFootRingGeos();
    const ringGroup = new THREE.Group();
    ringGroup.position.set(0, 0.032, 0);
    ringGroup.scale.setScalar(radiusScale);
    const isGold = variant === 'treasure';
    const isStrong = variant === 'boss' || variant === 'elite';
    const outerMat = isGold
      ? getDemonBasicMat('foot_gold', '#c89a3e', 0.72, true)
      : isStrong
        ? getDemonBasicMat('foot_cinnabar_hi', '#c93822', 0.78, true)
        : getDemonBasicMat('foot_cinnabar', '#9e2e1d', 0.60, true);
    const outer = new THREE.Mesh(fg.outerRing, outerMat);
    ringGroup.add(outer);

    if (isStrong || isGold) {
      const innerMat = isGold
        ? getDemonBasicMat('foot_gold_in', '#e6c56c', 0.52, true)
        : getDemonBasicMat('foot_cinnabar_in', '#df5a34', 0.54, true);
      const inner = new THREE.Mesh(fg.innerRing, innerMat);
      inner.position.y = 0.004;
      ringGroup.add(inner);
    }

    const tickMat = isGold
      ? getDemonBasicMat('foot_tick_gold', '#e0ba58', 0.75, false)
      : getDemonBasicMat('foot_tick_red', '#c93822', 0.72, false);
    for (let i = 0; i < 4; i++) {
      const ang = (Math.PI * 0.5) * i;
      const tick = new THREE.Mesh(fg.tickGeo, tickMat);
      tick.position.set(Math.cos(ang) * 0.64, 0.006, Math.sin(ang) * 0.64);
      tick.rotation.y = -ang + Math.PI * 0.5;
      ringGroup.add(tick);
    }
    g.add(ringGroup);
    g.userData.footRing = ringGroup;
    return ringGroup;
  }

  function getDemonSharedGeos(species = 'wraith') {
    if (demonSharedGeos[species]) return demonSharedGeos[species];
    let geos = {};

    if (species === 'beast' || species === 'fox') {
      // 伏地赤狐 / 妖兽：流线弓背柔润兽躯 + 柔弧尖耳 + 扇形流墨朱白尾
      const torsoGeo = createOrganicEllipsoidGeo(0.28, 0.92, 0.90, 1.82, 16, 12, { archY: 0.095, taperZ: -0.10 });
      const foxTailGeo = createTaperedCurveGeo([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.24, -0.26),
        new THREE.Vector3(0, 0.58, -0.52),
        new THREE.Vector3(0, 0.96, -0.44),
      ], 16, 0.072, 0.132, 12, 0.042);
      const foxTailTipGeo = createSweptFinGeo(0.132, 0.36, 12, 5, 0.06, 0.96);
      foxTailTipGeo.translate(0, 0.14, 0);
      geos = {
        torsoGeo: markSharedGeo(torsoGeo),
        ruffGeo: markSharedGeo(createOrganicEllipsoidGeo(0.28, 1.04, 0.96, 0.94, 14, 12, { ripple: 0.06 })),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(0.21, 0.96, 0.90, 1.12, 14, 12, { taperZ: -0.14 })),
        snoutGeo: markSharedGeo(createSweptFinGeo(0.105, 0.36, 12, 4, 0.0, 0.94)),
        earGeo: markSharedGeo(createSweptFinGeo(0.078, 0.33, 12, 5, -0.06, 0.72)),
        legGeo: markSharedGeo(createOrganicLimbGeo(0.068, 0.044, 0.44, 12, 6, 0.025, 0.14)),
        tailGeo: markSharedGeo(foxTailGeo),
        tailTipGeo: markSharedGeo(foxTailTipGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.052, 12, 10)),
      };
    } else if (species === 'spider') {
      // 蚀骨玄蛛：浑圆黑曜流墨鼓腹 + 朱砂泪滴沙漏纹 + 六条柔弧关节蛛足
      const abdGeo = createOrganicEllipsoidGeo(0.42, 1.06, 0.88, 1.30, 16, 14, { taperZ: 0.08 });
      const hgGeo = createSweptFinGeo(0.095, 0.18, 12, 4, 0.0, 0.95);
      const fangGeo = createSweptFinGeo(0.044, 0.21, 10, 5, -0.05, 0.92);
      geos = {
        abdomenGeo: markSharedGeo(abdGeo),
        cephGeo: markSharedGeo(createOrganicEllipsoidGeo(0.24, 1.06, 0.86, 1.16, 14, 12)),
        hourglassGeo: markSharedGeo(hgGeo),
        fangGeo: markSharedGeo(fangGeo),
        femurGeo: markSharedGeo(createOrganicLimbGeo(0.048, 0.036, 0.56, 12, 6, 0.035, 0.16)),
        tibiaGeo: markSharedGeo(createOrganicLimbGeo(0.036, 0.015, 0.72, 12, 6, -0.040, 0.12)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.046, 12, 10)),
        eyeSmallGeo: markSharedGeo(new THREE.SphereGeometry(0.030, 10, 8)),
      };
    } else if (species === 'boar') {
      // 赤鬃妖彘 / 山魈：厚实柔弧弓背巨躯 + 流线象牙双獠牙 + 后掠墨鬃脊刺
      const bodyGeo = createOrganicEllipsoidGeo(0.46, 0.94, 0.96, 1.34, 16, 14, { archY: 0.08, taperZ: -0.08 });
      const tuskGeo = createTaperedCurveGeo([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.10, 0.04, 0.22),
        new THREE.Vector3(0.16, 0.20, 0.36),
        new THREE.Vector3(0.12, 0.42, 0.34),
      ], 14, 0.068, 0.015, 12, 0.012);
      const hornGeo = createTaperedCurveGeo([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.12, 0.14, 0.04),
        new THREE.Vector3(0.20, 0.32, -0.06),
      ], 12, 0.056, 0.014, 10, 0.008);
      geos = {
        bodyGeo: markSharedGeo(bodyGeo),
        shoulderGeo: markSharedGeo(createOrganicEllipsoidGeo(0.36, 1.05, 1.02, 0.96, 14, 12, { archY: 0.05 })),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(0.26, 0.92, 0.84, 1.04, 14, 12, { taperZ: -0.14 })),
        snoutGeo: markSharedGeo(createOrganicLimbGeo(0.14, 0.19, 0.25, 14, 4, 0.0, 0.08)),
        tuskGeo: markSharedGeo(tuskGeo),
        hornGeo: markSharedGeo(hornGeo),
        spineGeo: markSharedGeo(createSweptFinGeo(0.080, 0.32, 12, 5, -0.09, 0.56)),
        legGeo: markSharedGeo(createOrganicLimbGeo(0.095, 0.072, 0.46, 12, 6, 0.025, 0.14)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.052, 12, 10)),
      };
    } else if (species === 'serpent') {
      // 苍墨妖蟒：四节温润游墨蛇躯 + 流线有角龙首 + 后掠墨鳍 + 流丝赤舌
      const hornGeo = createTaperedCurveGeo([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.08, 0.16, -0.10),
        new THREE.Vector3(0.14, 0.34, -0.26),
      ], 12, 0.048, 0.012, 10, 0.008);
      const tailTipGeo = createTaperedCurveGeo([
        new THREE.Vector3(0, -0.32, 0),
        new THREE.Vector3(0.06, -0.10, 0.04),
        new THREE.Vector3(-0.04, 0.12, -0.03),
        new THREE.Vector3(0.03, 0.34, 0.02),
      ], 14, 0.155, 0.016, 12, 0.015);
      const serpHeadGeo = createOrganicEllipsoidGeo(0.22, 0.96, 1.24, 0.86, 14, 12, { taperY: -0.24 });
      const tongueGeo = createSweptFinGeo(0.022, 0.28, 10, 5, 0.04, 0.45);
      tongueGeo.rotateX(Math.PI * 0.5);
      geos = {
        segBaseGeo: markSharedGeo(new THREE.SphereGeometry(0.28, 14, 12)),
        segMidGeo: markSharedGeo(new THREE.SphereGeometry(0.24, 14, 12)),
        segNeckGeo: markSharedGeo(new THREE.SphereGeometry(0.19, 14, 12)),
        tailTipGeo: markSharedGeo(tailTipGeo),
        headGeo: markSharedGeo(serpHeadGeo),
        jawGeo: markSharedGeo(createOrganicEllipsoidGeo(0.12, 0.92, 0.42, 1.28, 12, 10)),
        hornGeo: markSharedGeo(hornGeo),
        finGeo: markSharedGeo(createSweptFinGeo(0.060, 0.26, 12, 5, -0.09, 0.45)),
        tongueGeo: markSharedGeo(tongueGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.052, 12, 10)),
      };
    } else if (species === 'lotus') {
      // 噬灵妖莲：六瓣柔润杯状熏红妖莲 + 婀娜曲茎 + 莲心金瞳
      const petalGeo = new THREE.SphereGeometry(0.32, 14, 12);
      petalGeo.scale(0.64, 1.38, 0.20);
      petalGeo.translate(0, 0.34, 0);
      const bp = petalGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const x = bp.getX(i);
        const y = bp.getY(i);
        const z = bp.getZ(i);
        const t = Math.max(0, y / 0.78);
        // 莲瓣中腹柔润内凹成杯状，瓣尖轻盈外翻舒卷
        const cup = (x * x) * 0.48 * Math.sin(Math.min(1, t) * Math.PI);
        const tipPinch = 1.0 - Math.pow(t, 2.4) * 0.42;
        bp.setX(i, x * tipPinch);
        bp.setZ(i, z - cup + Math.pow(t, 1.65) * 0.25);
      }
      petalGeo.computeVertexNormals();
      const leafGeo = new THREE.SphereGeometry(0.24, 12, 10);
      leafGeo.scale(0.95, 1.25, 0.22);
      leafGeo.translate(0, 0.22, 0);
      const lp = leafGeo.attributes.position;
      for (let i = 0; i < lp.count; i++) {
        const y = lp.getY(i);
        const t = Math.max(0, y / 0.56);
        lp.setZ(i, lp.getZ(i) + Math.pow(t, 1.5) * 0.14);
      }
      leafGeo.computeVertexNormals();
      geos = {
        stemGeo: markSharedGeo(createOrganicLimbGeo(0.11, 0.21, 0.68, 14, 6, 0.055, 0.10)),
        calyxGeo: markSharedGeo(createOrganicEllipsoidGeo(0.26, 1.08, 0.84, 1.08, 14, 12, { ripple: 0.05 })),
        petalGeo: markSharedGeo(petalGeo),
        leafGeo: markSharedGeo(leafGeo),
        coreOrbGeo: markSharedGeo(new THREE.SphereGeometry(0.24, 14, 12)),
        irisGeo: markSharedGeo(new THREE.SphereGeometry(0.16, 14, 12)),
        pupilGeo: markSharedGeo(createOrganicEllipsoidGeo(0.055, 0.42, 1.95, 0.62, 12, 10)),
      };
    } else if (species === 'golem') {
      // 玄铁石傀：流水冲蚀温润玄石灵躯 + 圆润浮空石拳 + 流动炽朱灵脉
      geos = {
        torsoGeo: markSharedGeo(createOrganicEllipsoidGeo(0.56, 1.04, 1.02, 0.94, 16, 14, { taperY: 0.14, ripple: 0.04 })),
        waistGeo: markSharedGeo(createOrganicLimbGeo(0.28, 0.16, 0.44, 14, 5, 0.015, 0.10)),
        pauldronGeo: markSharedGeo(createOrganicEllipsoidGeo(0.34, 1.06, 0.92, 1.02, 14, 12, { ripple: 0.05 })),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(0.23, 1.02, 0.84, 0.94, 14, 12)),
        crestGeo: markSharedGeo(createSweptFinGeo(0.10, 0.30, 12, 5, -0.07, 0.65)),
        fistGeo: markSharedGeo(createOrganicEllipsoidGeo(0.24, 1.02, 1.12, 1.02, 14, 12, { ripple: 0.04 })),
        fissureMainGeo: markSharedGeo(createOrganicEllipsoidGeo(0.5, 0.12, 0.58, 0.09, 12, 10)),
        fissureBranchGeo: markSharedGeo(createOrganicEllipsoidGeo(0.5, 0.35, 0.085, 0.08, 12, 10)),
        coreGeo: markSharedGeo(new THREE.SphereGeometry(0.16, 14, 12)),
        eyeGeo: markSharedGeo(createOrganicEllipsoidGeo(0.055, 1.18, 0.52, 0.56, 10, 8)),
      };
    } else if (species === 'sword_ghost') {
      // 古冢剑骨（彻底去斗笠，零撞衫）：温润森白骷髅 + 柔弧肋骨 + 流墨残烟 + 双浮妖刃
      const smokeGeo = new THREE.ConeGeometry(0.42, 0.94, 16, 8);
      const cp = smokeGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        const y = cp.getY(i);
        const ang = Math.atan2(cp.getZ(i), cp.getX(i));
        const tBot = Math.max(0, Math.min(1, (0.47 - y) / 0.94));
        const tat = 1.0 + 0.24 * Math.pow(tBot, 1.5) * Math.sin(ang * 4.0 + tBot * 2.4);
        const swayX = Math.sin(tBot * Math.PI) * 0.04;
        cp.setX(i, cp.getX(i) * tat + swayX);
        cp.setZ(i, cp.getZ(i) * tat);
      }
      smokeGeo.computeVertexNormals();
      const skullHornGeo = createTaperedCurveGeo([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.14, 0.14, 0.02),
        new THREE.Vector3(0.24, 0.36, -0.04),
      ], 12, 0.058, 0.014, 10, 0.008);
      const guardGeo = createOrganicEllipsoidGeo(0.5, 0.44, 0.095, 0.11, 14, 10, { archY: 0.025 });
      geos = {
        smokeGeo: markSharedGeo(smokeGeo),
        spineGeo: markSharedGeo(createOrganicLimbGeo(0.062, 0.054, 0.68, 12, 5, -0.03, 0.08)),
        ribGeo: markSharedGeo(new THREE.TorusGeometry(0.24, 0.036, 10, 18, Math.PI * 1.45)),
        skullGeo: markSharedGeo(new THREE.SphereGeometry(0.25, 16, 14)),
        jawGeo: markSharedGeo(createOrganicEllipsoidGeo(0.14, 0.96, 0.66, 0.94, 12, 10)),
        socketGeo: markSharedGeo(new THREE.SphereGeometry(0.068, 12, 10)),
        hornGeo: markSharedGeo(skullHornGeo),
        bladeGeo: markSharedGeo(createJaggedBladeGeo(1.26, 0.22)),
        guardGeo: markSharedGeo(guardGeo),
        hiltGeo: markSharedGeo(createOrganicLimbGeo(0.034, 0.038, 0.30, 12, 4, 0, 0.08)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.052, 12, 10)),
      };
    } else if (species === 'treasure') {
      // [SPECIAL] 金墨聚宝蟾：圆润古金巨蟾 + 头顶超大旋转古铜钱（外圆内方）
      const coinBarGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.38, 10);
      coinBarGeo.rotateZ(Math.PI * 0.5);
      geos = {
        bodyGeo: markSharedGeo(new THREE.SphereGeometry(0.48, 16, 14)),
        bellyGeo: markSharedGeo(new THREE.SphereGeometry(0.38, 14, 12)),
        cheekGeo: markSharedGeo(new THREE.SphereGeometry(0.17, 12, 10)),
        legGeo: markSharedGeo(new THREE.SphereGeometry(0.20, 12, 10)),
        crownGemGeo: markSharedGeo(createOrganicEllipsoidGeo(0.11, 0.92, 1.18, 0.92, 14, 12)),
        coinRingGeo: markSharedGeo(new THREE.TorusGeometry(0.54, 0.095, 12, 32)),
        coinBarGeo: markSharedGeo(coinBarGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.066, 12, 10)),
      };
    } else if (species === 'shield') {
      // [SPECIAL] 玄甲魔将：圆融古甲流墨魔躯 + 双层流畅旋转护盾灵环
      const shieldPlateGeo = createOrganicEllipsoidGeo(0.5, 0.24, 0.36, 0.055, 12, 10);
      geos = {
        torsoGeo: markSharedGeo(createOrganicLimbGeo(0.40, 0.46, 1.05, 16, 6, 0.02, 0.08)),
        chestPlateGeo: markSharedGeo(createOrganicEllipsoidGeo(0.38, 1.04, 0.88, 0.74, 14, 12)),
        pauldronGeo: markSharedGeo(createOrganicEllipsoidGeo(0.28, 1.08, 0.94, 1.04, 14, 12)),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(0.25, 0.98, 1.04, 0.98, 14, 12)),
        hornGeo: markSharedGeo(createSweptFinGeo(0.080, 0.48, 12, 6, -0.09, 0.92)),
        shieldOuterGeo: markSharedGeo(new THREE.TorusGeometry(0.96, 0.048, 10, 36)),
        shieldInnerGeo: markSharedGeo(new THREE.TorusGeometry(0.76, 0.034, 10, 32)),
        shieldPlateGeo: markSharedGeo(shieldPlateGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.058, 12, 10)),
      };
    } else if (species === 'split') {
      // [SPECIAL] 裂魂墨影：流墨斗篷 + 轻盈有机蝠翼 + 飘逸弧面符带
      const bodyGeo = new THREE.ConeGeometry(0.30, 1.24, 16, 8);
      const sp = bodyGeo.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        const y = sp.getY(i);
        const x = sp.getX(i), z = sp.getZ(i);
        const ang = Math.atan2(z, x);
        const tBot = Math.max(0, Math.min(1, (0.62 - y) / 1.24));
        const pinch = 1.0 - 0.16 * Math.sin(tBot * Math.PI);
        const tat = 1.0 + 0.24 * Math.pow(tBot, 1.5) * Math.sin(ang * 4.0 + tBot * 2.2);
        sp.setX(i, x * pinch * tat);
        sp.setZ(i, z * pinch * tat);
      }
      bodyGeo.computeVertexNormals();
      const talismanGeo = createSweptPanelGeo(0.15, 0.13, 0.44, -0.07, 0.02, 6);
      talismanGeo.translate(0, 0.22, 0);
      geos = {
        bodyGeo: markSharedGeo(bodyGeo),
        wingGeo: markSharedGeo(createBatWingGeo(0.92, 0.52)),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(0.23, 0.96, 1.08, 0.98, 14, 12)),
        hornGeo: markSharedGeo(createSweptFinGeo(0.062, 0.50, 12, 6, -0.10, 0.90)),
        talismanGeo: markSharedGeo(talismanGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.054, 12, 10)),
      };
    } else if (species === 'mini') {
      // 分裂敏捷小蝠影：柔润墨滴躯 + 流线轻翼
      const bodyGeo = new THREE.ConeGeometry(0.25, 0.84, 14, 6);
      const mp = bodyGeo.attributes.position;
      for (let i = 0; i < mp.count; i++) {
        const y = mp.getY(i);
        const ang = Math.atan2(mp.getZ(i), mp.getX(i));
        const tBot = Math.max(0, Math.min(1, (0.42 - y) / 0.84));
        const flow = 1.0 + 0.18 * Math.pow(tBot, 1.4) * Math.sin(ang * 3.0 + tBot * 2.0);
        mp.setX(i, mp.getX(i) * flow);
        mp.setZ(i, mp.getZ(i) * flow);
      }
      bodyGeo.computeVertexNormals();
      geos = {
        bodyGeo: markSharedGeo(bodyGeo),
        wingGeo: markSharedGeo(createBatWingGeo(0.62, 0.36)),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(0.18, 0.96, 1.05, 0.98, 14, 12)),
        hornGeo: markSharedGeo(createSweptFinGeo(0.044, 0.28, 10, 5, -0.06, 0.88)),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(0.048, 12, 10)),
      };
    } else {
      // wraith (双角流翼蝠影魔) & boss (剑冢妖尊 1.9×：巨型流线象牙弯角 + 朱金妖轮)
      const isBoss = species === 'boss';
      const hLen = isBoss ? 1.38 : 1.18;
      const bodyGeo = new THREE.ConeGeometry(isBoss ? 0.44 : 0.33, hLen, 16, 8);
      const bp = bodyGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const y = bp.getY(i);
        const x = bp.getX(i);
        const z = bp.getZ(i);
        const ang = Math.atan2(z, x);
        const tBot = Math.max(0, Math.min(1, (hLen * 0.5 - y) / hLen));
        const tatter = 1.0 + 0.24 * Math.pow(tBot, 1.45) * Math.sin(ang * 5.0 + tBot * 2.4);
        bp.setX(i, x * tatter);
        bp.setZ(i, z * tatter);
      }
      bodyGeo.computeVertexNormals();
      const hornGeo = isBoss
        ? createTaperedCurveGeo([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.24, 0.20, 0.04),
            new THREE.Vector3(0.46, 0.56, -0.06),
            new THREE.Vector3(0.32, 0.92, 0.08),
          ], 16, 0.095, 0.020, 12, 0.015)
        : createTaperedCurveGeo([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.12, 0.16, 0.02),
            new THREE.Vector3(0.20, 0.38, -0.04),
          ], 12, 0.062, 0.014, 10, 0.008);
      geos = {
        bodyGeo: markSharedGeo(bodyGeo),
        wingGeo: markSharedGeo(createBatWingGeo(isBoss ? 1.32 : 0.98, isBoss ? 0.72 : 0.56)),
        pauldronGeo: markSharedGeo(createOrganicEllipsoidGeo(isBoss ? 0.30 : 0.20, 1.08, 0.92, 1.04, 14, 12)),
        headGeo: markSharedGeo(createOrganicEllipsoidGeo(isBoss ? 0.29 : 0.23, 0.96, 1.04, 0.98, 14, 12)),
        hornGeo: markSharedGeo(hornGeo),
        eyeGeo: markSharedGeo(new THREE.SphereGeometry(isBoss ? 0.062 : 0.052, 12, 10)),
        haloOuterGeo: isBoss ? markSharedGeo(new THREE.TorusGeometry(0.98, 0.048, 10, 36)) : null,
        haloGoldGeo: isBoss ? markSharedGeo(new THREE.TorusGeometry(0.76, 0.028, 10, 32)) : null,
        haloInnerGeo: isBoss ? markSharedGeo(new THREE.TorusGeometry(0.52, 0.024, 10, 28)) : null,
        haloSpokeGeo: isBoss ? markSharedGeo(createOrganicLimbGeo(0.014, 0.022, 0.96, 8, 4, 0, 0.32)) : null,
        haloGemGeo: isBoss ? markSharedGeo(new THREE.SphereGeometry(0.082, 12, 10)) : null,
      };
    }

    demonSharedGeos[species] = geos;
    return geos;
  }

  /* ==========================================================================
     2B. 博物馆级宣纸渗化泼墨妖兽手绘引擎（256x256 常规/精英，320x320 首领妖王）
         初始化一次按物种缓存 Canvas & CanvasTexture，零每帧分配，彻底告别几何球柱玩具感
     ========================================================================== */
  const _paintedInkMobCanvasCache = Object.create(null);
  const _paintedInkMobTexCache = Object.create(null);
  const _paintedInkAuraCanvasCache = Object.create(null);
  const _paintedInkAuraMatCache = Object.create(null);
  const _mobContactShadowMatCache = Object.create(null);
  let _paintedMobSharedGeos = null;

  function normalizeSumiSpecies(species) {
    const raw = String(species || 'split').trim().toLowerCase();
    if (root.InkExpansion?.names[raw]) return raw;
    if (raw === 'fox' || raw === 'beast' || raw === 'flame_fox') return 'flame_fox';
    if (raw === 'puppet' || raw === 'bamboo_puppet') return 'bamboo_puppet';
    if (raw === 'toad' || raw === 'ink_toad') return 'ink_toad';
    if (raw === 'spider' || raw === 'spider_demon') return 'spider_demon';
    if (raw === 'boar' || raw === 'boar_demon') return 'boar_demon';
    if (raw === 'serpent' || raw === 'serpent_demon') return 'serpent_demon';
    if (raw === 'sword_ghost' || raw === 'ghost') return 'sword_ghost';
    if (raw === 'golem') return 'golem';
    if (raw === 'wraith' || raw === 'normal' || raw === 'frost_wraith') return 'frost_wraith';
    if (raw === 'lotus' || raw === 'lotus_demon') return 'lotus_demon';
    if (raw === 'shield') return 'shield';
    if (raw === 'treasure') return 'treasure';
    if (raw === 'mini') return 'mini';
    if (raw === 'boss') return 'boss';
    return 'split';
  }

  function hashSumiSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'ink');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function makeSumiRng(seed) {
    let state = (seed >>> 0) || 1337;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function paintSumiMobCanvas(species, elite = false, isBoss = false) {
    if (typeof document === 'undefined') return null;
    const sp = normalizeSumiSpecies(species);
    if (root.InkBestiary) {
      return root.InkBestiary.frame(isBoss ? 'boss' : sp, 'idle', 0, elite && !isBoss).canvas;
    }
    const bossFlag = Boolean(isBoss || sp === 'boss');
    const eliteFlag = Boolean(elite && !bossFlag);
    const S = bossFlag ? 320 : 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, S, S);
    const u = S / 256;
    const rng = makeSumiRng(hashSumiSeed(`${sp}|${eliteFlag ? 1 : 0}|${bossFlag ? 1 : 0}`));

    // 1. 宣纸渗化柔湿墨晕（椭圆径向渐变，无任何生硬边缘）
    const wetWash = (x, y, rx, ry, rot, c0, c1, c2 = 'rgba(20,18,16,0)') => {
      ctx.save();
      ctx.translate(x * u, y * u);
      ctx.rotate(rot);
      ctx.scale(Math.max(1, rx * u), Math.max(1, ry * u));
      const g = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1.0);
      g.addColorStop(0.0, c0);
      g.addColorStop(0.55, c1);
      g.addColorStop(1.0, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // 2. 羽化焦/浓/淡墨笔触（自带外渗模糊阴影，呈现宣纸吸水笔意）
    const inkCurve = (x0, y0, cx1, cy1, x1, y1, w, col, blur = 12, alpha = 0.92, blurCol = 'rgba(20,18,16,0.65)') => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, w * u);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = blurCol;
      ctx.shadowBlur = blur * u;
      ctx.beginPath();
      ctx.moveTo(x0 * u, y0 * u);
      ctx.quadraticCurveTo(cx1 * u, cy1 * u, x1 * u, y1 * u);
      ctx.stroke();
      ctx.restore();
    };

    // 3. 书法收锋粗细渐变笔触（起笔顿墨、行笔丰润、出锋虚散）
    const taperStroke = (x0, y0, cx1, cy1, x1, y1, w0, w1, col, blur = 11, alpha = 0.92, blurCol = 'rgba(20,18,16,0.65)') => {
      const steps = 14;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = blurCol;
      ctx.shadowBlur = blur * u;
      let px = x0;
      let py = y0;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const nx = mt * mt * x0 + 2 * mt * t * cx1 + t * t * x1;
        const ny = mt * mt * y0 + 2 * mt * t * cy1 + t * t * y1;
        const w = w0 + (w1 - w0) * Math.pow(t, 0.85);
        ctx.lineWidth = Math.max(0.8, w * u);
        ctx.beginPath();
        ctx.moveTo(px * u, py * u);
        ctx.lineTo(nx * u, ny * u);
        ctx.stroke();
        px = nx;
        py = ny;
      }
      ctx.restore();
    };

    // 4. 飞白枯笔扫锋（多缕微颤毛笔丝锋，造就苍劲疾速感）
    const feibaiArc = (x0, y0, cx1, cy1, x1, y1, spread, strands, col, alpha = 0.68, blur = 6) => {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(20,18,16,0.48)';
      ctx.shadowBlur = blur * u;
      for (let i = 0; i < strands; i++) {
        const frac = strands > 1 ? (i / (strands - 1) - 0.5) : 0;
        const off = frac * spread;
        const j0 = (rng() - 0.5) * spread * 0.28;
        const j1 = (rng() - 0.5) * spread * 0.42;
        const j2 = (rng() - 0.5) * spread * 0.32;
        ctx.globalAlpha = alpha * (0.45 + 0.55 * (1 - Math.abs(frac) * 1.4));
        ctx.lineWidth = Math.max(0.9, (1.1 + (1 - Math.abs(frac)) * 2.4) * u);
        ctx.beginPath();
        ctx.moveTo((x0 + j0) * u, (y0 + off * 0.55) * u);
        ctx.quadraticCurveTo((cx1 + off * 0.45 + j1) * u, (cy1 + off + j1 * 0.6) * u, (x1 + j2) * u, (y1 + off * 0.72) * u);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 5. 泼墨柔形体（带厚重宣纸渗化外晕，彻底消除硬几何边界）
    const softInkShape = (drawPathFn, fillStyle, blur = 14, blurCol = 'rgba(20,18,16,0.68)', alpha = 0.94) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fillStyle;
      ctx.shadowColor = blurCol;
      ctx.shadowBlur = blur * u;
      ctx.beginPath();
      drawPathFn(ctx, u);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // 6. 飞溅水墨点滴与散墨晕点（强化手绘灵动气韵）
    const inkSplatter = (cx, cy, rMin, rMax, count, col, maxR = 4.6, alphaBase = 0.72) => {
      ctx.save();
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 4.5 * u;
      for (let i = 0; i < count; i++) {
        const a = rng() * Math.PI * 2;
        const rr = rMin + rng() * (rMax - rMin);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr * 0.92;
        const rad = (0.9 + Math.pow(rng(), 1.6) * maxR);
        ctx.globalAlpha = alphaBase * (0.35 + rng() * 0.65);
        ctx.beginPath();
        ctx.arc(px * u, py * u, rad * u, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // 7. 矿彩点睛妖瞳（远距 camDist=57.5 依旧一眼锐利辨识）
    const demonEye = (x, y, r, col = '#e8452c', halo = 'rgba(232,69,44,0.65)', core = '#fff4d6') => {
      wetWash(x, y, r * 3.1, r * 2.5, 0, halo, 'rgba(232,69,44,0.16)', 'rgba(232,69,44,0)');
      ctx.save();
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = r * 2.1 * u;
      ctx.beginPath();
      ctx.arc(x * u, y * u, r * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc((x + r * 0.14) * u, (y - r * 0.16) * u, r * 0.44 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // ========================================================================
    // LAYER A: 宣纸外渗模糊淡墨云雾晕底（每尊妖兽皆以柔雾起笔，零生硬轮廓）
    // ========================================================================
    const auraPalette = (() => {
      if (bossFlag) return ['rgba(36,14,14,0.46)', 'rgba(156,40,26,0.28)'];
      if (sp === 'flame_fox' || sp === 'lotus_demon') return ['rgba(52,18,16,0.36)', 'rgba(162,46,30,0.24)'];
      if (sp === 'frost_wraith') return ['rgba(36,68,90,0.34)', 'rgba(110,178,208,0.22)'];
      if (sp === 'ink_toad') return ['rgba(34,48,32,0.38)', 'rgba(66,88,54,0.22)'];
      if (sp === 'serpent_demon') return ['rgba(20,46,52,0.38)', 'rgba(48,108,116,0.22)'];
      if (sp === 'treasure') return ['rgba(128,90,22,0.36)', 'rgba(220,174,64,0.24)'];
      if (sp === 'bamboo_puppet') return ['rgba(44,32,22,0.38)', 'rgba(84,64,42,0.20)'];
      return ['rgba(20,20,24,0.40)', 'rgba(54,48,52,0.20)'];
    })();

    wetWash(128, 142, 92, 74, -0.08, auraPalette[0], auraPalette[1]);
    wetWash(112, 126, 68, 62, 0.25, auraPalette[1], 'rgba(24,20,18,0.08)');
    wetWash(148, 154, 66, 52, -0.22, auraPalette[1], 'rgba(24,20,18,0.06)');
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + rng() * 0.45;
      wetWash(
        128 + Math.cos(a) * (36 + rng() * 24),
        136 + Math.sin(a) * (30 + rng() * 20),
        28 + rng() * 22,
        22 + rng() * 18,
        rng() * Math.PI,
        'rgba(22,20,20,0.22)',
        'rgba(28,24,22,0.07)'
      );
    }

    // 精英妖物：外围手绘熏朱砂淡墨飞白弧（衬托精英气场，绝非几何圆环）
    if (eliteFlag) {
      feibaiArc(46, 174, 42, 72, 126, 44, 10, 5, 'rgba(176,52,32,0.52)', 0.56, 8);
      feibaiArc(138, 46, 214, 78, 206, 174, 10, 5, 'rgba(196,138,44,0.42)', 0.48, 8);
      inkSplatter(128, 134, 62, 94, 14, 'rgba(176,52,32,0.62)', 3.6, 0.65);
    }

    // ========================================================================
    // LAYER B & C: 14 大山海异兽 + 镇域妖王 Boss 泼墨写意主体与矿彩点睛
    // ========================================================================
    if (bossFlag) {
      // 14. 镇域妖王 Boss Sovereign：宏大泼墨妖尊 + 手绘朱金「圆相」书法大光轮 + 巨角妖焰
      wetWash(128, 128, 108, 102, 0, 'rgba(26,12,12,0.56)', 'rgba(154,36,24,0.24)');

      // 背后宏大手绘朱砂鎏金「圆相」书法大光轮（带顿挫起笔与飞白断口）
      for (let pass = 0; pass < 3; pass++) {
        ctx.save();
        ctx.strokeStyle = pass === 0 ? 'rgba(164,42,26,0.68)' : pass === 1 ? 'rgba(218,164,56,0.56)' : 'rgba(26,18,16,0.62)';
        ctx.lineWidth = (pass === 0 ? 13 : pass === 1 ? 6.5 : 4.2) * u;
        ctx.lineCap = 'round';
        ctx.shadowColor = pass === 1 ? 'rgba(228,176,66,0.65)' : 'rgba(168,42,26,0.68)';
        ctx.shadowBlur = (pass === 0 ? 16 : 9) * u;
        ctx.beginPath();
        const rBase = 88 - pass * 4.5;
        const startA = -Math.PI * 0.72 + pass * 0.14;
        const endA = Math.PI * 1.12 - pass * 0.08;
        for (let k = 0; k <= 44; k++) {
          const t = k / 44;
          const a = startA + (endA - startA) * t;
          const wobble = Math.sin(a * 5.0 + pass) * 3.2 + Math.cos(a * 9.0) * 1.6;
          const px = 128 + Math.cos(a) * (rBase + wobble);
          const py = 122 + Math.sin(a) * (rBase + wobble);
          if (k === 0) ctx.moveTo(px * u, py * u);
          else ctx.lineTo(px * u, py * u);
        }
        ctx.stroke();
        ctx.restore();
      }
      feibaiArc(44, 152, 26, 74, 104, 34, 11, 5, 'rgba(188,52,32,0.58)', 0.62, 7);
      feibaiArc(152, 34, 232, 76, 212, 156, 11, 5, 'rgba(226,174,62,0.52)', 0.56, 7);

      // 魔尊披风与泼墨妖翼（左右狂放扫墨羽化）
      feibaiArc(118, 124, 62, 92, 26, 126, 26, 8, '#1b1518', 0.84, 14);
      feibaiArc(138, 124, 194, 92, 230, 126, 26, 8, '#1b1518', 0.84, 14);
      feibaiArc(116, 136, 70, 144, 34, 178, 18, 6, '#7a221c', 0.68, 12);
      feibaiArc(140, 136, 186, 144, 222, 178, 18, 6, '#7a221c', 0.68, 12);

      // 巍峨泼墨妖尊躯干（浓焦墨肩甲溶解入下端玄墨烟云）
      softInkShape((c2, k) => {
        c2.moveTo(128 * k, 74 * k);
        c2.bezierCurveTo(166 * k, 80 * k, 186 * k, 116 * k, 174 * k, 168 * k);
        c2.quadraticCurveTo(156 * k, 206 * k, 128 * k, 216 * k);
        c2.quadraticCurveTo(100 * k, 206 * k, 82 * k, 168 * k);
        c2.bezierCurveTo(70 * k, 116 * k, 90 * k, 80 * k, 128 * k, 74 * k);
      }, '#191416', 18, 'rgba(22,12,12,0.78)', 0.96);

      // 胸口熏朱妖莲烈纹与枯笔骨铠
      wetWash(128, 142, 34, 38, 0, 'rgba(186,46,28,0.64)', 'rgba(232,148,54,0.22)');
      feibaiArc(92, 122, 128, 146, 164, 122, 12, 5, '#d49d3a', 0.64, 6);
      taperStroke(128, 116, 126, 144, 128, 176, 7, 1.5, '#e84930', 10, 0.82, 'rgba(232,73,48,0.7)');

      // 巍峨弯曲象牙焦墨双魔角（外晕模糊、角尖凌厉）
      taperStroke(108, 86, 70, 62, 62, 26, 15, 2.2, '#221a18', 12, 0.94);
      taperStroke(108, 86, 74, 64, 65, 30, 8, 1.4, '#efe6d4', 6, 0.84, 'rgba(239,230,212,0.45)');
      taperStroke(148, 86, 186, 62, 194, 26, 15, 2.2, '#221a18', 12, 0.94);
      taperStroke(148, 86, 182, 64, 191, 30, 8, 1.4, '#efe6d4', 6, 0.84, 'rgba(239,230,212,0.45)');

      // 妖尊首冠与双炽金朱砂魔瞳
      softInkShape((c2, k) => {
        c2.moveTo(128 * k, 64 * k);
        c2.quadraticCurveTo(152 * k, 74 * k, 148 * k, 102 * k);
        c2.quadraticCurveTo(128 * k, 118 * k, 108 * k, 102 * k);
        c2.quadraticCurveTo(104 * k, 74 * k, 128 * k, 64 * k);
      }, '#141012', 12, 'rgba(18,12,12,0.75)', 0.98);
      demonEye(116, 94, 5.4, '#ff4d2e', 'rgba(255,90,46,0.78)', '#fff5cc');
      demonEye(140, 94, 5.4, '#ff4d2e', 'rgba(255,90,46,0.78)', '#fff5cc');
      demonEye(128, 78, 3.6, '#f6c344', 'rgba(246,195,68,0.72)', '#ffffff');

      inkSplatter(128, 126, 56, 104, 26, '#1b1416', 5.2, 0.78);
      inkSplatter(128, 122, 64, 102, 16, '#c43822', 4.4, 0.72);
    } else if (sp === 'flame_fox') {
      // 1. 九尾赤狐：低伏灵动松烟赤狐 + 5 条扇展熏朱砂与宣白水墨羽尾（尾尖渗化入雾）+ 尖耳炽瞳
      const tails = [
        { cx: 64, cy: 112, ex: 34, ey: 70, w: 20, col: '#9e2e1e' },
        { cx: 74, cy: 90,  ex: 58, ey: 44, w: 22, col: '#b83c24' },
        { cx: 92, cy: 76,  ex: 92, ey: 34, w: 23, col: '#a83420' },
        { cx: 114, cy: 78, ex: 130, ey: 42, w: 21, col: '#8d2a1c' },
        { cx: 56, cy: 138, ex: 26, ey: 116, w: 18, col: '#7a241a' },
      ];
      for (let i = 0; i < tails.length; i++) {
        const t = tails[i];
        wetWash(t.ex + 10, t.ey + 12, 24, 18, -0.4 + i * 0.25, 'rgba(184,60,36,0.34)', 'rgba(238,228,210,0.18)');
        taperStroke(108, 154, t.cx, t.cy, t.ex, t.ey, t.w * 0.72, t.w * 0.96, t.col, 14, 0.86, 'rgba(148,42,26,0.58)');
        feibaiArc(104, 150, t.cx, t.cy, t.ex - 4, t.ey - 4, 14, 5, '#efe6d4', 0.68, 9);
        wetWash(t.ex, t.ey, 15, 13, 0, 'rgba(246,240,228,0.72)', 'rgba(246,240,228,0.18)');
      }
      // 柔墨狐躯（浓焦墨脊背 + 熏朱砂腹韵 + 宣白颈毛湿染）
      softInkShape((c2, k) => {
        c2.moveTo(86 * k, 174 * k);
        c2.bezierCurveTo(96 * k, 134 * k, 142 * k, 124 * k, 176 * k, 138 * k);
        c2.quadraticCurveTo(192 * k, 156 * k, 176 * k, 180 * k);
        c2.quadraticCurveTo(136 * k, 194 * k, 86 * k, 174 * k);
      }, '#281816', 15, 'rgba(32,16,14,0.72)', 0.94);
      wetWash(148, 152, 34, 24, -0.18, 'rgba(166,48,30,0.68)', 'rgba(120,34,22,0.16)');
      wetWash(166, 150, 22, 18, 0.15, 'rgba(242,235,220,0.76)', 'rgba(242,235,220,0.14)');
      // 敏捷四足扫墨
      taperStroke(168, 168, 184, 186, 198, 200, 11, 3.0, '#1e1413', 9, 0.9);
      taperStroke(112, 172, 98, 188, 86, 202, 12, 3.2, '#1e1413', 9, 0.88);
      // 尖锐狐首与竖立双狐耳
      softInkShape((c2, k) => {
        c2.moveTo(154 * k, 118 * k);
        c2.quadraticCurveTo(188 * k, 114 * k, 212 * k, 134 * k);
        c2.quadraticCurveTo(188 * k, 152 * k, 156 * k, 144 * k);
      }, '#221514', 11, 'rgba(24,14,12,0.72)', 0.96);
      taperStroke(166, 122, 156, 98, 152, 82, 12, 2.0, '#1c1211', 8, 0.95);
      taperStroke(182, 120, 182, 94, 188, 78, 12, 2.0, '#1c1211', 8, 0.95);
      taperStroke(168, 116, 160, 100, 157, 89, 5, 1.2, '#c84228', 5, 0.78, 'rgba(200,66,40,0.5)');
      taperStroke(182, 115, 182, 98, 186, 87, 5, 1.2, '#c84228', 5, 0.78, 'rgba(200,66,40,0.5)');
      demonEye(184, 131, 4.4, '#f4b83d', 'rgba(232,69,44,0.72)', '#fff8dc');
      inkSplatter(92, 102, 34, 86, 18, '#b83c24', 3.8, 0.7);
      inkSplatter(146, 146, 42, 84, 12, '#1e1514', 3.2, 0.65);
    } else if (sp === 'bamboo_puppet') {
      // 2. 百年枯槐：苍劲枯笔古树妖干 + 狂扫墨枝 + 模糊苔赭晕染 + 垂藤朱叶飞溅 + 树洞炽珀独眼
      wetWash(128, 178, 66, 32, 0, 'rgba(34,26,18,0.44)', 'rgba(66,78,44,0.18)');
      // 苍劲扭曲主树干（枯笔焦墨 + 苔赭湿染）
      softInkShape((c2, k) => {
        c2.moveTo(96 * k, 206 * k);
        c2.bezierCurveTo(102 * k, 162 * k, 92 * k, 122 * k, 108 * k, 84 * k);
        c2.quadraticCurveTo(132 * k, 68 * k, 152 * k, 90 * k);
        c2.bezierCurveTo(156 * k, 132 * k, 154 * k, 168 * k, 168 * k, 206 * k);
        c2.quadraticCurveTo(130 * k, 214 * k, 96 * k, 206 * k);
      }, '#271e16', 15, 'rgba(28,20,14,0.74)', 0.95);
      feibaiArc(108, 198, 118, 142, 114, 92, 14, 6, '#140f0b', 0.76, 6);
      feibaiArc(146, 198, 138, 146, 144, 94, 12, 5, '#52402b', 0.62, 6);
      wetWash(114, 132, 24, 28, 0.2, 'rgba(78,94,52,0.46)', 'rgba(78,94,52,0.08)');
      // 狂扫三叉枯枝与下垂枯墨藤蔓
      taperStroke(112, 104, 72, 84, 34, 52, 15, 2.2, '#1e1610', 11, 0.94);
      taperStroke(130, 86, 136, 54, 154, 28, 13, 2.0, '#1e1610', 11, 0.92);
      taperStroke(146, 108, 186, 86, 222, 64, 14, 2.2, '#1e1610', 11, 0.94);
      taperStroke(76, 80, 56, 112, 46, 156, 4.2, 1.0, '#2a2219', 7, 0.72);
      taperStroke(184, 90, 202, 124, 208, 164, 4.2, 1.0, '#2a2219', 7, 0.72);
      // 抓地枯根溶解入雾
      taperStroke(106, 194, 78, 204, 54, 216, 12, 2.5, '#1d1510', 10, 0.86);
      taperStroke(154, 194, 182, 206, 206, 216, 12, 2.5, '#1d1510', 10, 0.86);
      // 朱砂枯叶泼溅 + 树洞炽珀独眼
      inkSplatter(62, 68, 4, 38, 12, '#a83222', 4.8, 0.78);
      inkSplatter(192, 74, 4, 38, 12, '#b83c26', 4.6, 0.76);
      inkSplatter(146, 44, 4, 32, 8, '#9e2e1d', 4.2, 0.72);
      wetWash(130, 126, 15, 19, 0, 'rgba(10,8,6,0.92)', 'rgba(18,14,10,0.4)');
      demonEye(131, 126, 5.4, '#f4b83d', 'rgba(244,184,61,0.78)', '#fff9dc');
      inkSplatter(128, 128, 48, 88, 12, '#241b14', 3.4, 0.58);
    } else if (sp === 'ink_toad') {
      // 3. 吞雾巨蟾：宽阔苔墨焦墨蹲踞巨蟾 + 模糊淡宣雾腹 + 湿墨斑背 + 吞雾墨烟 + 双金瞳
      wetWash(128, 178, 86, 40, 0, 'rgba(26,34,24,0.52)', 'rgba(62,84,48,0.18)');
      softInkShape((c2, k) => {
        c2.moveTo(52 * k, 168 * k);
        c2.bezierCurveTo(54 * k, 106 * k, 108 * k, 84 * k, 164 * k, 96 * k);
        c2.bezierCurveTo(208 * k, 106 * k, 214 * k, 156 * k, 196 * k, 184 * k);
        c2.quadraticCurveTo(128 * k, 206 * k, 52 * k, 168 * k);
      }, '#2c3a24', 18, 'rgba(24,34,22,0.74)', 0.94);
      // 湿墨背部泼点与苔青斑晕
      wetWash(104, 126, 42, 28, -0.25, 'rgba(22,28,20,0.68)', 'rgba(78,100,56,0.22)');
      wetWash(148, 120, 34, 24, 0.18, 'rgba(92,114,62,0.55)', 'rgba(42,56,34,0.12)');
      // 模糊淡宣气囊鼓腹
      wetWash(154, 168, 44, 24, 0.08, 'rgba(232,226,208,0.72)', 'rgba(210,204,184,0.18)');
      // 粗壮蹲踞蟾足溶解入地面雾墨
      taperStroke(74, 166, 56, 188, 42, 202, 18, 6, '#1f291c', 12, 0.88);
      taperStroke(174, 172, 194, 190, 210, 198, 16, 5, '#1f291c', 12, 0.88);
      // 巨口吞吐水墨雾丝
      feibaiArc(196, 148, 220, 134, 236, 108, 14, 5, 'rgba(220,224,212,0.58)', 0.62, 9);
      inkCurve(150, 152, 180, 158, 204, 146, 4.5, '#161d14', 6, 0.82);
      // 隆起双眉与炯炯金蟾巨瞳
      wetWash(144, 102, 18, 14, 0, 'rgba(26,34,22,0.88)', 'rgba(26,34,22,0.15)');
      wetWash(176, 106, 17, 14, 0, 'rgba(26,34,22,0.88)', 'rgba(26,34,22,0.15)');
      demonEye(146, 102, 5.2, '#f4b83d', 'rgba(244,184,61,0.75)', '#fff9dc');
      demonEye(178, 106, 5.0, '#f4b83d', 'rgba(244,184,61,0.75)', '#fff9dc');
      inkSplatter(124, 140, 44, 88, 18, '#283622', 4.6, 0.68);
    } else if (sp === 'spider_demon') {
      // 4. 蚀骨玄蛛：黑曜石泼墨硕腹溶入黑烟 + 8 条狂扫枯笔书法长蛛足（足尖化烟）+ 朱砂漏斗印 + 4 赤瞳
      wetWash(118, 128, 74, 58, -0.1, 'rgba(18,14,22,0.56)', 'rgba(84,26,34,0.20)');
      // 8 条极具张力的枯笔书法弧形蛛足（左右各 4 条，由浓转虚化作飞白墨丝）
      const leftLegs = [
        [114, 136, 62, 82, 26, 118],
        [112, 144, 54, 112, 22, 156],
        [116, 152, 60, 152, 34, 198],
        [124, 156, 82, 174, 62, 214],
      ];
      const rightLegs = [
        [150, 134, 196, 78, 228, 112],
        [154, 142, 206, 108, 234, 152],
        [150, 150, 202, 148, 224, 196],
        [144, 156, 184, 174, 198, 214],
      ];
      for (const leg of leftLegs.concat(rightLegs)) {
        taperStroke(leg[0], leg[1], leg[2], leg[3], leg[4], leg[5], 9.5, 1.4, '#18141c', 10, 0.92);
        feibaiArc(leg[2], leg[3], (leg[2] + leg[4]) * 0.5, (leg[3] + leg[5]) * 0.5, leg[4], leg[5], 7, 3, '#3c242c', 0.54, 6);
      }
      // 泼墨硕大黑曜石蛛腹（带柔晕溶解）
      softInkShape((c2, k) => {
        c2.moveTo(106 * k, 84 * k);
        c2.bezierCurveTo(144 * k, 76 * k, 162 * k, 114 * k, 144 * k, 148 * k);
        c2.bezierCurveTo(114 * k, 164 * k, 76 * k, 142 * k, 82 * k, 106 * k);
        c2.quadraticCurveTo(86 * k, 88 * k, 106 * k, 84 * k);
      }, '#19141e', 16, 'rgba(20,14,24,0.80)', 0.96);
      // 腹背熏朱砂毒蚀漏斗印
      softInkShape((c2, k) => {
        c2.moveTo(106 * k, 98 * k);
        c2.lineTo(126 * k, 98 * k);
        c2.lineTo(116 * k, 116 * k);
        c2.lineTo(126 * k, 132 * k);
        c2.lineTo(106 * k, 132 * k);
        c2.lineTo(116 * k, 116 * k);
      }, '#c83a24', 9, 'rgba(200,58,36,0.72)', 0.90);
      // 头胸部与 4 枚血红赤瞳
      softInkShape((c2, k) => {
        c2.moveTo(132 * k, 136 * k);
        c2.quadraticCurveTo(166 * k, 128 * k, 174 * k, 152 * k);
        c2.quadraticCurveTo(156 * k, 174 * k, 128 * k, 162 * k);
      }, '#141018', 11, 'rgba(18,12,22,0.78)', 0.96);
      demonEye(152, 148, 3.8, '#e8452c', 'rgba(232,69,44,0.75)', '#fff2d0');
      demonEye(164, 150, 3.6, '#e8452c', 'rgba(232,69,44,0.75)', '#fff2d0');
      demonEye(146, 156, 2.7, '#f06438', 'rgba(232,69,44,0.65)', '#fff2d0');
      demonEye(168, 158, 2.7, '#f06438', 'rgba(232,69,44,0.65)', '#fff2d0');
      inkSplatter(128, 140, 48, 96, 20, '#1a141f', 3.6, 0.68);
    } else if (sp === 'boar_demon') {
      // 5. 黑风妖彘：狂猛冲锋大黑彘，粗犷飞白枯笔刚鬃 + 拖尾黑风墨云 + 宣白弯钩巨獠牙 + 血瞳
      wetWash(82, 136, 74, 48, -0.1, 'rgba(22,18,16,0.48)', 'rgba(54,40,32,0.18)');
      feibaiArc(118, 116, 62, 110, 20, 126, 28, 8, '#201916', 0.72, 11);
      feibaiArc(118, 152, 68, 158, 24, 174, 20, 6, '#2a201b', 0.62, 10);
      // 魁梧前倾冲锋彘躯（泼墨焦黑 + 飞白鬃毛脊线）
      softInkShape((c2, k) => {
        c2.moveTo(68 * k, 166 * k);
        c2.bezierCurveTo(68 * k, 108 * k, 126 * k, 82 * k, 178 * k, 106 * k);
        c2.bezierCurveTo(208 * k, 120 * k, 214 * k, 156 * k, 188 * k, 176 * k);
        c2.quadraticCurveTo(132 * k, 194 * k, 68 * k, 166 * k);
      }, '#1f1815', 16, 'rgba(22,16,14,0.78)', 0.96);
      feibaiArc(88, 104, 124, 72, 168, 92, 18, 7, '#140f0d', 0.86, 8);
      feibaiArc(100, 124, 146, 118, 184, 134, 22, 6, '#48372c', 0.56, 7);
      // 疾奔四蹄扫墨
      taperStroke(166, 168, 184, 188, 198, 204, 14, 4, '#181210', 9, 0.92);
      taperStroke(102, 170, 86, 190, 72, 206, 14, 4, '#181210', 9, 0.90);
      // 凌厉宣白双弯獠牙（书法出锋）
      taperStroke(184, 160, 212, 148, 224, 112, 10, 1.8, '#f4ede0', 7, 0.96, 'rgba(244,237,224,0.55)');
      taperStroke(174, 166, 200, 160, 214, 130, 8.5, 1.6, '#e8decb', 6, 0.90, 'rgba(232,222,203,0.45)');
      demonEye(178, 132, 4.8, '#e8452c', 'rgba(232,69,44,0.78)', '#fff5d4');
      inkSplatter(104, 136, 46, 94, 20, '#1c1512', 4.4, 0.72);
    } else if (sp === 'serpent_demon') {
      // 6. 寒渊玄蛟：优雅 S 形墨青松烟游龙巨笔触 + 湿染水雾鳞韵 + 书法龙须象牙角 + 赤瞳
      wetWash(124, 144, 78, 68, 0.14, 'rgba(24,62,68,0.40)', 'rgba(66,136,142,0.18)');
      // 主 S 形玄蛟龙身（一气呵成的粗笔回锋盘绕）
      taperStroke(44, 194, 76, 152, 126, 168, 8, 24, '#1b363c', 15, 0.92, 'rgba(20,44,48,0.72)');
      taperStroke(126, 168, 188, 186, 178, 132, 25, 22, '#224a52', 15, 0.94, 'rgba(24,54,60,0.72)');
      taperStroke(178, 132, 166, 86, 108, 96, 22, 18, '#1a3c44', 14, 0.95, 'rgba(20,46,52,0.72)');
      taperStroke(108, 96, 126, 68, 172, 74, 18, 16, '#152a30', 12, 0.96, 'rgba(18,38,44,0.74)');
      // 湿墨淡青水雾背鳞 + 熏朱砂背鳍飞白
      feibaiArc(62, 176, 132, 176, 174, 138, 12, 5, '#68aeb4', 0.62, 8);
      feibaiArc(170, 122, 134, 82, 114, 96, 12, 4, '#b83a26', 0.66, 8);
      // 狰狞蛟首 + 象牙龙角 + 飘逸书法长须
      softInkShape((c2, k) => {
        c2.moveTo(154 * k, 62 * k);
        c2.quadraticCurveTo(192 * k, 60 * k, 212 * k, 80 * k);
        c2.quadraticCurveTo(186 * k, 96 * k, 156 * k, 86 * k);
      }, '#14262c', 11, 'rgba(18,36,42,0.74)', 0.96);
      taperStroke(162, 68, 144, 48, 136, 30, 7.5, 1.4, '#efe6d4', 6, 0.92, 'rgba(239,230,212,0.45)');
      taperStroke(174, 68, 166, 46, 166, 28, 6.8, 1.4, '#efe6d4', 6, 0.88, 'rgba(239,230,212,0.45)');
      taperStroke(196, 82, 218, 96, 228, 118, 3.2, 0.8, '#8ecad0', 6, 0.80, 'rgba(142,202,208,0.5)');
      taperStroke(190, 86, 206, 108, 200, 132, 2.8, 0.8, '#dcebe8', 5, 0.72, 'rgba(220,235,232,0.45)');
      demonEye(184, 74, 4.5, '#e8452c', 'rgba(232,69,44,0.78)', '#fff5d4');
      inkSplatter(128, 128, 46, 90, 18, '#245058', 3.8, 0.66);
    } else if (sp === 'sword_ghost') {
      // 7. 剑冢白骨：旋转湿黑墨云中浮现淡宣手绘有角骷髅与肋骨 + 交叉枯笔剑气墨痕
      wetWash(128, 136, 82, 74, 0, 'rgba(18,20,28,0.62)', 'rgba(42,48,66,0.22)');
      // 下摆飘散墨云残袍
      feibaiArc(128, 134, 78, 166, 48, 212, 24, 7, '#181a24', 0.82, 14);
      feibaiArc(128, 134, 178, 166, 208, 212, 24, 7, '#181a24', 0.82, 14);
      // 交叉凌厉枯笔剑气斩痕（熏朱与银白墨光）
      taperStroke(36, 192, 126, 128, 220, 56, 4, 11, '#b83a26', 12, 0.78, 'rgba(184,58,38,0.68)');
      feibaiArc(42, 188, 128, 126, 216, 60, 9, 4, '#f0e9da', 0.76, 7);
      taperStroke(220, 190, 130, 128, 36, 58, 4, 10, '#2a3040', 12, 0.82, 'rgba(32,38,52,0.7)');
      feibaiArc(214, 186, 128, 126, 42, 62, 8, 4, '#dcd6c8', 0.68, 7);
      // 淡宣墨绘鬼骨骷髅与枯笔肋骨
      softInkShape((c2, k) => {
        c2.moveTo(128 * k, 62 * k);
        c2.bezierCurveTo(160 * k, 64 * k, 166 * k, 102 * k, 146 * k, 122 * k);
        c2.quadraticCurveTo(128 * k, 132 * k, 110 * k, 122 * k);
        c2.bezierCurveTo(90 * k, 102 * k, 96 * k, 64 * k, 128 * k, 62 * k);
      }, '#ede5d4', 12, 'rgba(20,18,16,0.75)', 0.94);
      // 骷髅双弯焦墨角
      taperStroke(106, 76, 82, 58, 76, 36, 9, 1.8, '#222026', 8, 0.92);
      taperStroke(150, 76, 174, 58, 180, 36, 9, 1.8, '#222026', 8, 0.92);
      // 枯笔肋骨弧
      for (let r = 0; r < 3; r++) {
        const ry = 142 + r * 14;
        inkCurve(102 + r * 4, ry, 128, ry + 8, 154 - r * 4, ry, 4.6 - r * 0.6, '#e6decb', 6, 0.78);
      }
      // 空洞眼眶与炽红鬼火瞳
      wetWash(116, 96, 11, 9, 0, 'rgba(14,12,16,0.94)', 'rgba(14,12,16,0.35)');
      wetWash(140, 96, 11, 9, 0, 'rgba(14,12,16,0.94)', 'rgba(14,12,16,0.35)');
      demonEye(116, 96, 4.4, '#e8452c', 'rgba(232,69,44,0.82)', '#fff5d0');
      demonEye(140, 96, 4.4, '#e8452c', 'rgba(232,69,44,0.82)', '#fff5d0');
      inkSplatter(128, 130, 52, 96, 20, '#1a1d26', 3.8, 0.72);
    } else if (sp === 'golem') {
      // 8. 玄甲石傀：豪放「斧劈皴」墨山巨躯 + 雾化岩肩 + 胸口炽熔朱砂裂隙核心
      wetWash(128, 144, 86, 72, 0, 'rgba(34,40,42,0.48)', 'rgba(68,76,76,0.20)');
      // 斧劈皴巨岩躯干（粗砺墨块 + 边缘山岚雾散）
      softInkShape((c2, k) => {
        c2.moveTo(74 * k, 102 * k);
        c2.lineTo(106 * k, 72 * k);
        c2.lineTo(154 * k, 74 * k);
        c2.lineTo(188 * k, 106 * k);
        c2.lineTo(174 * k, 186 * k);
        c2.lineTo(128 * k, 206 * k);
        c2.lineTo(84 * k, 184 * k);
      }, '#2c3336', 17, 'rgba(26,32,34,0.78)', 0.96);
      // 斧劈皴斜向侧锋扫墨明暗面
      feibaiArc(80, 104, 116, 92, 168, 108, 22, 7, '#586264', 0.66, 9);
      feibaiArc(88, 146, 130, 132, 174, 152, 20, 6, '#181d1f', 0.78, 9);
      // 巨岩双肩与浮空双墨拳
      softInkShape((c2, k) => {
        c2.moveTo(42 * k, 132 * k);
        c2.quadraticCurveTo(64 * k, 102 * k, 92 * k, 118 * k);
        c2.quadraticCurveTo(86 * k, 162 * k, 52 * k, 168 * k);
      }, '#384144', 14, 'rgba(26,32,34,0.72)', 0.92);
      softInkShape((c2, k) => {
        c2.moveTo(214 * k, 132 * k);
        c2.quadraticCurveTo(192 * k, 102 * k, 164 * k, 118 * k);
        c2.quadraticCurveTo(170 * k, 162 * k, 204 * k, 168 * k);
      }, '#384144', 14, 'rgba(26,32,34,0.72)', 0.92);
      // 古青铜符纹肩饰
      inkCurve(84, 96, 128, 86, 172, 96, 5.5, '#a88442', 8, 0.78, 'rgba(168,132,66,0.55)');
      // 胸口炽熔朱砂裂隙核心 + 双珀金石眼
      wetWash(128, 138, 28, 30, 0, 'rgba(232,69,44,0.72)', 'rgba(244,184,61,0.28)');
      taperStroke(128, 114, 122, 138, 132, 164, 7, 2.5, '#f4b83d', 11, 0.94, 'rgba(232,69,44,0.8)');
      taperStroke(108, 136, 128, 140, 148, 132, 5, 2.0, '#e8452c', 9, 0.88, 'rgba(232,69,44,0.75)');
      demonEye(116, 94, 4.4, '#f4b83d', 'rgba(244,184,61,0.78)', '#fff9dc');
      demonEye(140, 94, 4.4, '#f4b83d', 'rgba(244,184,61,0.78)', '#fff9dc');
      inkSplatter(128, 138, 56, 96, 16, '#262d30', 4.8, 0.65);
    } else if (sp === 'frost_wraith') {
      // 9. 玄霜冰灵：半透靛青羽化冰雾灵躯 + 虚散下尾 + 漂浮墨晶碎片 + 寒冰亮瞳
      wetWash(128, 126, 76, 74, 0, 'rgba(54,104,132,0.42)', 'rgba(148,214,236,0.22)');
      // 飘逸幽灵主身与虚化尾烟
      softInkShape((c2, k) => {
        c2.moveTo(128 * k, 58 * k);
        c2.bezierCurveTo(168 * k, 68 * k, 174 * k, 118 * k, 156 * k, 162 * k);
        c2.quadraticCurveTo(140 * k, 198 * k, 116 * k, 214 * k);
        c2.quadraticCurveTo(110 * k, 182 * k, 96 * k, 160 * k);
        c2.bezierCurveTo(80 * k, 118 * k, 88 * k, 68 * k, 128 * k, 58 * k);
      }, '#35607a', 18, 'rgba(72,138,172,0.72)', 0.84);
      wetWash(128, 116, 40, 48, 0, 'rgba(182,232,248,0.58)', 'rgba(92,158,188,0.16)');
      // 羽化双冰袖与下摆冰雾
      feibaiArc(108, 108, 66, 124, 34, 152, 18, 6, '#8acae0', 0.72, 10);
      feibaiArc(148, 108, 190, 124, 222, 152, 18, 6, '#8acae0', 0.72, 10);
      feibaiArc(128, 162, 118, 190, 96, 218, 16, 5, '#cbeefa', 0.56, 10);
      // 环绕漂浮手绘冰墨晶棱
      const shards = [[62, 84, -0.35], [194, 86, 0.35], [56, 164, -0.2], [202, 162, 0.25]];
      for (const sh of shards) {
        ctx.save();
        ctx.translate(sh[0] * u, sh[1] * u);
        ctx.rotate(sh[2]);
        ctx.fillStyle = 'rgba(202,240,252,0.82)';
        ctx.shadowColor = 'rgba(84,162,196,0.75)';
        ctx.shadowBlur = 9 * u;
        ctx.beginPath();
        ctx.moveTo(0, -14 * u);
        ctx.lineTo(6 * u, 0);
        ctx.lineTo(0, 14 * u);
        ctx.lineTo(-6 * u, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      demonEye(116, 98, 4.6, '#d8fbff', 'rgba(130,224,252,0.86)', '#ffffff');
      demonEye(140, 98, 4.6, '#d8fbff', 'rgba(130,224,252,0.86)', '#ffffff');
      inkSplatter(128, 126, 48, 92, 16, '#88cae0', 3.4, 0.65);
    } else if (sp === 'lotus_demon') {
      // 10. 妖莲魔将：戏剧泼墨熏朱砂与浓墨六瓣绽放妖莲（瓣尖羽化渗墨）+ 莲心炽金妖瞳
      wetWash(128, 134, 86, 72, 0, 'rgba(30,14,18,0.52)', 'rgba(164,40,30,0.26)');
      // 底层墨蔓枯藤
      taperStroke(128, 166, 90, 190, 56, 208, 10, 2, '#1d291e', 10, 0.86);
      taperStroke(128, 166, 166, 190, 200, 208, 10, 2, '#1d291e', 10, 0.86);
      // 6 瓣羽化泼墨妖莲花瓣（外黑墨萼 + 熏朱砂主瓣）
      const petalAngles = [-2.45, -1.82, -1.20, -0.58, 0.14, -3.02];
      for (let i = 0; i < petalAngles.length; i++) {
        const a = petalAngles[i];
        const px = 128 + Math.cos(a) * 66;
        const py = 140 + Math.sin(a) * 64;
        const nx = -Math.sin(a);
        const ny = Math.cos(a);
        // 外层焦墨阴影瓣
        softInkShape((c2, k) => {
          c2.moveTo(128 * k, 144 * k);
          c2.quadraticCurveTo((128 + Math.cos(a) * 34 + nx * 24) * k, (144 + Math.sin(a) * 34 + ny * 24) * k, px * k, py * k);
          c2.quadraticCurveTo((128 + Math.cos(a) * 34 - nx * 24) * k, (144 + Math.sin(a) * 34 - ny * 24) * k, 128 * k, 144 * k);
        }, i % 2 === 0 ? '#9c281e' : '#261418', 14, 'rgba(136,34,26,0.72)', 0.90);
        wetWash(px, py, 16, 14, a, 'rgba(218,74,50,0.46)', 'rgba(156,38,28,0.10)');
      }
      // 莲座暗墨心与中央炽金竖瞳妖眼
      wetWash(128, 134, 30, 28, 0, 'rgba(22,12,14,0.92)', 'rgba(132,32,24,0.34)');
      demonEye(128, 132, 11.5, '#f4b83d', 'rgba(244,184,61,0.82)', '#fff8d4');
      // 妖莲竖立焦墨猫瞳仁
      softInkShape((c2, k) => {
        c2.moveTo(128 * k, 122 * k);
        c2.quadraticCurveTo(132 * k, 132 * k, 128 * k, 142 * k);
        c2.quadraticCurveTo(124 * k, 132 * k, 128 * k, 122 * k);
      }, '#180d0c', 3, 'rgba(24,13,12,0.7)', 0.96);
      inkSplatter(128, 128, 54, 96, 20, '#b83222', 4.2, 0.72);
    } else if (sp === 'shield') {
      // 11. 玄甲魔将：雾化玄墨重甲双角魔将 + 前方手绘朱砂符箓护盾气弧
      wetWash(118, 138, 76, 72, 0, 'rgba(22,18,18,0.54)', 'rgba(132,96,42,0.20)');
      // 魁梧玄墨重甲躯干与宽肩
      softInkShape((c2, k) => {
        c2.moveTo(116 * k, 72 * k);
        c2.bezierCurveTo(154 * k, 78 * k, 168 * k, 116 * k, 158 * k, 186 * k);
        c2.quadraticCurveTo(118 * k, 204 * k, 78 * k, 186 * k);
        c2.bezierCurveTo(68 * k, 116 * k, 82 * k, 78 * k, 116 * k, 72 * k);
      }, '#1e1918', 16, 'rgba(20,16,16,0.78)', 0.96);
      // 古铜玄甲肩铠与双弯战角
      feibaiArc(76, 108, 116, 96, 158, 110, 14, 5, '#a88442', 0.72, 8);
      taperStroke(98, 82, 74, 62, 68, 34, 11, 2.0, '#1a1514', 9, 0.94);
      taperStroke(134, 82, 158, 62, 164, 34, 11, 2.0, '#1a1514', 9, 0.94);
      demonEye(106, 98, 4.4, '#e8452c', 'rgba(232,69,44,0.78)', '#fff5d4');
      demonEye(128, 98, 4.4, '#e8452c', 'rgba(232,69,44,0.78)', '#fff5d4');
      // 前方醒目手绘朱砂符箓结界弧（书法大笔挥就）
      taperStroke(166, 62, 212, 132, 166, 202, 10, 10, '#c83a24', 15, 0.88, 'rgba(200,58,36,0.82)');
      feibaiArc(172, 72, 208, 132, 172, 192, 10, 4, '#f4c868', 0.72, 8);
      inkSplatter(178, 132, 18, 56, 14, '#c83a24', 3.8, 0.72);
    } else if (sp === 'treasure') {
      // 13. 聚宝金蝉：古金水彩晕染三足金蟾 + 羽化鎏金雾晕 + 手绘古方孔铜钱
      wetWash(128, 140, 84, 70, 0, 'rgba(216,168,54,0.44)', 'rgba(246,216,118,0.24)');
      // 背后手绘古方孔铜钱（温润鎏金笔触）
      ctx.save();
      ctx.strokeStyle = '#d4a032';
      ctx.lineWidth = 10 * u;
      ctx.shadowColor = 'rgba(236,188,68,0.72)';
      ctx.shadowBlur = 12 * u;
      ctx.beginPath();
      ctx.arc(128 * u, 92 * u, 36 * u, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(244,210,104,0.36)';
      ctx.fill();
      ctx.fillStyle = '#38260c';
      ctx.shadowBlur = 4 * u;
      ctx.fillRect(117 * u, 81 * u, 22 * u, 22 * u);
      ctx.restore();
      // 圆润三足聚宝金蟾水墨躯
      softInkShape((c2, k) => {
        c2.moveTo(64 * k, 168 * k);
        c2.bezierCurveTo(64 * k, 114 * k, 114 * k, 98 * k, 164 * k, 110 * k);
        c2.bezierCurveTo(198 * k, 120 * k, 202 * k, 164 * k, 182 * k, 186 * k);
        c2.quadraticCurveTo(128 * k, 206 * k, 64 * k, 168 * k);
      }, '#b88222', 16, 'rgba(184,130,34,0.72)', 0.94);
      wetWash(134, 144, 42, 28, -0.1, 'rgba(246,210,104,0.72)', 'rgba(200,148,42,0.16)');
      wetWash(156, 174, 34, 18, 0.05, 'rgba(252,238,186,0.76)', 'rgba(240,210,122,0.15)');
      // 三足与口衔金气
      taperStroke(84, 174, 68, 192, 54, 204, 13, 4.5, '#7a5214', 9, 0.88);
      taperStroke(170, 176, 186, 194, 200, 204, 13, 4.5, '#7a5214', 9, 0.88);
      demonEye(146, 128, 4.6, '#e8452c', 'rgba(232,69,44,0.78)', '#fff6d8');
      demonEye(174, 132, 4.4, '#e8452c', 'rgba(232,69,44,0.78)', '#fff6d8');
      inkSplatter(128, 128, 48, 94, 20, '#e8be4e', 4.2, 0.78);
    } else {
      // 12. 裂魂墨影 / 墨影分魂 (split & mini)：狂野泼墨蝠翼影魔 + 羽化翼尖 + 飞墨点滴 + 炽红双瞳
      const isMini = sp === 'mini';
      wetWash(128, 128, 80, 62, 0, 'rgba(22,24,38,0.52)', 'rgba(134,42,36,0.22)');
      // 左右狂扫泼墨蝠魔双翼（翼尖完全羽化飞散）
      softInkShape((c2, k) => {
        c2.moveTo(118 * k, 126 * k);
        c2.bezierCurveTo(84 * k, 74 * k, 42 * k, 66 * k, 24 * k, 96 * k);
        c2.bezierCurveTo(42 * k, 128 * k, 68 * k, 148 * k, 114 * k, 150 * k);
      }, '#1c2030', 15, 'rgba(22,24,38,0.78)', 0.92);
      softInkShape((c2, k) => {
        c2.moveTo(138 * k, 126 * k);
        c2.bezierCurveTo(172 * k, 74 * k, 214 * k, 66 * k, 232 * k, 96 * k);
        c2.bezierCurveTo(214 * k, 128 * k, 188 * k, 148 * k, 142 * k, 150 * k);
      }, '#1c2030', 15, 'rgba(22,24,38,0.78)', 0.92);
      // 熏朱砂翼骨与飞白翼尖
      taperStroke(116, 122, 74, 82, 26, 94, 6.5, 1.4, '#b83a26', 8, 0.84, 'rgba(184,58,38,0.65)');
      taperStroke(140, 122, 182, 82, 230, 94, 6.5, 1.4, '#b83a26', 8, 0.84, 'rgba(184,58,38,0.65)');
      feibaiArc(62, 104, 38, 118, 18, 134, 14, 4, '#262b40', 0.72, 9);
      feibaiArc(194, 104, 218, 118, 238, 134, 14, 4, '#262b40', 0.72, 9);
      // 水滴状泼墨影躯 + 双弯赤角
      softInkShape((c2, k) => {
        c2.moveTo(128 * k, 78 * k);
        c2.bezierCurveTo(156 * k, 106 * k, 152 * k, 154 * k, 128 * k, 188 * k);
        c2.bezierCurveTo(104 * k, 154 * k, 100 * k, 106 * k, 128 * k, 78 * k);
      }, '#161924', 14, 'rgba(18,20,30,0.80)', 0.96);
      taperStroke(118, 90, 100, 72, 96, 50, 7.5, 1.5, '#b83a26', 7, 0.92, 'rgba(184,58,38,0.65)');
      taperStroke(138, 90, 156, 72, 160, 50, 7.5, 1.5, '#b83a26', 7, 0.92, 'rgba(184,58,38,0.65)');
      demonEye(118, 116, isMini ? 5.0 : 4.5, '#e8452c', 'rgba(232,69,44,0.82)', '#fff5d4');
      demonEye(138, 116, isMini ? 5.0 : 4.5, '#e8452c', 'rgba(232,69,44,0.82)', '#fff5d4');
      inkSplatter(128, 128, 42, 100, isMini ? 28 : 22, '#1a1e2c', 4.4, 0.76);
      inkSplatter(128, 120, 48, 92, 10, '#b83a26', 3.4, 0.68);
    }

    // ========================================================================
    // FINAL PASS: 极柔外缘宣纸羽化遮罩（保证最外 10% 边界永无硬切线）
    // ========================================================================
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    const maskG = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.38, S * 0.5, S * 0.5, S * 0.5);
    maskG.addColorStop(0.0, 'rgba(0,0,0,1)');
    maskG.addColorStop(0.82, 'rgba(0,0,0,0.98)');
    maskG.addColorStop(0.94, 'rgba(0,0,0,0.55)');
    maskG.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = maskG;
    ctx.fillRect(0, 0, S, S);
    ctx.restore();

    return c;
  }

  function getPaintedInkMobCanvas(species, elite = false, isBoss = false) {
    const sp = normalizeSumiSpecies(species);
    const bossFlag = Boolean(isBoss || sp === 'boss');
    const eliteFlag = Boolean(elite && !bossFlag);
    const key = `${sp}|${eliteFlag ? 1 : 0}|${bossFlag ? 1 : 0}`;
    if (_paintedInkMobCanvasCache[key]) return _paintedInkMobCanvasCache[key];
    const c = paintSumiMobCanvas(sp, eliteFlag, bossFlag);
    if (c) _paintedInkMobCanvasCache[key] = c;
    return c;
  }

  function getPaintedInkMobTex(species, elite = false, isBoss = false) {
    if (!THREE) return null;
    const sp = normalizeSumiSpecies(species);
    if (root.InkBestiary) {
      return root.InkBestiary.texture(root.InkBestiary.frame(isBoss ? 'boss' : sp, 'idle', 0, elite && !isBoss));
    }
    const bossFlag = Boolean(isBoss || sp === 'boss');
    const eliteFlag = Boolean(elite && !bossFlag);
    const key = `${sp}|${eliteFlag ? 1 : 0}|${bossFlag ? 1 : 0}`;
    if (_paintedInkMobTexCache[key]) return _paintedInkMobTexCache[key];
    const c = getPaintedInkMobCanvas(sp, eliteFlag, bossFlag);
    if (!c) return null;
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _paintedInkMobTexCache[key] = tex;
    return tex;
  }

  function getPaintedInkAuraCanvas(variant = 'normal') {
    const key = String(variant || 'normal');
    if (_paintedInkAuraCanvasCache[key]) return _paintedInkAuraCanvasCache[key];
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 128, 128);
    const tint = key === 'boss'
      ? ['rgba(30,12,12,0.52)', 'rgba(164,42,26,0.34)', 'rgba(164,42,26,0)']
      : key === 'crimson'
      ? ['rgba(44,16,14,0.42)', 'rgba(168,48,30,0.28)', 'rgba(168,48,30,0)']
      : key === 'ice'
      ? ['rgba(42,84,110,0.38)', 'rgba(128,196,222,0.24)', 'rgba(128,196,222,0)']
      : key === 'gold'
      ? ['rgba(148,108,28,0.40)', 'rgba(228,184,72,0.26)', 'rgba(228,184,72,0)']
      : key === 'jade'
      ? ['rgba(24,52,48,0.42)', 'rgba(58,110,104,0.24)', 'rgba(58,110,104,0)']
      : ['rgba(20,20,24,0.44)', 'rgba(54,48,54,0.22)', 'rgba(54,48,54,0)'];

    const blobs = [
      [64, 64, 56, 48],
      [48, 56, 38, 34],
      [82, 70, 38, 32],
      [64, 46, 34, 28],
    ];
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      ctx.save();
      ctx.translate(b[0], b[1]);
      ctx.scale(b[2], b[3]);
      const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
      g.addColorStop(0.0, tint[0]);
      g.addColorStop(0.55, tint[1]);
      g.addColorStop(1.0, tint[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    _paintedInkAuraCanvasCache[key] = c;
    return c;
  }

  function getPaintedInkAuraMat(variant = 'normal') {
    const key = String(variant || 'normal');
    if (_paintedInkAuraMatCache[key]) return _paintedInkAuraMatCache[key];
    const c = getPaintedInkAuraCanvas(key);
    if (!c || !THREE) return getDemonBasicMat(`aura_fb_${key}`, '#241c1c', 0.34, true);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const mat = markSharedMat(new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: key === 'boss' ? 0.88 : 0.78,
    }));
    _paintedInkAuraMatCache[key] = mat;
    return mat;
  }

  function getMobContactShadowMat(variant = 'normal', forVolume = true) {
    const key = `${variant || 'normal'}|${forVolume ? 1 : 0}`;
    if (_mobContactShadowMatCache[key]) return _mobContactShadowMatCache[key];
    if (typeof document === 'undefined' || !THREE) {
      return getDemonBasicMat(`sh_fb_${key}`, '#15181c', forVolume ? 0.68 : 0.48, true);
    }
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return getDemonBasicMat(`sh_fb_${key}`, '#15181c', forVolume ? 0.68 : 0.48, true);
    ctx.clearRect(0, 0, 128, 128);
    const isBoss = variant === 'boss';
    const isElite = variant === 'elite';
    const isGold = variant === 'treasure';
    const coreCol = isBoss
      ? 'rgba(22, 12, 14, 0.86)'
      : isElite
      ? 'rgba(24, 15, 18, 0.82)'
      : isGold
      ? 'rgba(34, 28, 16, 0.78)'
      : 'rgba(16, 20, 24, 0.80)';
    const midCol = isBoss
      ? 'rgba(64, 22, 20, 0.48)'
      : isElite
      ? 'rgba(54, 26, 26, 0.44)'
      : isGold
      ? 'rgba(126, 94, 30, 0.36)'
      : 'rgba(26, 34, 38, 0.44)';
    const rimCol = isBoss
      ? 'rgba(128, 38, 26, 0.22)'
      : isGold
      ? 'rgba(196, 156, 58, 0.20)'
      : 'rgba(34, 44, 48, 0.16)';

    // 有机湿墨晕染接触脚影（主松烟墨核 + 偏心渗宣墨瓣 + 极淡墨晕水痕收边）
    const blobs = [
      [64, 64, 46, 36, 1.0],
      [52, 61, 30, 24, 0.78],
      [77, 67, 28, 22, 0.74],
      [63, 55, 26, 19, 0.62],
      [66, 73, 25, 18, 0.58],
    ];
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      ctx.save();
      ctx.translate(b[0], b[1]);
      ctx.scale(b[2], b[3]);
      ctx.globalAlpha = b[4];
      const g = ctx.createRadialGradient(0, 0, 0.06, 0, 0, 1.0);
      g.addColorStop(0.0, coreCol);
      g.addColorStop(0.52, midCol);
      g.addColorStop(0.82, rimCol);
      g.addColorStop(1.0, 'rgba(16, 20, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const mat = markSharedMat(new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: forVolume ? (isBoss ? 0.96 : 0.92) : 0.76,
    }));
    _mobContactShadowMatCache[key] = mat;
    return mat;
  }

  function getPaintedMobSharedGeos() {
    if (_paintedMobSharedGeos) return _paintedMobSharedGeos;
    const shieldRing1 = new THREE.TorusGeometry(0.96, 0.036, 8, 28);
    shieldRing1.rotateX(Math.PI * 0.5);
    const shieldRing2 = new THREE.TorusGeometry(0.84, 0.028, 8, 24);
    const shadowPlane = new THREE.PlaneGeometry(1.92, 1.62);
    shadowPlane.rotateX(-Math.PI * 0.5);
    _paintedMobSharedGeos = {
      mainPlane: markSharedGeo(new THREE.PlaneGeometry(2.4, 2.4)),
      auraPlane: markSharedGeo(new THREE.PlaneGeometry(2.6, 2.6)),
      shadowPlane: markSharedGeo(shadowPlane),
      shieldRing1: markSharedGeo(shieldRing1),
      shieldRing2: markSharedGeo(shieldRing2),
    };
    return _paintedMobSharedGeos;
  }

  const MOBILE_ELITE_TAGS = { ember: '丹砂', dusk: '暮紫', jade: '苍玉' };
  let _mobileElitePalSeq = 0;

  function pickMobileElitePalette(species, zoneStr) {
    const z = String(zoneStr || '');
    const choices = /赤|火|炎|熔|落霞/i.test(z)
      ? ['dusk', 'jade']
      : (/竹|莲|花|草|青|碧/i.test(z) ? ['ember', 'dusk'] : ['ember', 'dusk', 'jade']);
    let h = 0;
    const s = String(species || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return choices[Math.abs(h + (_mobileElitePalSeq++)) % choices.length];
  }

  /* 构建全系山海妖兽（优先 InkMob3D 立体墨兽 + 湿墨接触脚影；无 3D 时回退宣纸手绘广告牌 + 视差墨雾） */
  function build3DInkDemon(kind = 'wraith', eliteFlag = false, bossFlag = false, palette = 'original') {
    let species = kind;
    let isElite = Boolean(eliteFlag);
    if (kind === 'normal') { species = 'wraith'; isElite = false; }
    else if (kind === 'elite') { species = 'wraith'; isElite = true; }
    const isBoss = Boolean(bossFlag || species === 'boss');
    if (isBoss) species = 'boss';
    const normSp = normalizeSumiSpecies(species);

    const g = new THREE.Group();
    g.rotation.order = 'YXZ';
    const pGeos = getPaintedMobSharedGeos();
    const sc = isBoss ? 2.08 : (isElite ? 1.54 : (species === 'mini' ? 0.85 : 1.18));
    const footScale = isBoss ? 1.45 : (isElite ? 1.18 : (species === 'mini' ? 0.78 : 1.04));
    const footVariant = isBoss ? 'boss' : (species === 'treasure' ? 'treasure' : (isElite ? 'elite' : 'normal'));
    const auraVariant = isBoss
      ? 'boss'
      : (normSp === 'flame_fox' || normSp === 'lotus_demon')
      ? 'crimson'
      : normSp === 'frost_wraith'
      ? 'ice'
      : normSp === 'treasure'
      ? 'gold'
      : (normSp === 'ink_toad' || normSp === 'serpent_demon')
      ? 'jade'
      : 'normal';

    const useVolume3D = Boolean(root.InkMob3D);

    // 1. 有机湿墨接触脚影（sh）：深润松烟墨晕牢牢锚定 3D 墨兽于宣纸地面，杜绝发飘
    const sh = new THREE.Mesh(pGeos.shadowPlane, getMobContactShadowMat(footVariant, useVolume3D));
    sh.position.set(0, 0.022, 0);
    const shBaseScale = footScale * (useVolume3D ? 1.08 : 0.96);
    sh.scale.setScalar(shBaseScale);
    sh.renderOrder = 1;
    g.add(sh);
    g.userData.sh = sh;
    g.userData.shBaseScale = shBaseScale;

    // 2. 传统广告牌妖气环与背层墨雾（立体 InkMob3D 启用时自动隐藏，避免同心硬环与飘带遮挡精雕关节）
    if (!useVolume3D) {
      attachDemonFootRing(g, footScale, footVariant);
    }

    const backAura = new THREE.Mesh(pGeos.auraPlane, getPaintedInkAuraMat(auraVariant));
    backAura.position.set(0, 1.06, -0.14);
    backAura.renderOrder = 5;
    g.add(backAura);
    g.userData.inkBackAura = backAura;

    if (useVolume3D) {
      const elitePal = (isElite && !isBoss) ? (palette || 'ember') : 'original';
      const volume = g.userData.volume = root.InkMob3D.create(normSp, isElite, elitePal);
      g.add(volume.group);
      g.userData.inkMats = [trackShaderMat(volume.material)];
      backAura.visible = false;
    } else {
      const mobTex = getPaintedInkMobTex(normSp, isElite, isBoss);
      const mobMat = trackShaderMat(new THREE.ShaderMaterial({
        vertexShader: PAINTED_MOB_VERT,
        fragmentShader: PAINTED_MOB_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uMap:      { value: mobTex },
          uTime:     { value: 0 },
          uPhase:    { value: Math.random() * 6.283 },
          uHitFlash: { value: 0 },
          uFlipX:    { value: 1.0 },
          uOpacity:  { value: 1.0 },
        },
      }));
      const mainPlane = new THREE.Mesh(pGeos.mainPlane, mobMat);
      mainPlane.position.set(0, 1.12, 0.0);
      mainPlane.renderOrder = 7;
      g.add(mainPlane);
      g.userData.inkBillboard = mainPlane;
      g.userData.inkBillboardMat = mobMat;
      g.userData.inkMats = [mobMat];
    }

    // 4. 玄甲魔将双层可击碎朱砂符箓护盾环（保留清晰战斗破盾视觉反馈）
    if (species === 'shield' && !isBoss) {
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(0, 0.96, 0);
      const layer1 = new THREE.Mesh(pGeos.shieldRing1, getDemonBasicMat('shield_cinnabar_1', '#c83a24', 0.72, true));
      const layer2 = new THREE.Mesh(pGeos.shieldRing2, getDemonBasicMat('shield_gold_2', '#e8ba52', 0.68, true));
      layer2.rotation.set(Math.PI * 0.36, 0.25, 0);
      shieldGroup.add(layer1);
      shieldGroup.add(layer2);
      g.add(shieldGroup);
      g.userData.shieldGroup = shieldGroup;
      g.userData.shieldLayer1 = layer1;
      g.userData.shieldLayer2 = layer2;
    }

    // 5. 仅广告牌模式挂载腰际流墨烟丝（InkMob3D 立体关节保持干净利落）
    if (!useVolume3D) {
      attachDemonInkWisps(g, footScale, footVariant);
    }

    const poolKey = (species === 'treasure' || species === 'shield' || species === 'split' || species === 'mini' || species === 'boss')
      ? species
      : `${species}${isElite ? '_elite' : ''}`;
    g.scale.setScalar(sc);
    g.userData.baseScale = sc;
    g.userData.species = species;
    g.userData.poolKind = poolKey;
    return g;
  }

  /* --------------------------------------------------------------------------
     3. 主 WebGL 舞台控制器（完全兼容原 InkVfx 全部 11 个调用接口）
     -------------------------------------------------------------------------- */
  const WebGLInkStage = (() => {
    let canvas = null;
    let renderer = null;
    let scene = null;
    let swordArts = null;
    function performStageArt(type, school, angle) {
      const mob = cfgBossMode && bossMesh?.visible ? bossMesh.position : horde[0];
      const from = {x:0,y:STAGE_GROUND_Y,z:0};
      const to = {x:mob?.x ?? 0,y:STAGE_GROUND_Y,z:mob?.z ?? -3};
      swordArts?.emit(type, from, to, {school,combo:activeComboForm,aim:angle,hit:!!mob});
    }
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
    let heroInkMistPlanes = [];
    let stageWatercolorMistTex = null;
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
    // The mobile encounter is server-scored. This only animates its visible king.
    const royalPose = {id:'',hp:1,turn:0,cooldown:1.5,windupTimer:0,kingCast:null};
    const royalActors = [royalPose];
    function advanceKing(dt){
      const ud=bossMesh?.userData;
      const id=bossMesh?.visible&&cfgBossMode&&bossLife>0 ? ud.volume?.id : '';
      const r=royalPose;
      if(r.id!==id){
        Object.assign(r,{id,turn:0,cooldown:1.5,windupTimer:0,kingCast:null});
        if(ud){ud.atkLunge=0;ud.atkWindup=0;}
      }
      if(!id||!root.InkKingArts?.kits[id]||!swordArts)return;
      ud.atkLunge=Math.max(0,(ud.atkLunge||0)-dt);
      if(r.kingCast){
        r.windupTimer=Math.max(0,r.windupTimer-dt);
        ud.atkWindup=.36*r.windupTimer/r.windupMax;
        if(r.windupTimer===0){
          ud.atkLunge=.22;
          swordArts.burst(r.kingCast);
          r.kingCast=null;r.cooldown=2.24;
        }
      }else if((r.cooldown-=dt)<=0){
        const p=bossMesh.position;
        r.kingCast=root.InkKingArts.plan(id,r.turn++,{x:p.x,y:STAGE_GROUND_Y,z:p.z},
          {x:0,y:STAGE_GROUND_Y,z:0},bossLife<=.5);
        r.windupTimer=r.windupMax=r.kingCast.time;
        ud.atkWindup=.36;
      }
    }
    let bossLife = 1;
    let bossView = 0;
    let bossPhaseTransformed = false;

    function isBossTrueFormSpecies(sp) {
      if (!sp || !Array.isArray(root.InkExpansion?.pairs)) return false;
      for (let i = 0; i < root.InkExpansion.pairs.length; i++) {
        if (root.InkExpansion.pairs[i]?.[1]?.[0] === sp) return true;
      }
      return false;
    }

    function resolveBossTargetSpecies() {
      if (!root.InkExpansion) return 'boss';
      const rawBossSp = String(cfgBossSpecies || '').trim().toLowerCase();
      if (rawBossSp && root.InkExpansion.bosses?.[rawBossSp]) {
        if (bossLife <= 0.5 && Array.isArray(root.InkExpansion.pairs)) {
          for (let i = 0; i < root.InkExpansion.pairs.length; i++) {
            const pair = root.InkExpansion.pairs[i];
            if (pair?.[0]?.[0] === rawBossSp && pair?.[1]?.[0]) {
              return pair[1][0];
            }
          }
        }
        return rawBossSp;
      }
      const formStage = cfgBossFormStage >= 2
        ? cfgBossFormStage
        : (cfgBossRealmStage >= 2 ? cfgBossRealmStage : Math.max(2, cfgBossRealmStage + 1));
      return root.InkExpansion.form(formStage, bossLife);
    }

    // Keep the stage shell, hit uniform and contact shadow. Only the articulated mesh changes.
    function syncGiantForm(allowShockwave = true) {
      const ud = bossMesh?.userData;
      if (!ud?.volume || !root.InkExpansion) return;
      const species = resolveBossTargetSpecies();
      const isTrueForm = isBossTrueFormSpecies(species);
      if (ud.volume.id === species) return;
      const next = root.InkMob3D.create(species);
      const material = ud.volume.material;
      next.material.dispose();
      next.material = material;
      for (const part of next.group.children) part.material = material;
      bossMesh.remove(ud.volume.group);
      bossMesh.add(next.group);
      ud.volume = next;
      ud.species = species;
      ud.shBaseScale = 1.45 * next.ratio;
      if (ud.sh) ud.sh.scale.setScalar(ud.shBaseScale);

      // Dramatic golden ink shockwave when transforming into Phase-2 Mythical True Form (<= 50% HP)
      if (allowShockwave && cfgBossMode && bossMesh.visible && isTrueForm && !bossPhaseTransformed) {
        bossPhaseTransformed = true;
        const bx = bossMesh.position.x;
        const by = bossMesh.position.y;
        const bz = bossMesh.position.z;
        spawn3DRing(bx, STAGE_GROUND_Y + 0.06, bz, 4.4, '#f2c258');
        spawn3DRing(bx, STAGE_GROUND_Y + 0.14, bz, 3.2, '#ffe896');
        spawn3DRing(bx, STAGE_GROUND_Y + 0.22, bz, 2.3, '#c83b2b');
        spawn3DRing(bx, by + 1.15, bz, 3.0, '#d8a650');
        spawnStageParticles(bx, by + 1.25, bz, 24, '#f2c258', '#1b1815', 1.45, false);
        spawnStageParticles(bx, by + 1.45, bz, 14, '#ffe896', '#c83b2b', 1.25, true);
        spawnStagePillar(bx, STAGE_GROUND_Y, bz, '#f2c258', 1.55);
        shakeAmt = Math.max(shakeAmt, 0.34);
        flashColor.set('#f4d27c');
        flashVal = Math.max(flashVal, 0.42);
        if (material?.uniforms?.uHitFlash) {
          material.uniforms.uHitFlash.value = 1.0;
        }
      }
    }
    let wheelGroup = null;
    let ambientPoints = null;
    let ambientPos = null;
    let qiHaloGroup = null;
    let qiRibbonMats = [];
    let qiRibbons = [];
    const inkCranes = [];
    const mistPeaceColor = new THREE.Color('#dfd8c8');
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
    let cfgBaseHp = 140;
    let cfgHeroPower = 120;
    let cfgHeroDmgRef = 25;
    let cfgEliteWave = false;
    let cfgBossMode = false;
    let cfgBossRealmStage = 2;
    let cfgBossFormStage = 0;
    let cfgBossSpecies = '';
    let cfgBossRealmName = '易筋境·圆满';
    let cfgTrialMode = false;
    let cfgArcUnlocked = false;
    let cfgWheelEnabled = false;
    let cfgBladeColor = '#2b6b5c';
    let cfgPartyAllies = [];
    let cfgPartySig = '';
    let cfgIsIncarnate = false;
    let cfgSwordStage = 0;
    let cfgSwordShape = 'classic';
    let cfgPalette = { blade: '#eef5f1', edge: '#2b6b5c', guard: '#b58732', vfx: '#2b6b5c' };
    let cfgHeroSig = '';
    let cfgRealmStage = 0;
    let currentRealmStage = 0;
    let currentChapterNo = 1;
    let stageRealmHaloGroup = null;
    const _stageRealmHaloTexCache = Object.create(null);
    const _stageRealmTmpColor = new THREE.Color();
    const _stageRealmGoldColor = new THREE.Color('#d8b45c');
    const _stageRealmJadeColor = new THREE.Color('#4eb494');
    const _stageRealmCoolMistColor = new THREE.Color('#6e8580');
    let cfgAreaId = '';
    let cfgAreaName = '';
    let cfgAreaSpecies = '';
    let cfgOnSpecialSpawn = null;
    let activeSpecialNotice = null;

    // sw50 6大剑道流派水墨战斗 VFX 状态与池（移动端高台 3D 零每帧纹理分配）
    const SCHOOL_ID_TO_STYLE = {
      body_temper: 'ink_steel',
      default: 'ink_steel',
      war_dps: 'heavy_crimson',
      war_tank: 'shield_gold',
      mage_dps: 'thunder_violet',
      mage_ctrl: 'star_indigo',
      priest_dps: 'talisman_flame',
      priest_heal: 'lotus_jade',
    };
    const SCHOOL_VFX_PALETTES = {
      ink_steel:      { id: 'body_temper', primary: '#3d4448', secondary: '#1a1917', accent: '#d8e0e4', flash: '#cfd6d9', slashScale: 1.0  },
      heavy_crimson:  { id: 'war_dps',     primary: '#b62e22', secondary: '#241614', accent: '#e87c4a', flash: '#d45a44', slashScale: 1.35 },
      shield_gold:    { id: 'war_tank',    primary: '#c9962c', secondary: '#262015', accent: '#f6df8c', flash: '#f0d482', slashScale: 1.08 },
      thunder_violet: { id: 'mage_dps',    primary: '#7b42c8', secondary: '#1d1330', accent: '#f0e2ff', flash: '#b488f5', slashScale: 1.05 },
      star_indigo:    { id: 'mage_ctrl',   primary: '#325896', secondary: '#131e33', accent: '#c4e2ff', flash: '#8cbef2', slashScale: 1.12 },
      talisman_flame: { id: 'priest_dps',  primary: '#d44424', secondary: '#2c1410', accent: '#f5a442', flash: '#eb7646', slashScale: 1.06 },
      lotus_jade:     { id: 'priest_heal', primary: '#2a8f72', secondary: '#162e27', accent: '#9ff0d0', flash: '#88e0be', slashScale: 1.06 },
    };
    let currentSchoolStyle = 'ink_steel';
    let currentSchoolId = 'body_temper';
    let currentSchoolColor = '';
    let stageShieldVfxTimer = 0;
    let stageHeroDome3d = null;
    let stageHeroDomeMat = null;
    let stageSwordWall3d = null;
    const stageSwordWallState = { active: false, timer: 0, maxTimer: 2.5, angle: 0, pulseAcc: 0 };
    let stageThunderCloud3d = null;
    const stageThunderCloudState = { active: false, timer: 0, maxTimer: 2.0, angle: 0 };
    const _stageSchoolTexCache = Object.create(null);
    const stageBolts = [];
    const stageBoltPool = [];
    const stageDecals = [];
    const stageDecalPool = [];
    const stagePillars = [];
    const stagePillarPool = [];
    const stageWisps = [];
    const stageStarBlades = [];
    const stageHeavyCrashing = [];
    let sharedStageBoltGeo = null;
    let sharedStageDecalGeo = null;
    let sharedStagePillarGeo = null;
    let sharedStageWispGeo = null;

    // 3 段武侠连招状态 + 施法状态 + 顿帧打击感
    let comboSwingIdx = 0;
    let activeComboForm = 0;
    let hitstopSec = 0;
    const CAST_DURATION = 0.85;
    let castTimer = 0;
    const _heroAnimState = {
      mode: 'idle',
      time: 0,
      speed: 0,
      slashProgress: 0,
      slashCombo: 0,
      castProgress: 0,
      dashProgress: 0,
      isYujian: false,
    };

    function isHeroYujianMode() {
      return Boolean(cfgIsIncarnate || cfgSwordStage >= 2 || cfgRealmStage >= 3);
    }

    // 动态战斗对象池
    const horde = [];         // 3D 水墨妖潮
    let nextMobId = 1;
    let lockedMobId = null;
    let lockReticleGroup = null;
    let lockReticleOuter = null;
    let lockReticleInner = null;
    let lockReticleTicks = null;
    const _projVec = new THREE.Vector3();
    const _spellFromVec = new THREE.Vector3();
    const _spellToVec = new THREE.Vector3();
    const ELEMENT_VFX_COLORS = {
      metal: ['#d8a938', '#fff4cc'],
      wood:  ['#3aa868', '#c8f7d8'],
      water: ['#3685c7', '#c4e6ff'],
      fire:  ['#e04c2c', '#ffd07a'],
      earth: ['#b58746', '#f2dcb4'],
    };
    const slashFX = [];       // 3D 书法剑气弧
    const streaks = [];       // 3D 穿刺剑虹
    const rainSwords = [];    // 3D 万剑归宗/陨火天降
    const particles = [];     // 3D 墨点/莲瓣/火星
    const rings = [];         // 3D 扩散墨环
    const orbs = [];          // 3D 飞向主角的灵珠
    const groundDrops = [];   // 3D 物理地面掉落（带冲天稀有光柱）
    const bossChests = [];    // 3D 首领漆金宝箱
    let hideJunkDrops = true;
    let _dropSeq = 0;
    let _chestSeq = 0;
    const _stageLootPillarMatCache = Object.create(null);
    const _stageDropLabelTexCache = Object.create(null);
    const _stageDropLabelMatCache = Object.create(null);
    let _stageDropLabelCount = 0;
    const _stageLootTimeUniform = { value: 0 };
    const STAGE_GROUND_Y = -1.35;

    let spawnCooldown = 0;
    let autoDuelCd = 0;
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

    // 非战斗 2.5D/3D 宋画水墨技艺/打坐场景状态（零每帧分配、按需懒构建）
    const VALID_ACTIVITY_MODES = new Set([
      'hunt',
      'meditate',
      'gather-herb',
      'gather-wood',
      'gather-mine',
      'gather-fish',
      'craft-alchemy',
      'craft-forge',
      'craft-cook',
      'craft-talisman',
    ]);
    let activityMode = 'hunt';
    let activityDioramaGroup = null;
    const activityScenes = Object.create(null);
    let activityToolsRoot = null;
    let activityToolsOwner = null;
    const activityToolsByKind = Object.create(null);
    let activityPulse = 0;
    let activityAmbientCd = 0;
    let activityStrikeLatch = false;

    // 共享轻量几何体与预分配战斗 VFX 材质池（零战斗中材质创建/销毁与着色器卡顿）
    let sharedSlashGeo = null;
    let sharedDropGeo = null;
    let sharedOrbGeo = null;
    let sharedPetalGeo = null;
    let sharedRingGeo = null;
    let sharedStreakGeo = null;
    let sharedLootPouchGeo = null;
    let sharedLootJadeGeo = null;
    let sharedLootScrollGeo = null;
    let sharedLootPillarGeo = null;
    let sharedLootRingGeo = null;
    let sharedStageChestBaseGeo = null;
    let sharedStageChestLidGeo = null;
    let sharedStageChestTrimGeo = null;
    let sharedStageChestRimGeo = null;
    let sharedStageChestLockGeo = null;
    let sharedStageChestGlowGeo = null;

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

    function acquireDemonMesh(species = 'wraith', elite = false, palette = 'original') {
      let sp = species;
      let isElite = Boolean(elite);
      if (sp === 'normal') { sp = 'wraith'; isElite = false; }
      else if (sp === 'elite') { sp = 'wraith'; isElite = true; }
      const isSpecialOrFixed = (sp === 'treasure' || sp === 'shield' || sp === 'split' || sp === 'mini' || sp === 'boss');
      const poolKey = isSpecialOrFixed ? sp : `${sp}${isElite ? '_elite' : ''}`;
      const palKey = (isElite && sp !== 'boss') ? (palette || 'ember') : 'original';
      if (!demonPool[poolKey]) demonPool[poolKey] = [];
      const pool = demonPool[poolKey];
      let mesh = pool.pop();
      if (!mesh) {
        mesh = build3DInkDemon(sp, isElite, false, palKey);
      } else {
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(mesh.userData.baseScale || (isElite ? 1.54 : 1.18));
        if (mesh.userData.volume && root.InkMob3D && typeof root.InkMob3D.setPalette === 'function') {
          root.InkMob3D.setPalette(mesh.userData.volume, palKey);
        }
        if (mesh.userData.sh) {
          mesh.userData.sh.position.y = 0.022;
          mesh.userData.sh.scale.setScalar(mesh.userData.shBaseScale || 1.0);
        }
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

      // 移动端高台物理地面掉落与首领宝箱共享几何体（零每帧分配）
      sharedLootPouchGeo = markSharedGeo(new THREE.DodecahedronGeometry(0.15, 0));
      sharedLootJadeGeo = markSharedGeo(new THREE.OctahedronGeometry(0.17, 0));
      const scrGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8);
      scrGeo.rotateZ(Math.PI * 0.5);
      sharedLootScrollGeo = markSharedGeo(scrGeo);
      const pilGeo = new THREE.CylinderGeometry(0.08, 0.24, 6.4, 10, 1, true);
      pilGeo.translate(0, 3.2, 0);
      sharedLootPillarGeo = markSharedGeo(pilGeo);
      const rGeo = new THREE.RingGeometry(0.32, 0.45, 20);
      rGeo.rotateX(-Math.PI * 0.5);
      sharedLootRingGeo = markSharedGeo(rGeo);

      sharedStageChestBaseGeo = markSharedGeo(new THREE.BoxGeometry(0.84, 0.44, 0.58));
      const lidG = new THREE.CylinderGeometry(0.29, 0.29, 0.84, 10, 1, false, 0, Math.PI);
      lidG.rotateZ(Math.PI * 0.5);
      sharedStageChestLidGeo = markSharedGeo(lidG);
      sharedStageChestTrimGeo = markSharedGeo(new THREE.BoxGeometry(0.07, 0.46, 0.62));
      sharedStageChestRimGeo = markSharedGeo(new THREE.BoxGeometry(0.88, 0.065, 0.62));
      sharedStageChestLockGeo = markSharedGeo(new THREE.BoxGeometry(0.16, 0.20, 0.06));
      sharedStageChestGlowGeo = markSharedGeo(new THREE.SphereGeometry(0.26, 10, 8));
      sharedStageBoltGeo = markSharedGeo(new THREE.BoxGeometry(1, 1, 1));
      sharedStageDecalGeo = markSharedGeo(new THREE.PlaneGeometry(2.0, 2.0));
      const spGeo = new THREE.CylinderGeometry(0.10, 0.28, 6.2, 10, 1, true);
      spGeo.translate(0, 3.1, 0);
      sharedStagePillarGeo = markSharedGeo(spGeo);
      sharedStageWispGeo = markSharedGeo(new THREE.SphereGeometry(0.11, 7, 7));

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
      // 预热全系山海异兽 3D 图鉴与万剑归宗对象池，确保首战与切换区域零卡顿
      const warmSpecies = [
        ['wraith', false, 2],
        ['wraith', true, 1],
        ['fox', false, 2],
        ['beast', false, 2],
        ['spider', false, 2],
        ['boar', false, 2],
        ['serpent', false, 2],
        ['lotus', false, 2],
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

      // 2. 四层泼墨青绿山水幕墙（近山松烟焦墨重骨 + 矿物石青石绿积染 + 山脚暖宣断雾）
      const ranges = [
        { y: 2.85, z: -18.8, w: 44, h: 13.8, seed: 9.2, crest: '#68787b', body: '#9ea8a4', mineral: '#607e80', mist: '#dfd8c8', danger: '#563431', gossamer: 0.92 },
        { y: 1.85, z: -15.6, w: 38, h: 12.6, seed: 1.3, crest: '#3c4e52', body: '#6e7f7c', mineral: '#3b6665', mist: '#dfd8c8', danger: '#452624', gossamer: 0.42 },
        { y: 0.60, z: -11.6, w: 32, h: 10.8, seed: 4.1, crest: '#1d2b30', body: '#435856', mineral: '#285754', mist: '#ded7c7', danger: '#341c1b', gossamer: 0.14 },
        { y: -0.65, z: -7.9, w: 26, h: 9.0,  seed: 7.4, crest: '#11191e', body: '#28393a', mineral: '#1d4644', mist: '#ddd6c5', danger: '#221312', gossamer: 0.02 },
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

      // 3. 山脚断雾云海（退居远山脚下与崖底之外，避免白雾笼罩前景战斗区）
      const mistConfigs = [
        { y: -0.82, z: -12.4, w: 34,   h: 5.4, sp: 0.045,  seed: 1.8, alpha: 0.38, col: '#dfd8c8', ro: -3.4 },
        { y: -1.60, z: -7.6,  w: 26,   h: 3.8, sp: -0.056, seed: 6.4, alpha: 0.24, col: '#e0d9ca', ro: -2.8 },
        { y: -2.48, z: 1.35,  w: 17.0, h: 2.0, sp: 0.048,  seed: 3.9, alpha: 0.14, col: '#dfd8c8', ro: 2 },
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

      // 3b. 剑客身后预烘焙 256x256 水彩飘逸墨雾层（移动端同样具备宣纸烟云意境，零每帧分配）
      heroInkMistPlanes = [];
      if (!stageWatercolorMistTex && typeof document !== 'undefined') {
        const mc = document.createElement('canvas');
        mc.width = 256;
        mc.height = 256;
        const mctx = mc.getContext('2d');
        if (mctx) {
          mctx.clearRect(0, 0, 256, 256);
          const puffs = [
            { x: 128, y: 128, rx: 100, ry: 50, col: '234, 229, 218', a: 0.30 },
            { x: 84,  y: 122, rx: 70,  ry: 40, col: '240, 236, 226', a: 0.25 },
            { x: 174, y: 134, rx: 72,  ry: 42, col: '216, 220, 214', a: 0.22 },
            { x: 112, y: 108, rx: 62,  ry: 32, col: '244, 240, 231', a: 0.24 },
            { x: 150, y: 146, rx: 64,  ry: 32, col: '198, 206, 202', a: 0.18 },
            { x: 70,  y: 138, rx: 50,  ry: 28, col: '204, 210, 206', a: 0.16 },
            { x: 192, y: 120, rx: 50,  ry: 28, col: '236, 232, 222', a: 0.18 },
            { x: 128, y: 122, rx: 48,  ry: 24, col: '246, 242, 234', a: 0.22 },
          ];
          for (let i = 0; i < puffs.length; i++) {
            const pf = puffs[i];
            mctx.save();
            mctx.translate(pf.x, pf.y);
            mctx.scale(1, pf.ry / pf.rx);
            const g = mctx.createRadialGradient(0, 0, 2, 0, 0, pf.rx);
            g.addColorStop(0, `rgba(${pf.col}, ${pf.a})`);
            g.addColorStop(0.55, `rgba(${pf.col}, ${(pf.a * 0.42).toFixed(3)})`);
            g.addColorStop(1, `rgba(${pf.col}, 0)`);
            mctx.fillStyle = g;
            mctx.beginPath();
            mctx.arc(0, 0, pf.rx, 0, Math.PI * 2);
            mctx.fill();
            mctx.restore();
          }
          stageWatercolorMistTex = new THREE.CanvasTexture(mc);
          stageWatercolorMistTex.minFilter = THREE.LinearFilter;
          stageWatercolorMistTex.magFilter = THREE.LinearFilter;
          stageWatercolorMistTex.generateMipmaps = false;
        }
      }
      if (stageWatercolorMistTex) {
        const backMistSpecs = [
          { y: -0.42, z: -6.5, w: 14.0, h: 4.0, speed:  0.42, span: 11.5, phase: 0.15, opacity: 0.14, ro: -2.6 },
          { y:  0.48, z: -9.4, w: 18.5, h: 5.4, speed: -0.32, span: 13.5, phase: 0.62, opacity: 0.13, ro: -3.2 },
        ];
        backMistSpecs.forEach((bm) => {
          const bMat = new THREE.MeshBasicMaterial({
            map: stageWatercolorMistTex,
            transparent: true,
            opacity: bm.opacity,
            depthWrite: false,
          });
          const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(bm.w, bm.h), bMat);
          bMesh.position.set(0, bm.y, bm.z);
          bMesh.renderOrder = bm.ro;
          scene.add(bMesh);
          heroInkMistPlanes.push({
            mesh: bMesh,
            mat: bMat,
            baseY: bm.y,
            speed: bm.speed,
            span: bm.span,
            phase: bm.phase,
            baseOpacity: bm.opacity,
          });
        });
      }

      // 4. 泼墨仙崖战台（32 段宽厚起伏崖峰 + 中央陈宣战坪与四周松烟花青泼墨，稳健托举 3D 墨兽）
      const cliffGeo = new THREE.CylinderGeometry(4.15, 2.75, 2.75, 32, 8);
      const cp = cliffGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
        const ang = Math.atan2(z, x);
        const hNorm = (y + 1.375) / 2.75; // 0(底)..1(顶)
        const organic = 1.0
          + 0.11 * Math.sin(ang * 3.0 + 0.6)
          + 0.07 * Math.cos(ang * 5.0 - 1.1)
          + 0.04 * Math.sin(ang * 7.0 + hNorm * 2.4);
        const pinch = 0.80 + 0.20 * Math.sin(hNorm * Math.PI * 0.85);
        cp.setX(i, x * organic * pinch);
        cp.setZ(i, z * organic * pinch * 0.94);
        if (hNorm > 0.88) {
          // 崖顶中央微平承重，外缘柔弧下垂，令妖兽脚影紧贴地面
          const rDist = Math.hypot(x, z) / 4.15;
          const dome = Math.max(0, 1.0 - rDist * rDist) * 0.08;
          const ripple = 0.04 * Math.sin(x * 1.15 + z * 0.85) + 0.03 * Math.cos(x * 2.1 - z * 1.5);
          cp.setY(i, 1.28 + dome + ripple - rDist * rDist * 0.22);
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
          uColor:  { value: new THREE.Color('#1d4e44') },
          uAccent: { value: new THREE.Color('#c99230') },
          uPulse:  { value: 0 },
        },
      });
      arrayMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), arrayMat);
      arrayMesh.rotation.x = -Math.PI * 0.5;
      arrayMesh.position.set(0, -1.40, 2.65);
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
      wheelGroup.position.set(0, -0.45, 2.65);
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
      syncGiantForm();
      bossMesh.position.set(0, -0.95, -4.4);
      bossMesh.visible = false;
      scene.add(bossMesh);

      buildStageRealmHalo3D();
      rebuildHeroModel();
    }

    function rebuildHeroModel() {
      if (!heroAnchor) return;
      const yujian = isHeroYujianMode();
      const headTier = cfgRealmStage <= 1 ? 'hat' : 'crown';
      const skinId = root.HeroWardrobe?.current.id;
      const sig = `${root.HeroWardrobe?.current.key}|${yujian ? 'yujian' : 'hold'}|${headTier}|${cfgSwordShape}|${cfgPalette.edge || ''}|${cfgPalette.blade || ''}`;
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
      activityToolsRoot = null;
      activityToolsOwner = null;
      for (const k in activityToolsByKind) delete activityToolsByKind[k];

      // 主角剑修全阶段常驻显现（早期持剑境：单手主剑；后期御剑境：脚踏唯一本命飞剑）
      swordsmanGroup = build3DSwordsman(cfgPalette, cfgRealmStage, {
        skinId,
        swordShape: cfgSwordShape,
        isYujian: yujian,
      });
      swordsmanGroup.scale.setScalar(0.88);
      // 手机端：背向镜头、面向前方妖潮（-Z）的 3/4 侠客背影站姿
      swordsmanGroup.rotation.y = Math.PI + 0.16;
      swordsmanGroup.position.set(0, 0, 0);
      heroAnchor.add(swordsmanGroup);
      if (activityMode !== 'hunt') {
        ensureActivityToolsAttached();
      }
    }

    function rebuildPartySwords() {
      if (!partyGroup) return;
      const sig = cfgPartyAllies.map((a) => `${a.id}:${a.sword_shape || a.spec_id}:${a.color || ''}`).join('|');
      if (sig === cfgPartySig && partyGroup.children.length === 0) return;
      cfgPartySig = sig;

      // 移除常驻左右悬浮助战副剑，保持主角水墨剪影纯粹克制；队友助战仅在出手时以流光剑影瞬发显现
      while (partyGroup.children.length) {
        const old = partyGroup.children[0];
        partyGroup.remove(old);
        disposeGroupResources(old);
      }
    }

    const SPECIAL_LABELS = {
      treasure: '金墨聚宝蟾',
      shield: '玄甲魔将',
      split: '裂魂墨影',
    };
    const SPECIAL_KINDS = ['treasure', 'shield', 'split'];

    const ORDINARY_ROSTER = ['fox', 'spider', 'boar', 'serpent', 'sword_ghost', 'golem', 'wraith', 'lotus'];
    const KNOWN_BESTIARY_SPECIES = new Set([
      'flame_fox', 'bamboo_puppet', 'ink_toad', 'spider_demon', 'boar_demon',
      'serpent_demon', 'sword_ghost', 'golem', 'frost_wraith', 'lotus_demon',
    ]);

    function isKnownStageMobSpecies(sp) {
      if (!sp) return false;
      if (root.InkExpansion?.small && root.InkExpansion.small[sp]) return true;
      if (KNOWN_BESTIARY_SPECIES.has(sp)) return true;
      if (root.InkBestiary && typeof root.InkBestiary.has === 'function' && root.InkBestiary.has(sp)) return true;
      return false;
    }

    function pickOrdinarySpecies() {
      const zoneStr = `${cfgAreaName || ''} ${cfgAreaId || ''}`;
      if (cfgAreaSpecies && isKnownStageMobSpecies(cfgAreaSpecies)) {
        if (Math.random() < 0.80) return cfgAreaSpecies;
        if (root.InkExpansion) {
          const pools = root.InkExpansion.pools || {};
          for (const key in pools) {
            if (Array.isArray(pools[key]) && pools[key].includes(cfgAreaSpecies)) {
              const pool = pools[key];
              return pool[Math.floor(Math.random() * pool.length)];
            }
          }
          return root.InkExpansion.pick(zoneStr);
        }
        return cfgAreaSpecies;
      }
      if (root.InkExpansion && Math.random() < 0.65) return root.InkExpansion.pick(zoneStr);
      const r = Math.random();
      if (/蛛|毒母|蝎|寒烟|古谷|蜘蛛/i.test(zoneStr)) {
        return r < 0.38 ? 'spider' : r < 0.62 ? 'serpent' : r < 0.82 ? 'lotus' : 'wraith';
      }
      if (/莲|花|藤|食人/i.test(zoneStr)) {
        return r < 0.42 ? 'lotus' : r < 0.66 ? 'spider' : r < 0.84 ? 'serpent' : 'golem';
      }
      if (/蟾|蛤|蛙|墨溪|浅滩|碧潭|水|泽|蛇|蛟|蟒/i.test(zoneStr)) {
        return r < 0.38 ? 'serpent' : r < 0.62 ? 'lotus' : r < 0.82 ? 'spider' : 'fox';
      }
      if (/狐|狸|猫|幽篁|竹海|狼|虎/i.test(zoneStr)) {
        return r < 0.36 ? 'fox' : r < 0.60 ? 'boar' : r < 0.80 ? 'beast' : 'spider';
      }
      if (/山魈|彘|野猪|落霞|黑风|妖卒|妖将|雪猿|猿/i.test(zoneStr)) {
        return r < 0.38 ? 'boar' : r < 0.62 ? 'beast' : r < 0.82 ? 'golem' : 'wraith';
      }
      if (/骨|骷髅|剑冢|剑骨|幽冥|魔|渊|煞|尸|狱|魂|殿/i.test(zoneStr)) {
        return r < 0.38 ? 'sword_ghost' : r < 0.64 ? 'wraith' : r < 0.84 ? 'serpent' : 'golem';
      }
      if (/青竹|山径|稻草|傀|槐|木|石|碑|古树/i.test(zoneStr)) {
        return r < 0.32 ? 'golem' : r < 0.56 ? 'lotus' : r < 0.78 ? 'boar' : 'fox';
      }
      return ORDINARY_ROSTER[Math.floor(r * ORDINARY_ROSTER.length)];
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
      const refHit = Math.max(
        20,
        cfgHeroDmgRef || 0,
        Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72)),
        Math.round(cfgBaseHp * 0.24)
      );
      const hp = Math.max(48, Math.round(cfgBaseHp * 0.45), Math.round(refHit * 2.8));
      horde.push({
        id: 'mob_' + (nextMobId++),
        mesh,
        slotX: x,
        slotZ: z,
        species: 'mini',
        specialKind: null,
        name: '裂魂分影',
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
        recoilFrames: 0,
        atkCd: 1.8 + Math.random() * 0.9,
        atkWindup: 0,
        atkLunge: 0,
        phase: Math.random() * Math.PI * 2,
        speed: 0.032 + Math.random() * 0.009,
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

      const elitePalette = elite ? pickMobileElitePalette(species, cfgAreaName) : 'original';
      const mesh = acquireDemonMesh(species, elite, elitePalette);

      // 手机端正面迎敌阵型：所有妖兽统一从正前方（-Z）云海列阵涌来，杜绝绕后与串位 (sw79)
      let x, z;
      let scurryDir = 0;
      const laneIdx = nextMobId % 5;
      const laneXs = [-2.55, -1.28, 0.0, 1.28, 2.55];
      const slotX = laneXs[laneIdx] + (Math.random() - 0.5) * 0.48;
      const slotZ = -0.55 - (nextMobId % 3) * 0.72 + (Math.random() - 0.5) * 0.28;
      if (species === 'treasure') {
        const fromLeft = Math.random() < 0.5;
        x = fromLeft ? -3.8 : 3.8;
        z = -1.9 - Math.random() * 1.4;
        scurryDir = fromLeft ? 1 : -1;
      } else if (initial) {
        x = slotX;
        z = slotZ - 0.8 - Math.random() * 1.2;
      } else {
        x = slotX + (Math.random() - 0.5) * 1.2;
        z = -4.8 - Math.random() * 1.5;
      }

      const y = -1.35;
      mesh.position.set(x, y, z);
      scene.add(mesh);

      const baseSpeed = (elite ? 0.017 : 0.022) + Math.random() * 0.010;
      const refHit = Math.max(
        20,
        cfgHeroDmgRef || 0,
        Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72)),
        Math.round(cfgBaseHp * 0.068)
      );
      let hitCountTarget = elite ? (42.0 + Math.random() * 7.0) : (18.0 + Math.random() * 4.0);
      let spd = baseSpeed;
      if (species === 'golem') { hitCountTarget *= 1.18; spd *= 0.82; }
      else if (species === 'boar') { hitCountTarget *= 1.12; spd *= 0.94; }
      else if (species === 'beast' || species === 'fox') { hitCountTarget *= 0.92; spd *= 1.20; }
      else if (species === 'spider') { hitCountTarget *= 0.90; spd *= 1.24; }
      else if (species === 'serpent') { hitCountTarget *= 0.98; spd *= 1.10; }
      else if (species === 'lotus') { hitCountTarget *= 1.08; spd *= 0.86; }
      else if (species === 'treasure') { hitCountTarget = 24.0 + Math.random() * 4.5; spd = baseSpeed * 1.40; }
      else if (species === 'shield') { hitCountTarget = 44.0 + Math.random() * 6.5; spd = baseSpeed * 0.85; elite = true; }
      else if (species === 'split') { hitCountTarget = 20.0 + Math.random() * 3.5; spd = baseSpeed * 1.06; }

      if (cfgBossMode) {
        hitCountTarget = Math.max(hitCountTarget, 65);
      }

      const baseHpFloor = Math.round(cfgBaseHp * (cfgBossMode ? 4.5 : elite ? 2.2 : species === 'treasure' ? 1.5 : 1.0));
      const hp = Math.max(cfgBossMode ? 1200 : 200, baseHpFloor, Math.round(refHit * hitCountTarget));
      mesh.visible = (activityMode === 'hunt');
      const mobBaseName = specialKind
        ? (SPECIAL_LABELS[specialKind] || cfgAreaName || '妖兽')
        : (root.InkExpansion?.small?.[species] || cfgAreaName || '妖兽');
      const palTagM = (elite && MOBILE_ELITE_TAGS[elitePalette]) ? MOBILE_ELITE_TAGS[elitePalette] : '';
      horde.push({
        id: 'mob_' + (nextMobId++),
        mesh,
        slotX,
        slotZ,
        species,
        specialKind,
        palette: elitePalette,
        name: (elite && palTagM && !cfgBossMode) ? `【${palTagM}精英】${mobBaseName}` : mobBaseName,
        isBoss: Boolean(cfgBossMode),
        realmStage: cfgBossMode ? cfgBossRealmStage : Math.max(0, cfgRealmStage),
        realmName: cfgBossMode ? cfgBossRealmName : '',
        isMiniSplit: false,
        shieldHits: species === 'shield' ? 2 : 0,
        shieldFlash: 0,
        scurryDir,
        x, y, z,
        vx: 0, vz: 0,
        hp, maxHp: hp,
        elite,
        hitFlash: 0,
        recoilFrames: 0,
        atkCd: 1.7 + Math.random() * 1.0,
        atkWindup: 0,
        atkLunge: 0,
        phase: Math.random() * Math.PI * 2,
        speed: spd,
      });
    }

    function removeMobAt(idx) {
      const m = horde[idx];
      if (!m) return;
      if (lockedMobId && m.id === lockedMobId) {
        lockedMobId = null;
      }
      if (scene && m.mesh) {
        scene.remove(m.mesh);
        releaseDemonMesh(m.mesh);
      }
      horde.splice(idx, 1);
    }

    function ensureLockReticle() {
      if (lockReticleGroup || !scene || !THREE) return lockReticleGroup;
      lockReticleGroup = new THREE.Group();
      lockReticleGroup.visible = false;

      const outerGeo = new THREE.RingGeometry(0.76, 0.92, 32);
      outerGeo.rotateX(-Math.PI * 0.5);
      const outerMat = new THREE.MeshBasicMaterial({
        color: '#d8432e',
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      lockReticleOuter = new THREE.Mesh(outerGeo, outerMat);
      lockReticleGroup.add(lockReticleOuter);

      const innerGeo = new THREE.RingGeometry(0.50, 0.60, 24);
      innerGeo.rotateX(-Math.PI * 0.5);
      const innerMat = new THREE.MeshBasicMaterial({
        color: '#f2c24b',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      lockReticleInner = new THREE.Mesh(innerGeo, innerMat);
      lockReticleInner.position.y = 0.01;
      lockReticleGroup.add(lockReticleInner);

      lockReticleTicks = new THREE.Group();
      const tickGeo = new THREE.BoxGeometry(0.28, 0.03, 0.085);
      const tickMat = new THREE.MeshBasicMaterial({
        color: '#f7d674',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const dirs = [
        [0.90, 0, 0],
        [-0.90, 0, 0],
        [0, 0.90, Math.PI * 0.5],
        [0, -0.90, Math.PI * 0.5],
      ];
      for (let i = 0; i < dirs.length; i++) {
        const t = new THREE.Mesh(tickGeo, tickMat);
        t.position.set(dirs[i][0], 0.02, dirs[i][1]);
        t.rotation.y = dirs[i][2];
        lockReticleTicks.add(t);
      }
      lockReticleGroup.add(lockReticleTicks);
      scene.add(lockReticleGroup);
      return lockReticleGroup;
    }

    function projectWorldToCanvas(wx, wy, wz) {
      if (!camera || !canvas) return { screenX: 0, screenY: 0, clientX: 0, clientY: 0 };
      const rect = canvas.getBoundingClientRect();
      _projVec.set(wx, wy, wz).project(camera);
      const sx = (_projVec.x * 0.5 + 0.5) * rect.width;
      const sy = (-_projVec.y * 0.5 + 0.5) * rect.height;
      return { screenX: sx, screenY: sy, clientX: rect.left + sx, clientY: rect.top + sy };
    }

    function formatMobInfo(m) {
      if (!m) return null;
      if (m === 'boss') {
        const bx = bossMesh ? bossMesh.position.x : 0;
        const by = bossMesh ? bossMesh.position.y + 1.45 : 0.5;
        const bz = bossMesh ? bossMesh.position.z : -3.1;
        const pt = projectWorldToCanvas(bx, by, bz);
        return {
          id: 'boss',
          name: cfgAreaName || '剑冢妖王',
          hp: Math.max(1, Math.round(bossLife * 100)),
          maxHp: 100,
          elite: true,
          isBoss: true,
          species: 'boss',
          screenX: pt.screenX,
          screenY: pt.screenY,
        };
      }
      const pt = projectWorldToCanvas(m.x, m.y + 0.85, m.z);
      return {
        id: m.id,
        name: m.specialKind ? (SPECIAL_LABELS[m.specialKind] || m.name || cfgAreaName || '妖兽') : (cfgAreaName || m.name || '妖兽'),
        hp: Math.max(0, Math.round(m.hp)),
        maxHp: Math.max(1, Math.round(m.maxHp)),
        elite: Boolean(m.elite),
        isBoss: Boolean(m.isBoss),
        species: m.species || 'wraith',
        screenX: pt.screenX,
        screenY: pt.screenY,
      };
    }

    function findLockedMobObj() {
      if (!lockedMobId) return null;
      if (lockedMobId === 'boss') {
        return (cfgBossMode && bossMesh && bossMesh.visible) ? 'boss' : null;
      }
      for (let i = 0; i < horde.length; i++) {
        if (horde[i].id === lockedMobId) return horde[i];
      }
      return null;
    }

    function pickMobAtClientPoint(clientX, clientY) {
      if (!ready || !camera || !canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      let best = null;
      let bestDist = Infinity;

      if (cfgBossMode && bossMesh && bossMesh.visible) {
        const bPt = projectWorldToCanvas(bossMesh.position.x, bossMesh.position.y + 1.35, bossMesh.position.z);
        const bd = Math.hypot(clientX - bPt.clientX, clientY - bPt.clientY);
        if (bd <= 96) {
          best = 'boss';
          bestDist = bd;
        }
      }

      for (let i = 0; i < horde.length; i++) {
        const m = horde[i];
        const pt = projectWorldToCanvas(m.x, m.y + 0.82, m.z);
        const d = Math.hypot(clientX - pt.clientX, clientY - pt.clientY);
        const hitR = m.elite ? 62 : 52;
        if (d <= hitR && d < bestDist) {
          best = m;
          bestDist = d;
        }
      }
      if (!best) return null;
      if (best === 'boss') {
        lockedMobId = 'boss';
        if (bossMesh) spawn3DRing(bossMesh.position.x, STAGE_GROUND_Y, bossMesh.position.z, 2.2, '#f0c451');
        return formatMobInfo('boss');
      }
      lockedMobId = best.id;
      spawn3DRing(best.x, best.y, best.z, 1.55, '#f0c451');
      return formatMobInfo(best);
    }

    function setLockedMob(id) {
      if (!ready) return null;
      if (!id) {
        lockedMobId = null;
        if (lockReticleGroup) lockReticleGroup.visible = false;
        return null;
      }
      if (id === 'boss' && cfgBossMode && bossMesh && bossMesh.visible) {
        lockedMobId = 'boss';
        spawn3DRing(bossMesh.position.x, STAGE_GROUND_Y, bossMesh.position.z, 2.1, '#f0c451');
        return formatMobInfo('boss');
      }
      if (id === 'next' || id === 'auto') {
        if (horde.length === 0) {
          if (cfgBossMode && bossMesh && bossMesh.visible) {
            lockedMobId = 'boss';
            return formatMobInfo('boss');
          }
          spawnHordeMob(true);
        }
        if (horde.length === 0) return null;
        let pickIdx = 0;
        if (lockedMobId) {
          const curIdx = horde.findIndex((m) => m.id === lockedMobId);
          if (curIdx >= 0) pickIdx = (curIdx + 1) % horde.length;
        }
        const m = horde[pickIdx];
        lockedMobId = m.id;
        spawn3DRing(m.x, m.y, m.z, 1.5, '#f0c451');
        return formatMobInfo(m);
      }
      const found = horde.find((m) => m.id === id);
      if (found) {
        lockedMobId = found.id;
        spawn3DRing(found.x, found.y, found.z, 1.5, '#f0c451');
        return formatMobInfo(found);
      }
      return null;
    }

    function getLockedMobInfo() {
      const obj = findLockedMobObj();
      if (!obj) return null;
      return formatMobInfo(obj);
    }

    function clearLockedMob() {
      lockedMobId = null;
      if (lockReticleGroup) lockReticleGroup.visible = false;
    }

    function castElementalSpellAtLocked(opts = {}) {
      if (!ready || !scene) return { hit: false, killed: false, mobInfo: null };
      const el = String(opts.element || 'metal');
      const cols = ELEMENT_VFX_COLORS[el] || ELEMENT_VFX_COLORS.metal;
      const c1 = opts.color || cols[0];
      const c2 = cols[1];
      const crit = Boolean(opts.crit);
      const serverKilled = Boolean(opts.killed);

      let target = findLockedMobObj();
      if (!target && opts.autoChain !== false) {
        if (cfgBossMode && bossMesh && bossMesh.visible) {
          target = 'boss';
          lockedMobId = 'boss';
        } else {
          if (horde.length === 0) spawnHordeMob(true);
          if (horde.length > 0) {
            let near = horde[0];
            let nearD = Math.hypot(near.x, near.z);
            for (let i = 1; i < horde.length; i++) {
              const d = Math.hypot(horde[i].x, horde[i].z);
              if (d < nearD) { near = horde[i]; nearD = d; }
            }
            target = near;
            lockedMobId = near.id;
          }
        }
      }
      if (!target) return { hit: false, killed: false, mobInfo: null };

      const tx = target === 'boss' ? (bossMesh ? bossMesh.position.x : 0) : target.x;
      const ty = target === 'boss' ? (bossMesh ? bossMesh.position.y + 1.25 : 0.4) : (target.y + 0.78);
      const tz = target === 'boss' ? (bossMesh ? bossMesh.position.z : -3.1) : target.z;

      castTimer = Math.max(castTimer, 0.44);
      slashSwing = Math.max(slashSwing, 0.92);
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : 0.74);
      shakeAmt = Math.max(shakeAmt, serverKilled ? 0.46 : (crit ? 0.34 : 0.15));
      hitstopSec = Math.max(hitstopSec, serverKilled ? 0.088 : (crit ? 0.062 : 0.026));
      if (crit || serverKilled) {
        flashColor.set(serverKilled ? '#f6d488' : '#f2c872');
        flashVal = Math.max(flashVal, serverKilled ? 0.28 : 0.20);
        spawn3DRing(tx, STAGE_GROUND_Y + 0.06, tz, serverKilled ? 3.2 : 2.5, '#c83824');
      }

      const art = swordArts?.emit(opts.spellId || el+'_basic', {x:0,y:STAGE_GROUND_Y,z:0},
        {x:tx,y:STAGE_GROUND_Y,z:tz}, opts);
      if (!art) {
        _spellFromVec.set(0, 0.35, 0.25);
        _spellToVec.set(tx, ty, tz);
        spawn3DStreak(_spellFromVec, _spellToVec, c1);
        spawn3DStreak(
          _spellFromVec.set(0.18, 0.48, 0.15),
          _spellToVec.set(tx, ty + 0.06, tz),
          c2
        );
        spawn3DRing(tx, STAGE_GROUND_Y + 0.05, tz, crit ? 2.15 : 1.55, c1);
        spawn3DRing(tx, ty - 0.25, tz, crit ? 1.45 : 1.05, c2);
      }

      const pMat1 = getSharedBasicMat(c1, false, 0.92);
      const pMat2 = getSharedBasicMat(c2, false, 0.92);
      const pCount = serverKilled ? 18 : (crit ? 16 : 10);
      for (let i = 0; i < pCount; i++) {
        const p = new THREE.Mesh(sharedDropGeo, i % 2 === 0 ? pMat1 : pMat2);
        p.position.set(tx, ty, tz);
        const bs = (crit ? 0.95 : 0.72) + Math.random() * 0.45;
        p.scale.setScalar(bs);
        scene.add(p);
        const a = (Math.PI * 2 * i) / pCount + Math.random() * 0.35;
        const spd = 0.07 + Math.random() * 0.08;
        particles.push({
          mesh: p,
          baseScale: bs,
          vx: Math.cos(a) * spd,
          vy: 0.06 + Math.random() * 0.08,
          vz: Math.sin(a) * spd,
          g: -0.0038,
          life: 0.92,
          spin: 0.20,
        });
      }

      const pt = projectWorldToCanvas(tx, ty + 0.35, tz);
      let visualKilled = false;
      if (target !== 'boss') {
        target.hitFlash = 1.0;
        target.recoilFrames = Math.max(target.recoilFrames || 0, crit ? 15 : 11);
        const dist = Math.hypot(target.x, target.z) || 1;
        const pushM = target.elite ? 0.05 : 0.095;
        target.vx += (target.x / dist) * pushM;
        target.vz += (target.z / dist) * pushM;
        if (serverKilled) {
          visualKilled = true;
          const idx = horde.indexOf(target);
          spawnDeathBurst(target, c1);
          if (idx >= 0) removeMobAt(idx);
          if (horde.length < 4) spawnHordeMob(false);
        } else if (Number.isFinite(opts.mobHp) && Number.isFinite(opts.mobMaxHp) && opts.mobMaxHp > 0) {
          target.maxHp = Math.max(1, Number(opts.mobMaxHp));
          target.hp = Math.max(1, Number(opts.mobHp));
        } else {
          const dmgNum = Math.max(1, Number(opts.dmg) || 15);
          target.hp = Math.max(1, target.hp - Math.min(dmgNum, Math.ceil(target.maxHp * 0.34)));
        }
      }
      return {
        hit: true,
        targetId: target === 'boss' ? 'boss' : target.id,
        killed: visualKilled,
        screenX: pt.screenX,
        screenY: pt.screenY,
        mobInfo: visualKilled ? null : formatMobInfo(target),
      };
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

    /* 3D 飞掠的短剑芒，沿实际轨迹移动。 */
    function spawn3DStreak(p1, p2, color) {
      if (!scene || !sharedStreakGeo) return;
      _v1.subVectors(p2, p1);
      const len = Math.max(0.2, _v1.length());
      const mat = getSharedBasicMat(color || '#2b6b5c', false, 0.92);
      const mesh = new THREE.Mesh(sharedStreakGeo, mat);
      const span = Math.min(.24, 1.46 / len);
      mesh.position.lerpVectors(p1,p2,span*.5);
      mesh.lookAt(p2);
      mesh.scale.set(1,1,len*span);
      scene.add(mesh);
      streaks.push({mesh,from:p1.clone(),to:p2.clone(),span,len,life:1.0});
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

    /* ----------------------------------------------------------------------
       移动端墨台：物理地面掉落、冲天稀有光柱与首领漆金宝箱（60fps 零每帧分配）
       ---------------------------------------------------------------------- */
    const STAGE_LOOT_PILLAR_VERT = `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `;

    const STAGE_LOOT_PILLAR_FRAG = `
      precision highp float;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.65);
        float vFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.45) * smoothstep(0.0, 0.06, vUv.y);
        float rib = 0.85 + 0.15 * sin(vUv.x * 18.84955 + uTime * 2.0 + vUv.y * 5.0);
        vec3 col = mix(uColorB, uColorA, smoothstep(0.0, 0.65, vUv.y));
        float alpha = uOpacity * vFade * edge * rib;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `;

    function getStageLootPillarMat(colorA, colorB, opacity) {
      const key = `${colorA}|${colorB}|${opacity.toFixed(2)}`;
      if (!_stageLootPillarMatCache[key]) {
        _stageLootPillarMatCache[key] = markSharedMat(new THREE.ShaderMaterial({
          vertexShader: STAGE_LOOT_PILLAR_VERT,
          fragmentShader: STAGE_LOOT_PILLAR_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uColorA: { value: new THREE.Color(colorA || '#c9962c') },
            uColorB: { value: new THREE.Color(colorB || '#f5d682') },
            uOpacity: { value: opacity },
            uTime: _stageLootTimeUniform,
          },
        }));
      }
      return _stageLootPillarMatCache[key];
    }

    function getStageTierStyle(tier, kind) {
      const t = Math.max(0, Math.min(5, Number(tier) || 0));
      const isScroll = kind === 'scroll';
      if (t >= 5 || isScroll) {
        return { primary: '#c43a24', secondary: '#e8b84b', textCol: '#b32816', pillarOpacity: 0.46, isRare: true, tag: isScroll ? '稀世阵图' : '传世' };
      }
      if (t === 4) {
        return { primary: '#c9962c', secondary: '#f2d37c', textCol: '#8f5b10', pillarOpacity: 0.40, isRare: true, tag: '仙品' };
      }
      if (t === 3) {
        return { primary: '#2e7a68', secondary: '#6ad1b5', textCol: '#1b5d4d', pillarOpacity: 0.34, isRare: true, tag: '珍品' };
      }
      if (t === 2) {
        return { primary: '#2d6b5c', secondary: '#7cb5a6', textCol: '#29574b', pillarOpacity: 0, isRare: false, tag: '良品' };
      }
      return { primary: '#6d685e', secondary: '#9c9689', textCol: '#4c4943', pillarOpacity: 0, isRare: false, tag: t === 1 ? '凡品' : '杂物' };
    }

    function getStageDropLabelMat(tier, label, textCol) {
      if (typeof document === 'undefined' || !label) return null;
      const key = `${tier}|${label}`;
      if (_stageDropLabelMatCache[key]) return _stageDropLabelMatCache[key];
      if (_stageDropLabelCount >= 64) {
        const oldest = Object.keys(_stageDropLabelMatCache)[0];
        if (oldest) {
          try {
            if (_stageDropLabelMatCache[oldest]) _stageDropLabelMatCache[oldest].dispose();
            if (_stageDropLabelTexCache[oldest]) _stageDropLabelTexCache[oldest].dispose();
          } catch (_) {}
          delete _stageDropLabelMatCache[oldest];
          delete _stageDropLabelTexCache[oldest];
          _stageDropLabelCount = Math.max(0, _stageDropLabelCount - 1);
        }
      }
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 56;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      const fontFamily = '"STXingkai", "Xingkai SC", "FangSong", "STFangsong", "Songti SC", "STSong", serif';
      let px = tier >= 4 ? 25 : 21;
      ctx.font = `italic 700 ${px}px ${fontFamily}`;
      const w = ctx.measureText(label).width;
      if (w > 282) {
        px = Math.max(13, Math.floor(px * (282 / w)));
        ctx.font = `italic 700 ${px}px ${fontFamily}`;
      }
      ctx.clearRect(0, 0, 320, 56);
      ctx.save();
      ctx.translate(160, 28);
      ctx.transform(1, 0, -0.07, 1, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(244, 239, 228, 0.98)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = textCol || '#2b2824';
      ctx.fillText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
      const tex = new THREE.CanvasTexture(c);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = markSharedMat(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      _stageDropLabelTexCache[key] = tex;
      _stageDropLabelMatCache[key] = mat;
      _stageDropLabelCount += 1;
      return mat;
    }

    function setHideJunkDrops(flag) {
      hideJunkDrops = Boolean(flag);
      for (let i = 0; i < groundDrops.length; i++) {
        if (groundDrops[i].isJunk) {
          groundDrops[i].hidden = hideJunkDrops;
          if (groundDrops[i].group) groundDrops[i].group.visible = !hideJunkDrops;
        }
      }
      return hideJunkDrops;
    }

    function spawnGroundDrop(spec = {}) {
      const s = (spec && typeof spec === 'object') ? spec : {};
      const tier = Math.max(0, Math.min(5, Number(s.tier !== undefined ? s.tier : 1) || 0));
      const kind = String(s.kind || 'equip');
      const isJunk = s.is_junk !== undefined ? Boolean(s.is_junk) : (tier <= 1 && kind !== 'scroll');
      if (hideJunkDrops && isJunk) return null;

      while (groundDrops.length >= 20) {
        const old = groundDrops.shift();
        if (old && old.group && scene) {
          scene.remove(old.group);
          disposeGroupResources(old.group);
        }
      }

      const style = getStageTierStyle(tier, kind);
      const isRare = s.is_rare !== undefined ? Boolean(s.is_rare) : style.isRare;
      const rawName = String(s.name || (kind === 'scroll' ? '太虚阵图' : '太虚玄剑')).trim();
      const tierLabel = String(s.tier_label || style.tag || '').trim();
      const displayLabel = tierLabel && !rawName.startsWith('【') ? `【${tierLabel}】${rawName}` : rawName;

      const sx = Number.isFinite(Number(s.x)) ? Math.max(-2.6, Math.min(2.6, Number(s.x))) : ((Math.random() - 0.5) * 3.4);
      const sz = Number.isFinite(Number(s.z)) ? Math.max(-2.6, Math.min(1.0, Number(s.z))) : (-1.6 + (Math.random() - 0.5) * 1.4);
      const ang = Math.random() * Math.PI * 2;
      const spd = s.fromChest ? (1.6 + Math.random() * 1.4) : (0.9 + Math.random() * 1.0);
      const vx = Number.isFinite(Number(s.vx)) ? Number(s.vx) : Math.cos(ang) * spd;
      const vz = Number.isFinite(Number(s.vz)) ? Number(s.vz) : Math.sin(ang) * spd;
      const vy = Number.isFinite(Number(s.vy)) ? Number(s.vy) : (3.6 + Math.random() * 1.4);

      let group = null;
      let itemMesh = null;
      let pillarMesh = null;
      let ringMesh = null;
      let labelSprite = null;

      if (scene) {
        if (!sharedLootPouchGeo) initSharedGeos();
        group = new THREE.Group();
        const geo = kind === 'scroll' ? sharedLootScrollGeo : (isRare || kind === 'equip' ? sharedLootJadeGeo : sharedLootPouchGeo);
        itemMesh = new THREE.Mesh(geo, getSharedBasicMat(style.primary, false, 0.96));
        itemMesh.position.y = 0.18;
        group.add(itemMesh);

        if (isRare) {
          pillarMesh = new THREE.Mesh(sharedLootPillarGeo, getStageLootPillarMat(style.primary, style.secondary, style.pillarOpacity));
          pillarMesh.position.y = 0.02;
          pillarMesh.renderOrder = 4;
          group.add(pillarMesh);

          ringMesh = new THREE.Mesh(sharedLootRingGeo, getSharedBasicMat(style.primary, true, 0.72));
          ringMesh.position.y = 0.04;
          group.add(ringMesh);

          const lblMat = getStageDropLabelMat(tier, displayLabel, style.textCol);
          if (lblMat) {
            labelSprite = new THREE.Sprite(lblMat);
            labelSprite.scale.set(1.85, 0.34, 1);
            labelSprite.position.set(0, 0.96, 0);
            labelSprite.renderOrder = 6;
            group.add(labelSprite);
          }
        }
        group.position.set(sx, STAGE_GROUND_Y + 0.45, sz);
        scene.add(group);
      }

      const drop = {
        drop_id: String(s.drop_id || s.id || `stage_drop_${++_dropSeq}`),
        name: rawName,
        displayLabel,
        tier,
        kind,
        isJunk,
        isRare,
        style,
        x: sx,
        y: STAGE_GROUND_Y + 0.45,
        z: sz,
        vx,
        vy,
        vz,
        bounced: false,
        settled: false,
        settledAt: 0,
        age: 0,
        collecting: false,
        collectAge: 0,
        hidden: false,
        phase: Math.random() * Math.PI * 2,
        group,
        itemMesh,
        pillarMesh,
        ringMesh,
        labelSprite,
      };
      groundDrops.push(drop);
      return { drop_id: drop.drop_id, name: drop.name, tier: drop.tier, is_rare: drop.isRare };
    }

    function openStageBossChest(c) {
      if (!c || c.state !== 'closed') return null;
      c.state = 'opening';
      c.openProgress = 0;
      c.openAge = 0;
      c.dropHeight = 0;
      c.landed = true;
      if (c.bodyGroup) c.bodyGroup.position.y = 0;
      if (c.glowCore) c.glowCore.visible = true;

      if (scene) {
        spawn3DRing(c.x, STAGE_GROUND_Y + 0.05, c.z, 2.6, '#e6b84c');
        spawn3DRing(c.x, STAGE_GROUND_Y + 0.09, c.z, 1.85, '#c43a24');
        shakeAmt = Math.max(shakeAmt, 0.28);
        flashVal = Math.max(flashVal, 0.28);
        flashColor.set('#f5d278');
      }

      const items = Array.isArray(c.items) && c.items.length ? c.items.slice(0, 6) : [
        { name: '太虚玄剑', tier: 4, kind: 'equip' },
        { name: '九霄剑魄', tier: 3, kind: 'mat' },
        { name: '稀世阵图', tier: 5, kind: 'scroll' },
        { name: '鎏金灵玉', tier: 3, kind: 'gold' },
      ];
      if (c.scroll_name) {
        items.push({ name: c.scroll_name, tier: 5, kind: 'scroll', tier_label: '稀世阵图' });
      }
      const total = Math.min(6, items.length);
      for (let i = 0; i < total; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, total) + 0.25;
        const spd = 1.4 + Math.random() * 1.1;
        spawnGroundDrop({
          ...items[i],
          x: c.x + Math.cos(ang) * 0.22,
          z: c.z + Math.sin(ang) * 0.22,
          vx: Math.cos(ang) * spd,
          vz: Math.sin(ang) * spd,
          vy: 4.0 + Math.random() * 1.4,
          fromChest: true,
          is_junk: false,
        });
      }
      return { id: c.id, opened: true, dropsSpawned: total };
    }

    function spawnBossChest(spec = {}) {
      const s = (spec && typeof spec === 'object') ? spec : {};
      while (bossChests.length >= 3) {
        const old = bossChests.shift();
        if (old && old.group && scene) {
          scene.remove(old.group);
          disposeGroupResources(old.group);
        }
      }

      const cx = Number.isFinite(Number(s.x)) ? Math.max(-2.0, Math.min(2.0, Number(s.x))) : 0;
      const cz = Number.isFinite(Number(s.z)) ? Math.max(-2.4, Math.min(0.4, Number(s.z))) : -1.45;
      let group = null;
      let bodyGroup = null;
      let lidPivot = null;
      let glowCore = null;
      let pillarMesh = null;
      let ringMesh = null;

      if (scene) {
        if (!sharedStageChestBaseGeo) initSharedGeos();
        group = new THREE.Group();
        bodyGroup = new THREE.Group();

        const lacquerMat = getSharedBasicMat('#1d1815', false, 0.98);
        const bronzeMat = getSharedBasicMat('#b88b3a', false, 0.98);
        const sealMat = getSharedBasicMat('#a8321f', false, 0.98);
        const glowMat = getSharedBasicMat('#f7d572', false, 0.88);

        const base = new THREE.Mesh(sharedStageChestBaseGeo, lacquerMat);
        base.position.y = 0.22;
        bodyGroup.add(base);

        const bandL = new THREE.Mesh(sharedStageChestTrimGeo, bronzeMat);
        bandL.position.set(-0.34, 0.23, 0);
        bodyGroup.add(bandL);
        const bandR = new THREE.Mesh(sharedStageChestTrimGeo, bronzeMat);
        bandR.position.set(0.34, 0.23, 0);
        bodyGroup.add(bandR);
        const rim = new THREE.Mesh(sharedStageChestRimGeo, bronzeMat);
        rim.position.set(0, 0.41, 0);
        bodyGroup.add(rim);
        const lock = new THREE.Mesh(sharedStageChestLockGeo, sealMat);
        lock.position.set(0, 0.36, 0.30);
        bodyGroup.add(lock);

        glowCore = new THREE.Mesh(sharedStageChestGlowGeo, glowMat);
        glowCore.position.set(0, 0.38, 0);
        glowCore.visible = false;
        bodyGroup.add(glowCore);

        lidPivot = new THREE.Group();
        lidPivot.position.set(0, 0.44, -0.29);
        const lid = new THREE.Mesh(sharedStageChestLidGeo, lacquerMat);
        lid.position.set(0, 0, 0.29);
        lidPivot.add(lid);
        bodyGroup.add(lidPivot);
        bodyGroup.position.y = 3.8;
        group.add(bodyGroup);

        pillarMesh = new THREE.Mesh(sharedLootPillarGeo, getStageLootPillarMat('#c43a24', '#f2cf6d', 0.36));
        pillarMesh.position.y = 0.02;
        pillarMesh.scale.set(1.4, 1.2, 1.4);
        pillarMesh.renderOrder = 4;
        group.add(pillarMesh);

        ringMesh = new THREE.Mesh(sharedLootRingGeo, getSharedBasicMat('#d49e35', true, 0.78));
        ringMesh.position.y = 0.04;
        ringMesh.scale.setScalar(1.9);
        group.add(ringMesh);

        group.position.set(cx, STAGE_GROUND_Y, cz);
        scene.add(group);
      }

      const chest = {
        id: String(s.id || `stage_chest_${++_chestSeq}`),
        boss_name: String(s.boss_name || cfgBossRealmName || '秘境妖王'),
        items: Array.isArray(s.items) ? s.items.slice(0, 6) : [],
        scroll_name: String(s.scroll_name || '').trim(),
        x: cx,
        z: cz,
        dropHeight: 3.8,
        dropVy: 0,
        landed: false,
        state: 'closed',
        age: 0,
        openProgress: 0,
        openAge: 0,
        phase: Math.random() * Math.PI * 2,
        group,
        bodyGroup,
        lidPivot,
        glowCore,
        pillarMesh,
        ringMesh,
      };
      bossChests.push(chest);
      return { id: chest.id, boss_name: chest.boss_name, state: chest.state };
    }

    function openNearestBossChest() {
      for (let i = 0; i < bossChests.length; i++) {
        if (bossChests[i].state === 'closed') {
          return openStageBossChest(bossChests[i]);
        }
      }
      return null;
    }

    function updateStageDropsAndChests(dtSec) {
      if (!groundDrops.length && !bossChests.length) return;
      const dt = Math.min(0.05, Math.max(0.001, dtSec));
      const collectLerp = 1 - Math.exp(-12.0 * dt);

      for (let i = groundDrops.length - 1; i >= 0; i--) {
        const d = groundDrops[i];
        d.age += dt;
        if (d.collecting) {
          d.collectAge += dt;
          d.x += (_heroTarget.x - d.x) * collectLerp;
          d.y += (_heroTarget.y - d.y) * collectLerp;
          d.z += (_heroTarget.z - d.z) * collectLerp;
          if (d.group) {
            d.group.position.set(d.x, d.y, d.z);
            d.group.scale.setScalar(Math.max(0.15, 1.0 - d.collectAge * 2.5));
            if (d.pillarMesh) d.pillarMesh.visible = false;
            if (d.ringMesh) d.ringMesh.visible = false;
            if (d.labelSprite) d.labelSprite.visible = false;
          }
          const dist2 = (d.x - _heroTarget.x) ** 2 + (d.y - _heroTarget.y) ** 2 + (d.z - _heroTarget.z) ** 2;
          if (dist2 < 0.16 || d.collectAge > 0.45) {
            if (d.group && scene) {
              scene.remove(d.group);
              disposeGroupResources(d.group);
            }
            groundDrops.splice(i, 1);
          }
          continue;
        }
        if (!d.settled) {
          d.x = Math.max(-2.7, Math.min(2.7, d.x + d.vx * dt));
          d.z = Math.max(-2.8, Math.min(1.1, d.z + d.vz * dt));
          d.vy -= 14.5 * dt;
          d.y += d.vy * dt;
          if (d.y <= STAGE_GROUND_Y) {
            d.y = STAGE_GROUND_Y;
            if (!d.bounced) {
              d.bounced = true;
              d.vy = Math.max(1.4, Math.abs(d.vy) * 0.34);
              d.vx *= 0.42;
              d.vz *= 0.42;
              if (scene) spawn3DRing(d.x, STAGE_GROUND_Y + 0.03, d.z, d.isRare ? 1.25 : 0.72, d.style.primary);
            } else {
              d.settled = true;
              d.settledAt = d.age;
              d.vx = 0; d.vy = 0; d.vz = 0;
            }
          }
        } else if (d.age - d.settledAt > 2.4) {
          d.collecting = true;
          d.collectAge = 0;
        }
        if (d.group) {
          d.group.position.set(d.x, d.y, d.z);
          if (d.itemMesh) {
            d.itemMesh.position.y = 0.18 + (d.settled ? Math.sin(clockTime * 4.0 + d.phase) * 0.06 : 0);
            d.itemMesh.rotation.y = clockTime * 2.2 + d.phase;
          }
          if (d.ringMesh) d.ringMesh.rotation.y = clockTime * 1.6 + d.phase;
        }
      }

      for (let i = bossChests.length - 1; i >= 0; i--) {
        const c = bossChests[i];
        c.age += dt;
        if (!c.landed) {
          c.dropVy -= 20.0 * dt;
          c.dropHeight += c.dropVy * dt;
          if (c.dropHeight <= 0) {
            c.dropHeight = 0;
            c.dropVy = 0;
            c.landed = true;
            if (scene) {
              spawn3DRing(c.x, STAGE_GROUND_Y + 0.04, c.z, 2.2, '#d8a33a');
              spawn3DRing(c.x, STAGE_GROUND_Y + 0.07, c.z, 1.5, '#b83222');
              shakeAmt = Math.max(shakeAmt, 0.24);
            }
          }
          if (c.bodyGroup) c.bodyGroup.position.y = c.dropHeight;
        }
        if (c.state === 'closed' && c.landed && c.age > 0.85) {
          openStageBossChest(c);
        } else if (c.state === 'opening') {
          c.openProgress = Math.min(1.0, c.openProgress + dt / 0.38);
          const ease = 1 - Math.pow(1 - c.openProgress, 3);
          if (c.lidPivot) c.lidPivot.rotation.x = -1.85 * ease;
          if (c.openProgress >= 1.0) {
            c.state = 'open';
            c.openAge = 0;
          }
        } else if (c.state === 'open') {
          c.openAge += dt;
          if (c.openAge >= 3.2 && c.group) {
            c.group.scale.setScalar(Math.max(0.01, 1.0 - (c.openAge - 3.2) / 0.8));
          }
          if (c.openAge >= 4.0) {
            if (c.group && scene) {
              scene.remove(c.group);
              disposeGroupResources(c.group);
            }
            bossChests.splice(i, 1);
            continue;
          }
        }
        if (c.ringMesh) c.ringMesh.rotation.y = clockTime * 1.4 + c.phase;
      }
    }

    /* 统一伤害结算：处理 Boss 境界韧性/高境碾压、常规单剑伤害上限、玄甲魔将护盾碎裂与裂魂墨影分裂 */
    function applyDamageToMob(m, rawDmg, color1, specialSlain, flags, ignoreShield = false, isUlt = false) {
      if (!m) return false;
      const numericRaw = Math.max(1, Number(rawDmg) || 1);
      if (!isUlt && numericRaw > cfgHeroDmgRef) {
        cfgHeroDmgRef = Math.round(cfgHeroDmgRef * 0.7 + numericRaw * 0.3);
      }

      let cappedDmg;
      if (m.isBoss || cfgBossMode) {
        const bossStage = (m.isBoss && Number.isFinite(m.realmStage)) ? m.realmStage : cfgBossRealmStage;
        const bossRealmDiff = cfgRealmStage - bossStage;
        let bossDmgMult = 1.0;
        let bossCapRatio = 0; // 0 => 移除单击上限，实现高境碾压秒杀
        if (bossRealmDiff <= -1) {
          bossDmgMult = 0.65;
          bossCapRatio = isUlt ? 0.05 : 0.02;
        } else if (bossRealmDiff === 0) {
          bossDmgMult = 1.0;
          bossCapRatio = isUlt ? 0.062 : 0.026;
        } else if (bossRealmDiff === 1) {
          bossDmgMult = 1.65;
          bossCapRatio = isUlt ? 0.14 : 0.06;
        } else {
          bossDmgMult = bossRealmDiff >= 3 ? 12.0 : 4.8;
          bossCapRatio = 0;
        }
        const scaledBossDmg = Math.max(1, numericRaw * bossDmgMult);
        cappedDmg = bossCapRatio > 0
          ? Math.min(scaledBossDmg, Math.max(1, Math.floor(Math.max(1, m.maxHp) * bossCapRatio)))
          : scaledBossDmg;
      } else {
        const isEliteMob = Boolean(m.elite || m.species === 'shield');
        const capRatio = isUlt
          ? 0.62
          : (isEliteMob ? 0.16 : (m.species === 'treasure' ? 0.20 : 0.26));
        const maxAllowedDmg = Math.max(1, Math.ceil(Math.max(1, m.maxHp) * capRatio));
        cappedDmg = Math.min(numericRaw, maxAllowedDmg);
      }

      if (!ignoreShield && m.shieldHits > 0) {
        m.hp -= Math.max(1, cappedDmg * 0.30);
        m.shieldHits -= 1;
        m.shieldFlash = 1.0;
        m.hitFlash = 0.92;
        m.recoilFrames = Math.max(m.recoilFrames || 0, 12);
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
          hitstopSec = Math.max(hitstopSec, 0.036);
          if (flags) flags.shieldBroken = true;
        }
      } else {
        m.hp -= cappedDmg;
        m.hitFlash = 1.0;
        m.recoilFrames = Math.max(m.recoilFrames || 0, 14);
      }

      if (m.hp <= 0) {
        const deathX = m.x;
        const deathZ = m.z;
        const shouldSplit = (m.species === 'split' && !m.isMiniSplit);
        if (m.specialKind && specialSlain && Object.prototype.hasOwnProperty.call(specialSlain, m.specialKind)) {
          specialSlain[m.specialKind] += 1;
        }
        spawnDeathBurst(m, color1);
        if (m.isBoss) {
          spawnBossChest({ x: deathX, z: deathZ, boss_name: cfgBossRealmName || '秘境妖王' });
        }
        const idx = horde.indexOf(m);
        if (idx >= 0) removeMobAt(idx);
        if (shouldSplit) {
          spawnMiniSplitMob(deathX, deathZ, -1);
          spawnMiniSplitMob(deathX, deathZ, 1);
        }
        return true;
      }

      // 清晰受击反馈：飞墨溅射 + 冲击环 + 轻微顿帧震屏（共享几何体与材质，零分配）
      spawn3DRing(m.x, m.y + 0.12, m.z, 0.98, color1 || '#c83b2b');
      if (scene && sharedDropGeo) {
        const inkMat = getSharedBasicMat('#1b1815', false, 0.90);
        const accMat = getSharedBasicMat(color1 || '#c83b2b', false, 0.92);
        for (let i = 0; i < 4; i++) {
          const p = new THREE.Mesh(sharedDropGeo, i % 2 === 0 ? inkMat : accMat);
          const bs = 0.55 + Math.random() * 0.45;
          p.position.set(m.x, m.y + 0.68, m.z);
          p.scale.setScalar(bs);
          scene.add(p);
          const a = Math.random() * Math.PI * 2;
          const spd = 0.055 + Math.random() * 0.075;
          particles.push({
            mesh: p,
            baseScale: bs,
            vx: Math.cos(a) * spd,
            vy: 0.06 + Math.random() * 0.07,
            vz: Math.sin(a) * spd,
            g: -0.0045,
            life: 0.85,
            spin: 0.16,
          });
        }
      }
      shakeAmt = Math.max(shakeAmt, 0.11);
      hitstopSec = Math.max(hitstopSec, 0.018);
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

    /* ==========================================================================
       sw50 移动端高台 6大剑道流派水墨战斗 VFX 系统（缓存印章 + 池化 3D 特效）
       ========================================================================== */
    function resolveStageSchoolStyle(rawStyle, rawSchoolId) {
      const s = rawStyle ? String(rawStyle).trim() : '';
      if (s && SCHOOL_VFX_PALETTES[s]) return s;
      const id = rawSchoolId ? String(rawSchoolId).trim() : '';
      if (id && SCHOOL_ID_TO_STYLE[id]) return SCHOOL_ID_TO_STYLE[id];
      return currentSchoolStyle || 'ink_steel';
    }

    function getStageSchoolPalette(style) {
      return SCHOOL_VFX_PALETTES[style] || SCHOOL_VFX_PALETTES.ink_steel;
    }

    function extractStageSchoolOverride(extra) {
      if (!extra || typeof extra !== 'object') return currentSchoolStyle;
      return resolveStageSchoolStyle(
        extra.vfxStyle || extra.schoolStyle || extra.school_style,
        extra.schoolId || extra.school_id
      );
    }

    function applySchoolConfig(opts) {
      if (!opts || typeof opts !== 'object') return;
      if (opts.schoolId !== undefined || opts.school_id !== undefined) {
        const sid = String(opts.schoolId !== undefined ? opts.schoolId : opts.school_id || '').trim();
        if (sid) {
          currentSchoolId = sid;
          if (!opts.vfxStyle && !opts.schoolStyle && !opts.school_style && SCHOOL_ID_TO_STYLE[sid]) {
            currentSchoolStyle = SCHOOL_ID_TO_STYLE[sid];
          }
        }
      }
      if (opts.vfxStyle !== undefined || opts.schoolStyle !== undefined || opts.school_style !== undefined) {
        const vs = String(opts.vfxStyle || opts.schoolStyle || opts.school_style || '').trim();
        if (vs && SCHOOL_VFX_PALETTES[vs]) {
          currentSchoolStyle = vs;
          if (!opts.schoolId && !opts.school_id) {
            currentSchoolId = SCHOOL_VFX_PALETTES[vs].id;
          }
        }
      }
      if (opts.schoolColor !== undefined || opts.school_color !== undefined) {
        currentSchoolColor = String(opts.schoolColor || opts.school_color || '').trim();
      }
    }

    /* ==========================================================================
       sw51 移动端高台 四大修仙篇章主角灵环与背后剑轮光相（池化零每帧分配）
       ========================================================================== */
    function resolveStageRealmChapterNo(stage, explicitChapterNo) {
      if (explicitChapterNo !== undefined && explicitChapterNo !== null && explicitChapterNo !== '') {
        const ch = Math.round(Number(explicitChapterNo));
        if (Number.isFinite(ch) && ch >= 1 && ch <= 4) return ch;
      }
      const st = Math.max(0, Math.min(9, Math.round(Number(stage) || 0)));
      if (st <= 1) return 1; // 炼体引气: 炼体 / 炼气
      if (st <= 3) return 2; // 筑基金丹: 筑基 / 金丹
      if (st <= 5) return 3; // 元婴化神: 元婴 / 化神
      return 4;              // 炼虚渡劫: 炼虚 / 合体 / 大乘 / 渡劫
    }

    function getStageRealmSchoolTintHex() {
      if (currentSchoolColor && /^#[0-9a-fA-F]{3,8}$/.test(currentSchoolColor)) return currentSchoolColor;
      const pal = SCHOOL_VFX_PALETTES[currentSchoolStyle];
      if (pal && currentSchoolStyle !== 'ink_steel' && pal.primary) return pal.primary;
      return (cfgPalette && cfgPalette.vfx) || '#3c8a73';
    }

    function getStageRealmHaloTex(variant = 'primary') {
      if (_stageRealmHaloTexCache[variant]) return _stageRealmHaloTexCache[variant];
      if (typeof document === 'undefined') return null;
      const isQiRing = variant === 'qi_ring';
      const sz = isQiRing ? 128 : 256;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const c = cv.getContext('2d');
      if (!c) return null;
      const half = sz * 0.5;
      c.clearRect(0, 0, sz, sz);

      if (isQiRing) {
        const rg = c.createRadialGradient(half, half, 14, half, half, 61);
        rg.addColorStop(0.0, 'rgba(255, 252, 244, 0.00)');
        rg.addColorStop(0.50, 'rgba(255, 252, 244, 0.14)');
        rg.addColorStop(0.74, 'rgba(255, 252, 244, 0.56)');
        rg.addColorStop(0.88, 'rgba(255, 252, 244, 0.24)');
        rg.addColorStop(1.0, 'rgba(255, 252, 244, 0.00)');
        c.fillStyle = rg;
        c.fillRect(0, 0, sz, sz);

        c.save();
        c.translate(half, half);
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(255, 252, 244, 0.86)';
        c.lineWidth = 3.2;
        for (let k = 0; k < 4; k++) {
          const a0 = k * Math.PI * 0.5 + 0.14;
          c.beginPath();
          c.arc(0, 0, 50, a0, a0 + Math.PI * 0.36);
          c.stroke();
        }
        c.strokeStyle = 'rgba(255, 252, 244, 0.52)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(0, 0, 41, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = 'rgba(255, 253, 246, 0.92)';
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          c.beginPath();
          c.arc(Math.cos(a) * 50, Math.sin(a) * 50, 2.8, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      } else if (variant === 'celestial') {
        const rg = c.createRadialGradient(half, half, 66, half, half, 126);
        rg.addColorStop(0.0, 'rgba(78, 178, 148, 0.00)');
        rg.addColorStop(0.42, 'rgba(78, 178, 148, 0.14)');
        rg.addColorStop(0.72, 'rgba(232, 198, 108, 0.34)');
        rg.addColorStop(0.88, 'rgba(130, 224, 194, 0.20)');
        rg.addColorStop(1.0, 'rgba(78, 178, 148, 0.00)');
        c.fillStyle = rg;
        c.fillRect(0, 0, sz, sz);

        c.save();
        c.translate(half, half);
        c.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const a0 = k * (Math.PI * 2 / 3) + 0.12;
          c.strokeStyle = 'rgba(84, 186, 154, 0.78)';
          c.lineWidth = 5.4;
          c.beginPath();
          c.arc(0, 0, 111, a0, a0 + Math.PI * 0.52);
          c.stroke();
          c.strokeStyle = 'rgba(244, 218, 138, 0.88)';
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(0, 0, 104, a0 + 0.08, a0 + Math.PI * 0.48);
          c.stroke();
        }
        c.strokeStyle = 'rgba(34, 38, 36, 0.44)';
        c.lineWidth = 2.0;
        c.beginPath();
        c.arc(0, 0, 96, 0, Math.PI * 2);
        c.stroke();
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI * 2) / 12;
          const isMajor = (k % 3) === 0;
          const r0 = isMajor ? 92 : 98;
          const r1 = isMajor ? 120 : 114;
          c.strokeStyle = isMajor ? 'rgba(248, 228, 158, 0.92)' : 'rgba(148, 228, 200, 0.62)';
          c.lineWidth = isMajor ? 2.8 : 1.5;
          c.beginPath();
          c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          c.stroke();
          if (isMajor) {
            c.fillStyle = 'rgba(255, 246, 206, 0.95)';
            c.beginPath();
            c.arc(Math.cos(a) * 116, Math.sin(a) * 116, 3.6, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.restore();
      } else {
        const rg = c.createRadialGradient(half, half, 48, half, half, 124);
        rg.addColorStop(0.0, 'rgba(226, 188, 96, 0.00)');
        rg.addColorStop(0.35, 'rgba(226, 188, 96, 0.12)');
        rg.addColorStop(0.68, 'rgba(218, 178, 86, 0.36)');
        rg.addColorStop(0.84, 'rgba(42, 38, 34, 0.24)');
        rg.addColorStop(1.0, 'rgba(42, 38, 34, 0.00)');
        c.fillStyle = rg;
        c.fillRect(0, 0, sz, sz);

        c.save();
        c.translate(half, half);
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(34, 31, 28, 0.72)';
        c.lineWidth = 9.0;
        c.beginPath();
        c.arc(0, 0, 95, 0.14, Math.PI * 1.18);
        c.stroke();
        c.lineWidth = 6.2;
        c.beginPath();
        c.arc(0, 0, 95, Math.PI * 1.28, Math.PI * 1.94);
        c.stroke();

        c.strokeStyle = 'rgba(224, 184, 92, 0.90)';
        c.lineWidth = 4.6;
        c.beginPath();
        c.arc(0, 0, 94, 0.08, Math.PI * 1.88);
        c.stroke();
        c.strokeStyle = 'rgba(252, 236, 178, 0.88)';
        c.lineWidth = 1.9;
        c.beginPath();
        c.arc(0, 0, 92, 0.30, Math.PI * 1.62);
        c.stroke();

        c.strokeStyle = 'rgba(232, 198, 114, 0.66)';
        c.lineWidth = 1.7;
        c.beginPath();
        c.arc(0, 0, 76, 0, Math.PI * 2);
        c.stroke();

        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          c.save();
          c.rotate(a);
          c.strokeStyle = (k % 2 === 0) ? 'rgba(246, 224, 152, 0.86)' : 'rgba(54, 48, 42, 0.66)';
          c.lineWidth = 2.0;
          if (k % 2 === 0) {
            c.beginPath();
            c.moveTo(81, -7);
            c.lineTo(81, 7);
            c.moveTo(86, -5);
            c.lineTo(86, 5);
            c.stroke();
          } else {
            c.beginPath();
            c.moveTo(81, -7);
            c.lineTo(81, -1.8);
            c.moveTo(81, 1.8);
            c.lineTo(81, 7);
            c.stroke();
          }
          c.restore();
        }
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          c.save();
          c.rotate(a);
          c.fillStyle = 'rgba(255, 245, 204, 0.94)';
          c.beginPath();
          c.moveTo(106, 0);
          c.lineTo(98, 3.6);
          c.lineTo(92, 0);
          c.lineTo(98, -3.6);
          c.closePath();
          c.fill();
          c.restore();
        }
        c.restore();
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      _stageRealmHaloTexCache[variant] = tex;
      return tex;
    }

    function createStageMiniOrbitSwordBladeGeo() {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array([
        0.0,  0.38,  0.00,  -0.064, -0.18,  0.00,   0.00, -0.22,  0.026,
        0.0,  0.38,  0.00,   0.00,  -0.22,  0.026,  0.064, -0.18,  0.00,
        0.0,  0.38,  0.00,   0.064, -0.18,  0.00,   0.00, -0.22, -0.026,
        0.0,  0.38,  0.00,   0.00,  -0.22, -0.026, -0.064, -0.18,  0.00,
      ]);
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return markSharedGeo(geo);
    }

    function buildStageRealmHalo3D() {
      if (!scene || !heroAnchor || stageRealmHaloGroup) return;

      stageRealmHaloGroup = new THREE.Group();
      stageRealmHaloGroup.name = 'stageRealmHaloGroup';
      stageRealmHaloGroup.position.copy(heroAnchor.position);

      const qiTex = getStageRealmHaloTex('qi_ring');
      const underfootQiMat = new THREE.MeshBasicMaterial({
        map: qiTex,
        color: '#3c8a73',
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const underfootQiMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(2.75, 2.75)), underfootQiMat);
      underfootQiMesh.rotation.x = -Math.PI * 0.5;
      underfootQiMesh.position.set(0, 0.05, 0);
      underfootQiMesh.renderOrder = 4;
      underfootQiMesh.visible = false;
      stageRealmHaloGroup.add(underfootQiMesh);

      const outerFootRingMat = new THREE.MeshBasicMaterial({
        map: qiTex,
        color: '#d8b962',
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerFootRingMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(3.60, 3.60)), outerFootRingMat);
      outerFootRingMesh.rotation.x = -Math.PI * 0.5;
      outerFootRingMesh.position.set(0, 0.04, 0);
      outerFootRingMesh.renderOrder = 3;
      outerFootRingMesh.visible = false;
      stageRealmHaloGroup.add(outerFootRingMesh);

      // 周身升腾灵气微尘（8颗静态池化微粒）
      const motesGroup = new THREE.Group();
      const moteGeo = markSharedGeo(new THREE.OctahedronGeometry(0.058, 0));
      const motesMat = new THREE.MeshBasicMaterial({
        color: '#6ec4a8',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const qiMotes = [];
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(moteGeo, motesMat);
        m.renderOrder = 6;
        motesGroup.add(m);
        qiMotes.push({
          mesh: m,
          angleOff: (i * Math.PI * 2) / 8 + (i % 2) * 0.25,
          radius: 0.72 + (i % 3) * 0.15,
          speed: 0.34 + (i % 4) * 0.06,
          phase: i / 8,
          baseScale: 0.80 + (i % 3) * 0.20,
        });
      }
      motesGroup.visible = false;
      stageRealmHaloGroup.add(motesGroup);

      // 背后悬浮宋画剑轮光相 + 4 柄预池化环绕微缩灵剑（置于剑修背后 -Z 方向，正面朝向 +Z 玩家镜头）
      const backHaloPivot = new THREE.Group();
      backHaloPivot.position.set(0, 1.38, -0.36);
      backHaloPivot.rotation.x = -0.14;
      backHaloPivot.visible = false;

      const primaryHaloMat = new THREE.MeshBasicMaterial({
        map: getStageRealmHaloTex('primary'),
        color: '#ffffff',
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const primaryHaloMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(2.35, 2.35)), primaryHaloMat);
      primaryHaloMesh.renderOrder = 5;
      backHaloPivot.add(primaryHaloMesh);

      const celestialHaloMat = new THREE.MeshBasicMaterial({
        map: getStageRealmHaloTex('celestial'),
        color: '#ffffff',
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const celestialHaloMesh = new THREE.Mesh(markSharedGeo(new THREE.PlaneGeometry(3.05, 3.05)), celestialHaloMat);
      celestialHaloMesh.position.z = -0.04;
      celestialHaloMesh.renderOrder = 4;
      celestialHaloMesh.visible = false;
      backHaloPivot.add(celestialHaloMesh);

      const miniBladeGeo = createStageMiniOrbitSwordBladeGeo();
      const miniGuardGeo = markSharedGeo(new THREE.BoxGeometry(0.20, 0.044, 0.044));
      const miniGlowGeo = markSharedGeo(new THREE.PlaneGeometry(0.20, 0.76));
      const miniBladeMat = new THREE.MeshBasicMaterial({
        color: '#f6eed2',
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const miniGuardMat = new THREE.MeshBasicMaterial({
        color: '#cfa03c',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const miniGlowMat = new THREE.MeshBasicMaterial({
        color: '#e5c668',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const miniSwords = [];
      for (let i = 0; i < 4; i++) {
        const sw = new THREE.Group();
        const blade = new THREE.Mesh(miniBladeGeo, miniBladeMat);
        blade.renderOrder = 7;
        sw.add(blade);
        const guard = new THREE.Mesh(miniGuardGeo, miniGuardMat);
        guard.position.set(0, -0.20, 0);
        guard.renderOrder = 7;
        sw.add(guard);
        const glow = new THREE.Mesh(miniGlowGeo, miniGlowMat);
        glow.position.set(0, 0.05, -0.012);
        glow.renderOrder = 6;
        sw.add(glow);
        sw.visible = false;
        backHaloPivot.add(sw);
        miniSwords.push(sw);
      }

      stageRealmHaloGroup.add(backHaloPivot);
      stageRealmHaloGroup.userData = {
        underfootQiMesh,
        underfootQiMat,
        outerFootRingMesh,
        outerFootRingMat,
        motesGroup,
        qiMotes,
        motesMat,
        backHaloPivot,
        primaryHaloMesh,
        primaryHaloMat,
        celestialHaloMesh,
        celestialHaloMat,
        miniSwords,
        miniBladeMat,
        miniGlowMat,
      };
      scene.add(stageRealmHaloGroup);
      syncStageRealmHaloAppearance();
    }

    function syncStageRealmHaloAppearance() {
      const ch = currentChapterNo;
      const schoolHex = getStageRealmSchoolTintHex();

      // 第1篇章（凡胎炼体）不显现悬浮灵带与背后仙轮，第2~4篇章逐阶点亮
      if (qiHaloGroup) {
        qiHaloGroup.visible = ch >= 2;
      }
      if (!stageRealmHaloGroup || !stageRealmHaloGroup.userData) return;
      const ud = stageRealmHaloGroup.userData;

      stageRealmHaloGroup.visible = ch >= 2;
      ud.underfootQiMesh.visible = ch >= 2;
      ud.outerFootRingMesh.visible = ch >= 4;
      ud.motesGroup.visible = ch >= 2;
      ud.backHaloPivot.visible = ch >= 3;
      ud.primaryHaloMesh.visible = ch >= 3;
      ud.celestialHaloMesh.visible = ch >= 4;

      const activeMotes = ch === 2 ? 5 : (ch === 3 ? 6 : (ch >= 4 ? 8 : 0));
      for (let i = 0; i < ud.qiMotes.length; i++) {
        ud.qiMotes[i].mesh.visible = i < activeMotes;
      }

      const activeSwords = ch === 3 ? 2 : (ch >= 4 ? 4 : 0);
      for (let i = 0; i < ud.miniSwords.length; i++) {
        ud.miniSwords[i].visible = i < activeSwords;
      }

      if (ch === 2) {
        ud.underfootQiMat.color.set(schoolHex);
        ud.motesMat.color.set(schoolHex).lerp(_stageRealmCoolMistColor, 0.15);
      } else if (ch === 3) {
        _stageRealmTmpColor.set(schoolHex).lerp(_stageRealmGoldColor, 0.34);
        ud.underfootQiMat.color.copy(_stageRealmTmpColor);
        ud.motesMat.color.copy(_stageRealmTmpColor);
        ud.miniBladeMat.color.set('#f7efd4');
        ud.miniGlowMat.color.copy(_stageRealmGoldColor);
      } else if (ch >= 4) {
        _stageRealmTmpColor.copy(_stageRealmJadeColor).lerp(_stageRealmGoldColor, 0.36);
        ud.underfootQiMat.color.copy(_stageRealmTmpColor);
        ud.outerFootRingMat.color.copy(_stageRealmGoldColor).lerp(_stageRealmJadeColor, 0.25);
        ud.motesMat.color.copy(_stageRealmJadeColor).lerp(_stageRealmGoldColor, 0.45);
        ud.miniBladeMat.color.set('#eefbf4');
        ud.miniGlowMat.color.copy(_stageRealmJadeColor).lerp(_stageRealmGoldColor, 0.40);
      }
    }

    function updateStageRealmHalo3D(t) {
      if (!stageRealmHaloGroup || !stageRealmHaloGroup.visible || !stageRealmHaloGroup.userData) return;
      const ch = currentChapterNo;
      const ud = stageRealmHaloGroup.userData;
      const yujian = isHeroYujianMode();
      const lungeZ = swordsmanGroup ? swordsmanGroup.position.z : 0;

      if (heroAnchor) {
        stageRealmHaloGroup.position.set(heroAnchor.position.x, heroAnchor.position.y, heroAnchor.position.z + lungeZ);
      }

      if (ud.underfootQiMesh.visible) {
        const pulse = 1.0 + Math.sin(t * 2.5) * 0.055;
        const baseS = ch >= 4 ? 1.14 : (ch === 3 ? 1.06 : 1.0);
        ud.underfootQiMesh.scale.setScalar(baseS * pulse);
        ud.underfootQiMesh.rotation.z = t * 0.32;
        ud.underfootQiMat.opacity = (ch >= 4 ? 0.72 : (ch === 3 ? 0.62 : 0.48)) + Math.sin(t * 2.5) * 0.08;
      }
      if (ud.outerFootRingMesh.visible) {
        const p2 = 1.0 + Math.cos(t * 1.9) * 0.045;
        ud.outerFootRingMesh.scale.setScalar(p2);
        ud.outerFootRingMesh.rotation.z = -t * 0.24;
        ud.outerFootRingMat.opacity = 0.56 + Math.cos(t * 1.9) * 0.10;
      }

      if (ud.motesGroup.visible) {
        const activeMotes = ch === 2 ? 5 : (ch === 3 ? 6 : 8);
        for (let i = 0; i < activeMotes; i++) {
          const mt = ud.qiMotes[i];
          const u = (t * mt.speed + mt.phase) % 1.0;
          const ang = mt.angleOff + t * 0.68;
          const rad = mt.radius * (1.0 - u * 0.22);
          const env = Math.sin(u * Math.PI);
          mt.mesh.position.set(
            Math.cos(ang) * rad,
            0.12 + u * 1.88,
            Math.sin(ang) * rad
          );
          mt.mesh.rotation.y = t * 1.8 + i;
          mt.mesh.scale.setScalar(mt.baseScale * (0.35 + 0.85 * env));
        }
      }

      if (ud.backHaloPivot.visible) {
        ud.backHaloPivot.position.y = 1.38 + (yujian ? 0.32 : 0.0) + Math.sin(t * 2.2) * 0.04;
        ud.primaryHaloMesh.rotation.z = -t * 0.42;
        const haloBreath = 1.0 + Math.sin(t * 2.0) * 0.035;
        ud.primaryHaloMesh.scale.setScalar((ch >= 4 ? 1.04 : 0.96) * haloBreath);
        ud.primaryHaloMat.opacity = (ch >= 4 ? 0.90 : 0.82) + Math.sin(t * 2.4) * 0.06;

        if (ud.celestialHaloMesh.visible) {
          ud.celestialHaloMesh.rotation.z = t * 0.28;
          ud.celestialHaloMesh.scale.setScalar(1.0 + Math.cos(t * 1.7) * 0.04);
          ud.celestialHaloMat.opacity = 0.82 + Math.cos(t * 2.1) * 0.08;
        }

        const nSw = ch >= 4 ? 4 : 2;
        const orbitR = ch >= 4 ? 1.26 : 1.02;
        const orbitSpeed = ch >= 4 ? 0.95 : 0.72;
        const step = (Math.PI * 2) / nSw;
        for (let i = 0; i < nSw; i++) {
          const sw = ud.miniSwords[i];
          const a = t * orbitSpeed + i * step;
          sw.position.set(
            Math.cos(a) * orbitR,
            Math.sin(a) * orbitR,
            0.05 + Math.sin(t * 3.1 + i * 1.57) * 0.035
          );
          sw.rotation.set(0, 0, a);
        }
      }
    }

    function getStageSchoolDecalTex(kind) {
      if (_stageSchoolTexCache[kind]) return _stageSchoolTexCache[kind];
      if (typeof document === 'undefined') return null;
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const c = cv.getContext('2d');
      if (!c) return null;
      const cx = 128;
      const cy = 128;

      if (kind === 'talisman') {
        const bg = c.createRadialGradient(cx, cy, 12, cx, cy, 122);
        bg.addColorStop(0, 'rgba(232, 86, 38, 0.36)');
        bg.addColorStop(0.58, 'rgba(196, 52, 26, 0.18)');
        bg.addColorStop(1, 'rgba(196, 52, 26, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);
        c.save();
        c.translate(cx, cy);
        c.strokeStyle = 'rgba(222, 62, 30, 0.94)';
        c.lineWidth = 5;
        c.beginPath(); c.arc(0, 0, 108, 0, Math.PI * 2); c.stroke();
        c.fillStyle = 'rgba(184, 42, 22, 0.24)';
        c.strokeStyle = 'rgba(232, 72, 34, 0.95)';
        c.lineWidth = 4;
        c.strokeRect(-42, -84, 84, 168);
        c.fillRect(-42, -84, 84, 168);
        c.strokeStyle = '#ffdf9e';
        c.lineWidth = 4.4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-24, -56); c.lineTo(0, -68); c.lineTo(24, -56);
        c.moveTo(-22, -40); c.lineTo(22, -40);
        c.moveTo(0, -64); c.lineTo(0, 62);
        c.stroke();
        c.strokeStyle = '#ff6a38';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(-24, -22);
        c.bezierCurveTo(28, -30, 26, -4, -24, 0);
        c.bezierCurveTo(28, 6, 26, 30, -22, 34);
        c.quadraticCurveTo(18, 44, 0, 64);
        c.stroke();
        c.restore();
      } else if (kind === 'lotus') {
        const bg = c.createRadialGradient(cx, cy, 10, cx, cy, 122);
        bg.addColorStop(0, 'rgba(159, 240, 208, 0.42)');
        bg.addColorStop(0.55, 'rgba(42, 143, 114, 0.22)');
        bg.addColorStop(1, 'rgba(42, 143, 114, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);
        c.save();
        c.translate(cx, cy);
        c.strokeStyle = 'rgba(130, 224, 190, 0.78)';
        c.lineWidth = 2.6;
        c.beginPath(); c.arc(0, 0, 112, 0, Math.PI * 2); c.stroke();
        for (let k = 0; k < 12; k++) {
          c.save();
          c.rotate((k * Math.PI * 2) / 12);
          c.fillStyle = k % 2 === 0 ? 'rgba(54, 166, 134, 0.36)' : 'rgba(126, 224, 190, 0.30)';
          c.strokeStyle = 'rgba(26, 98, 78, 0.88)';
          c.lineWidth = 2.2;
          c.beginPath();
          c.moveTo(0, -18);
          c.quadraticCurveTo(28, -56, 0, -108);
          c.quadraticCurveTo(-28, -56, 0, -18);
          c.fill(); c.stroke();
          c.restore();
        }
        for (let k = 0; k < 8; k++) {
          c.save();
          c.rotate((k * Math.PI * 2) / 8 + Math.PI / 8);
          c.fillStyle = 'rgba(176, 246, 220, 0.54)';
          c.strokeStyle = 'rgba(42, 143, 114, 0.92)';
          c.lineWidth = 2.0;
          c.beginPath();
          c.moveTo(0, -8);
          c.quadraticCurveTo(22, -38, 0, -72);
          c.quadraticCurveTo(-22, -38, 0, -8);
          c.fill(); c.stroke();
          c.restore();
        }
        c.fillStyle = 'rgba(244, 220, 136, 0.88)';
        c.beginPath(); c.arc(0, 0, 16, 0, Math.PI * 2); c.fill();
        c.restore();
      } else if (kind === 'star') {
        const bg = c.createRadialGradient(cx, cy, 8, cx, cy, 122);
        bg.addColorStop(0, 'rgba(130, 184, 248, 0.32)');
        bg.addColorStop(0.6, 'rgba(44, 82, 148, 0.22)');
        bg.addColorStop(1, 'rgba(30, 52, 98, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);
        c.save();
        c.translate(cx, cy);
        c.strokeStyle = 'rgba(104, 164, 238, 0.94)';
        c.lineWidth = 3.2;
        c.beginPath(); c.arc(0, 0, 112, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(202, 232, 255, 0.86)';
        c.lineWidth = 1.8;
        c.beginPath(); c.arc(0, 0, 92, 0, Math.PI * 2); c.stroke();
        for (let pass = 0; pass < 2; pass++) {
          c.beginPath();
          for (let k = 0; k <= 4; k++) {
            const a = (k * Math.PI) / 2 + pass * (Math.PI / 4);
            if (k === 0) c.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
            else c.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
          }
          c.stroke();
        }
        const stars = [[-54, -22], [-26, -34], [-2, -20], [16, -2], [44, 6], [46, 36], [14, 34]];
        c.strokeStyle = 'rgba(214, 240, 255, 0.92)';
        c.lineWidth = 2.2;
        c.beginPath();
        for (let i = 0; i < stars.length; i++) {
          if (i === 0) c.moveTo(stars[i][0], stars[i][1]);
          else c.lineTo(stars[i][0], stars[i][1]);
        }
        c.stroke();
        c.fillStyle = '#eef8ff';
        for (let i = 0; i < stars.length; i++) {
          c.beginPath(); c.arc(stars[i][0], stars[i][1], 4.4, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      } else if (kind === 'shield_bagua') {
        const bg = c.createRadialGradient(cx, cy, 12, cx, cy, 122);
        bg.addColorStop(0, 'rgba(246, 223, 140, 0.36)');
        bg.addColorStop(0.62, 'rgba(201, 150, 44, 0.24)');
        bg.addColorStop(1, 'rgba(160, 114, 28, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);
        c.save();
        c.translate(cx, cy);
        c.strokeStyle = 'rgba(218, 168, 56, 0.96)';
        c.lineWidth = 5.5;
        c.beginPath(); c.arc(0, 0, 108, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(255, 238, 174, 0.90)';
        c.lineWidth = 2.4;
        c.beginPath(); c.arc(0, 0, 94, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(218, 168, 56, 0.92)';
        c.lineWidth = 3.8;
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          if (k === 0) c.moveTo(Math.cos(a) * 76, Math.sin(a) * 76);
          else c.lineTo(Math.cos(a) * 76, Math.sin(a) * 76);
        }
        c.closePath();
        c.stroke();
        c.restore();
      } else {
        const bg = c.createRadialGradient(cx, cy, 8, cx, cy, 118);
        bg.addColorStop(0, 'rgba(34, 20, 18, 0.68)');
        bg.addColorStop(0.45, 'rgba(176, 44, 32, 0.34)');
        bg.addColorStop(1, 'rgba(34, 20, 18, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);
        c.save();
        c.translate(cx, cy);
        c.lineCap = 'round';
        for (let k = 0; k < 9; k++) {
          const a = (k * Math.PI * 2) / 9;
          const len = 84 + (k % 3) * 16;
          const midA = a + (k % 2 === 0 ? 0.18 : -0.18);
          c.strokeStyle = 'rgba(26, 18, 16, 0.94)';
          c.lineWidth = 6.2;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(midA) * len * 0.52, Math.sin(midA) * len * 0.52);
          c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          c.stroke();
          c.strokeStyle = 'rgba(232, 92, 56, 0.90)';
          c.lineWidth = 2.4;
          c.stroke();
        }
        c.restore();
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      _stageSchoolTexCache[kind] = tex;
      return tex;
    }

    function spawnStageParticles(x, y, z, count, colorA, colorB, speedScale = 1.0, isPetal = false) {
      if (!scene || particles.length > 120) return;
      const matA = getSharedBasicMat(colorA, isPetal, 0.92);
      const matB = getSharedBasicMat(colorB || colorA, isPetal, 0.90);
      const geo = isPetal ? sharedPetalGeo : sharedDropGeo;
      for (let i = 0; i < count; i++) {
        const p = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
        p.position.set(x, y, z);
        scene.add(p);
        const a = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.4;
        const sp = (0.06 + Math.random() * 0.08) * speedScale;
        particles.push({
          mesh: p,
          baseScale: (isPetal ? 0.95 : 0.85) + Math.random() * 0.45,
          vx: Math.cos(a) * sp,
          vy: (0.06 + Math.random() * 0.07) * speedScale,
          vz: Math.sin(a) * sp,
          g: isPetal ? -0.0018 : -0.0046,
          life: isPetal ? 1.2 : 0.85,
          spin: isPetal ? 0.16 : 0.22,
        });
      }
    }

    function spawnStageBolt(x1, y1, z1, x2, y2, z2, coreCol, glowCol, widthScale = 1.0, lifeSec = 0.38, jitterScale = 1.0) {
      if (!scene || !sharedStageBoltGeo || stageBolts.length >= 26) return;
      const segCount = 6;
      let entry = stageBoltPool.pop();
      if (!entry) {
        const group = new THREE.Group();
        const cores = [];
        const glows = [];
        const fMat = getSharedBasicMat('#ffffff', false, 0.95);
        for (let i = 0; i < segCount; i++) {
          const core = new THREE.Mesh(sharedStageBoltGeo, fMat);
          const glow = new THREE.Mesh(sharedStageBoltGeo, fMat);
          group.add(core);
          group.add(glow);
          cores.push(core);
          glows.push(glow);
        }
        entry = { group, cores, glows, life: 0, maxLife: 0.36, widthScale: 1.0 };
      } else {
        entry.group.visible = true;
      }

      const dx = x2 - x1;
      const dy = y2 - y1;
      const dz = z2 - z1;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const perpX = -dz / Math.max(0.1, Math.hypot(dx, dz) || 1);
      const perpZ = dx / Math.max(0.1, Math.hypot(dx, dz) || 1);
      const pts = [];
      for (let i = 0; i <= segCount; i++) {
        const t = i / segCount;
        const env = (i === 0 || i === segCount) ? 0 : Math.sin(t * Math.PI);
        const jSide = (Math.random() - 0.5) * Math.min(0.65, dist * 0.22) * jitterScale * env;
        const jY = (Math.random() - 0.5) * 0.32 * jitterScale * env;
        pts.push({
          x: x1 + dx * t + perpX * jSide,
          y: y1 + dy * t + jY,
          z: z1 + dz * t + perpZ * jSide,
        });
      }

      const coreMat = getSharedBasicMat(coreCol || '#f2e6ff', false, 0.96);
      const glowMat = getSharedBasicMat(glowCol || '#7b42c8', false, 0.44);
      for (let i = 0; i < segCount; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        _v1.set(a.x, a.y, a.z);
        _v2.set(b.x, b.y, b.z);
        _v3.subVectors(_v2, _v1);
        const len = Math.max(0.05, _v3.length());
        _v4.copy(_v3).divideScalar(len);

        const core = entry.cores[i];
        core.material = coreMat;
        core.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
        core.scale.set(0.048 * widthScale, len * 1.05, 0.048 * widthScale);
        core.quaternion.setFromUnitVectors(_upAxis, _v4);

        const glow = entry.glows[i];
        glow.material = glowMat;
        glow.position.copy(core.position);
        glow.scale.set(0.15 * widthScale, len * 1.05, 0.15 * widthScale);
        glow.quaternion.copy(core.quaternion);
      }
      entry.life = lifeSec;
      entry.maxLife = lifeSec;
      entry.widthScale = widthScale;
      scene.add(entry.group);
      stageBolts.push(entry);
    }

    function spawnStageDecal(kind, x, y, z, maxScale = 2.6, durationSec = 1.7, rotSpeed = 0.65) {
      if (!scene || !sharedStageDecalGeo || stageDecals.length >= 12) return;
      const tex = getStageSchoolDecalTex(kind);
      if (!tex) return;
      let entry = stageDecalPool.pop();
      if (!entry) {
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.90,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(sharedStageDecalGeo, mat);
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.renderOrder = 12;
        entry = { mesh, mat, life: 0, maxLife: 1.6, maxScale: 2.6, rotSpeed: 0.6 };
      } else {
        entry.mat.map = tex;
        entry.mat.opacity = 0.90;
        entry.mat.needsUpdate = true;
        entry.mesh.visible = true;
      }
      entry.mesh.position.set(x, y + 0.06, z);
      entry.mesh.rotation.set(-Math.PI * 0.5, 0, 0);
      entry.mesh.scale.setScalar(0.25);
      entry.life = durationSec;
      entry.maxLife = durationSec;
      entry.maxScale = maxScale;
      entry.rotSpeed = rotSpeed;
      scene.add(entry.mesh);
      stageDecals.push(entry);
    }

    function spawnStagePillar(x, y, z, color = '#a8d8ff', durationSec = 1.65) {
      if (!scene || !sharedStagePillarGeo || stagePillars.length >= 12) return;
      let entry = stagePillarPool.pop();
      if (!entry) {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(color),
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(sharedStagePillarGeo, mat);
        mesh.renderOrder = 16;
        entry = { mesh, mat, life: 0, maxLife: 1.6 };
      } else {
        entry.mat.color.set(color);
        entry.mat.opacity = 0.44;
        entry.mesh.visible = true;
      }
      entry.mesh.position.set(x, y + 0.02, z);
      entry.mesh.scale.set(1, 1, 1);
      entry.life = durationSec;
      entry.maxLife = durationSec;
      scene.add(entry.mesh);
      stagePillars.push(entry);
    }

    function spawnStageWisp(sx, sy, sz, color = '#2a8f72', accentColor = '#a8fae0') {
      if (!scene || !sharedStageWispGeo || stageWisps.length >= 20) return;
      const mat = getSharedBasicMat(accentColor, false, 0.94);
      const mesh = new THREE.Mesh(sharedStageWispGeo, mat);
      mesh.position.set(sx, sy + 0.55, sz);
      scene.add(mesh);
      const side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.3);
      stageWisps.push({
        mesh,
        sx, sy: sy + 0.55, sz,
        cx: sx * 0.5 + side,
        cy: 1.35 + Math.random() * 0.8,
        cz: (sz + 0.2) * 0.5,
        t: 0,
        speed: 1.45 + Math.random() * 0.4,
        color,
      });
    }

    function ensureStageHeroDome() {
      if (stageHeroDome3d || !scene) return stageHeroDome3d;
      const grp = new THREE.Group();
      grp.position.set(0, -0.15, 0.2);
      stageHeroDomeMat = new THREE.MeshBasicMaterial({
        color: '#e4b84a',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const dome = new THREE.Mesh(markSharedGeo(new THREE.IcosahedronGeometry(1.18, 1)), stageHeroDomeMat);
      grp.add(dome);
      const ringA = new THREE.Mesh(markSharedGeo(new THREE.TorusGeometry(1.22, 0.032, 6, 8)), getSharedBasicMat('#f6df8c', true, 0.82));
      ringA.rotation.x = Math.PI * 0.5;
      grp.add(ringA);
      const ringB = new THREE.Mesh(markSharedGeo(new THREE.TorusGeometry(1.06, 0.022, 6, 8)), getSharedBasicMat('#c9962c', true, 0.65));
      ringB.rotation.x = Math.PI * 0.5;
      ringB.position.y = 0.36;
      grp.add(ringB);
      grp.visible = false;
      scene.add(grp);
      stageHeroDome3d = grp;
      return grp;
    }

    function spawnStageShieldDome(durationSec = 1.9) {
      stageShieldVfxTimer = Math.max(stageShieldVfxTimer, durationSec);
      const grp = ensureStageHeroDome();
      if (grp) grp.visible = true;
    }

    function ensureStageSwordWall() {
      if (stageSwordWall3d || !scene) return stageSwordWall3d;
      const grp = new THREE.Group();
      grp.position.set(0, STAGE_GROUND_Y, 0.2);
      const goldPal = { blade: '#fdf5dc', edge: '#d4a030', guard: '#8c6318', vfx: '#f6df8c' };
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const sw = build3DSword('heavy', goldPal, { withAura: false });
        sw.scale.setScalar(0.68);
        sw.position.set(Math.cos(a) * 2.15, 1.15, Math.sin(a) * 2.15);
        sw.rotation.y = -a + Math.PI * 0.5;
        sw.rotation.z = Math.PI;
        grp.add(sw);
      }
      grp.visible = false;
      scene.add(grp);
      stageSwordWall3d = grp;
      return grp;
    }

    function spawnStageSwordWall(durationSec = 2.5) {
      stageSwordWallState.active = true;
      stageSwordWallState.timer = durationSec;
      stageSwordWallState.maxTimer = durationSec;
      stageSwordWallState.pulseAcc = 0;
      const grp = ensureStageSwordWall();
      if (grp) grp.visible = true;
    }

    function ensureStageThunderCloud() {
      if (stageThunderCloud3d || !scene) return stageThunderCloud3d;
      const grp = new THREE.Group();
      grp.position.set(0, 3.3, -1.3);
      const cGeo = markSharedGeo(new THREE.DodecahedronGeometry(0.75, 0));
      const darkMat = getSharedBasicMat('#1d1330', false, 0.72);
      const violetMat = getSharedBasicMat('#5e2ea8', false, 0.44);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10;
        const r = 2.6 + (i % 2) * 0.65;
        const puff = new THREE.Mesh(cGeo, i % 3 === 0 ? violetMat : darkMat);
        puff.position.set(Math.cos(a) * r, (i % 2) * 0.25, Math.sin(a) * r);
        puff.scale.set(1.5, 0.52, 1.3);
        grp.add(puff);
      }
      grp.visible = false;
      scene.add(grp);
      stageThunderCloud3d = grp;
      return grp;
    }

    function spawnStageThunderCloud(durationSec = 2.0) {
      stageThunderCloudState.active = true;
      stageThunderCloudState.timer = durationSec;
      stageThunderCloudState.maxTimer = durationSec;
      const grp = ensureStageThunderCloud();
      if (grp) grp.visible = true;
    }

    function spawnStageCrashingSword(sx, sy, sz, tx, ty, tz, scale = 1.65, delay = 0, color = '#b62e22', withCrater = true) {
      if (!scene) return;
      const sw = acquireRainSwordMesh(color);
      sw.scale.set(scale * 1.15, scale * 1.25, scale * 1.15);
      if (!sw.userData._rainStart) sw.userData._rainStart = new THREE.Vector3();
      if (!sw.userData._rainTarget) sw.userData._rainTarget = new THREE.Vector3();
      sw.userData._rainStart.set(sx, sy, sz);
      sw.userData._rainTarget.set(tx, ty, tz);
      sw.position.copy(sw.userData._rainStart);
      _v1.subVectors(sw.userData._rainTarget, sw.userData._rainStart).normalize();
      sw.quaternion.setFromUnitVectors(_upAxis, _v1);
      sw.visible = false;
      scene.add(sw);
      stageHeavyCrashing.push({
        mesh: sw,
        start: sw.userData._rainStart,
        target: sw.userData._rainTarget,
        progress: -delay,
        color,
        withCrater,
        hit: false,
      });
    }

    function spawnStageStarVolley(targets) {
      const count = 10;
      const positions = [];
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count;
        positions.push({
          x: Math.cos(a) * 3.4,
          y: 1.55 + (i % 2) * 0.45,
          z: -1.4 + Math.sin(a) * 2.6,
        });
      }
      for (let i = 0; i < count; i++) {
        const pA = positions[i];
        const pB = positions[(i + 1) % count];
        spawnStageBolt(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, '#e0f2ff', '#4c86d4', 0.72, 0.50, 0.08);
      }
      for (let i = 0; i < count; i++) {
        const p = positions[i];
        const tgt = targets && targets.length ? targets[i % targets.length] : null;
        const tx = tgt ? tgt.x : (Math.random() - 0.5) * 1.6;
        const tz = tgt ? tgt.z : -1.4 + (Math.random() - 0.5) * 1.6;
        const ty = STAGE_GROUND_Y + 0.4;
        const sw = acquireRainSwordMesh('#3c6cb0');
        sw.scale.setScalar(0.75);
        if (!sw.userData._rainStart) sw.userData._rainStart = new THREE.Vector3();
        if (!sw.userData._rainTarget) sw.userData._rainTarget = new THREE.Vector3();
        sw.userData._rainStart.set(p.x, p.y, p.z);
        sw.userData._rainTarget.set(tx, ty, tz);
        sw.position.copy(sw.userData._rainStart);
        _v1.subVectors(sw.userData._rainTarget, sw.userData._rainStart).normalize();
        sw.quaternion.setFromUnitVectors(_upAxis, _v1);
        sw.visible = true;
        scene.add(sw);
        stageStarBlades.push({
          mesh: sw,
          start: sw.userData._rainStart,
          target: sw.userData._rainTarget,
          timer: -0.24 - i * 0.025,
          hit: false,
        });
      }
    }

    function updateStageSchoolVfx(dtSec) {
      if (stageShieldVfxTimer > 0) {
        stageShieldVfxTimer = Math.max(0, stageShieldVfxTimer - dtSec);
        if (stageHeroDome3d) {
          stageHeroDome3d.visible = stageShieldVfxTimer > 0.01;
          stageHeroDome3d.rotation.y = clockTime * 1.6;
          const fade = Math.min(1, stageShieldVfxTimer / 0.45);
          stageHeroDome3d.scale.setScalar(0.96 + Math.sin(clockTime * 5.2) * 0.05);
          if (stageHeroDomeMat) stageHeroDomeMat.opacity = 0.24 * fade;
        }
      } else if (stageHeroDome3d && stageHeroDome3d.visible) {
        stageHeroDome3d.visible = false;
      }

      if (stageSwordWallState.active) {
        stageSwordWallState.timer -= dtSec;
        stageSwordWallState.angle += dtSec * 3.1;
        stageSwordWallState.pulseAcc += dtSec;
        if (stageSwordWallState.pulseAcc >= 0.56) {
          stageSwordWallState.pulseAcc = 0;
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 3.6, '#e4b84a');
        }
        if (stageSwordWall3d) {
          stageSwordWall3d.rotation.y = stageSwordWallState.angle;
          const frac = Math.max(0, stageSwordWallState.timer / stageSwordWallState.maxTimer);
          const sc = frac > 0.85 ? (1 - frac) / 0.15 : (frac < 0.18 ? frac / 0.18 : 1.0);
          stageSwordWall3d.scale.setScalar(Math.max(0.05, sc));
        }
        if (stageSwordWallState.timer <= 0) {
          stageSwordWallState.active = false;
          if (stageSwordWall3d) stageSwordWall3d.visible = false;
        }
      }

      if (stageThunderCloudState.active) {
        stageThunderCloudState.timer -= dtSec;
        stageThunderCloudState.angle += dtSec * 2.0;
        if (stageThunderCloud3d) {
          stageThunderCloud3d.rotation.y = stageThunderCloudState.angle;
          const f = Math.max(0, stageThunderCloudState.timer / stageThunderCloudState.maxTimer);
          stageThunderCloud3d.scale.setScalar(f < 0.25 ? Math.max(0.05, f / 0.25) : 1.0);
        }
        if (stageThunderCloudState.timer <= 0) {
          stageThunderCloudState.active = false;
          if (stageThunderCloud3d) stageThunderCloud3d.visible = false;
        }
      }

      for (let i = stageBolts.length - 1; i >= 0; i--) {
        const b = stageBolts[i];
        b.life -= dtSec;
        if (b.life <= 0) {
          b.group.visible = false;
          scene.remove(b.group);
          if (stageBoltPool.length < 28) stageBoltPool.push(b);
          stageBolts.splice(i, 1);
        } else {
          const r = Math.max(0.15, b.life / b.maxLife) * (b.widthScale || 1.0);
          for (let k = 0; k < b.cores.length; k++) {
            b.cores[k].scale.x = 0.048 * r;
            b.cores[k].scale.z = 0.048 * r;
            b.glows[k].scale.x = 0.15 * r;
            b.glows[k].scale.z = 0.15 * r;
          }
        }
      }

      for (let i = stageDecals.length - 1; i >= 0; i--) {
        const d = stageDecals[i];
        d.life -= dtSec;
        if (d.life <= 0) {
          d.mesh.visible = false;
          scene.remove(d.mesh);
          if (stageDecalPool.length < 14) stageDecalPool.push(d);
          else d.mat.dispose();
          stageDecals.splice(i, 1);
        } else {
          const prog = 1 - d.life / d.maxLife;
          const easeIn = Math.min(1, prog * 5.2);
          d.mesh.scale.setScalar(d.maxScale * (0.35 + 0.65 * easeIn));
          d.mesh.rotation.z += d.rotSpeed * dtSec;
          d.mat.opacity = 0.90 * (d.life < 0.45 ? d.life / 0.45 : 1.0);
        }
      }

      for (let i = stagePillars.length - 1; i >= 0; i--) {
        const p = stagePillars[i];
        p.life -= dtSec;
        if (p.life <= 0) {
          p.mesh.visible = false;
          scene.remove(p.mesh);
          if (stagePillarPool.length < 14) stagePillarPool.push(p);
          else p.mat.dispose();
          stagePillars.splice(i, 1);
        } else {
          const frac = p.life / p.maxLife;
          const pulse = 0.9 + Math.sin(clockTime * 11 + i) * 0.12;
          p.mesh.scale.set(pulse * (0.4 + 0.6 * frac), 1.0, pulse * (0.4 + 0.6 * frac));
          p.mesh.rotation.y += dtSec * 1.8;
          p.mat.opacity = 0.44 * Math.min(1, frac * 2.4);
        }
      }

      for (let i = stageWisps.length - 1; i >= 0; i--) {
        const w = stageWisps[i];
        w.t += w.speed * dtSec;
        if (w.t >= 1.0) {
          scene.remove(w.mesh);
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 1.35, w.color);
          stageWisps.splice(i, 1);
        } else {
          const t = w.t;
          const u = 1 - t;
          w.mesh.position.set(
            u * u * w.sx + 2 * u * t * w.cx + t * t * 0,
            u * u * w.sy + 2 * u * t * w.cy + t * t * 0.15,
            u * u * w.sz + 2 * u * t * w.cz + t * t * 0.25
          );
          w.mesh.scale.setScalar(0.75 + Math.sin(t * Math.PI) * 0.65);
        }
      }

      for (let i = stageHeavyCrashing.length - 1; i >= 0; i--) {
        const cs = stageHeavyCrashing[i];
        cs.progress += 4.6 * dtSec;
        if (cs.progress < 0) continue;
        cs.mesh.visible = true;
        const p = Math.min(1.0, cs.progress);
        cs.mesh.position.lerpVectors(cs.start, cs.target, p * p * p);
        if (p >= 1.0 && !cs.hit) {
          cs.hit = true;
          if (cs.withCrater) spawnStageDecal('crater', cs.target.x, STAGE_GROUND_Y, cs.target.z, 2.2, 1.8, 0);
          spawn3DRing(cs.target.x, STAGE_GROUND_Y, cs.target.z, 2.8, cs.color);
          spawn3DRing(cs.target.x, STAGE_GROUND_Y, cs.target.z, 1.9, '#241614');
          spawnStageParticles(cs.target.x, STAGE_GROUND_Y + 0.35, cs.target.z, 8, '#241614', '#e87c4a', 1.25, false);
          shakeAmt = Math.max(shakeAmt, 0.34);
        }
        if (cs.progress >= 1.6) {
          scene.remove(cs.mesh);
          releaseRainSwordMesh(cs.mesh);
          stageHeavyCrashing.splice(i, 1);
        }
      }

      for (let i = stageStarBlades.length - 1; i >= 0; i--) {
        const sb = stageStarBlades[i];
        sb.timer += dtSec;
        if (sb.timer < 0) {
          sb.mesh.position.y = sb.start.y + Math.sin(clockTime * 14 + i) * 0.05;
          continue;
        }
        const p = Math.min(1.0, sb.timer * 4.4);
        sb.mesh.position.lerpVectors(sb.start, sb.target, p * p);
        if (p >= 1.0 && !sb.hit) {
          sb.hit = true;
          spawn3DRing(sb.target.x, STAGE_GROUND_Y, sb.target.z, 1.45, '#8cbef2');
          spawnStageParticles(sb.target.x, sb.target.y, sb.target.z, 4, '#e6f4ff', '#3c6cb0', 0.95, false);
        }
        if (sb.timer >= 0.45) {
          scene.remove(sb.mesh);
          releaseRainSwordMesh(sb.mesh);
          stageStarBlades.splice(i, 1);
        }
      }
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
        swordArts = root.InkSwordArts?.create(scene);
        camera = new THREE.PerspectiveCamera(30, 1.0, 0.1, 70);
        camera.position.set(0, 2.08, 13.8);
        camera.lookAt(0, 0.30, -0.50);

        initSharedGeos();
        buildEnvironment();
        resize();
        root.addEventListener('resize', resize);
        root.addEventListener('hero-skin-change', rebuildHeroModel);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        for (let i = 0; i < 6; i++) spawnHordeMob(true);
        ready = true;
        applyActivityVisibility();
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
      if (opts.stage !== undefined) cfgSwordStage = Math.max(0, Number(opts.stage) || 0);
      if (opts.swordStage !== undefined) cfgSwordStage = Math.max(0, Number(opts.swordStage) || 0);
      if (opts.sword_stage !== undefined) cfgSwordStage = Math.max(0, Number(opts.sword_stage) || 0);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.realmStage) || 0));
      else if (opts.stage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.stage) || 0));
      if (
        opts.realmStage !== undefined || opts.stage !== undefined
        || opts.chapterNo !== undefined || opts.chapter_no !== undefined
      ) {
        currentRealmStage = cfgRealmStage;
        currentChapterNo = resolveStageRealmChapterNo(
          currentRealmStage,
          opts.chapterNo !== undefined ? opts.chapterNo : opts.chapter_no
        );
      }
      if (opts.palette) cfgPalette = { ...cfgPalette, ...opts.palette };
      applySchoolConfig(opts);
      syncQiRibbonColors();
      if (ready) {
        rebuildHeroModel();
        syncStageRealmHaloAppearance();
      }
    }

    function syncHordeConfig(opts = {}) {
      if (opts.baseHp) cfgBaseHp = Math.max(20, Number(opts.baseHp));
      if (opts.heroPower !== undefined || opts.power !== undefined) {
        cfgHeroPower = Math.max(50, Number(opts.heroPower !== undefined ? opts.heroPower : opts.power) || cfgHeroPower);
      }
      const explicitDmgRef = Number(opts.heroDmgRef || opts.dcMax || opts.dc_max || 0);
      if (explicitDmgRef > 0) {
        cfgHeroDmgRef = Math.max(20, Math.round(explicitDmgRef));
      } else if (
        opts.heroPower !== undefined || opts.power !== undefined
        || opts.realmStage !== undefined || opts.swordStage !== undefined || opts.stage !== undefined
      ) {
        const stg = Math.max(0, Math.min(9, Number(opts.realmStage ?? opts.swordStage ?? opts.stage ?? cfgRealmStage) || 0));
        const powerFallback = Math.round(Math.pow(Math.max(100, cfgHeroPower), 0.72));
        const stageFallback = Math.round(25 * Math.pow(1.42, stg));
        cfgHeroDmgRef = Math.max(cfgHeroDmgRef, 20, powerFallback, stageFallback);
      }
      const prevAreaId = cfgAreaId;
      const prevAreaSpecies = cfgAreaSpecies;
      if (opts.elite !== undefined) cfgEliteWave = Boolean(opts.elite);
      if (opts.eliteWave !== undefined) cfgEliteWave = Boolean(opts.eliteWave);
      if (opts.bossMode !== undefined) cfgBossMode = Boolean(opts.bossMode);
      if (!cfgBossMode) {
        bossLife = 1;
        cfgBossSpecies = '';
        bossPhaseTransformed = false;
      } else {
        if (Number.isFinite(opts.bossLife)) bossLife = Math.max(0, Math.min(1, opts.bossLife));
        if (bossLife > 0.5) bossPhaseTransformed = false;
      }
      if (opts.bossRealmStage !== undefined) {
        cfgBossRealmStage = Math.max(0, Math.min(9, Math.round(Number(opts.bossRealmStage) || 0)));
      }
      if (opts.bossFormStage !== undefined) {
        cfgBossFormStage = Math.max(0, Math.min(9, Math.round(Number(opts.bossFormStage) || 0)));
      }
      if (opts.bossSpecies !== undefined) {
        cfgBossSpecies = String(opts.bossSpecies || '').trim().toLowerCase();
      }
      if (opts.bossRealmName !== undefined && String(opts.bossRealmName).trim()) {
        cfgBossRealmName = String(opts.bossRealmName).trim();
      }
      if (opts.trialMode !== undefined) cfgTrialMode = Boolean(opts.trialMode);
      if (opts.arcUnlocked !== undefined) cfgArcUnlocked = Boolean(opts.arcUnlocked);
      if (opts.wheelEnabled !== undefined) cfgWheelEnabled = Boolean(opts.wheelEnabled);
      if (opts.bladeColor) cfgBladeColor = opts.bladeColor;
      if (Array.isArray(opts.partyAllies)) cfgPartyAllies = opts.partyAllies.slice(0, 4);
      if (opts.isIncarnate !== undefined) cfgIsIncarnate = Boolean(opts.isIncarnate);
      if (opts.stage !== undefined) cfgSwordStage = Math.max(0, Number(opts.stage) || 0);
      if (opts.swordStage !== undefined) cfgSwordStage = Math.max(0, Number(opts.swordStage) || 0);
      if (opts.sword_stage !== undefined) cfgSwordStage = Math.max(0, Number(opts.sword_stage) || 0);
      if (opts.swordShape) cfgSwordShape = String(opts.swordShape);
      if (opts.realmStage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.realmStage) || 0));
      else if (opts.stage !== undefined) cfgRealmStage = Math.max(0, Math.min(9, Number(opts.stage) || 0));
      if (
        opts.realmStage !== undefined || opts.stage !== undefined
        || opts.chapterNo !== undefined || opts.chapter_no !== undefined
      ) {
        currentRealmStage = cfgRealmStage;
        currentChapterNo = resolveStageRealmChapterNo(
          currentRealmStage,
          opts.chapterNo !== undefined ? opts.chapterNo : opts.chapter_no
        );
      }
      if (opts.areaId !== undefined) cfgAreaId = String(opts.areaId || '');
      if (opts.areaName !== undefined) cfgAreaName = String(opts.areaName || '');
      if (opts.areaSpecies !== undefined) cfgAreaSpecies = String(opts.areaSpecies || '').trim().toLowerCase();
      if (opts.onSpecialSpawn !== undefined) {
        cfgOnSpecialSpawn = typeof opts.onSpecialSpawn === 'function' ? opts.onSpecialSpawn : null;
      }
      if (opts.hideJunkDrops !== undefined) {
        setHideJunkDrops(Boolean(opts.hideJunkDrops));
      }
      if (opts.palette) {
        cfgPalette = { ...cfgPalette, ...opts.palette };
        syncQiRibbonColors();
      }
      applySchoolConfig(opts);

      if (ready) {
        rebuildHeroModel();
        syncStageRealmHaloAppearance();
        rebuildPartySwords();
        if (wheelGroup) wheelGroup.visible = (activityMode === 'hunt') && cfgWheelEnabled;
        if (bossMesh) {
          bossMesh.visible = (activityMode === 'hunt') && cfgBossMode;
          if (activityMode === 'hunt' && cfgBossMode) syncGiantForm(true);
        }
        // Immediately refresh stage horde when switching hunting areas/species in Mobile
        const areaChanged = !cfgBossMode && !cfgTrialMode && (
          (prevAreaId && cfgAreaId && prevAreaId !== cfgAreaId)
          || (prevAreaSpecies && cfgAreaSpecies && prevAreaSpecies !== cfgAreaSpecies)
        );
        if (areaChanged && scene) {
          for (let i = horde.length - 1; i >= 0; i--) {
            const oldMob = horde[i];
            if (oldMob && oldMob.mesh) {
              scene.remove(oldMob.mesh);
              releaseDemonMesh(oldMob.mesh);
            }
          }
          horde.length = 0;
          lockedMobId = null;
          for (let i = 0; i < 4; i++) spawnHordeMob(true);
        }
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

    function cleaveHorde(dmg, crit, isIncarnate, color1, color2, swipeAngle, vfxOpts) {
      const specialSlain = { treasure: 0, shield: 0, split: 0 };
      if (!ready) return { slain: 0, hitCount: 0, specialSlain, shieldBroken: false };

      let c1Arg = color1;
      let c2Arg = color2;
      let extraVfx = vfxOpts;
      if (color1 && typeof color1 === 'object') {
        extraVfx = color1;
        c1Arg = color1.color1 || null;
        c2Arg = color1.color2 || null;
      } else if (swipeAngle && typeof swipeAngle === 'object') {
        extraVfx = swipeAngle;
      }
      const hasSwipe = Number.isFinite(swipeAngle);
      // 自动过招节奏舒缓（~1.05s/剑），保留每次挥斩与妖物受击的清晰过程感；手势滑斩即时响应
      if (!hasSwipe && autoDuelCd > 0) {
        return { slain: 0, hitCount: 0, specialSlain, shieldBroken: false, onCooldown: true };
      }
      if (!hasSwipe) autoDuelCd = 1.05;
      const targetCnt = cfgBossMode ? 4 : cfgTrialMode ? 13 : 8;
      while (horde.length < Math.min(cfgTrialMode ? 7 : 4, targetCnt)) spawnHordeMob(true);

      // 3 段武侠连招轮换：0=横斩, 1=劈砍, 2=回身旋斩
      activeComboForm = comboSwingIdx;
      comboSwingIdx = (comboSwingIdx + 1) % 3;

      slashSwing = 1.0;
      arrayPulse = Math.max(arrayPulse, crit ? 1.0 : 0.58);
      if (crit) {
        shakeAmt = Math.max(shakeAmt, 0.28);
        hitstopSec = Math.max(hitstopSec, 0.036);
      } else {
        shakeAmt = Math.max(shakeAmt, 0.11);
      }

      const activeStyle = extractStageSchoolOverride(extraVfx);
      const pal = getStageSchoolPalette(activeStyle);
      performStageArt('attack',activeStyle,hasSwipe ? swipeAngle : undefined);
      const useSchoolHue = activeStyle !== 'ink_steel';
      const c1 = crit
        ? (activeStyle === 'thunder_violet' ? '#b876ff' : activeStyle === 'lotus_jade' ? '#58e0b0' : activeStyle === 'star_indigo' ? '#70b4ff' : '#d8422e')
        : (useSchoolHue ? pal.primary : (c1Arg || pal.primary));
      const c2 = crit ? pal.accent : (useSchoolHue ? pal.secondary : (c2Arg || pal.secondary));
      const sc = (isIncarnate ? (crit ? 1.35 : 1.15) : (cfgArcUnlocked ? 1.08 : 0.92)) * (pal.slashScale || 1.0);
      const formTilt = activeComboForm === 0
        ? (Math.random() - 0.5) * 0.24
        : activeComboForm === 1
          ? 1.24 + (Math.random() - 0.5) * 0.22
          : -0.52 + (Math.random() - 0.5) * 0.22;

      spawn3DSlash(c1, c2, sc, hasSwipe ? null : formTilt, hasSwipe ? swipeAngle : null);
      if (crit || isIncarnate || activeStyle === 'heavy_crimson') {
        spawn3DSlash(
          pal.accent,
          c1,
          sc * 0.85,
          hasSwipe ? null : (formTilt + (Math.random() < 0.5 ? 0.55 : -0.55)),
          hasSwipe ? (swipeAngle + 0.28) : null
        );
      }

      const sorted = horde
        .map((m) => ({ m, d: Math.hypot(m.x, m.z) }))
        .sort((a, b) => a.d - b.d);
      const arcBonus = cfgArcUnlocked ? 1 : 0;
      const maxTargets = isIncarnate ? (crit ? 4 : 3) : (crit ? 3 + arcBonus : 2 + arcBonus);
      const victims = sorted.slice(0, maxTargets).map((x) => x.m);

      // 6大剑道流派普攻标志性水墨视觉特效（移动端 3D 高台同步）
      if (activeStyle === 'heavy_crimson') {
        spawn3DRing(0, STAGE_GROUND_Y, -1.1, 2.8, pal.primary);
        spawn3DRing(0, STAGE_GROUND_Y, -1.1, 1.8, pal.secondary);
        spawnStageParticles(0, STAGE_GROUND_Y + 0.3, -1.1, 6, '#241614', '#e87c4a', 1.15, false);
        shakeAmt = Math.max(shakeAmt, 0.18);
      } else if (activeStyle === 'shield_gold') {
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 2.5, '#e8bd54');
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 1.6, '#f6df8c');
        spawnStageShieldDome(0.45);
      } else if (activeStyle === 'thunder_violet') {
        const primary = victims[0] || null;
        if (primary) {
          spawnStageBolt(0, 0.35, 0.2, primary.x, primary.y + 0.65, primary.z, '#f4e8ff', '#7b42c8', 1.0, 0.36, 0.95);
          let prev = primary;
          const rest = sorted.map((x) => x.m).filter((m) => m !== primary).slice(0, 2);
          for (let k = 0; k < rest.length; k++) {
            const nxt = rest[k];
            spawnStageBolt(prev.x, prev.y + 0.65, prev.z, nxt.x, nxt.y + 0.65, nxt.z, '#f4e8ff', '#8d52e0', 0.92, 0.38, 1.1);
            spawn3DRing(nxt.x, STAGE_GROUND_Y, nxt.z, 1.15, '#7b42c8');
            prev = nxt;
          }
        } else {
          spawnStageBolt(0, 0.35, 0.2, 0, -0.3, -2.8, '#f4e8ff', '#7b42c8', 1.0, 0.32, 1.0);
        }
      } else if (activeStyle === 'star_indigo') {
        spawnStageBolt(0, 0.25, 0.2, 0, -0.1, -3.4, '#e6f4ff', '#3c6cb0', 1.1, 0.32, 0.08);
        mobSlowFrames = Math.max(mobSlowFrames, 36);
        for (let i = 0; i < victims.length; i++) {
          spawn3DRing(victims[i].x, STAGE_GROUND_Y, victims[i].z, 1.45, '#8cbef2');
        }
      } else if (activeStyle === 'talisman_flame') {
        spawnStageParticles(0, 0.1, -0.8, 8, '#e85a2e', '#f5c04a', 1.15, false);
        for (let i = 0; i < victims.length; i++) {
          spawn3DRing(victims[i].x, STAGE_GROUND_Y, victims[i].z, 1.5, '#d44424');
        }
      } else if (activeStyle === 'lotus_jade') {
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 2.2, '#52c9a0');
        const wCnt = victims.length ? Math.min(3, victims.length + 1) : 2;
        for (let i = 0; i < wCnt; i++) {
          const vm = victims.length ? victims[i % victims.length] : null;
          spawnStageWisp(vm ? vm.x : (i - 0.5) * 1.6, STAGE_GROUND_Y, vm ? vm.z : -1.6, '#2a8f72', '#a8fae0');
        }
      }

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

    function clearHordeWithWanJian(color1, vfxOpts) {
      if (!ready) return 0;
      castTimer = CAST_DURATION;
      let colArg = color1;
      let extraVfx = vfxOpts;
      if (color1 && typeof color1 === 'object') {
        extraVfx = color1;
        colArg = color1.color1 || color1.schoolColor || null;
      }
      const activeStyle = extractStageSchoolOverride(extraVfx);
      const pal = getStageSchoolPalette(activeStyle);
      const victims = horde.slice();
      performStageArt('ultimate',activeStyle);
      shakeAmt = Math.max(shakeAmt, 0.44);
      flashColor.set(pal.flash);
      flashVal = 0.36;
      arrayPulse = 1.3;

      let hitColor = pal.primary;
      if (activeStyle === 'heavy_crimson') {
        // E 破军陨星剑：6 柄巨型朱砂玄铁重剑斜贯天穹陨落
        spawn3DRing(0, STAGE_GROUND_Y, -1.0, 4.6, '#b62e22');
        for (let i = 0; i < 6; i++) {
          const mob = victims.length ? victims[i % victims.length] : null;
          const tx = mob ? mob.x : (Math.random() - 0.5) * 4.4;
          const tz = mob ? mob.z : -0.6 - Math.random() * 2.8;
          spawnStageCrashingSword(tx - 2.4, 7.2, tz - 1.8, tx, STAGE_GROUND_Y, tz, 1.55, i * 0.08, '#b62e22', true);
        }
      } else if (activeStyle === 'shield_gold') {
        // E 镇岳剑壁：8 柄鎏金守护重剑旋转剑壁 + 持久金钟护盾 + 金色八卦阵印
        spawnStageShieldDome(2.5);
        spawnStageSwordWall(2.5);
        spawnStageDecal('shield_bagua', 0, STAGE_GROUND_Y, 0.2, 3.2, 2.4, 0.72);
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 4.6, '#e4b84a');
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 3.2, '#f6df8c');
      } else if (activeStyle === 'thunder_violet') {
        // E 九霄天雷阵：头顶旋转黑紫雷墨劫云 + 14 柄垂直紫雷剑与锯齿落雷
        spawnStageThunderCloud(2.0);
        spawn3DRing(0, STAGE_GROUND_Y, -1.0, 4.8, '#7b42c8');
        for (let i = 0; i < 14; i++) {
          const mob = victims.length ? victims[i % victims.length] : null;
          const tx = mob ? mob.x : (Math.random() - 0.5) * 4.8;
          const tz = mob ? mob.z : -0.5 - Math.random() * 3.2;
          spawn3DRainSword(tx, STAGE_GROUND_Y + 0.1, tz, i % 2 === 0 ? '#8c4ae8' : '#e6d0ff', i * 0.04, 0.80);
          spawnStageBolt(tx + (Math.random() - 0.5) * 0.6, 5.5, tz, tx, STAGE_GROUND_Y + 0.15, tz, '#f6ecff', '#7b42c8', 1.15, 0.44 + (i % 3) * 0.08, 1.25);
        }
      } else if (activeStyle === 'star_indigo') {
        // E 斗转星移剑：10 柄悬浮星剑星轨锁敌同步内刺
        partyFreezeFrames = Math.max(partyFreezeFrames, 85);
        spawnStageDecal('star', 0, STAGE_GROUND_Y, -1.0, 3.8, 2.2, 0.65);
        spawn3DRing(0, STAGE_GROUND_Y, -1.0, 4.8, '#3c6cb0');
        spawnStageStarVolley(victims);
      } else if (activeStyle === 'talisman_flame') {
        // E 赤霄焚天剑雨：炽焰朱砂符剑雨 + 火纹涟漪
        spawnStageDecal('talisman', 0, STAGE_GROUND_Y, -1.0, 3.4, 2.0, -0.35);
        spawn3DRing(0, STAGE_GROUND_Y, -1.0, 4.8, '#d44424');
        for (let i = 0; i < 16; i++) {
          const mob = victims.length ? victims[i % victims.length] : null;
          const tx = mob ? mob.x : (Math.random() - 0.5) * 5.0;
          const tz = mob ? mob.z : -0.5 - Math.random() * 3.4;
          spawn3DRainSword(tx, STAGE_GROUND_Y + 0.1, tz, i % 3 === 0 ? '#f5a442' : '#d44424', i * 0.045, 0.82);
        }
        spawnStageParticles(0, STAGE_GROUND_Y + 0.4, -1.2, 16, '#e85a2e', '#f5a442', 1.25, false);
      } else if (activeStyle === 'lotus_jade') {
        // E 净世青莲剑海：碧玉莲瓣旋风 + 青瓷灵剑雨 + 生机同心环 + 回春灵息
        mobSlowFrames = Math.max(mobSlowFrames, 120);
        spawnStageDecal('lotus', 0, STAGE_GROUND_Y, -0.6, 3.8, 2.3, 0.8);
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 4.8, '#2a8f72');
        spawn3DRing(0, STAGE_GROUND_Y, 0.2, 3.4, '#7ce6be');
        spawnStageParticles(0, -0.1, 0.0, 28, '#52c9a0', '#e4fff5', 1.35, true);
        for (let i = 0; i < 12; i++) {
          const mob = victims.length ? victims[i % victims.length] : null;
          const tx = mob ? mob.x : (Math.random() - 0.5) * 4.8;
          const tz = mob ? mob.z : -0.5 - Math.random() * 3.2;
          spawn3DRainSword(tx, STAGE_GROUND_Y + 0.1, tz, i % 2 === 0 ? '#2a8f72' : '#7ce6be', i * 0.045, 0.78);
        }
        for (let i = 0; i < 4; i++) {
          const mob = victims.length ? victims[i % victims.length] : null;
          spawnStageWisp(mob ? mob.x : (i - 1.5) * 1.2, STAGE_GROUND_Y, mob ? mob.z : -1.8, '#2a8f72', '#a8fae0');
        }
      } else {
        // ink_steel：经典银墨万剑归宗
        hitColor = colArg || pal.primary;
        const total = Math.max(14, victims.length + 6);
        for (let i = 0; i < total; i++) {
          const mob = victims.length ? victims[i % victims.length] : null;
          const tx = mob ? mob.x : (Math.random() - 0.5) * 5.2;
          const tz = mob ? mob.z : -0.5 - Math.random() * 3.6;
          spawn3DRainSword(tx, -1.25, tz, i % 2 === 0 ? '#d8e0e4' : '#3d4448', i * 0.055, 0.76);
        }
      }

      let slain = 0;
      for (let i = 0; i < victims.length; i++) {
        const m = victims[i];
        if (applyDamageToMob(m, m.maxHp * 0.62, hitColor, null, null, true, true)) {
          slain += 1;
        }
      }
      return slain;
    }

    function spawnSpiritBurst() {
      if (!ready) return;
      castTimer = CAST_DURATION;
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
      const col = ally.color || '#2b6b5c';

      if (ally.spec_id === 'war_tank') {
        spawn3DRing(0, -1.35, 0.2, 3.4, '#d49e38');
        spawn3DSlash('#d49e38', '#2a241e', 0.96, 0.12);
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
        spawn3DSlash('#3a6e9c', '#cfe6f7', 1.02, -0.35);
        const snap = horde.slice();
        let ctrlSlain = 0;
        for (let i = 0; i < snap.length; i++) {
          if (applyDamageToMob(snap[i], dmgBase * 0.45, '#3a6e9c', null, null, false, false)) ctrlSlain++;
        }
        return { slain: ctrlSlain, label: `${ally.name} · 太虚定身阵!` };
      }
      if (ally.spec_id === 'priest_heal') {
        spawn3DRing(0, -1.35, 0.2, 3.0, '#4da88c');
        spawnSpiritBurst();
        return { slain: 0, label: `${ally.name} · 青莲灵泉护盾!` };
      }

      // 瞬发剑影流光突袭（不常驻左右悬浮副剑，出手瞬间掠出书法剑弧与剑虹）
      const strikeSide = idx % 2 === 0 ? -1 : 1;
      _v4.set(strikeSide * 1.45, 0.65, -0.25);
      spawn3DSlash(col, '#1c1a17', 0.92, strikeSide * 0.48);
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

    function triggerSpiritUltimate(form, color1, freezeSec = 0, vfxOpts) {
      if (!ready) return 0;
      castTimer = CAST_DURATION;
      let slain = 0;
      let f = 'embryo';
      let colArg = color1;
      let fz = freezeSec;
      let extraVfx = vfxOpts;
      if (form && typeof form === 'object') {
        extraVfx = form;
        f = String(form.form || 'embryo');
        colArg = form.color1 || form.schoolColor || null;
        fz = Number(form.freezeSec || 0);
      } else {
        f = String(form || 'embryo');
        if (color1 && typeof color1 === 'object') {
          extraVfx = color1;
          colArg = color1.color1 || null;
        }
      }
      const activeStyle = extractStageSchoolOverride(extraVfx);
      shakeAmt = Math.max(shakeAmt, 0.36);
      arrayPulse = 1.3;

      performStageArt('skill',activeStyle);
      // 6大剑道流派绝技 Q 专属 3D 表现
      if (activeStyle !== 'ink_steel' || (extraVfx && (extraVfx.vfxStyle || extraVfx.schoolId))) {
        const pal = getStageSchoolPalette(activeStyle);
        flashColor.set(pal.flash);
        flashVal = 0.34;
        const snap = horde.slice();

        if (activeStyle === 'heavy_crimson') {
          const focus = snap[0] || null;
          const tx = focus ? focus.x : 0;
          const tz = focus ? focus.z : -1.5;
          spawnStageCrashingSword(tx - 1.2, 6.8, tz - 1.0, tx, STAGE_GROUND_Y, tz, 1.95, 0, '#b62e22', true);
          spawn3DSlash('#b62e22', '#241614', 1.85, -0.45);
          spawn3DRing(tx, STAGE_GROUND_Y, tz, 4.4, '#b62e22');
          spawnStageParticles(tx, STAGE_GROUND_Y + 0.4, tz, 18, '#241614', '#e87c4a', 1.35, false);
          shakeAmt = Math.max(shakeAmt, 0.50);
        } else if (activeStyle === 'shield_gold') {
          spawnStageShieldDome(1.9);
          spawnStageDecal('shield_bagua', 0, STAGE_GROUND_Y, 0.2, 2.9, 1.9, 0.55);
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 4.6, '#e4b84a');
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 3.2, '#f6df8c');
          spawnStageParticles(0, 0.1, 0.2, 16, '#f6df8c', '#c9962c', 1.15, false);
          for (let i = 0; i < snap.length; i++) {
            const ang = Math.atan2(snap[i].z, snap[i].x);
            snap[i].vx += Math.cos(ang) * 0.32;
            snap[i].vz += Math.sin(ang) * 0.32;
          }
        } else if (activeStyle === 'thunder_violet') {
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 4.2, '#7b42c8');
          spawn3DSlash('#9656eb', '#f0e2ff', 1.55, 0.25);
          const chain = snap.slice(0, 6);
          let px = 0, py = 0.35, pz = 0.2;
          if (chain.length > 0) {
            for (let i = 0; i < chain.length; i++) {
              const m = chain[i];
              spawnStageBolt(px, py, pz, m.x, m.y + 0.65, m.z, '#f6ecff', '#8648e0', 1.25, 0.56, 1.15);
              spawn3DRing(m.x, STAGE_GROUND_Y, m.z, 1.45, '#9656eb');
              spawnStageParticles(m.x, m.y + 0.6, m.z, 6, '#f6ecff', '#7b42c8', 1.1, false);
              px = m.x; py = m.y + 0.65; pz = m.z;
            }
          } else {
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI * 2) / 6;
              spawnStageBolt(0, 0.35, 0.2, Math.cos(a) * 3.2, -0.6, -1.2 + Math.sin(a) * 2.4, '#f6ecff', '#8648e0', 1.15, 0.48, 1.2);
            }
          }
        } else if (activeStyle === 'star_indigo') {
          const fSec = fz > 0 ? fz : 2.3;
          partyFreezeFrames = Math.max(partyFreezeFrames, Math.round(fSec * 60));
          spawnStageDecal('star', 0, STAGE_GROUND_Y, -0.8, 3.6, fSec, -0.72);
          spawn3DRing(0, STAGE_GROUND_Y, -0.8, 4.8, '#487ec8');
          const targets = snap.slice(0, 6);
          if (targets.length > 0) {
            for (let i = 0; i < targets.length; i++) {
              spawnStagePillar(targets[i].x, STAGE_GROUND_Y, targets[i].z, '#a8d8ff', Math.min(2.2, fSec));
              spawn3DRing(targets[i].x, STAGE_GROUND_Y, targets[i].z, 1.35, '#c4e2ff');
            }
          } else {
            for (let i = 0; i < 4; i++) {
              const a = i * Math.PI * 0.5 + 0.4;
              spawnStagePillar(Math.cos(a) * 2.2, STAGE_GROUND_Y, -1.2 + Math.sin(a) * 1.8, '#a8d8ff', 1.7);
            }
          }
        } else if (activeStyle === 'talisman_flame') {
          const focus = snap[0] || null;
          const cx = focus ? focus.x : 0;
          const cz = focus ? focus.z : -1.3;
          spawnStageDecal('talisman', cx, STAGE_GROUND_Y, cz, 3.2, 1.85, 0.25);
          spawn3DRing(cx, STAGE_GROUND_Y, cz, 4.8, '#d44424');
          spawn3DRing(cx, STAGE_GROUND_Y, cz, 3.4, '#f5a442');
          spawn3DRing(cx, STAGE_GROUND_Y, cz, 2.1, '#2c1410');
          spawnStageParticles(cx, STAGE_GROUND_Y + 0.5, cz, 22, '#e85a2e', '#f5c04a', 1.35, false);
        } else if (activeStyle === 'lotus_jade') {
          mobSlowFrames = Math.max(mobSlowFrames, 120);
          spawnStageDecal('lotus', 0, STAGE_GROUND_Y, 0.0, 3.4, 2.1, 0.52);
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 4.6, '#2a8f72');
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 3.2, '#9ff0d0');
          spawnStageParticles(0, -0.2, 0.2, 24, '#52c9a0', '#e6f7f0', 1.25, true);
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI * 0.5) + 0.3;
            spawnStageWisp(Math.cos(a) * 2.4, STAGE_GROUND_Y, -0.6 + Math.sin(a) * 2.0, '#2a8f72', '#a8fae0');
          }
        } else {
          // ink_steel
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 4.2, '#3d4448');
          spawn3DRing(0, STAGE_GROUND_Y, 0.2, 2.8, '#d8e0e4');
          spawn3DSlash('#4a5359', '#1a1917', 1.45, 0.15);
        }

        for (let i = 0; i < snap.length; i++) {
          if (applyDamageToMob(snap[i], snap[i].maxHp * 0.62, pal.primary, null, null, true, true)) slain++;
        }
        return { slain };
      }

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
          if (applyDamageToMob(m, m.maxHp * 0.62, '#2b6b5c', null, null, true, true)) slain++;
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
          if (applyDamageToMob(m, m.maxHp * 0.62, '#d84632', null, null, true, true)) slain++;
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
          if (applyDamageToMob(m, m.maxHp * 0.62, '#7e49b8', null, null, true, true)) slain++;
        }
      } else if (f === 'primordial') {
        flashColor.set('#f5d784');
        flashVal = 0.48;
        spawn3DRing(0, -1.35, 0.2, 5.6, '#d49e38');
        spawn3DRing(0, -1.35, 0.2, 4.0, '#1a1815');
        spawn3DSlash('#d8a238', '#fff8e2', 2.05, 0.65);
        spawn3DSlash('#a93629', '#f5d784', 1.85, -0.45);
        const victims = horde.slice();
        for (let i = 0; i < victims.length; i++) {
          const m = victims[i];
          if (applyDamageToMob(m, m.maxHp * 0.62, '#d49e38', null, null, true, true)) slain++;
        }
      } else {
        // embryo: 古胚震岳
        flashColor.set('#dfc28c');
        flashVal = 0.25;
        spawn3DRing(0, -1.35, 0.2, 3.8, '#9b7b44');
        spawn3DSlash('#a88344', '#262018', 1.35, 0.15);
        const snap = horde.slice();
        for (let i = 0; i < snap.length; i++) {
          const m = snap[i];
          if (applyDamageToMob(m, m.maxHp * 0.62, '#9b7b44', null, null, true, true)) slain++;
        }
      }
      return { slain };
    }

    /* --------------------------------------------------------------------------
       4b. 非战斗 2.5D/3D 宋画水墨技艺与打坐场景（9 大懒构建微缩画境 + 触觉脉冲）
       -------------------------------------------------------------------------- */
    function ensureActivityDioramaGroup() {
      if (!scene) return null;
      if (!activityDioramaGroup) {
        activityDioramaGroup = new THREE.Group();
        activityDioramaGroup.position.set(0, STAGE_GROUND_Y, 0);
        activityDioramaGroup.visible = false;
        scene.add(activityDioramaGroup);
      }
      return activityDioramaGroup;
    }

    function ensureActivityToolsAttached() {
      if (!swordsmanGroup || !swordsmanGroup.userData || !swordsmanGroup.userData.rightArm) return null;
      const rightArm = swordsmanGroup.userData.rightArm;
      if (activityToolsRoot && activityToolsOwner === swordsmanGroup) return activityToolsRoot;

      activityToolsRoot = new THREE.Group();
      activityToolsRoot.position.set(0.018, -0.53, 0.052);
      activityToolsRoot.visible = false;
      rightArm.add(activityToolsRoot);
      activityToolsOwner = swordsmanGroup;
      for (const k in activityToolsByKind) delete activityToolsByKind[k];

      const woodOpts = { lit: '#a9855a', mid: '#6e5032', shadow: '#352414', rim: '#d9bc92', rimStrength: 0.30 };
      const ironOpts = { lit: '#7c878d', mid: '#3a4246', shadow: '#191d20', rim: '#bdd0d6', rimStrength: 0.45 };
      const bronzeOpts = { lit: '#d4b46c', mid: '#8b6d34', shadow: '#3d2e14', rim: '#f0dc9e', rimStrength: 0.50 };
      const bambooOpts = { lit: '#96b37d', mid: '#567848', shadow: '#263a20', rim: '#c7dec0', rimStrength: 0.35 };

      // 1. 伐木青铜墨斧 (axe)
      const axe = new THREE.Group();
      const axeHaft = makeOutlinedMesh(new THREE.CylinderGeometry(0.024, 0.028, 0.92, 8), woodOpts, 0.008);
      axeHaft.position.set(0, 0.30, 0.16);
      axeHaft.rotation.x = Math.PI * 0.44;
      axe.add(axeHaft);
      const axeHead = makeOutlinedMesh(new THREE.BoxGeometry(0.06, 0.24, 0.32), bronzeOpts, 0.010);
      axeHead.position.set(0, 0.14, 0.60);
      axeHead.rotation.x = Math.PI * 0.44;
      axe.add(axeHead);
      const axeEdge = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.26, 0.08),
        getSharedBasicMat('#e6d9b8', false, 0.95)
      );
      axeEdge.position.set(0, 0.02, 0.66);
      axeEdge.rotation.x = Math.PI * 0.44;
      axe.add(axeEdge);
      axe.visible = false;
      activityToolsRoot.add(axe);
      activityToolsByKind.axe = axe;

      // 2. 采矿玄铁镐 (pickaxe)
      const pick = new THREE.Group();
      const pickHaft = makeOutlinedMesh(new THREE.CylinderGeometry(0.023, 0.027, 0.96, 8), woodOpts, 0.008);
      pickHaft.position.set(0, 0.28, 0.18);
      pickHaft.rotation.x = Math.PI * 0.44;
      pick.add(pickHaft);
      const pickBar = makeOutlinedMesh(new THREE.CylinderGeometry(0.018, 0.045, 0.34, 6), ironOpts, 0.009);
      pickBar.position.set(0, 0.02, 0.62);
      pickBar.rotation.x = -0.22;
      pick.add(pickBar);
      const pickBack = makeOutlinedMesh(new THREE.CylinderGeometry(0.042, 0.016, 0.28, 6), ironOpts, 0.009);
      pickBack.position.set(0, 0.26, 0.56);
      pickBack.rotation.x = 0.25;
      pick.add(pickBack);
      pick.visible = false;
      activityToolsRoot.add(pick);
      activityToolsByKind.pickaxe = pick;

      // 3. 垂钓青竹鱼竿 + 丝线 (rod)
      const rod = new THREE.Group();
      const rodCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.14, 0.65),
        new THREE.Vector3(0, 0.26, 1.38),
        new THREE.Vector3(0, 0.16, 2.02),
      ]);
      const rodMesh = makeOutlinedMesh(
        new THREE.TubeGeometry(rodCurve, 14, 0.018, 6, false),
        bambooOpts,
        0.006
      );
      rod.add(rodMesh);
      const silkLine = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 1.48, 4),
        getSharedBasicMat('#eef4ef', false, 0.72)
      );
      silkLine.position.set(0, -0.58, 2.02);
      rod.add(silkLine);
      rod.userData.silkLine = silkLine;
      rod.visible = false;
      activityToolsRoot.add(rod);
      activityToolsByKind.rod = rod;

      // 4. 铸剑玄铁锻锤 (hammer)
      const hammer = new THREE.Group();
      const hamHaft = makeOutlinedMesh(new THREE.CylinderGeometry(0.024, 0.028, 0.66, 8), woodOpts, 0.008);
      hamHaft.position.set(0, 0.18, 0.16);
      hamHaft.rotation.x = Math.PI * 0.42;
      hammer.add(hamHaft);
      const hamHead = makeOutlinedMesh(new THREE.BoxGeometry(0.14, 0.16, 0.28), ironOpts, 0.011);
      hamHead.position.set(0, 0.12, 0.46);
      hamHead.rotation.x = Math.PI * 0.42;
      hammer.add(hamHead);
      hammer.visible = false;
      activityToolsRoot.add(hammer);
      activityToolsByKind.hammer = hammer;

      // 5. 烹饪青木长勺 (ladle)
      const ladle = new THREE.Group();
      const ladleHaft = makeOutlinedMesh(new THREE.CylinderGeometry(0.016, 0.020, 0.86, 7), woodOpts, 0.006);
      ladleHaft.position.set(0, 0.14, 0.24);
      ladleHaft.rotation.x = Math.PI * 0.46;
      ladle.add(ladleHaft);
      const ladleScoop = makeOutlinedMesh(
        new THREE.SphereGeometry(0.10, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
        woodOpts,
        0.007
      );
      ladleScoop.position.set(0, 0.04, 0.66);
      ladle.add(ladleScoop);
      ladle.visible = false;
      activityToolsRoot.add(ladle);
      activityToolsByKind.ladle = ladle;

      // 6. 制符狼毫朱砂笔 (brush)
      const brush = new THREE.Group();
      const brushShaft = makeOutlinedMesh(new THREE.CylinderGeometry(0.012, 0.015, 0.58, 7), bambooOpts, 0.005);
      brushShaft.position.set(0, 0.08, 0.14);
      brushShaft.rotation.x = Math.PI * 0.52;
      brush.add(brushShaft);
      const brushTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.024, 0.11, 8),
        getSharedBasicMat('#c83b2b', false, 0.96)
      );
      brushTip.position.set(0, 0.05, 0.46);
      brushTip.rotation.x = Math.PI * 0.52;
      brush.add(brushTip);
      brush.visible = false;
      activityToolsRoot.add(brush);
      activityToolsByKind.brush = brush;

      return activityToolsRoot;
    }

    function setActiveActivityTool(kind) {
      if (!swordsmanGroup) return;
      const rootTool = ensureActivityToolsAttached();
      if (!rootTool) return;
      if (!kind) {
        rootTool.visible = false;
        return;
      }
      rootTool.visible = true;
      for (const k in activityToolsByKind) {
        activityToolsByKind[k].visible = (k === kind);
      }
    }

    function buildActivityDiorama(modeKey) {
      if (activityScenes[modeKey]) return activityScenes[modeKey];
      const parent = ensureActivityDioramaGroup();
      if (!parent) return null;

      const g = new THREE.Group();
      g.visible = false;
      const ud = g.userData;

      const inkRockOpts = { lit: '#5f6b6c', mid: '#364042', shadow: '#192022', rim: '#99b8b0', rimStrength: 0.36, cunfa: 0.45 };
      const jadeLeafOpts = { lit: '#5ca384', mid: '#2d6650', shadow: '#16362a', rim: '#9ee0c4', rimStrength: 0.42, windAmp: 0.05 };
      const strawOpts = { lit: '#ecdcb5', mid: '#c6ab72', shadow: '#6f5a35', rim: '#f8eccd', rimStrength: 0.32 };
      const woodOpts = { lit: '#9e764d', mid: '#63462a', shadow: '#2d1e12', rim: '#cfa97c', rimStrength: 0.28, cunfa: 0.25 };
      const bronzeOpts = { lit: '#cbb178', mid: '#7d6638', shadow: '#352915', rim: '#f0d998', rimStrength: 0.52, cunfa: 0.18 };

      if (modeKey === 'meditate') {
        // 1. 中心草编蒲团
        const matBase = makeOutlinedMesh(new THREE.CylinderGeometry(0.68, 0.74, 0.16, 20), strawOpts, 0.014);
        matBase.position.set(0, 0.08, 0.28);
        g.add(matBase);
        const matRim = makeOutlinedMesh(new THREE.TorusGeometry(0.66, 0.075, 8, 24), strawOpts, 0.010);
        matRim.rotation.x = Math.PI * 0.5;
        matRim.position.set(0, 0.11, 0.28);
        g.add(matRim);

        // 2. 双层旋转八卦太极灵环 (#255d4f & #c9922b)
        const outerRingGrp = new THREE.Group();
        outerRingGrp.position.set(0, 0.035, 0.28);
        const jadeRingMat = getSharedBasicMat('#255d4f', true, 0.78);
        const goldRingMat = getSharedBasicMat('#c9922b', true, 0.82);
        const outerRing = new THREE.Mesh(new THREE.RingGeometry(1.38, 1.50, 48), jadeRingMat);
        outerRing.rotation.x = -Math.PI * 0.5;
        outerRingGrp.add(outerRing);
        const baguaBarGeo = new THREE.BoxGeometry(0.28, 0.015, 0.045);
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8;
          const bar = new THREE.Mesh(baguaBarGeo, i % 2 === 0 ? jadeRingMat : goldRingMat);
          bar.position.set(Math.cos(ang) * 1.24, 0.01, Math.sin(ang) * 1.24);
          bar.rotation.y = -ang + Math.PI * 0.5;
          outerRingGrp.add(bar);
        }
        g.add(outerRingGrp);

        const innerRingGrp = new THREE.Group();
        innerRingGrp.position.set(0, 0.042, 0.28);
        const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.04, 40), goldRingMat);
        innerRing.rotation.x = -Math.PI * 0.5;
        innerRingGrp.add(innerRing);
        const innerDotGeo = new THREE.CircleGeometry(0.065, 12);
        for (let i = 0; i < 2; i++) {
          const dot = new THREE.Mesh(innerDotGeo, i === 0 ? jadeRingMat : goldRingMat);
          dot.rotation.x = -Math.PI * 0.5;
          dot.position.set(i === 0 ? 0.52 : -0.52, 0.01, 0);
          innerRingGrp.add(dot);
        }
        g.add(innerRingGrp);

        // 3. 背后宋画月洞门 + 青瓦檐 + 墨竹
        const gateGrp = new THREE.Group();
        gateGrp.position.set(0, 0, -2.10);
        const plasterOpts = { lit: '#f2ece0', mid: '#ddd4c2', shadow: '#8c8679', rim: '#faf6ec', rimStrength: 0.25, cunfa: 0.12 };
        const tileOpts = { lit: '#4e5b5c', mid: '#2b3436', shadow: '#14191a', rim: '#8fa8a4', rimStrength: 0.35 };
        const moonArch = makeOutlinedMesh(new THREE.TorusGeometry(1.52, 0.20, 10, 32), plasterOpts, 0.018);
        moonArch.position.set(0, 1.52, 0);
        gateGrp.add(moonArch);
        const gateCap = makeOutlinedMesh(new THREE.BoxGeometry(3.85, 0.16, 0.42), tileOpts, 0.016);
        gateCap.position.set(0, 3.10, 0);
        gateGrp.add(gateCap);
        for (const side of [-1, 1]) {
          const pillar = makeOutlinedMesh(new THREE.BoxGeometry(0.46, 2.95, 0.26), plasterOpts, 0.015);
          pillar.position.set(side * 1.72, 1.48, 0);
          gateGrp.add(pillar);
          // 墨竹竹竿与竹叶
          const stalk = makeOutlinedMesh(new THREE.CylinderGeometry(0.042, 0.056, 3.15, 7), jadeLeafOpts, 0.010);
          stalk.position.set(side * 2.18, 1.55, 0.28);
          stalk.rotation.z = side * -0.07;
          gateGrp.add(stalk);
          for (let j = 0; j < 3; j++) {
            const leaf = makeOutlinedMesh(new THREE.ConeGeometry(0.14, 0.62, 4), jadeLeafOpts, 0.008);
            leaf.position.set(side * (2.02 - j * 0.10), 1.45 + j * 0.58, 0.34);
            leaf.rotation.z = side * (0.95 + j * 0.18);
            gateGrp.add(leaf);
          }
        }
        g.add(gateGrp);

        // 4. 水平环绕本命飞剑 + 8 颗升腾青玉灵尘
        const orbitSwordPivot = new THREE.Group();
        orbitSwordPivot.position.set(0, 1.12, 0.28);
        const miniSword = new THREE.Group();
        const blade = makeOutlinedMesh(
          createBeveledBladeGeo(1.18, 0.13, 0.042, 0.26),
          { lit: '#f4fbf8', mid: '#3a8872', shadow: '#193b32', rim: '#92f0d4', rimStrength: 0.78 },
          0.012
        );
        blade.rotation.x = Math.PI * 0.5;
        blade.position.z = 0.25;
        miniSword.add(blade);
        const guard = makeOutlinedMesh(new THREE.BoxGeometry(0.32, 0.05, 0.07), bronzeOpts, 0.008);
        guard.position.z = -0.32;
        miniSword.add(guard);
        const hilt = makeOutlinedMesh(new THREE.CylinderGeometry(0.025, 0.028, 0.30, 7), woodOpts, 0.006);
        hilt.rotation.x = Math.PI * 0.5;
        hilt.position.z = -0.48;
        miniSword.add(hilt);
        miniSword.position.set(1.26, 0, 0);
        orbitSwordPivot.add(miniSword);
        g.add(orbitSwordPivot);

        const motes = [];
        const moteGeo = new THREE.OctahedronGeometry(0.055, 0);
        const moteMatA = getSharedBasicMat('#4bc29e', false, 0.85);
        const moteMatB = getSharedBasicMat('#e6be60', false, 0.85);
        for (let i = 0; i < 8; i++) {
          const m = new THREE.Mesh(moteGeo, i % 2 === 0 ? moteMatA : moteMatB);
          g.add(m);
          motes.push({ mesh: m, angle: (Math.PI * 2 * i) / 8, radius: 0.72 + (i % 3) * 0.28, phase: i * 0.85 });
        }

        ud.outerRingGrp = outerRingGrp;
        ud.innerRingGrp = innerRingGrp;
        ud.orbitSwordPivot = orbitSwordPivot;
        ud.miniSword = miniSword;
        ud.motes = motes;
      } else if (modeKey === 'gather-herb') {
        // 1. 青苔灵草土丘
        const mossOpts = { lit: '#6ca378', mid: '#3a6e4c', shadow: '#1b3826', rim: '#a8dec0', rimStrength: 0.36, cunfa: 0.32 };
        const knoll = makeOutlinedMesh(new THREE.SphereGeometry(1.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mossOpts, 0.016);
        knoll.scale.set(1.25, 0.52, 0.95);
        knoll.position.set(1.05, -0.04, -0.25);
        g.add(knoll);
        const sideStone = makeOutlinedMesh(new THREE.DodecahedronGeometry(0.32, 0), inkRockOpts, 0.012);
        sideStone.scale.set(1.2, 0.6, 0.9);
        sideStone.position.set(0.35, 0.10, 0.35);
        g.add(sideStone);

        // 2. 发光青玉灵草簇 (4) + 赤炎花 (3)
        const herbClusters = [];
        const jadeGlowMat = getSharedBasicMat('#4ad4a4', true, 0.90);
        const flameFlowerMat = getSharedBasicMat('#e04c2c', true, 0.94);
        const stamenMat = getSharedBasicMat('#f7d56e', false, 0.96);
        const leafGeo = new THREE.ConeGeometry(0.08, 0.48, 4);
        const herbPositions = [
          [0.72, 0.36, -0.10], [1.20, 0.46, -0.35], [1.52, 0.32, 0.05], [0.95, 0.42, -0.62],
        ];
        herbPositions.forEach((pos, idx) => {
          const cluster = new THREE.Group();
          cluster.position.set(pos[0], pos[1], pos[2]);
          for (let b = 0; b < 4; b++) {
            const blade = new THREE.Mesh(leafGeo, jadeGlowMat);
            const ang = (Math.PI * 2 * b) / 4 + idx * 0.4;
            blade.position.set(Math.cos(ang) * 0.06, 0.20, Math.sin(ang) * 0.06);
            blade.rotation.set(Math.sin(ang) * 0.38, ang, -Math.cos(ang) * 0.38);
            cluster.add(blade);
          }
          g.add(cluster);
          herbClusters.push({ group: cluster, baseY: pos[1], phase: idx * 1.3 });
        });

        const flowerPositions = [[0.92, 0.48, -0.16], [1.38, 0.38, -0.48], [0.68, 0.30, -0.50]];
        flowerPositions.forEach((pos, idx) => {
          const fl = new THREE.Group();
          fl.position.set(pos[0], pos[1], pos[2]);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.36, 5), jadeGlowMat);
          stem.position.y = 0.16;
          fl.add(stem);
          for (let p = 0; p < 5; p++) {
            const pa = (Math.PI * 2 * p) / 5;
            const pet = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), flameFlowerMat);
            pet.scale.set(1.2, 0.42, 0.72);
            pet.position.set(Math.cos(pa) * 0.09, 0.36, Math.sin(pa) * 0.09);
            pet.rotation.y = -pa;
            fl.add(pet);
          }
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), stamenMat);
          core.position.y = 0.38;
          fl.add(core);
          g.add(fl);
          herbClusters.push({ group: fl, baseY: pos[1], phase: idx * 1.9 + 0.7 });
        });

        // 3. 竹编药篓 + 篓中鲜草
        const basket = new THREE.Group();
        basket.position.set(-1.12, 0, 0.32);
        const bBody = makeOutlinedMesh(new THREE.CylinderGeometry(0.32, 0.22, 0.44, 12), strawOpts, 0.012);
        bBody.position.y = 0.22;
        basket.add(bBody);
        const bHandle = makeOutlinedMesh(new THREE.TorusGeometry(0.28, 0.024, 6, 16, Math.PI), strawOpts, 0.008);
        bHandle.position.y = 0.44;
        basket.add(bHandle);
        const bHerb = new THREE.Mesh(leafGeo, jadeGlowMat);
        bHerb.position.set(0.06, 0.50, 0);
        bHerb.rotation.z = -0.35;
        basket.add(bHerb);
        g.add(basket);

        // 4. 漂浮花粉灵尘
        const motes = [];
        const mGeo = new THREE.OctahedronGeometry(0.042, 0);
        for (let i = 0; i < 8; i++) {
          const m = new THREE.Mesh(mGeo, i % 2 === 0 ? stamenMat : jadeGlowMat);
          g.add(m);
          motes.push({ mesh: m, bx: 0.75 + (i % 4) * 0.24, bz: -0.55 + Math.floor(i / 4) * 0.55, phase: i * 0.9 });
        }

        ud.herbClusters = herbClusters;
        ud.motes = motes;
      } else if (modeKey === 'gather-wood') {
        // 1. 高耸宋画墨松 + 翠竹林
        const treeTarget = new THREE.Group();
        treeTarget.position.set(1.08, 0, -0.22);
        const trunk = makeOutlinedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.55, 9), woodOpts, 0.015);
        trunk.position.y = 1.25;
        treeTarget.add(trunk);
        const canopySpecs = [
          { y: 1.95, r: 0.92, h: 0.65 },
          { y: 2.48, r: 0.76, h: 0.58 },
          { y: 2.94, r: 0.52, h: 0.48 },
        ];
        canopySpecs.forEach((c) => {
          const cone = makeOutlinedMesh(new THREE.ConeGeometry(c.r, c.h, 9), jadeLeafOpts, 0.014);
          cone.position.y = c.y;
          treeTarget.add(cone);
        });
        g.add(treeTarget);

        // 后方伴松与竹林
        const bgTree = new THREE.Group();
        bgTree.position.set(2.05, 0, -1.25);
        const bgTrunk = makeOutlinedMesh(new THREE.CylinderGeometry(0.12, 0.18, 2.85, 8), woodOpts, 0.013);
        bgTrunk.position.y = 1.40;
        bgTree.add(bgTrunk);
        const bgCanopy = makeOutlinedMesh(new THREE.ConeGeometry(0.86, 1.25, 9), jadeLeafOpts, 0.014);
        bgCanopy.position.y = 2.65;
        bgTree.add(bgCanopy);
        g.add(bgTree);

        for (let i = 0; i < 4; i++) {
          const bk = makeOutlinedMesh(new THREE.CylinderGeometry(0.042, 0.052, 2.7 + (i % 2) * 0.5, 6), jadeLeafOpts, 0.009);
          bk.position.set(1.55 + i * 0.28, 1.35, -1.65 - (i % 2) * 0.35);
          bk.rotation.z = (i - 1.5) * 0.04;
          g.add(bk);
        }

        // 左侧堆叠原木
        const logGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.85, 8);
        const logPos = [[-1.25, 0.12, -0.35], [-1.02, 0.12, -0.35], [-1.14, 0.32, -0.35]];
        logPos.forEach((p) => {
          const lg = makeOutlinedMesh(logGeo, woodOpts, 0.010);
          lg.rotation.x = Math.PI * 0.5;
          lg.rotation.z = 0.24;
          lg.position.set(p[0], p[1], p[2]);
          g.add(lg);
        });

        ud.treeTarget = treeTarget;
      } else if (modeKey === 'gather-mine') {
        // 1. 棱面墨石矿脉巨岩
        const boulderGrp = new THREE.Group();
        boulderGrp.position.set(1.08, 0, -0.22);
        const mainRock = makeOutlinedMesh(new THREE.DodecahedronGeometry(0.82, 0), inkRockOpts, 0.018);
        mainRock.scale.set(1.18, 0.92, 0.96);
        mainRock.position.set(0, 0.58, 0);
        boulderGrp.add(mainRock);
        const subRock = makeOutlinedMesh(new THREE.DodecahedronGeometry(0.46, 0), inkRockOpts, 0.014);
        subRock.position.set(0.68, 0.32, 0.26);
        boulderGrp.add(subRock);

        // 2. 发光赤金 & 青碧晶脉 (7 枚棱晶)
        const crystals = [];
        const goldCrysMat = getSharedBasicMat('#f0c451', false, 0.95);
        const cyanCrysMat = getSharedBasicMat('#56d6c8', false, 0.94);
        const crysGeo = new THREE.CylinderGeometry(0.01, 0.10, 0.48, 5);
        const crysSpecs = [
          { x: -0.32, y: 0.95, z: 0.24, rx: 0.4, rz: 0.45, gold: true },
          { x: 0.12, y: 1.18, z: 0.06, rx: 0.15, rz: -0.22, gold: false },
          { x: 0.42, y: 0.92, z: -0.18, rx: -0.3, rz: -0.52, gold: true },
          { x: -0.48, y: 0.64, z: -0.12, rx: -0.2, rz: 0.72, gold: false },
          { x: 0.22, y: 0.74, z: 0.48, rx: 0.65, rz: -0.15, gold: true },
          { x: 0.72, y: 0.58, z: 0.28, rx: 0.2, rz: -0.35, gold: false },
          { x: -0.10, y: 0.55, z: 0.58, rx: 0.85, rz: 0.12, gold: true },
        ];
        crysSpecs.forEach((sp, idx) => {
          const cm = new THREE.Mesh(crysGeo, sp.gold ? goldCrysMat : cyanCrysMat);
          cm.position.set(sp.x, sp.y, sp.z);
          cm.rotation.set(sp.rx, idx * 0.7, sp.rz);
          boulderGrp.add(cm);
          crystals.push({ mesh: cm, baseScale: 0.85 + (idx % 3) * 0.18, phase: idx * 1.1 });
        });
        g.add(boulderGrp);

        // 左侧矿石木箱
        const crate = makeOutlinedMesh(new THREE.BoxGeometry(0.56, 0.36, 0.46), woodOpts, 0.012);
        crate.position.set(-1.18, 0.18, 0.25);
        crate.rotation.y = 0.28;
        g.add(crate);
        const oreChunk = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldCrysMat);
        oreChunk.position.set(-1.14, 0.40, 0.24);
        g.add(oreChunk);

        ud.boulderGrp = boulderGrp;
        ud.crystals = crystals;
      } else if (modeKey === 'gather-fish') {
        // 1. 青瓷碧玉水池平面
        const pondMat = getSharedBasicMat('#3f7f70', true, 0.76);
        const pond = new THREE.Mesh(new THREE.CircleGeometry(1.68, 32), pondMat);
        pond.rotation.x = -Math.PI * 0.5;
        pond.scale.set(1.25, 0.86, 1.0);
        pond.position.set(0.88, 0.035, -0.35);
        g.add(pond);

        const pondRim = new THREE.Mesh(
          new THREE.RingGeometry(1.56, 1.72, 32),
          getSharedBasicMat('#9cc8b9', true, 0.45)
        );
        pondRim.rotation.x = -Math.PI * 0.5;
        pondRim.scale.set(1.25, 0.86, 1.0);
        pondRim.position.set(0.88, 0.042, -0.35);
        g.add(pondRim);

        // 2. 浮漂 + 3 道同心扩散水波涟漪
        const bobber = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 8, 8),
          getSharedBasicMat('#d9422b', false, 0.96)
        );
        bobber.position.set(1.06, 0.06, -0.10);
        g.add(bobber);

        const ripples = [];
        for (let i = 0; i < 3; i++) {
          const rMat = new THREE.MeshBasicMaterial({
            color: '#d8f0e6',
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.19, 28), rMat);
          rMesh.rotation.x = -Math.PI * 0.5;
          rMesh.position.set(1.06, 0.052, -0.10);
          g.add(rMesh);
          ripples.push({ mesh: rMesh, mat: rMat, offset: i / 3 });
        }

        // 3. 岸边坐石 + 垂柳
        const seatRock = makeOutlinedMesh(new THREE.DodecahedronGeometry(0.56, 0), inkRockOpts, 0.015);
        seatRock.scale.set(1.28, 0.62, 1.05);
        seatRock.position.set(-0.78, 0.22, 0.34);
        g.add(seatRock);

        const willowGrp = new THREE.Group();
        willowGrp.position.set(-1.72, 0, -0.78);
        const wTrunk = makeOutlinedMesh(new THREE.CylinderGeometry(0.10, 0.17, 2.35, 8), woodOpts, 0.013);
        wTrunk.position.set(0.18, 1.12, 0);
        wTrunk.rotation.z = -0.24;
        willowGrp.add(wTrunk);
        const willowFronds = [];
        const frondGeo = new THREE.CylinderGeometry(0.012, 0.032, 1.18, 5);
        for (let i = 0; i < 5; i++) {
          const frond = makeOutlinedMesh(frondGeo, jadeLeafOpts, 0.006);
          frond.position.set(0.32 + i * 0.24, 1.65 - i * 0.06, -0.15 + (i % 2) * 0.34);
          willowGrp.add(frond);
          willowFronds.push({ mesh: frond, phase: i * 1.1 });
        }
        g.add(willowGrp);

        ud.bobber = bobber;
        ud.ripples = ripples;
        ud.willowFronds = willowFronds;
      } else if (modeKey === 'craft-alchemy') {
        // 1. 三足八卦青铜丹炉
        const furnace = new THREE.Group();
        furnace.position.set(0.92, 0, -0.22);
        const plinth = makeOutlinedMesh(new THREE.CylinderGeometry(0.76, 0.84, 0.12, 12), inkRockOpts, 0.013);
        plinth.position.y = 0.06;
        furnace.add(plinth);
        for (let i = 0; i < 3; i++) {
          const a = (Math.PI * 2 * i) / 3 + 0.3;
          const leg = makeOutlinedMesh(new THREE.CylinderGeometry(0.06, 0.085, 0.44, 7), bronzeOpts, 0.010);
          leg.position.set(Math.cos(a) * 0.36, 0.30, Math.sin(a) * 0.36);
          leg.rotation.z = -Math.cos(a) * 0.16;
          leg.rotation.x = Math.sin(a) * 0.16;
          furnace.add(leg);
        }
        const belly = makeOutlinedMesh(new THREE.SphereGeometry(0.54, 16, 12), bronzeOpts, 0.016);
        belly.scale.set(1.06, 0.86, 1.06);
        belly.position.y = 0.82;
        furnace.add(belly);
        const goldBand = new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.036, 8, 24),
          getSharedBasicMat('#e6be58', false, 0.94)
        );
        goldBand.rotation.x = Math.PI * 0.5;
        goldBand.position.y = 0.84;
        furnace.add(goldBand);
        for (const side of [-1, 1]) {
          const ear = makeOutlinedMesh(new THREE.TorusGeometry(0.14, 0.032, 6, 12), bronzeOpts, 0.009);
          ear.position.set(side * 0.56, 1.04, 0);
          furnace.add(ear);
        }
        const lid = new THREE.Group();
        lid.position.y = 1.24;
        const lidDome = makeOutlinedMesh(new THREE.ConeGeometry(0.42, 0.28, 12), bronzeOpts, 0.012);
        lidDome.position.y = 0.12;
        lid.add(lidDome);
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), getSharedBasicMat('#e6be58', false, 0.96));
        finial.position.y = 0.32;
        lid.add(finial);
        furnace.add(lid);

        // 2. 炉底赤焰炭火 (4 朵火舌)
        const flames = [];
        const flameMatA = getSharedBasicMat('#eb5e28', true, 0.92);
        const flameMatB = getSharedBasicMat('#f7c952', true, 0.90);
        const flameGeo = new THREE.ConeGeometry(0.11, 0.34, 6);
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI * 2 * i) / 4;
          const fl = new THREE.Mesh(flameGeo, i % 2 === 0 ? flameMatA : flameMatB);
          fl.position.set(Math.cos(a) * 0.14, 0.26, Math.sin(a) * 0.14);
          furnace.add(fl);
          flames.push({ mesh: fl, phase: i * 1.4 });
        }

        // 3. 炉顶螺旋青玉丹雾 (6 颗)
        const mistWisps = [];
        const mistGeo = new THREE.TorusGeometry(0.16, 0.025, 6, 16);
        const mistMat = getSharedBasicMat('#58c8a2', true, 0.56);
        for (let i = 0; i < 6; i++) {
          const w = new THREE.Mesh(mistGeo, mistMat);
          w.rotation.x = Math.PI * 0.5;
          furnace.add(w);
          mistWisps.push({ mesh: w, offset: i / 6 });
        }
        g.add(furnace);

        // 4. 剑修掌心与丹炉间飞旋灵火珠 (2)
        const spiritOrbs = [];
        const orbGeo = new THREE.SphereGeometry(0.085, 10, 8);
        for (let i = 0; i < 2; i++) {
          const o = new THREE.Mesh(orbGeo, i === 0 ? flameMatA : flameMatB);
          g.add(o);
          spiritOrbs.push({ mesh: o, phase: i * Math.PI });
        }

        ud.furnace = furnace;
        ud.lid = lid;
        ud.flames = flames;
        ud.mistWisps = mistWisps;
        ud.spiritOrbs = spiritOrbs;
      } else if (modeKey === 'craft-forge') {
        // 1. 粗木墩 + 玄铁锻砧
        const anvilGrp = new THREE.Group();
        anvilGrp.position.set(0.88, 0, -0.15);
        const stump = makeOutlinedMesh(new THREE.CylinderGeometry(0.42, 0.48, 0.56, 10), woodOpts, 0.014);
        stump.position.y = 0.28;
        anvilGrp.add(stump);
        const ironOpts = { lit: '#6d777c', mid: '#32383d', shadow: '#16191c', rim: '#b4c6cc', rimStrength: 0.42, cunfa: 0.25 };
        const anvilBase = makeOutlinedMesh(new THREE.BoxGeometry(0.56, 0.22, 0.34), ironOpts, 0.013);
        anvilBase.position.y = 0.66;
        anvilGrp.add(anvilBase);
        const anvilTop = makeOutlinedMesh(new THREE.BoxGeometry(0.82, 0.18, 0.36), ironOpts, 0.014);
        anvilTop.position.y = 0.84;
        anvilGrp.add(anvilTop);
        const anvilHorn = makeOutlinedMesh(new THREE.ConeGeometry(0.14, 0.36, 7), ironOpts, 0.011);
        anvilHorn.rotation.z = -Math.PI * 0.5;
        anvilHorn.position.set(0.55, 0.85, 0);
        anvilGrp.add(anvilHorn);

        // 2. 烧红飞剑剑胚
        const hotBladeMat = new THREE.MeshBasicMaterial({ color: '#ff6426' });
        const hotBlade = new THREE.Mesh(createBeveledBladeGeo(1.02, 0.14, 0.04, 0.26), hotBladeMat);
        hotBlade.rotation.x = Math.PI * 0.5;
        hotBlade.rotation.z = 0.35;
        hotBlade.position.set(0.04, 0.96, 0.02);
        anvilGrp.add(hotBlade);
        g.add(anvilGrp);

        // 3. 后方暖红锻炉
        const hearth = new THREE.Group();
        hearth.position.set(1.88, 0, -1.10);
        const hBody = makeOutlinedMesh(new THREE.BoxGeometry(0.95, 1.05, 0.78), inkRockOpts, 0.016);
        hBody.position.y = 0.52;
        hearth.add(hBody);
        const coalGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), getSharedBasicMat('#ff5c24', false, 0.94));
        coalGlow.scale.set(1.2, 0.6, 0.8);
        coalGlow.position.set(-0.22, 0.58, 0.28);
        hearth.add(coalGlow);
        const hFlame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), getSharedBasicMat('#ffb842', true, 0.88));
        hFlame.position.set(-0.22, 0.82, 0.28);
        hearth.add(hFlame);
        g.add(hearth);

        ud.anvilGrp = anvilGrp;
        ud.hotBladeMat = hotBladeMat;
        ud.hFlame = hFlame;
      } else if (modeKey === 'craft-cook') {
        // 1. 青石灶台 + 灵膳瓦釜
        const stove = new THREE.Group();
        stove.position.set(0.92, 0, -0.22);
        const sBase = makeOutlinedMesh(new THREE.CylinderGeometry(0.68, 0.76, 0.62, 12), inkRockOpts, 0.015);
        sBase.position.y = 0.31;
        stove.add(sBase);
        const fireBox = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), getSharedBasicMat('#f06428', false, 0.94));
        fireBox.position.set(-0.46, 0.22, 0.32);
        stove.add(fireBox);

        const clayOpts = { lit: '#c98e6a', mid: '#8e543a', shadow: '#442316', rim: '#ebbfa0', rimStrength: 0.38 };
        const pot = makeOutlinedMesh(new THREE.SphereGeometry(0.52, 16, 12, 0, Math.PI * 2, Math.PI * 0.22, Math.PI * 0.78), clayOpts, 0.015);
        pot.position.y = 0.84;
        stove.add(pot);
        const broth = new THREE.Mesh(
          new THREE.CircleGeometry(0.42, 18),
          getSharedBasicMat('#deb85c', true, 0.90)
        );
        broth.rotation.x = -Math.PI * 0.5;
        broth.position.y = 1.04;
        stove.add(broth);

        // 2. 升腾蒸汽环 (4)
        const steamRings = [];
        for (let i = 0; i < 4; i++) {
          const stMat = new THREE.MeshBasicMaterial({
            color: '#f2ece0',
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const stMesh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 6, 18), stMat);
          stMesh.rotation.x = Math.PI * 0.5;
          stove.add(stMesh);
          steamRings.push({ mesh: stMesh, mat: stMat, offset: i / 4 });
        }
        g.add(stove);

        ud.stove = stove;
        ud.fireBox = fireBox;
        ud.steamRings = steamRings;
      } else if (modeKey === 'craft-talisman') {
        // 1. 花梨木书案
        const desk = new THREE.Group();
        desk.position.set(0.86, 0, -0.16);
        const roseOpts = { lit: '#7c4334', mid: '#4d261d', shadow: '#24100b', rim: '#b87a68', rimStrength: 0.32 };
        const top = makeOutlinedMesh(new THREE.BoxGeometry(1.28, 0.10, 0.82), roseOpts, 0.014);
        top.position.y = 0.78;
        desk.add(top);
        for (const sx of [-0.54, 0.54]) {
          for (const sz of [-0.32, 0.32]) {
            const leg = makeOutlinedMesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), roseOpts, 0.009);
            leg.position.set(sx, 0.39, sz);
            desk.add(leg);
          }
        }
        // 砚台 + 朱砂印泥盒
        const inkstone = makeOutlinedMesh(new THREE.BoxGeometry(0.20, 0.05, 0.26), inkRockOpts, 0.007);
        inkstone.position.set(0.42, 0.85, -0.18);
        desk.add(inkstone);
        const sealBox = makeOutlinedMesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12),
          { lit: '#d64c38', mid: '#9e2a1c', shadow: '#4c120c', rim: '#f08c78', rimStrength: 0.40 },
          0.007
        );
        sealBox.position.set(0.40, 0.86, 0.18);
        desk.add(sealBox);

        // 2. 黄裱灵符卷轴
        const scrollMat = getSharedBasicMat('#ebd27a', true, 0.96);
        const scroll = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.44), scrollMat);
        scroll.rotation.x = -Math.PI * 0.5;
        scroll.rotation.z = 0.14;
        scroll.position.set(-0.08, 0.84, 0.02);
        desk.add(scroll);
        for (const sx of [-0.46, 0.30]) {
          const roller = makeOutlinedMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.50, 8), woodOpts, 0.006);
          roller.rotation.x = Math.PI * 0.5;
          roller.rotation.z = 0.14;
          roller.position.set(sx, 0.85, 0.02);
          desk.add(roller);
        }

        // 3. 悬浮发光朱砂灵符 (5)
        const runes = [];
        const runeGeo = new THREE.BoxGeometry(0.14, 0.24, 0.018);
        const runeMatA = getSharedBasicMat('#d43824', true, 0.90);
        const runeMatB = getSharedBasicMat('#f0c451', true, 0.90);
        for (let i = 0; i < 5; i++) {
          const r = new THREE.Mesh(runeGeo, i % 2 === 0 ? runeMatA : runeMatB);
          desk.add(r);
          runes.push({ mesh: r, angle: (Math.PI * 2 * i) / 5, baseY: 1.18 + (i % 2) * 0.22, phase: i * 1.1 });
        }
        g.add(desk);

        ud.desk = desk;
        ud.runes = runes;
      }

      parent.add(g);
      activityScenes[modeKey] = g;
      return g;
    }

    function applyActivityVisibility() {
      if (!ready) return;
      const isHunt = (activityMode === 'hunt');

      // 1. 妖潮、妖王、剑轮、队友、锁定环显隐切换
      for (let i = 0; i < horde.length; i++) {
        if (horde[i] && horde[i].mesh) horde[i].mesh.visible = isHunt;
      }
      if (bossMesh) bossMesh.visible = isHunt && cfgBossMode;
      if (wheelGroup) wheelGroup.visible = isHunt && cfgWheelEnabled;
      if (partyGroup) partyGroup.visible = isHunt;
      if (arrayMesh) arrayMesh.visible = isHunt;
      if (qiHaloGroup) qiHaloGroup.visible = isHunt || activityMode === 'meditate';
      if (lockReticleGroup && !isHunt) lockReticleGroup.visible = false;

      // 2. 微缩活动画境切换
      if (isHunt) {
        if (activityDioramaGroup) activityDioramaGroup.visible = false;
        setActiveActivityTool(null);
        if (swordsmanGroup) {
          swordsmanGroup.position.set(0, 0, 0);
          swordsmanGroup.rotation.set(0, Math.PI + 0.16, 0);
          swordsmanGroup.scale.setScalar(0.88);
        }
      } else {
        const grp = ensureActivityDioramaGroup();
        if (grp) grp.visible = true;
        const activeScene = buildActivityDiorama(activityMode);
        for (const k in activityScenes) {
          activityScenes[k].visible = (k === activityMode);
        }
        if (activeScene) activeScene.visible = true;
        ensureActivityToolsAttached();
      }
    }

    function setActivityMode(modeKey) {
      const next = VALID_ACTIVITY_MODES.has(modeKey) ? modeKey : 'hunt';
      if (next === activityMode && ready) {
        applyActivityVisibility();
        return activityMode;
      }
      activityMode = next;
      activityPulse = next !== 'hunt' ? 0.45 : 0;
      activityAmbientCd = 0;
      activityStrikeLatch = false;
      if (ready) {
        applyActivityVisibility();
      }
      return activityMode;
    }

    function pulseActivityAction() {
      if (!ready || !scene) return;
      activityPulse = 1.0;
      arrayPulse = Math.max(arrayPulse, 0.72);
      const gy = STAGE_GROUND_Y;

      if (activityMode === 'meditate') {
        spawn3DRing(0, gy + 0.08, 0.28, 2.35, '#255d4f');
        spawn3DRing(0, gy + 0.16, 0.28, 1.75, '#c9922b');
        spawnStageParticles(0, gy + 1.15, 0.28, 12, '#4bc29e', '#e6be60', 0.95, false);
      } else if (activityMode === 'gather-herb') {
        spawn3DRing(1.05, gy + 0.28, -0.25, 1.45, '#3a8c62');
        spawnStageParticles(1.05, gy + 0.65, -0.25, 12, '#4ad4a4', '#e04c2c', 0.92, true);
      } else if (activityMode === 'gather-wood') {
        spawn3DRing(1.08, gy + 0.55, -0.22, 1.35, '#7c5a38');
        spawnStageParticles(0.95, gy + 0.85, -0.15, 12, '#9e764d', '#3e735c', 1.05, true);
        shakeAmt = Math.max(shakeAmt, 0.06);
      } else if (activityMode === 'gather-mine') {
        spawn3DRing(1.02, gy + 0.55, -0.20, 1.50, '#f0c451');
        spawnStageParticles(0.92, gy + 0.78, -0.12, 14, '#f0c451', '#56d6c8', 1.15, false);
        shakeAmt = Math.max(shakeAmt, 0.08);
      } else if (activityMode === 'gather-fish') {
        spawn3DRing(1.06, gy + 0.06, -0.10, 1.65, '#78c4b0');
        spawn3DRing(1.06, gy + 0.08, -0.10, 1.10, '#eef7f3');
        spawnStageParticles(1.06, gy + 0.18, -0.10, 10, '#a4ded0', '#f4faf7', 0.85, false);
      } else if (activityMode === 'craft-alchemy') {
        spawn3DRing(0.92, gy + 0.85, -0.22, 1.70, '#48b892');
        spawn3DRing(0.92, gy + 0.24, -0.22, 1.35, '#eb5e28');
        spawnStageParticles(0.92, gy + 1.35, -0.22, 14, '#eb5e28', '#58c8a2', 1.0, false);
      } else if (activityMode === 'craft-forge') {
        spawn3DRing(0.88, gy + 0.96, -0.15, 1.55, '#ffb842');
        spawnStageParticles(0.88, gy + 1.02, -0.15, 16, '#ff7a2e', '#ffe078', 1.25, false);
        shakeAmt = Math.max(shakeAmt, 0.09);
      } else if (activityMode === 'craft-cook') {
        spawn3DRing(0.92, gy + 1.06, -0.22, 1.45, '#deb85c');
        spawnStageParticles(0.92, gy + 1.18, -0.22, 12, '#f2ece0', '#78bfa4', 0.88, false);
      } else if (activityMode === 'craft-talisman') {
        spawn3DRing(0.86, gy + 0.92, -0.16, 1.65, '#c83b2b');
        spawn3DRing(0.86, gy + 1.06, -0.16, 1.20, '#e8b84b');
        spawnStageParticles(0.86, gy + 1.15, -0.16, 14, '#d43824', '#f5c85c', 0.95, true);
      } else {
        spawn3DRing(0, gy + 0.08, 0.25, 1.60, cfgPalette.vfx || '#2b6b5c');
      }
    }

    function updateActivityDiorama(dt, dtNorm) {
      if (activityPulse > 0) activityPulse = Math.max(0, activityPulse - dt * 1.9);
      activityAmbientCd -= dt;
      const t = clockTime;
      const pulse = activityPulse;
      const sceneGrp = activityScenes[activityMode];
      const sud = sceneGrp ? sceneGrp.userData : null;

      // 1. 驱动主角剑修在当前技艺中的姿态与手持工具
      if (swordsmanGroup && swordsmanGroup.userData) {
        _heroAnimState.mode = 'idle';
        _heroAnimState.time = t;
        _heroAnimState.speed = 0;
        _heroAnimState.slashProgress = 0;
        _heroAnimState.castProgress = 0;
        _heroAnimState.dashProgress = 0;
        _heroAnimState.isYujian = false;
        animate3DSwordsman(swordsmanGroup, _heroAnimState);

        const ud = swordsmanGroup.userData;
        if (ud.heldSwordAnchor) ud.heldSwordAnchor.visible = false;
        if (ud.rideSwordAnchor) ud.rideSwordAnchor.visible = false;
        if (ud.swordSealRight) ud.swordSealRight.visible = false;
        if (ud.anatomy) ud.anatomy.rightRest.visible = true;
        swordsmanGroup.scale.setScalar(0.88);

        const bp = ud.bodyPivot;
        const torso = ud.torsoGroup;
        const head = ud.headGroup;
        const lArm = ud.leftArm;
        const rArm = ud.rightArm;
        const lLeg = ud.leftLeg;
        const rLeg = ud.rightLeg;

        if (activityMode === 'meditate') {
          setActiveActivityTool(null);
          const levitate = 0.06 + Math.sin(t * 2.0) * 0.065 + pulse * 0.14;
          swordsmanGroup.position.set(0, -0.22 + levitate, -0.07);
          swordsmanGroup.rotation.set(0, 0.18 + Math.sin(t * 0.45) * 0.05, 0);
          if (bp) bp.position.set(0, -0.24, 0);
          if (lLeg) lLeg.rotation.set(-1.38, 0.46, -0.45);
          if (rLeg) rLeg.rotation.set(-1.38, -0.46, 0.45);
          if (torso) torso.rotation.set(0.04, 0, 0);
          if (head) head.rotation.set(0.08 + Math.sin(t * 1.4) * 0.03, 0, 0);
          if (lArm) lArm.rotation.set(-0.78, 0.42, 0.36);
          if (rArm) rArm.rotation.set(-0.78, -0.42, -0.36);
        } else if (activityMode === 'gather-herb') {
          setActiveActivityTool(null);
          const sway = Math.sin(t * 2.8);
          const reach = Math.sin(t * 3.6) * 0.25 + pulse * 0.35;
          swordsmanGroup.position.set(-0.32, 0, -0.18);
          swordsmanGroup.rotation.set(0, 1.18, 0);
          if (torso) torso.rotation.set(0.36 + sway * 0.08 + pulse * 0.10, sway * 0.08, 0);
          if (head) head.rotation.set(0.24, 0, 0);
          if (rArm) rArm.rotation.set(-1.05 - reach, -0.15, -0.14);
          if (lArm) lArm.rotation.set(-0.55 + sway * 0.12, 0.22, 0.18);
        } else if (activityMode === 'gather-wood') {
          setActiveActivityTool('axe');
          const cycle = (t * 2.4) % (Math.PI * 2);
          const swing = Math.sin(cycle);
          const strike = Math.max(0, Math.sin(cycle - 0.9)) + pulse * 0.8;
          swordsmanGroup.position.set(-0.22, 0, -0.12);
          swordsmanGroup.rotation.set(0, 1.32, 0);
          if (torso) torso.rotation.set(0.14 + strike * 0.16, -0.22 + swing * 0.28, 0);
          if (rArm) rArm.rotation.set(-1.35 + swing * 0.92 + pulse * 0.45, -0.18, -0.22);
          if (lArm) lArm.rotation.set(-0.85 + swing * 0.52, 0.28, 0.18);
          if (sud && sud.treeTarget) {
            const jiggle = (strike > 0.82 ? Math.sin(t * 48) * 0.045 : 0) + pulse * Math.sin(t * 42) * 0.055;
            sud.treeTarget.rotation.z = jiggle;
          }
        } else if (activityMode === 'gather-mine') {
          setActiveActivityTool('pickaxe');
          const cycle = (t * 2.65) % (Math.PI * 2);
          const swing = Math.sin(cycle);
          const downHit = Math.sin(cycle) > 0.88;
          swordsmanGroup.position.set(-0.22, 0, -0.12);
          swordsmanGroup.rotation.set(0, 1.32, 0);
          if (torso) torso.rotation.set(0.16 + Math.max(0, swing) * 0.24 + pulse * 0.14, -0.12 + swing * 0.18, 0);
          if (rArm) rArm.rotation.set(-1.75 + swing * 1.15 + pulse * 0.40, -0.10, -0.12);
          if (lArm) lArm.rotation.set(-1.15 + swing * 0.70, 0.24, 0.16);
          if (downHit && !activityStrikeLatch) {
            activityStrikeLatch = true;
            spawnStageParticles(0.86, STAGE_GROUND_Y + 0.72, -0.14, 5, '#f0c451', '#56d6c8', 0.82, false);
          } else if (!downHit) {
            activityStrikeLatch = false;
          }
        } else if (activityMode === 'gather-fish') {
          setActiveActivityTool('rod');
          const tug = Math.sin(t * 1.8) * 0.06 - pulse * 0.36;
          swordsmanGroup.position.set(-0.76, -0.02, 0.02);
          swordsmanGroup.rotation.set(0, 1.24, 0);
          if (bp) bp.position.set(0, -0.14, 0);
          if (lLeg) lLeg.rotation.set(-1.15, 0.14, -0.08);
          if (rLeg) rLeg.rotation.set(-1.15, -0.14, 0.08);
          if (torso) torso.rotation.set(0.10, 0, 0);
          if (rArm) rArm.rotation.set(-0.92 + tug, -0.06, -0.10);
          if (lArm) lArm.rotation.set(-0.48, 0.18, 0.14);
        } else if (activityMode === 'craft-alchemy') {
          setActiveActivityTool(null);
          const channel = Math.sin(t * 2.4) * 0.12;
          swordsmanGroup.position.set(-0.42, 0, -0.10);
          swordsmanGroup.rotation.set(0, 1.22, 0);
          if (torso) torso.rotation.set(0.08, Math.sin(t * 1.2) * 0.06, 0);
          if (rArm) rArm.rotation.set(-1.18 + channel - pulse * 0.22, -0.22, -0.26);
          if (lArm) lArm.rotation.set(-1.18 - channel - pulse * 0.22, 0.22, 0.26);
        } else if (activityMode === 'craft-forge') {
          setActiveActivityTool('hammer');
          const cycle = (t * 3.1) % (Math.PI * 2);
          const swing = Math.sin(cycle);
          const downHit = swing > 0.88;
          swordsmanGroup.position.set(-0.28, 0, -0.14);
          swordsmanGroup.rotation.set(0, 1.34, 0);
          if (torso) torso.rotation.set(0.16 + Math.max(0, swing) * 0.18 + pulse * 0.12, -0.15 + swing * 0.18, 0);
          if (rArm) rArm.rotation.set(-1.68 + swing * 1.08 + pulse * 0.35, -0.10, -0.14);
          if (lArm) lArm.rotation.set(-0.78, 0.25, 0.18);
          if (downHit && !activityStrikeLatch) {
            activityStrikeLatch = true;
            spawnStageParticles(0.88, STAGE_GROUND_Y + 0.98, -0.15, 6, '#ff7a2e', '#ffe078', 0.95, false);
          } else if (!downHit) {
            activityStrikeLatch = false;
          }
        } else if (activityMode === 'craft-cook') {
          setActiveActivityTool('ladle');
          const stir = t * 2.9;
          swordsmanGroup.position.set(-0.34, 0, -0.12);
          swordsmanGroup.rotation.set(0, 1.26, 0);
          if (torso) torso.rotation.set(0.22 + Math.sin(stir) * 0.04, Math.cos(stir) * 0.08, 0);
          if (rArm) rArm.rotation.set(-0.96 + Math.sin(stir) * 0.16 - pulse * 0.18, -0.10 + Math.cos(stir) * 0.22, -0.14);
          if (lArm) lArm.rotation.set(-0.42, 0.18, 0.16);
        } else if (activityMode === 'craft-talisman') {
          setActiveActivityTool('brush');
          const stroke = t * 2.6;
          swordsmanGroup.position.set(-0.34, 0, -0.14);
          swordsmanGroup.rotation.set(0, 1.24, 0);
          if (torso) torso.rotation.set(0.26, Math.sin(stroke * 0.5) * 0.08, 0);
          if (head) head.rotation.set(0.22, 0, 0);
          if (rArm) rArm.rotation.set(-0.88 + Math.sin(stroke * 2.0) * 0.12 - pulse * 0.15, -0.06 + Math.cos(stroke) * 0.24, -0.12);
          if (lArm) lArm.rotation.set(-0.56, 0.22, 0.18);
        }
      }

      // 2. 驱动各微缩画境专属 3D 动效（零每帧分配）
      if (!sud) return;
      if (activityMode === 'meditate') {
        if (sud.outerRingGrp) {
          sud.outerRingGrp.rotation.y = t * 0.42;
          sud.outerRingGrp.scale.setScalar(1.0 + Math.sin(t * 2.0) * 0.03 + pulse * 0.14);
        }
        if (sud.innerRingGrp) {
          sud.innerRingGrp.rotation.y = -t * 0.72;
          sud.innerRingGrp.scale.setScalar(1.0 + Math.cos(t * 2.4) * 0.04 + pulse * 0.12);
        }
        if (sud.orbitSwordPivot) {
          sud.orbitSwordPivot.rotation.y = t * 1.15;
          sud.orbitSwordPivot.position.y = 1.08 + Math.sin(t * 2.2) * 0.10 + pulse * 0.15;
          if (sud.miniSword) sud.miniSword.rotation.z = Math.sin(t * 2.5) * 0.14;
        }
        if (sud.motes) {
          for (let i = 0; i < sud.motes.length; i++) {
            const mt = sud.motes[i];
            const prog = (t * 0.36 + mt.phase) % 1.0;
            const ang = mt.angle + t * 0.65;
            mt.mesh.position.set(
              Math.cos(ang) * mt.radius,
              0.22 + prog * 1.95,
              0.28 + Math.sin(ang) * mt.radius
            );
            mt.mesh.scale.setScalar(Math.sin(prog * Math.PI) * (0.9 + pulse * 0.5));
          }
        }
      } else if (activityMode === 'gather-herb') {
        if (sud.herbClusters) {
          for (let i = 0; i < sud.herbClusters.length; i++) {
            const hc = sud.herbClusters[i];
            hc.group.rotation.z = Math.sin(t * 2.2 + hc.phase) * 0.10;
            hc.group.scale.setScalar(1.0 + Math.sin(t * 3.0 + hc.phase) * 0.05 + pulse * 0.14);
          }
        }
        if (sud.motes) {
          for (let i = 0; i < sud.motes.length; i++) {
            const mt = sud.motes[i];
            const prog = (t * 0.32 + mt.phase) % 1.0;
            mt.mesh.position.set(mt.bx + Math.sin(t * 2.0 + mt.phase) * 0.14, 0.42 + prog * 1.25, mt.bz);
            mt.mesh.scale.setScalar(Math.sin(prog * Math.PI) * 0.95);
          }
        }
      } else if (activityMode === 'gather-mine') {
        if (sud.crystals) {
          for (let i = 0; i < sud.crystals.length; i++) {
            const c = sud.crystals[i];
            const sc = c.baseScale * (0.96 + Math.sin(t * 3.8 + c.phase) * 0.06 + pulse * 0.18);
            c.mesh.scale.setScalar(sc);
          }
        }
      } else if (activityMode === 'gather-fish') {
        if (sud.bobber) {
          sud.bobber.position.y = 0.055 + Math.sin(t * 3.2) * 0.025 - pulse * 0.06;
        }
        if (sud.ripples) {
          for (let i = 0; i < sud.ripples.length; i++) {
            const rp = sud.ripples[i];
            const prog = (t * 0.52 + rp.offset) % 1.0;
            rp.mesh.scale.setScalar(0.55 + prog * (3.2 + pulse * 1.4));
            rp.mat.opacity = (1.0 - prog) * 0.58;
          }
        }
        if (sud.willowFronds) {
          for (let i = 0; i < sud.willowFronds.length; i++) {
            const wf = sud.willowFronds[i];
            wf.mesh.rotation.z = Math.sin(t * 1.5 + wf.phase) * 0.12;
          }
        }
      } else if (activityMode === 'craft-alchemy') {
        if (sud.lid) {
          sud.lid.position.y = 1.24 + Math.max(0, Math.sin(t * 4.5)) * 0.03 + pulse * 0.14;
        }
        if (sud.flames) {
          for (let i = 0; i < sud.flames.length; i++) {
            const fl = sud.flames[i];
            const fSc = 0.82 + Math.sin(t * 11.0 + fl.phase) * 0.24 + pulse * 0.45;
            fl.mesh.scale.set(0.9 + pulse * 0.2, fSc, 0.9 + pulse * 0.2);
          }
        }
        if (sud.mistWisps) {
          for (let i = 0; i < sud.mistWisps.length; i++) {
            const mw = sud.mistWisps[i];
            const prog = (t * 0.45 + mw.offset) % 1.0;
            const ang = prog * Math.PI * 2.4 + t * 1.5;
            mw.mesh.position.set(Math.cos(ang) * (0.10 + prog * 0.26), 1.46 + prog * 1.15, Math.sin(ang) * (0.10 + prog * 0.26));
            mw.mesh.scale.setScalar(0.55 + prog * (1.25 + pulse * 0.4));
          }
        }
        if (sud.spiritOrbs) {
          for (let i = 0; i < sud.spiritOrbs.length; i++) {
            const so = sud.spiritOrbs[i];
            const ang = t * 2.8 + so.phase;
            so.mesh.position.set(0.24 + Math.cos(ang) * 0.42, 0.98 + Math.sin(ang * 1.5) * 0.18, -0.14 + Math.sin(ang) * 0.24);
            so.mesh.scale.setScalar(0.85 + pulse * 0.45);
          }
        }
      } else if (activityMode === 'craft-forge') {
        if (sud.hotBladeMat) {
          const heat = 0.5 + 0.5 * Math.sin(t * 5.0);
          sud.hotBladeMat.color.setRGB(1.0, 0.34 + heat * 0.18 + pulse * 0.35, 0.12 + pulse * 0.28);
        }
        if (sud.hFlame) {
          sud.hFlame.scale.set(1.0, 0.85 + Math.sin(t * 12.0) * 0.25 + pulse * 0.35, 1.0);
        }
      } else if (activityMode === 'craft-cook') {
        if (sud.fireBox) {
          const glow = 0.92 + Math.sin(t * 9.5) * 0.14 + pulse * 0.25;
          sud.fireBox.scale.setScalar(glow);
        }
        if (sud.steamRings) {
          for (let i = 0; i < sud.steamRings.length; i++) {
            const sr = sud.steamRings[i];
            const prog = (t * 0.42 + sr.offset) % 1.0;
            sr.mesh.position.set(Math.sin(t * 2.0 + i) * 0.08, 1.12 + prog * 1.05, 0);
            sr.mesh.scale.setScalar(0.70 + prog * (1.35 + pulse * 0.35));
            sr.mat.opacity = Math.sin(prog * Math.PI) * 0.52;
          }
        }
      } else if (activityMode === 'craft-talisman') {
        if (sud.runes) {
          for (let i = 0; i < sud.runes.length; i++) {
            const rn = sud.runes[i];
            const ang = rn.angle + t * 0.85;
            rn.mesh.position.set(
              Math.cos(ang) * 0.44,
              rn.baseY + Math.sin(t * 2.6 + rn.phase) * 0.12 + pulse * 0.16,
              Math.sin(ang) * 0.30
            );
            rn.mesh.rotation.y = -ang + t * 0.6;
            rn.mesh.scale.setScalar(0.92 + Math.sin(t * 3.5 + rn.phase) * 0.08 + pulse * 0.28);
          }
        }
      }

      // 3. 轻量周期性水墨氛围微粒（每 ~1.6s 一小簇，零卡顿）
      if (activityAmbientCd <= 0) {
        activityAmbientCd = 1.65;
        const gy = STAGE_GROUND_Y;
        if (activityMode === 'meditate') {
          spawnStageParticles(0, gy + 0.95, 0.28, 3, '#4bc29e', '#e6be60', 0.55, false);
        } else if (activityMode === 'gather-herb') {
          spawnStageParticles(1.05, gy + 0.58, -0.25, 3, '#4ad4a4', '#e04c2c', 0.50, true);
        } else if (activityMode === 'gather-wood') {
          spawnStageParticles(1.10, gy + 1.85, -0.22, 3, '#3e735c', '#9e764d', 0.45, true);
        } else if (activityMode === 'craft-alchemy') {
          spawnStageParticles(0.92, gy + 1.38, -0.22, 3, '#58c8a2', '#f7c952', 0.52, false);
        } else if (activityMode === 'craft-cook') {
          spawnStageParticles(0.92, gy + 1.15, -0.22, 3, '#f2ece0', '#deb85c', 0.48, false);
        } else if (activityMode === 'craft-talisman') {
          spawnStageParticles(0.86, gy + 1.18, -0.16, 3, '#d43824', '#f5c85c', 0.52, true);
        }
      }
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
      const inActivity = (activityMode !== 'hunt');
      const targetDanger = (!inActivity && (cfgBossMode || cfgTrialMode)) ? 1.0 : 0.0;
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
      for (let i = 0; i < heroInkMistPlanes.length; i++) {
        const hm = heroInkMistPlanes[i];
        const u = ((clockTime * Math.abs(hm.speed) / hm.span) + hm.phase) % 1.0;
        const dir = hm.speed >= 0 ? 1 : -1;
        hm.mesh.position.x = (u - 0.5) * hm.span * dir;
        hm.mesh.position.y = hm.baseY + Math.sin(clockTime * 0.55 + hm.phase * 6.283) * 0.16;
        hm.mat.opacity = hm.baseOpacity * (0.32 + 0.68 * Math.sin(u * Math.PI));
        hm.mat.color.copy(mistPeaceColor).lerp(mistDangerColor, dangerLerp * 0.45);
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
        const targetHaloY = isHeroYujianMode() ? 0.56 : -0.02;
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
      camera.position.x = Math.sin(clockTime * 0.35) * 0.14 + sx;
      const inHuntCam = !inActivity;
      camera.position.y = (inHuntCam ? 2.38 : 2.08) + Math.sin(clockTime * 0.52) * 0.05 + sy;
      const giant = bossMesh?.visible && bossMesh.userData.volume?.ratio > 1;
      const extent = giant ? bossMesh.userData.volume.top * bossMesh.userData.baseScale : 0;
      bossView += ((giant ? Math.max(8,extent) : 0) - bossView) * (1-Math.exp(-6*dt));
      camera.position.z = (inHuntCam ? 12.6 : 13.8) + bossView * 1.24;
      camera.lookAt(0, (inHuntCam ? 0.22 : 0.30) + bossView * 0.34, inHuntCam ? -0.85 : -0.50);

      // 扁平化批量同步所有已追踪水墨/描边材质的 uTime 与雾色（零场景遍历）
      _fogCol.copy(FOG_PEACE).lerp(FOG_DANGER, dangerLerp);
      for (const m of trackedMats) {
        const u = m.uniforms;
        if (u.uTime) u.uTime.value = clockTime;
        if (u.uFogColor) u.uFogColor.value.copy(_fogCol);
      }

      // 主角剑修动作状态机驱动（待机 / 三段挥斩 / 掐诀施法 / 御剑悬立）
      if (autoDuelCd > 0) autoDuelCd = Math.max(0, autoDuelCd - dt);
      if (slashSwing > 0) slashSwing = Math.max(0, slashSwing - 0.060 * dtNorm);
      if (castTimer > 0) castTimer = Math.max(0, castTimer - dt);

      if (inActivity) {
        updateActivityDiorama(dt, dtNorm);
      } else if (swordsmanGroup) {
        const yujian = isHeroYujianMode();
        let mode = 'idle';
        let sp = 0;
        let cp = 0;
        if (castTimer > 0.001) {
          mode = 'cast';
          cp = 1.0 - (castTimer / CAST_DURATION);
        } else if (slashSwing > 0.001) {
          mode = activeComboForm === 0 ? 'slash1' : activeComboForm === 1 ? 'slash2' : 'slash3';
          sp = 1.0 - slashSwing;
        }
        _heroAnimState.mode = mode;
        _heroAnimState.time = clockTime;
        _heroAnimState.speed = 0;
        _heroAnimState.slashProgress = sp;
        _heroAnimState.slashCombo = activeComboForm;
        _heroAnimState.castProgress = cp;
        _heroAnimState.dashProgress = 0;
        _heroAnimState.isYujian = yujian;
        animate3DSwordsman(swordsmanGroup, _heroAnimState);
        // 手机端：背靠玩家镜头（前景 z=+2.65）、正面面向前方妖兽阵线（-Z），挥剑时向前方突进 (sw79)
        const slashLunge = slashSwing > 0.001 ? Math.sin(sp * Math.PI) : 0;
        const castLunge = castTimer > 0.001 ? Math.sin(cp * Math.PI) * 0.16 : 0;
        swordsmanGroup.rotation.y = Math.PI + 0.10 + Math.sin(clockTime * 0.75) * 0.04;
        swordsmanGroup.position.z = 2.65 - slashLunge * 0.42 - castLunge;
      }
      updateStageRealmHalo3D(clockTime);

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

      // 剑冢妖尊悬浮压迫感 + 有机吐纳缩放 + 朱金妖轮垂直旋转 + 魔翼舒展 + 流墨烟缕游弋
      advanceKing(dt);
      if (bossMesh && bossMesh.visible) {
        bossMesh.position.y = -0.92 + Math.sin(clockTime * 1.9) * 0.15;
        bossMesh.rotation.set(0, Math.sin(clockTime * 0.65) * 0.08, 0);
        const bUd = bossMesh.userData;
        const bossBase = bUd.baseScale || 1.9;
        const bossBreath = Math.sin(clockTime * 2.1);
        bossMesh.scale.set(
          bossBase * (1.0 - bossBreath * 0.032),
          bossBase * (1.0 + bossBreath * 0.042),
          bossBase * (1.0 - bossBreath * 0.026)
        );
        if (bUd.sh) {
          const hoverH = Math.max(0, bossMesh.position.y + 1.35);
          bUd.sh.position.y = 0.022 - hoverH / Math.max(0.5, bossBase);
          bUd.sh.scale.setScalar((bUd.shBaseScale || 1.45) * (1.0 - Math.min(0.24, hoverH * 0.32)));
        }
        if (bUd.volume) root.InkMob3D.animate(bUd.volume, bUd, clockTime, false, true);
        if (bUd.inkBillboard && camera) {
          _mobQInv.copy(bossMesh.quaternion).invert().multiply(camera.quaternion);
          bUd.inkBillboard.quaternion.copy(_mobQInv);
          bUd.inkBillboard.rotateZ(Math.sin(clockTime * 1.45) * 0.042);
          if (bUd.inkBackAura) {
            bUd.inkBackAura.quaternion.copy(_mobQInv);
            bUd.inkBackAura.position.x = Math.sin(clockTime * 1.15) * 0.14;
            bUd.inkBackAura.position.y = 1.06 + Math.cos(clockTime * 1.35) * 0.08;
          }
        }
        if (bUd.bossHalo) {
          bUd.bossHalo.rotation.z = clockTime * 1.1;
        }
        if (bUd.bossInnerHalo) {
          bUd.bossInnerHalo.rotation.z = -clockTime * 1.75;
          bUd.bossInnerHalo.rotation.y = Math.sin(clockTime * 1.2) * 0.35;
        }
        if (bUd.wingPivots) {
          const flap = Math.sin(clockTime * 2.6) * 0.22;
          for (let wi = 0; wi < bUd.wingPivots.length; wi++) {
            const wp = bUd.wingPivots[wi];
            wp.pivot.rotation.y = wp.baseRotY + wp.side * flap;
          }
        }
        if (bUd.footRing) {
          bUd.footRing.rotation.y = -clockTime * 0.7;
        }
        if (bUd.inkWisps) {
          for (let wi = 0; wi < bUd.inkWisps.length; wi++) {
            const w = bUd.inkWisps[wi];
            w.mesh.rotation.y = w.baseRotY + clockTime * w.speed * 0.65;
            w.mesh.position.y = w.baseY + Math.sin(clockTime * 2.0 + w.phase) * 0.12;
          }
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

      // 妖潮补怪与推进（仅 hunt 战斗态执行）
      if (!inActivity) {
      if (partyFreezeFrames > 0) partyFreezeFrames = Math.max(0, partyFreezeFrames - dtNorm);
      if (mobSlowFrames > 0) mobSlowFrames = Math.max(0, mobSlowFrames - dtNorm);
      const maxMobs = cfgBossMode ? 4 : cfgTrialMode ? 13 : 8;
      spawnCooldown += dtNorm;
      const spawnThresh = cfgTrialMode ? 28 : 110;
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
        if (m.recoilFrames > 0) m.recoilFrames = Math.max(0, m.recoilFrames - dtNorm);
        if (m.atkLunge > 0) m.atkLunge = Math.max(0, m.atkLunge - dt);
        if (m.atkCd > 0) m.atkCd = Math.max(0, m.atkCd - dt);

        if (!frozen && !(m.recoilFrames > 0)) {
          if (sp === 'treasure') {
            // 金墨聚宝蟾：沿崖台横向疾掠游走，撞边折返
            if (!m.scurryDir) m.scurryDir = 1;
            m.x += m.scurryDir * m.speed * slowMult * dtNorm;
            m.z += Math.sin(clockTime * 2.6 + m.phase) * m.speed * 0.35 * slowMult * dtNorm;
            if (m.x > 4.25) m.scurryDir = -1;
            else if (m.x < -4.25) m.scurryDir = 1;
            m.z = Math.max(-3.6, Math.min(-0.85, m.z));
          } else {
            // 妖兽朝分配好的正面战线阵位推进，就位后定身迎敌，不再绕圈串位 (sw79)
            const tgtX = Number.isFinite(m.slotX) ? m.slotX : 0;
            const tgtZ = Number.isFinite(m.slotZ) ? m.slotZ : -1.0;
            const dx = tgtX - m.x;
            const dz = tgtZ - m.z;
            const dist = Math.hypot(dx, dz) || 0.001;
            const hDx = 0 - m.x;
            const hDz = 2.65 - m.z;
            const hDist = Math.hypot(hDx, hDz) || 1;
            if (m.atkWindup > 0) {
              m.atkWindup = Math.max(0, m.atkWindup - dt);
              if (m.atkWindup <= 0) {
                m.atkCd = 2.2 + Math.random() * 0.7;
                m.atkLunge = 0.22;
                m.vx += (hDx / hDist) * 0.12;
                m.vz += (hDz / hDist) * 0.12;
              }
            } else if (dist > 0.32) {
              m.x += (dx / dist) * m.speed * slowMult * dtNorm;
              m.z += (dz / dist) * m.speed * slowMult * dtNorm;
            } else {
              if (m.atkCd <= 0) {
                m.atkWindup = 0.36;
                spawn3DRing(m.x, m.y + 0.08, m.z, 1.15, '#c83b2b');
              }
            }
            // 同伴防重叠推斥：保持正面横排清晰队列
            for (let hj = 0; hj < horde.length; hj++) {
              if (hj === hi) continue;
              const o = horde[hj];
              const sdx = m.x - o.x;
              const sdz = m.z - o.z;
              const sd = Math.hypot(sdx, sdz);
              if (sd > 0.001 && sd < 1.18) {
                const push = (1.18 - sd) * 0.05 * dtNorm;
                m.x += (sdx / sd) * push;
                m.z += (sdz / sd) * push * 0.5;
              }
            }
          }
        } else if (frozen) {
          m.atkWindup = 0;
        }
        m.x += m.vx * dtNorm; m.z += m.vz * dtNorm;
        m.vx *= damp; m.vz *= damp;
        m.x = Math.max(-3.8, Math.min(3.8, m.x));
        // 严守前线边界（z <= -0.15），绝不越过或绕到前景主角（z = +2.65）身后！
        m.z = Math.max(-6.2, Math.min(-0.15, m.z));

        // 全系山海异兽差异化律动（零场景遍历、零每帧分配）
        let bob = 0;
        if (!frozen) {
          if (sp === 'treasure') {
            bob = Math.abs(Math.sin(clockTime * 7.8 + m.phase)) * 0.30;
          } else if (sp === 'beast' || sp === 'fox') {
            bob = Math.abs(Math.sin(clockTime * 6.8 + m.phase)) * 0.20;
          } else if (sp === 'spider') {
            bob = Math.abs(Math.sin(clockTime * 11.2 + m.phase)) * 0.05;
          } else if (sp === 'boar') {
            bob = Math.abs(Math.sin(clockTime * 5.8 + m.phase)) * 0.14;
          } else if (sp === 'serpent') {
            bob = Math.sin(clockTime * 3.4 + m.phase) * 0.06;
          } else if (sp === 'lotus') {
            bob = 0.08 + Math.sin(clockTime * 2.8 + m.phase) * 0.07;
          } else if (sp === 'golem') {
            bob = Math.sin(clockTime * 2.3 + m.phase) * 0.06;
          } else if (sp === 'mini') {
            bob = Math.abs(Math.sin(clockTime * 7.2 + m.phase)) * 0.16;
          } else {
            bob = 0.06 + Math.sin(clockTime * 3.8 + m.phase) * 0.09;
          }
        }
        const windupLift = m.atkWindup > 0 ? Math.sin((1 - m.atkWindup / 0.36) * Math.PI) * 0.12 : 0;
        m.mesh.position.set(m.x, m.y + bob + windupLift, m.z);
        const ud = m.mesh.userData;
        // 统一朝向 +Z 面对剑修/战局方向（YXZ 欧拉避免侧背与翻滚，InkMob3D 模型局部正面即 +Z）
        let targetYaw = 0;
        let targetPitch = 0;
        if (sp === 'treasure') {
          targetYaw = Math.atan2((m.scurryDir || 1) * 1.35, 1.75);
        } else {
          const aimDz = Math.max(0.75, 0.35 - m.z);
          targetYaw = Math.max(-1.05, Math.min(1.05, Math.atan2(-m.x, aimDz)));
          const pitchGain = ud.volume ? 0.55 : 1.0;
          if (m.recoilFrames > 0) {
            targetPitch = -(m.recoilFrames / 14) * 0.24 * pitchGain;
          } else if (m.atkWindup > 0) {
            targetPitch = -Math.sin((1 - m.atkWindup / 0.36) * Math.PI) * 0.18 * pitchGain;
          } else if (m.atkLunge > 0) {
            targetPitch = (m.atkLunge / 0.22) * 0.24 * pitchGain;
          }
        }
        m.mesh.rotation.set(targetPitch, targetYaw, 0);

        // 有机流体呼吸挤压拉伸（体积守恒柔和吐纳 + 攻击前摇蓄势拉伸，零每帧分配）
        const baseSc = ud.baseScale || 1.0;
        let syMul = 1.0;
        if (!frozen) {
          const breathFreq = (sp === 'treasure' || sp === 'fox' || sp === 'beast') ? 4.4 : (sp === 'mini' ? 5.6 : 2.9);
          const breathAmp = (sp === 'golem' || sp === 'shield') ? 0.032 : 0.052;
          const bWave = Math.sin(clockTime * breathFreq + m.phase) * breathAmp;
          const windSquash = m.atkWindup > 0 ? Math.sin((1 - m.atkWindup / 0.36) * Math.PI) * 0.08 : 0;
          const lungeStretch = m.atkLunge > 0 ? (m.atkLunge / 0.22) * 0.09 : 0;
          syMul = 1.0 + bWave - windSquash + lungeStretch * 0.65;
          const sxMul = 1.0 - bWave * 0.68 + windSquash * 0.55 - lungeStretch * 0.38;
          const szMul = 1.0 - bWave * 0.52 + windSquash * 0.45 + lungeStretch * 0.55;
          m.mesh.scale.set(baseSc * sxMul, baseSc * syMul, baseSc * szMul);
        }
        if (ud.sh) {
          const hopH = bob + windupLift;
          ud.sh.position.y = 0.022 - hopH / Math.max(0.5, baseSc * syMul);
          ud.sh.scale.setScalar((ud.shBaseScale || 1.0) * (1.0 - Math.min(0.28, hopH * 0.65)));
        }
        if (ud.volume) root.InkMob3D.animate(ud.volume, m, clockTime, frozen, true);
        if (ud.inkBillboard && camera) {
          _mobQInv.copy(m.mesh.quaternion).invert().multiply(camera.quaternion);
          ud.inkBillboard.quaternion.copy(_mobQInv);
          const swayTilt = frozen ? 0 : Math.sin(clockTime * 2.7 + m.phase) * 0.055;
          const actTilt = m.recoilFrames > 0
            ? -(m.recoilFrames / 14) * 0.18
            : (m.atkLunge > 0 ? (m.atkLunge / 0.22) * 0.18 : 0);
          const faceSign = sp === 'treasure'
            ? ((m.scurryDir || 1) >= 0 ? 1.0 : -1.0)
            : (m.x <= 0 ? 1.0 : -1.0);
          ud.inkBillboard.rotateZ(swayTilt + actTilt * faceSign);
          if (ud.inkBillboardMat && ud.inkBillboardMat.uniforms && ud.inkBillboardMat.uniforms.uFlipX) {
            ud.inkBillboardMat.uniforms.uFlipX.value = faceSign;
            if (root.InkBestiary) {
              const pose = root.InkBestiary.sample(m, normalizeSumiSpecies(sp), clockTime, frozen, true);
              ud.inkBillboardMat.uniforms.uMap.value = root.InkBestiary.texture(pose);
            }
          }
          if (ud.inkBackAura) {
            ud.inkBackAura.quaternion.copy(_mobQInv);
            ud.inkBackAura.position.x = Math.sin(clockTime * 1.6 + m.phase) * 0.11;
            ud.inkBackAura.position.y = 1.06 + Math.cos(clockTime * 1.9 + m.phase) * 0.07;
          }
        }
        if (ud.inkWisps && !frozen) {
          for (let wi = 0; wi < ud.inkWisps.length; wi++) {
            const w = ud.inkWisps[wi];
            w.mesh.rotation.y = w.baseRotY + clockTime * w.speed + m.phase;
            w.mesh.position.y = w.baseY + Math.sin(clockTime * 2.5 + m.phase + w.phase) * 0.09;
          }
        }
        if (ud.footRing && !frozen) {
          ud.footRing.rotation.y = clockTime * 0.9 + m.phase;
        }
        if (ud.tailPivot && !frozen) {
          ud.tailPivot.rotation.y = Math.sin(clockTime * 7.8 + m.phase) * 0.44;
          ud.tailPivot.rotation.z = Math.cos(clockTime * 4.2 + m.phase) * 0.12;
        }
        if (ud.wingPivots && !frozen) {
          const flapSpd = sp === 'mini' ? 11.5 : 6.4;
          const flap = Math.sin(clockTime * flapSpd + m.phase) * 0.36;
          for (let wi = 0; wi < ud.wingPivots.length; wi++) {
            const wp = ud.wingPivots[wi];
            wp.pivot.rotation.y = wp.baseRotY + wp.side * flap;
          }
        }
        if (ud.spiderLegs && !frozen) {
          for (let li = 0; li < ud.spiderLegs.length; li++) {
            const sl = ud.spiderLegs[li];
            const gait = Math.sin(clockTime * 11.5 + m.phase + sl.idx * 2.1 + (sl.side > 0 ? 0 : Math.PI));
            sl.pivot.rotation.y = sl.baseYaw + gait * 0.18;
            sl.pivot.rotation.z = gait * 0.12;
          }
        }
        if (ud.serpentSegs && !frozen) {
          for (let si = 0; si < ud.serpentSegs.length; si++) {
            const ss = ud.serpentSegs[si];
            ss.group.position.x = ss.baseX + Math.sin(clockTime * 5.2 + m.phase - ss.idx * 0.85) * (0.08 + ss.idx * 0.025);
          }
        }
        if (ud.lotusPetals && !frozen) {
          const bloomWave = Math.sin(clockTime * 3.0 + m.phase) * 0.16;
          for (let pi = 0; pi < ud.lotusPetals.length; pi++) {
            const lp = ud.lotusPetals[pi];
            lp.mesh.rotation.x = lp.baseTilt + bloomWave;
          }
          if (ud.lotusBloom) {
            ud.lotusBloom.rotation.z = Math.sin(clockTime * 1.8 + m.phase) * 0.10;
          }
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
        if (ud.phantomBlades && !frozen) {
          for (let bi = 0; bi < ud.phantomBlades.length; bi++) {
            const pb = ud.phantomBlades[bi];
            pb.mesh.position.y = pb.baseY + Math.sin(clockTime * 4.4 + m.phase + bi * Math.PI) * 0.11;
            pb.mesh.rotation.z = pb.baseRotZ + Math.sin(clockTime * 3.6 + m.phase + bi * 1.6) * 0.18;
          }
        } else if (ud.phantomBlade && !frozen) {
          ud.phantomBlade.position.y = 0.78 + Math.sin(clockTime * 4.2 + m.phase) * 0.10;
          ud.phantomBlade.rotation.z = -0.35 + Math.sin(clockTime * 3.4 + m.phase) * 0.18;
        }
        if (ud.coinRing) {
          ud.coinRing.rotation.y = clockTime * 3.8 + m.phase;
          ud.coinRing.position.y = 1.34 + Math.sin(clockTime * 5.0 + m.phase) * 0.06;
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

        if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - 0.072 * dtNorm);
        const ims = ud.inkMats;
        if (ims) {
          for (let j = 0; j < ims.length; j++) {
            ims[j].uniforms.uHitFlash.value = m.hitFlash;
          }
        }
      }
      } // end if (!inActivity)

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
          const head=1-st.life*st.life;
          const width=st.span*Math.min(1,st.life*3);
          st.mesh.position.lerpVectors(st.from,st.to,width*.5+(1-width)*head);
          st.mesh.scale.set(st.life,st.life,st.len*width);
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

      // 锁定妖兽朱金旋转瞄准环更新
      const lockedObj = inActivity ? null : findLockedMobObj();
      if (lockedObj) {
        ensureLockReticle();
        if (lockReticleGroup) {
          lockReticleGroup.visible = true;
          const rx = lockedObj === 'boss' ? (bossMesh ? bossMesh.position.x : 0) : lockedObj.x;
          const rz = lockedObj === 'boss' ? (bossMesh ? bossMesh.position.z : -3.1) : lockedObj.z;
          const baseSc = lockedObj === 'boss' ? 1.85 : (lockedObj.elite ? 1.18 : 0.92);
          const pulse = 1.0 + Math.sin(clockTime * 5.2) * 0.065;
          lockReticleGroup.position.set(rx, STAGE_GROUND_Y + 0.055, rz);
          lockReticleGroup.scale.setScalar(baseSc * pulse);
          if (lockReticleOuter) lockReticleOuter.rotation.z = clockTime * 1.1;
          if (lockReticleInner) lockReticleInner.rotation.z = -clockTime * 1.8;
          if (lockReticleTicks) lockReticleTicks.rotation.y = clockTime * 1.45;
        }
      } else if (lockReticleGroup) {
        lockReticleGroup.visible = false;
      }

      // 移动端高台物理地面掉落、冲天稀有光柱与首领宝箱更新 + 6大剑道流派 3D 特效更新
      _stageLootTimeUniform.value = clockTime;
      updateStageDropsAndChests(dtNorm / 60);
      updateStageSchoolVfx(dtNorm / 60);
      swordArts?.update(dt,royalActors);
      if(swordArts){
        camera.translateX(swordArts.kick.x*.08);
        camera.translateY(swordArts.kick.y*.08);
      }

      if (root.InkWeather) root.InkWeather.render(renderer,scene,camera,clockTime,{x:0,y:STAGE_GROUND_Y,z:0});
      else renderer.render(scene, camera);
    }

    return {
      init,
      resize,
      isReady: () => ready,
      setPaused,
      setActivityMode,
      getActivityMode: () => activityMode,
      getHeroSkin: () => swordsmanGroup?.userData.skinId,
      pulseActivityAction,
      syncHeroVisual,
      syncHordeConfig,
      syncConfig: syncHordeConfig,
      getActiveSpecialNotice,
      pickMobAtClientPoint,
      setLockedMob,
      getLockedMobInfo,
      clearLockedMob,
      castElementalSpellAtLocked,
      cleaveHorde,
      triggerSlash: cleaveHorde,
      clearHordeWithWanJian,
      spawnWanJian: clearHordeWithWanJian,
      triggerUlt: clearHordeWithWanJian,
      castUlt: clearHordeWithWanJian,
      spawnSpiritBurst,
      triggerEmbryoAssist,
      triggerDragonPierce,
      tickSwordWheel,
      triggerPartyCoop,
      triggerSpiritUltimate,
      triggerSpiritSkill: triggerSpiritUltimate,
      castSpiritSkill: triggerSpiritUltimate,
      setHideJunkDrops,
      spawnGroundDrop,
      spawnBossChest,
      openNearestBossChest,
      // 供仪式引擎与网页端大世界复用的三渲二水墨建模与角色动作工具
      build3DSword,
      build3DSwordsman,
      disposeSwordsman: disposeGroupResources,
      build3DPeerSwordsman,
      animate3DSwordsman,
      build3DInkDemon,
      normalizeSumiSpecies,
      paintSumiMobCanvas,
      getPaintedInkMobCanvas,
      getPaintedInkMobTex,
      getPaintedInkAuraCanvas,
      createBeveledBladeGeo,
      createSlashRibbonGeo,
      makeInkMat,
      makeBladeMat,
      makeOutlineMat,
      makeOutlinedMesh,
      assets: {
        build3DSword,
        build3DSwordsman,
        build3DPeerSwordsman,
        animate3DSwordsman,
        build3DInkDemon,
        paintSumiMobCanvas,
        getPaintedInkMobCanvas,
        getPaintedInkMobTex,
      },
      shaders: {
        INK_NPR_VERT,
        SKY_VERT,
        SLASH_FRAG,
        ARRAY_FRAG,
        CLIFF_SPLASH_FRAG,
        SILK_TRAIL_FRAG,
        PAINTED_MOB_VERT,
        PAINTED_MOB_FRAG,
      },
    };
  })();

  root.WebGLInkStage = WebGLInkStage;
})(window);
