/* CC0 head asset adapter. Sources and terms are in assets/hero-heads. */
(function (root) {
  'use strict';

  const asset = root.SwordIdleHeadData;
  const fitted = {qing:root.SwordIdleQingHeadData,'lotus-fit':root.SwordIdleLotusHeadData};
  const T = root.THREE;
  const geometryCache = new Map();
  const materialCache = new Map();
  const textureCache = new Map();
  const scalpCache = new Map();
  const vertex = `
    varying vec2 atlas;
    varying vec3 normalView;
    varying vec3 normalWorld;
    varying vec3 viewDirection;
    varying vec3 headPoint;
    void main() {
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      atlas = uv;
      normalView = normalMatrix * normal;
      normalWorld = mat3(modelMatrix) * normal;
      viewDirection = -view.xyz;
      headPoint = position;
      gl_Position = projectionMatrix * view;
    }`;
  const fragment = `
    uniform sampler2D colorMap;
    uniform vec3 tint, hairPigment;
    uniform float specularity, cutout, coverage, skin, eye, tintHair, brimShade;
    varying vec2 atlas;
    varying vec3 normalView;
    varying vec3 normalWorld;
    varying vec3 viewDirection;
    varying vec3 headPoint;
    void main() {
      vec4 texel = texture2D(colorMap, atlas);
      if (texel.a < cutout) discard;
      vec3 N = normalize(normalView);
      vec3 n = normalize(normalWorld);
      vec3 V = normalize(viewDirection);
      float key = dot(n, normalize(vec3(.55, .85, .62)));
      float diffuse = .74 + .28 * smoothstep(-.43, .92, key);
      float bounce = .11 * max(0.0, dot(n, normalize(vec3(-.84, .19, .46))));
      vec3 H = normalize(V + normalize(vec3(.38, .56, .74)));
      float light = pow(max(0.0, dot(N, H)), mix(25.0, 49.0, specularity));
      float tone = dot(texel.rgb,vec3(.299,.587,.114));
      vec3 pigment = mix(texel.rgb, vec3(tone), skin*.23 + eye*.30);
      pigment = mix(pigment, sqrt(max(vec3(0.0),pigment)), skin*.16);
      float temple = smoothstep(.073,.105,abs(headPoint.x))*smoothstep(.026,.14,headPoint.y);
      float crown = max(smoothstep(.222,.252,headPoint.y),smoothstep(.043,.086,-headPoint.z));
      float hairMask = max(temple,crown)*(1.0-smoothstep(.21,.40,tone));
      pigment = mix(pigment,hairPigment*(.85+.26*smoothstep(.022,.26,tone)),tintHair*hairMask);
      vec3 color = pigment * tint * (diffuse + bounce) + vec3(.97, .95, 1.0) * light * specularity;
      color = mix(color, color + vec3(.035,.020,.029)*(1.0-smoothstep(.0,.9,key)), skin);
      // 檐下的柔影随头部走，颌下留一点暖反光。
      float shade = smoothstep(-.038,.144,headPoint.y + .18*headPoint.x + .15*headPoint.z);
      color *= mix(vec3(1.0), vec3(.31,.35,.42), brimShade*(.29+.71*shade));
      gl_FragColor = vec4(color, coverage < 1.0 ? coverage * texel.a : 1.0);
    }`;

  function unpack(text, TypedArray) {
    return new TypedArray(Uint8Array.from(root.atob(text), c => c.charCodeAt(0)).buffer);
  }

  function pieceGeometry(id, part) {
    const key = id + '/' + part;
    if (!geometryCache.has(key)) {
      const data = fitted[id]?.mesh || asset.meshes[id][part];
      const topo = fitted[id]?.topology || asset.topology[part];
      const geo = new T.BufferGeometry();
      geo.setIndex(new T.BufferAttribute(unpack(topo.i, Uint16Array), 1));
      geo.setAttribute('position', new T.BufferAttribute(
        Float32Array.from(unpack(data.p, Int16Array), v => v * .00002), 3));
      geo.setAttribute('normal',new T.BufferAttribute(unpack(data.n, Int8Array),3,true));
      geo.setAttribute('uv',new T.BufferAttribute(unpack(topo.uv, Uint16Array),2,true));
      geo.computeBoundingSphere();
      geo.userData._sharedGeo = true;
      geometryCache.set(key,geo);
    }
    return geometryCache.get(key);
  }

  function texture(name) {
    if (!textureCache.has(name)) {
      const map = root.document
        ? new T.TextureLoader().load(fitted[name]?.texture || asset.textures[name], () => {
            root.dispatchEvent(new Event('hero-head-texture-ready'));
          })
        : new T.Texture();
      map.anisotropy = 4;
      textureCache.set(name,map);
    }
    return textureCache.get(name);
  }

  function pieceMaterial(id, part, silver = false) {
    const key = id + '/' + part + '/' + silver;
    if (!materialCache.has(key)) {
      const map = part === 'head' ? fitted[id] ? id : id === 'lotus' ? 'female' : 'male' : part;
      const tint = id === 'lotus-fit' ? [1.025,1.013,1.025]
        : part === 'head' && id === 'mist' ? [1.007, 1.041, 1.103]
        : part === 'brows' && id === 'mist' ? [1.45, 1.50, 1.59] : part === 'head' ? [1.018,1.022,1.039] : [1,1,1];
      const hair = part === 'brows' || part === 'lashes';
      const cutout = part === 'head' ? 0 : part === 'eyes' ? .65 : .035;
      const hairPigment = silver ? [.69,.741,.763] : id === 'lotus-fit' ? [.178,.157,.198] : [.155,.163,.181];
      const mat = new T.ShaderMaterial({
        uniforms: {
          colorMap: {value:texture(map)}, tint: {value:new T.Vector3(...tint)},
          brimShade: {value:0},
          specularity: {value:id === 'lotus-fit' ? .026
            : part === 'eyes' ? id === 'lotus' ? .10 : .17 : part === 'head' ? .038 : 0},
          cutout: {value:cutout},
          skin: {value:part === 'head' ? 1 : 0},
          eye: {value:part === 'eyes' ? 1 : 0},
          coverage: {value:part === 'brows' ? id === 'lotus' ? .59 : .79
            : part === 'lashes' ? id === 'lotus' ? .38 : .49 : 1},
          hairPigment: {value:new T.Vector3(...hairPigment)},
          tintHair: {value:fitted[id] ? 1 : 0},
        },
        side: hair ? T.DoubleSide : T.FrontSide,
        transparent: hair,
        depthWrite: !hair,
        vertexShader:vertex,
        fragmentShader:fragment,
      });
      mat.userData._sharedMat = true;
      materialCache.set(key,mat);
    }
    return materialCache.get(key);
  }

  function resolve(id) {
    const key = id === 'lotus' ? 'lotus-fit' : 'qing';
    if (fitted[key]) return key;
    return asset.meshes[id] ? id : 'bamboo';
  }

  function create(id) {
    const resolved = resolve(id);
    const mesh = new T.Mesh(pieceGeometry(resolved,'head'), pieceMaterial(resolved,'head',resolved === 'qing' && id === 'mist'));
    mesh.name = 'ink-portrait';
    mesh.userData.asset = resolved === 'lotus-fit' ? 'Mint East Asian Woman Head'
      : resolved === 'qing' ? 'Mint East Asian Man Head' : 'MakeHuman hm08';
    // The Mint mesh already includes the eye shapes and painted brows.
    for (const part of fitted[resolved] ? [] : ['eyes','brows','lashes']) {
      const child = new T.Mesh(pieceGeometry(resolved,part),pieceMaterial(resolved,part));
      child.name = 'swordsman-' + part;
      mesh.add(child);
    }
    return mesh;
  }

  function scalp(id, angle, polar, clearance=0) {
    const {cols,rows,polar:maxPolar,origin,sizes} = asset.scalp;
    const resolved = resolve(id);
    if (!scalpCache.has(resolved)) {
      scalpCache.set(resolved, unpack(fitted[resolved]?.scalp || sizes[resolved], Uint16Array));
    }
    const distances = scalpCache.get(resolved);
    const azimuth = ((angle/(2*Math.PI))%1 + 1)%1 * cols;
    const height = T.MathUtils.clamp(polar / maxPolar, 0, 1) * rows;
    const x = Math.floor(azimuth), next = (x+1)%cols;
    const y = Math.min(rows-1,Math.floor(height));
    const interpolate = row => T.MathUtils.lerp(distances[row*cols+x], distances[row*cols+next], azimuth-x);
    const radius = T.MathUtils.lerp(interpolate(y), interpolate(y+1), height-y)*.00002 + clearance;
    const ring = Math.sin(polar)*radius;
    return [origin[0]+Math.sin(angle)*ring, origin[1]+Math.cos(polar)*radius,origin[2]+Math.cos(angle)*ring];
  }

  root.HeroHeads = { create, scalp };
})(window);
