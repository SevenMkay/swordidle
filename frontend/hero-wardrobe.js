/* 形制仅挂在原有骨骼下。布片用同一套水墨着色器和风场，不另设动作时钟。 */
(function (root) {
  'use strict';
  const skins = [
    { id:'bamboo', name:'青篁客', note:'青竹垂纱 · 素衣墨摆', swatch:'#39645b', costGold:0, costLingfu:0 },
    { id:'mist', name:'鹤归云', note:'霜发玉笠 · 流云长袖', swatch:'#74b5c9', costGold:28000, costLingfu:0,
      robe:['#fcffff','#c7e8ee','#739aaa'], trim:['#40819a','#214e68','#142a42'],
      silk:['#ecffff','#92dcdf','#4387a0'], hair:['#ffffff','#c6d3e1','#637994'], metal:['#ffffff','#aedee6','#47909b'] },
    { id:'lotus', name:'月下芙蕖', note:'藕荷纱笠 · 花瓣长裙', swatch:'#b57399', costGold:58000, costLingfu:0,
      robe:['#fff2f3','#eebcd0','#9c6484'], trim:['#854f79','#552f56','#281c39'],
      silk:['#ffece8','#ec98ad','#ae4e74'], metal:['#fff4cf','#e8b078','#7c4555'] },
    { id:'sun', name:'曜金君', note:'金沿轻笠 · 重叠云肩', swatch:'#cc8c29', costGold:0, costLingfu:1500,
      robe:['#ffdf82','#d28a25','#814420'], trim:['#424050','#24232f','#100f1b'],
      silk:['#fff0ac','#edb142','#965420'], metal:['#fff7c3','#f5c252','#ab641d'] },
    { id:'ember', name:'丹枫影', note:'朱衣高束 · 燕尾短氅', swatch:'#b23831', costGold:0, costLingfu:2800,
      robe:['#f8523b','#b11e29','#621523'], trim:['#452936','#2a1c29','#130f1d'],
      silk:['#ff9e63','#ec4129','#9b1422'], metal:['#ffe8aa','#de9355','#913522'] }
  ];
  const resolve = id => skins.find(s => s.id === id) || skins[0];
  let ownedSet = new Set(['bamboo']);
  let current = skins[0];   // 实际已穿戴（始终默认第一套青篁客，且必须是已拥有）
  let focused = skins[0];   // 面板中当前选中的款式（可查看未解锁款式并购置）
  let apiCfg = { doAction: null, toast: () => {} };

  function fmtCost(s) {
    if (s.costLingfu > 0) return `${s.costLingfu.toLocaleString()} 灵符`;
    if (s.costGold > 0) return s.costGold >= 10000 ? `${(s.costGold / 10000).toFixed(1).replace(/\.0$/, '')}万 灵金` : `${s.costGold.toLocaleString()} 灵金`;
    return '默认自带';
  }

  function refreshAllElements() {
    if (!root.document) return;
    root.document.querySelectorAll('hero-wardrobe').forEach((el) => {
      if (typeof el.update === 'function') el.update();
    });
  }

  function applyEquipped(id) {
    const next = ownedSet.has(id) ? resolve(id) : skins[0];
    const changed = current.id !== next.id;
    current = next;
    if (changed) root.dispatchEvent(new Event('hero-skin-change'));
  }

  function select(id) {
    if (!ownedSet.has(id)) {
      focused = resolve(id);
      refreshAllElements();
      return false;
    }
    focused = resolve(id);
    applyEquipped(id);
    refreshAllElements();
    return true;
  }

  function configure(cfg) {
    apiCfg = { ...apiCfg, ...(cfg || {}) };
  }

  function syncFromWorld(world) {
    const wd = world?.xx?.wardrobe;
    if (!wd) return;
    const owned = Array.isArray(wd.owned) && wd.owned.length ? wd.owned : ['bamboo'];
    ownedSet = new Set(['bamboo', ...owned]);
    if (Array.isArray(wd.catalog)) {
      wd.catalog.forEach((c) => {
        const sk = skins.find((s) => s.id === c.id);
        if (sk) {
          sk.costGold = Number(c.cost_gold || 0);
          sk.costLingfu = Number(c.cost_lingfu || 0);
        }
      });
    }
    const eq = String(wd.equipped || 'bamboo');
    applyEquipped(eq);
    if (!focused || !skins.some((s) => s.id === focused.id)) focused = current;
    refreshAllElements();
  }

  if (root.customElements) {
    customElements.define('hero-wardrobe', class extends HTMLElement {
      connectedCallback() {
        this.innerHTML =
          '<div><strong>剑修衣橱</strong><small class="hw-head-meta">默认青篁客 · 华服购置解锁</small></div>' +
          '<div role="group" aria-label="剑修衣橱">' +
          skins.map(s => '<button type="button" data-skin="'+s.id+'" style="--dye:'+s.swatch+'"><span>'+s.name+'</span><em class="hw-lock-tag"></em></button>').join('') +
          '</div>' +
          '<div class="hw-foot"><small class="hw-note" aria-live="polite"></small><button type="button" class="btn-ink is-primary btn-xs hw-act-btn" data-hw-act="1" hidden></button></div>';
        this.onclick = async (e) => {
          const actBtn = e.target.closest('[data-hw-act]');
          if (actBtn) {
            const sid = focused.id;
            const isOwned = ownedSet.has(sid);
            if (!apiCfg.doAction) return;
            actBtn.disabled = true;
            try {
              const res = await apiCfg.doAction(isOwned ? 'xx_wardrobe_equip' : 'xx_wardrobe_buy', { skin_id: sid });
              if (res?.world) syncFromWorld(res.world);
            } finally {
              actBtn.disabled = false;
            }
            return;
          }
          const btn = e.target.closest('button[data-skin]');
          if (!btn) return;
          const sid = btn.dataset.skin;
          focused = resolve(sid);
          if (ownedSet.has(sid)) {
            applyEquipped(sid);
            this.update();
            if (apiCfg.doAction) {
              const res = await apiCfg.doAction('xx_wardrobe_equip', { skin_id: sid });
              if (res?.world) syncFromWorld(res.world);
            }
          } else {
            this.update();
          }
        };
        this.update();
      }
      update() {
        this.querySelectorAll('button[data-skin]').forEach((b) => {
          const sid = b.dataset.skin;
          const isOwned = ownedSet.has(sid);
          const isEq = sid === current.id;
          const isFoc = sid === focused.id;
          b.setAttribute('aria-pressed', isEq ? 'true' : 'false');
          b.classList.toggle('is-locked', !isOwned);
          b.classList.toggle('is-focused', isFoc && !isEq);
          const tag = b.querySelector('.hw-lock-tag');
          if (tag) tag.textContent = isEq ? '穿戴中' : (isOwned ? '已拥有' : '未解锁');
        });
        const headMeta = this.querySelector('.hw-head-meta');
        if (headMeta) headMeta.textContent = `已藏 ${ownedSet.size}/${skins.length} 套`;
        const noteEl = this.querySelector('.hw-note');
        const actBtn = this.querySelector('.hw-act-btn');
        const isOwned = ownedSet.has(focused.id);
        const isEq = focused.id === current.id;
        if (noteEl) {
          noteEl.textContent = `${focused.name} · ${focused.note}${!isOwned ? `（${fmtCost(focused)}）` : ''}`;
        }
        if (actBtn) {
          if (isEq) {
            actBtn.hidden = true;
          } else if (isOwned) {
            actBtn.hidden = false;
            actBtn.textContent = '换上此衣';
          } else {
            actBtn.hidden = false;
            actBtn.textContent = `购置 · ${fmtCost(focused)}`;
          }
        }
      }
    });
  }

  const ink = ['#343343','#1c1b2a','#0f0c18'];
  const pigment = ([lit,mid,shadow]) => ({lit,mid,shadow,rim:lit});
  // 以头部枢轴为原点，毫米为单位。面形与妆面共用一个坐标系。
  const portraits = {
    bamboo:{jaw:1, brow:5, eye:10, tilt:6, iris:'#54736a', smile:1},
    mist:  {jaw:.91, brow:2, eye:11, tilt:4, iris:'#497e97', smile:2},
    lotus: {jaw:.85, brow:0, eye:15, tilt:5, iris:'#a05971', smile:3},
    sun:   {jaw:1.11, brow:7, eye:9, tilt:5, iris:'#ac7023', smile:0},
    ember: {jaw:.95, brow:6, eye:11, tilt:9, iris:'#ac4935', smile:3}
  };
  const faceCache = new Map();
  function paintFace(id, style) {
    if (!root.document) return null;
    const c = document.createElement('canvas');
    c.width=640; c.height=760;
    const ctx=c.getContext('2d'), female=id==='lotus', pale=id==='mist';
    ctx.setTransform(2,0,0,-2,320,760);
    const fill=(color,path)=>{ctx.fillStyle=color;ctx.fill(new Path2D(path));};
    function wash(x,y,w,h,color) {
      ctx.save();ctx.translate(x,y);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    ctx.fillStyle=pale?'#e4cec4':'#e5c2ad';ctx.fillRect(-160,0,320,380);
    wash(0,189,146,206,pale?'#fff9f7':'#fff7e9');
    wash(0,157,115,124,'#fff8eeb8');
    wash(0,262,150,41,'#8f5d5336');
    const pen = pale?'#514859':female?'#3e2034':'#281e29';
    for (const sign of [-1,1]) {
      ctx.save();ctx.scale(sign,1);
      wash(73,161,48,28,female?'#ed778467':'#d87b6232');
      wash(58,207,58,25,female?'#af4b694f':'#85464634');
      wash(16,169,11,37,'#b0715341');
      wash(100,139,28,72,'#a26d5a28');
      const h=style.eye, k=style.tilt;
      // 眼尾、上睑与虹膜分别落笔，瞳孔只在眼裂内显色。
      ctx.save();ctx.translate(4,188);ctx.scale(female ? .96 : .91,id==='sun' ? .83 : id==='ember' ? .89 : 1);
      const opening=new Path2D(`M21 -2 Q46 ${h+9} 89 ${k} Q56 ${-h-8} 21 -2Z`);
      ctx.save();ctx.clip(opening);
      ctx.fillStyle='#fffaf5';ctx.fillRect(18,-28,80,56);
      const iris=ctx.createLinearGradient(0,11,0,-11);
      iris.addColorStop(0,'#151321');iris.addColorStop(.58,style.iris);iris.addColorStop(1,'#f8cf9b');
      const disc=(x,y,r,color)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
      disc(52,2,h+3,pen);disc(52,2,h+1,iris);disc(52,3,h*.61,'#181522');
      disc(47,6,3.05,'#fffef8');disc(58,-4,1.4,'#fff4dc');
      ctx.restore();
      fill(pen,`M18 -4 Q45 ${h+10} 88 ${k-1} L${female?102:98} ${k+9} Q86 ${k+5} 74 ${k+6} Q39 ${h+9} 18 -4`);
      fill('#764442',`M47 ${-h*.53} Q68 ${-h*.42} 88 ${k} Q74 ${-h*.72} 47 ${-h*.53}`);
      fill('#9b625591',`M24 6 Q46 ${h+16} 80 ${k+10} Q46 ${h+12} 24 6`);
      if(female)fill(pen,'M81 9 Q91 13 94 19 L89 10 Z M86 10 L103 15 L86 7Z');
      ctx.restore();
      ctx.save();ctx.translate(0,219-style.brow);
      const arch=female?11:style.brow+5;
      const tail=id==='ember'?19:id==='sun'?12:pale?6:4;
      fill(pale?'#706678':pen,`M14 1 C30 -1 49 ${arch-4} 67 ${arch} Q87 ${arch+2} 104 ${tail} Q84 ${arch+9} 65 ${arch+(female?4:8)} C43 ${arch+5} 27 5 14 1Z`);
      ctx.restore();
      fill('#9d5a4fba','M4 147 Q10 149 14 146 Q10 147 6 145 Z');
      ctx.restore();
    }
    wash(0,170,5,31,'#fffdf3cf');wash(0,152,9,5,'#fffef6de');
    fill('#ae685d88','M-7 145 Q0 143 7 145 Q1 139 -7 145');
    const lip=female?'#b54255':'#91483d', smile=style.smile;
    wash(0,117,33,11,female?'#eb647590':'#d27f6466');
    fill(lip,`M-29 ${118+smile} Q-15 118 -6 120 L0 119 L6 120 Q17 118 29 ${118+smile} Q1 113 -29 ${118+smile}`);
    fill(female?'#dc6576':'#c27964','M-17 116 Q0 112 17 116 Q2 105 -17 116');
    fill('#fff8ead9','M-8 113 Q0 115 6 113 Q0 111 -8 113');
    if(female)fill('#b33951','M0 257 Q8 246 0 237 Q-8 246 0 257 M-4 240 L-12 248 Q-12 241 -4 240 M4 240 L12 248 Q12 241 4 240');
    if(id==='ember')fill('#a7382f','M-78 164 L-86 178 L-80 174 L-78 183 L-75 172Z');
    const tex=new root.THREE.CanvasTexture(c);
    tex.anisotropy=4;
    return tex;
  }

  function buildFace(id) {
    const T=root.THREE, style=portraits[id];
    if(!faceCache.has(id)) {
      const positions=[],uv=[],indices=[],shade=[];
      const rows = [ // 高度、颊宽、面部前缘、后脑、下颌收束权重
        [60,1,95,94,1],[63,19,109,62,1],[71,37,116,20,1],[87,60,120,-38,1],
        [107,79,125,-76,.92],[127,96,129,-102,.74],[146,108,132,-119,.45],
        [164,116,135,-133,.26],[190,121,133,-144,.1],[218,125,138,-150,0],
        [246,128,138,-148,0],[274,125,128,-140,0],[300,114,110,-117,0],
        [332,87,76,-94,0],[351,49,40,-64,0],[359,0,-12,-12,0]
      ];
      const n=72;
      const gauss=(x,w)=>Math.exp(-x*x/(w*w));
      for(let i=0;i<=(rows.length-1)*4;i++){
        const r=Math.min(rows.length-2,Math.floor(i/4)),t=i/4-r;
        const [y,width,front,back,jaw]=rows[r].map((v,k)=>v+(rows[r+1][k]-v)*t);
        for(let j=0;j<=n;j++){
          const theta=(j/n-.5)*Math.PI*2,cos=Math.cos(theta);
          const x=width*(1+jaw*(style.jaw-1))*Math.sin(theta);
          let z=(front+back)/2+(front-back)/2*(cos>0?Math.pow(cos,.72):cos);
          if(cos>0){
            const nose=gauss(x,12)*(gauss(y-172,37)*18+gauss(y-152,10)*13);
            z+=nose*(id==='lotus' ? .76 : 1)+gauss(x,23)*gauss(y-118,9)*4-4*gauss(Math.abs(x)-54,32)*gauss(y-192,14);
          }
          positions.push(x/1000,y/1000,z/1000);
          uv.push(cos>0 ? .5+x/320:(j<n/2?0:1),y/380);
          shade.push(.79+.21*Math.max(0,cos)-.055*Math.sin(theta)-.05*gauss(y-65,15));
          const k=i*(n+1)+j;
          if(i&&j)indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('shade',new T.Float32BufferAttribute(shade,1));
      geo.setIndex(indices);geo.computeVertexNormals();geo.userData._sharedGeo=true;
      const mat=new T.ShaderMaterial({
        uniforms:{portrait:{value:paintFace(id,style)}},
        vertexShader:`attribute float shade; varying float tone; varying vec2 st;
          void main(){st=uv; tone=shade+.045*dot(normal,normalize(vec3(-.4,.7,.6)));
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform sampler2D portrait; varying float tone; varying vec2 st;
          void main(){gl_FragColor=vec4(texture2D(portrait,st).rgb*tone,1.);}`
      });
      mat.userData._sharedMat=true;
      faceCache.set(id,{geo,mat});
    }
    const {geo,mat}=faceCache.get(id);
    const mesh=new T.Mesh(geo,mat);
    mesh.name='ink-portrait';
    return mesh;
  }

  const costumeShapes = {
    bamboo: { brim: .49, crown: .17, train: 1.05, skirt: .86, spread: .082, hair: .88, hat: ['#9b8e65','#685c3e','#353126'] },
    mist:   { brim: .455, crown: .185, train: 1.40, skirt: .96, spread: .057, hair: 1.06, hat: ['#f6fff8','#a9cfcd','#527783'] },
    lotus:  { brim: .415, crown: .165, train: 1.16, skirt: 1.03, spread: .139, hair: .99, hat: ['#ffe5e9','#cd8da8','#7d4c6e'] },
    sun:    { brim: .46, crown: .20, train: 1.10, skirt: .88, spread: .071, hair: .82, hat: ['#e1bd73','#a97732','#54402a'] },
    ember:  { brim: .43, crown: .155, train: .88, skirt: .69, spread: .049, hair: 1.04, hat: ['#a95049','#662e3a','#321d28'] }
  };

  // 放样织物曲面，每片布料都使用同一套随动作变化的风场。
  function fabricMesh(parent, name, sample, rows, columns, colors, makeInkMat, opts = {}) {
    const T = root.THREE;
    const positions = [], uv = [], indices = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        positions.push(...sample(i / rows, j / columns));
        uv.push(j / columns, 1 - i / rows);
        const k = i * (columns + 1) + j;
        if (i && j) indices.push(k - columns - 2, k - 1, k, k - columns - 2, k, k - columns - 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const material = makeInkMat({
      ...pigment(colors), rimStrength: .19, doubleSide: true, cunfa: .20,
      hemColor: opts.hem || colors[2], hemBlend: opts.wash ?? .60, opacity: opts.opacity ?? 1
    });
    const edge = opts.edge || colors[0];
    material.uniforms.uFabricEdge = { value: new T.Color(edge) };
    material.uniforms.uFabricLine = { value: opts.line ?? 0 };
    material.fragmentShader = material.fragmentShader
      .replace('uniform vec3 uHemColor;', 'uniform vec3 uHemColor; uniform vec3 uFabricEdge; uniform float uFabricLine;')
      .replace('vec3 N = normalize(vNormalW);', 'vec3 N = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);')
      .replace('float qiRim =', `
        float distanceToHem = min(min(vUv.x, 1.0 - vUv.x), vUv.y);
        float thread = smoothstep(.007, .014, distanceToHem) * (1.0 - smoothstep(.023, .043, distanceToHem));
        col = mix(col, uFabricEdge, thread * uFabricLine);
        float qiRim =`);
    if (opts.flex) {
      material.uniforms.uFabricTime = { value: 0 };
      material.uniforms.uFabricFlow = { value: new T.Vector2() };
      material.uniforms.uFabricFlex = { value: opts.flex };
      material.uniforms.uFabricPhase = { value: opts.phase || 0 };
      material.vertexShader = material.vertexShader
        .replace('uniform float uWindAmp;', `uniform float uWindAmp;
          uniform float uFabricTime, uFabricFlex, uFabricPhase;
          uniform vec2 uFabricFlow;`)
        .replace('vec4 worldPos =', `
          float tail = clamp(1.0 - uv.y, 0.0, 1.0);
          float wave = uFabricTime * 3.0 - tail * 7.2 + uFabricPhase;
          float fine = sin(wave * 1.42 + uv.x * 3.8);
          vec3 offset = vec3(
            sin(wave) * (.56 + abs(uFabricFlow.y) * .2) + uFabricFlow.y * .63,
            sin(wave + .9) * .24 + abs(uFabricFlow.x) * .22,
            cos(wave - uv.x * 1.7) * .48 + fine * .13 - uFabricFlow.x * .93
          );
          pos += offset * (tail * tail * uFabricFlex);
          vec4 worldPos =`);
    }
    if (material.transparent) material.depthWrite = false;
    const mesh = new T.Mesh(geo, material);
    mesh.name = name;
    parent.add(mesh);
    return material.uniforms;
  }

  function animateFabric(layers, time, mode, motion, strike) {
    const pace = mode === 'dash' ? 1.38 : mode === 'yujian_ride' ? 1.02 :
      mode === 'walk' ? .62 : mode === 'cast' ? .34 : .13;
    const sweep = mode === 'slash2' ? -strike : strike;
    for (const uniforms of layers) {
      uniforms.uFabricTime.value = time;
      uniforms.uFabricFlow.value.set(pace + Math.min(1.5, motion) * .30, sweep);
    }
  }

  function dress(rig, skin, G, makeInkMat) {
    const T = root.THREE, u = rig.userData;
    const {headGroup: head, torsoGroup: body, cloakGroup: cloak, coatSkirtGroup: skirt} = u;
    const {id, hair = ink} = skin;
    const shape = costumeShapes[id];
    const bamboo = id === 'bamboo', mist = id === 'mist', lotus = id === 'lotus';
    const gold = id === 'sun', red = id === 'ember';
    const robe = skin.robe || ['#f6f5e1','#d3d9c8','#657f75'];
    const trim = skin.trim || ['#647f71','#3b5c51','#283d38'];
    const silk = skin.silk || ['#dce9dc','#aec5b5','#507d6e'];
    const metal = skin.metal || ['#f7d69a','#b48e47','#594227'];
    u.skinId = id;
    u.costumeLayers = [];

    // 只替换骨骼下的可见网格。绑带、武器和活动道具继续使用原来的挂点。
    const hidden = new Set([
      ...G.hairLockGeos, G.legHemFlapL, G.legHemFlapR,
      G.skirtSideL, G.skirtSideR, G.skirtBackL, G.skirtBackR, G.skirtTrimL, G.skirtTrimR, G.skirtFront,
      G.cloakMainGeo, G.cloakLiningGeo, G.craneWingLGeo, G.craneWingRGeo,
      G.mantleRimGeo, G.mantleLowerGeo, G.mantleUpperGeo,
      G.wideSleeveDrapeL, G.wideSleeveDrapeR, G.bellSleeveGeo, G.piboArchGeo, G.piboTailLGeo, G.piboTailRGeo,
      G.ribbonLGeo, G.ribbonRGeo,
    ]);
    const dyes = new Map();
    function dye(colors, ...geometries) {
      for (const geo of geometries) dyes.set(geo, colors);
    }
    dye(robe, G.hipTunicGeo, G.torsoGeo, G.upperArmGeo);
    dye(trim, G.standCollarGeo, G.beltGeo, G.lapelGeo, G.forearmGeo, G.sheathBodyGeo);
    dye(metal, G.bracerTrimGeo, G.beltClaspGeo, G.goldPipingGeo, G.claspJadeGeo, G.jadeDiscGeo);
    dye(hair, G.hairCapGeo);
    const retiredMeshes = [];
    rig.traverse(mesh => {
      if (hidden.has(mesh.geometry)) {
        retiredMeshes.push(mesh);
        return;
      }
      if (bamboo) return;
      const colors = dyes.get(mesh.geometry), uniforms = mesh.material?.uniforms;
      if (!colors || !uniforms?.uLitColor) return;
      uniforms.uLitColor.value.set(colors[0]);
      uniforms.uMidColor.value.set(colors[1]);
      uniforms.uShadowColor.value.set(colors[2]);
      uniforms.uHemColor.value.set(trim[1]);
      uniforms.uRimColor.value.set(metal[0]);
    });
    for (const mesh of retiredMeshes) {
      mesh.parent.remove(mesh);
      mesh.material.dispose();
    }
    if (mist || lotus) u.sheathGroup.visible = false;

    function fabric(parent, name, sample, rows, columns, colors, opts) {
      const uniforms = fabricMesh(parent, name, sample, rows, columns, colors, makeInkMat, opts);
      if (opts?.flex) u.costumeLayers.push(uniforms);
    }
    // 布面沿三维样条展开，宽度与折褶逐步收尖。
    function ribbon(parent, name, anchors, width, colors, opts) {
      const path = new T.CatmullRomCurve3(anchors.map(([x,y,z]) => new T.Vector3(x,y,z)));
      fabric(parent, name, (t, v) => {
        const p = path.getPoint(t);
        const across = v * 2 - 1;
        const spread = width(t);
        const pleat = spread * (.15 * (1 - across * across) + .095 * Math.cos(across * 9 + t * 5));
        return [p.x + across * spread, p.y + spread * across * across * .19,
          p.z + pleat * (opts.back ? -1 : 1)];
      }, 23, 9, colors, opts);
    }
    const leaf = (base, broad, tip = .004) => t =>
      base * (1 - t) + tip * t + broad * Math.sin(Math.PI * t) ** 1.16;

    // 前檐略低，留出正面的开口。短纱仅沿两侧与后檐悬垂。
    const hat = new T.Group();
    hat.name = 'swordsman-veiled-hat';
    hat.position.y = .344;
    head.add(hat);
    const radius = shape.brim, height = shape.crown;
    const brimY = a => -.021 + .016 * Math.sin(2*a + .31) - .044 * Math.cos(a);
    function crownSurface(r, v) {
      const a = v * Math.PI * 2;
      const wr = radius * r * (1 + .018 * Math.cos(a * 5 + .4));
      return [Math.sin(a) * wr, height * Math.max(0, 1 - r*r) ** (mist ? 1.05 : lotus ? 1.8 : 1.48) + brimY(a)*r*r +
        .0024 * r * Math.cos(a * 21), Math.cos(a) * wr * .89];
    }
    fabric(hat, '斗笠曲面', (t,v) => crownSurface(Math.max(.004,t),v), 17, 64, shape.hat, { wash:.22 });
    fabric(hat, '收边', (t,v) => {
      const p = crownSurface(.971 + t*.031,v);
      p[1] += .0035 * Math.sin(t * Math.PI) + .001;
      return p;
    }, 4, 64, metal, {wash:.18});
    if (gold || lotus || mist) {
      fabric(hat, "帽顶纹样", (t,v) => {
        const pattern = lotus ? .08 * Math.sin(v * 8 * Math.PI) : 0;
        const p = crownSurface(.39 + pattern + t*.021, v);
        p[1] += .0028;
        return p;
      }, 3, 64, metal, {wash:.15});
    }
    const knot = new T.Mesh(new T.SphereGeometry(1, 18, 10), makeInkMat(pigment(metal)));
    knot.scale.set(.052, lotus ? .026 : .036, .047);
    knot.position.set(0,height-.004,0);
    hat.add(knot);
    fabric(hat, '透明侧纱', (t,v) => {
      const open = .82;
      const a = open + v * (2 * Math.PI - 2 * open);
      const drape = Math.sin(Math.PI * v) ** .46;
      const r = radius * (.935 + t * .045);
      const hem = (.11 + .085 * drape + .014 * Math.sin(3*a)) * t;
      return [Math.sin(a)*r, brimY(a) - hem, Math.cos(a)*r*.89];
    }, 10, 46, silk, {flex:.043, opacity:.38, wash:.35});
    for (const s of [-1,1]) {
      ribbon(hat, '笠带', [[s*.26,-.028,-.21],[s*.29,-.27,-.23],
        [s*.43,-.59,-.34],[s*.37,-.87,-.59],[s*.47,-.96,-.76]],
        leaf(.016,.016), silk, {back:true, flex:.17, phase:s*1.4, line:.62, edge:metal[0]});
    }

    // 发根贴近后脑。独立发束在末端分叉，白发、双髻和高马尾保留各自背影。
    const hairShine = mist ? ['#edfaff','#c1d8e0','#738d9f'] : ['#60596a','#3e3949','#201d2e'];
    const hairCount = red ? 5 : 7;
    for (let i = 0; i < hairCount; i++) {
      const spread = (i/(hairCount-1)-.5)*2;
      const length = shape.hair * (1-.22*Math.abs(spread)) + .045*Math.cos(i*2.8);
      const x = spread * .125;
      ribbon(head, '垂落发束', [[x,.34,-.097],[x*1.35,.16,-.235],
        [x*1.78,.31-length*.51,-.345],[x*1.83+.046*Math.sin(i*1.8),.32-length*.8,-.51],
        [x*2.48+.052*Math.cos(i),.32-length,-.68-.04*Math.sin(i)]],
        leaf(.030,.034), i%3===1 ? hairShine : hair, {back:true, flex:.103, phase:i*.76, wash:.26});
    }
    if (red) {
      ribbon(head, '束起的马尾', [[0,.36,-.055],[.005,.37,-.205],[.102,.26,-.39],
        [.218,-.08,-.55],[.315,-.52,-.74]], leaf(.06,.06), hair,
      {back:true, flex:.163, phase:.45, wash:.34, line:.32, edge:hairShine[0]});
    } else if (lotus) {
      for (const s of [-1,1]) {
        const bun = new T.Mesh(new T.SphereGeometry(1,20,14), makeInkMat(pigment(hair)));
        bun.position.set(s*.141,.283,-.111);
        bun.scale.set(.088,.09,.085);
        head.add(bun);
      }
    }
    // 下摆挂在原衣摆与披风节点，袖面跟随左右臂枢轴。褶边随同一曲面一起飘动。
    for (const s of [-1,1]) {
      const fall = shape.skirt + .026*s;
      ribbon(skirt,'外袍下摆', [[s*.13,.032,.103],[s*.178,-.235,.145],[s*.258,-.51,.132],
        [s*(lotus ? .32 : .234),-fall*.88,.073],[s*(lotus ? .377 : .293),-fall,-.008]], leaf(.088,shape.spread), robe,
      {flex:.11, phase:s, line:.77, edge:metal[0], hem:trim[1]});
      ribbon(skirt,'里襟', [[s*.048,.043,.154],[s*.083,-.22,.167],[s*.112,-.58,.19],
        [s*.13,-fall-.02,.121]], leaf(.06,.021), lotus?silk:trim,
      {flex:.074, phase:s+.65, line:.65, edge:metal[0]});
      ribbon(skirt,'后开衩', [[s*.098,.028,-.114],[s*.143,-.29,-.151],[s*.198,-.59,-.207],
        [s*.261,-fall-.06,-.278]], leaf(.092,.081), robe,
      {back:true, flex:.129, phase:s+2, line:.38, edge:metal[0], hem:trim[1]});

      const length = shape.train;
      ribbon(cloak,'披风主褶', [[s*.118,.004,-.025],[s*.185,-length*.27,-.075],
        [s*.267,-length*.59,-.192],[s*.333,-length*.86,-.363],[s*(red ? .55 : .375),-length,-.501]],
        leaf(.125,lotus ? .099 : .133,red ? .009 : .027), gold ? trim : lotus ? silk : robe,
      {back:true, flex:.22, phase:s*1.2, line:.76, edge:metal[0], hem:gold?'#181620':trim[1]});
      ribbon(cloak,'披风次褶', [[s*.108,.006,-.089],[s*.146,-length*.29,-.165],
        [s*.208,-length*.62,-.274],[s*.235,-length*.82,-.393],[s*.302,-length*.95,-.59]],
        leaf(.075,.067), gold?robe:trim, {back:true, flex:.195, phase:s*1.2+.22, line:.34, edge:metal[0]});

      const arm = s<0 ? u.leftArm : u.rightArm;
      const cuff = red ? .37 : mist ? .65 : .51;
      ribbon(arm,'广袖', [[s*.02,-.10,.012],[s*.051,-.215,.027],[s*.088,-.35,-.012],
        [s*.15,-cuff,-.14],[s*.207,-cuff-.07,-.24]], leaf(.10,red ? .026 : .046), robe,
      {flex:.096, phase:s, line:.65, edge:metal[0], hem:trim[1]});
      const tail = s<0 ? u.piboTailL : u.piboTailR;
      ribbon(tail,'轻绸披帛', [[-s*.107,.11,.024],[s*.021,-.055,-.05],[s*.145,-.33,-.13],
        [s*.229,-.68,-.436],[s*.17,-.95,-.61]], leaf(.029,mist ? .042 : .025), silk,
      {flex:.199, phase:s+3, line:.56, edge:metal[0], wash:.34});
    }
    if (lotus || mist) {
      ribbon(skirt, '垂幅', [[-.025,.059,.187],[-.021,-.19,.215],
        [.045,-.492,.234], [.079,-.77,.151], [.056,-1.03,.080]],
        leaf(.041,.054), silk, {flex:.12, phase:1.7, line:.55, edge:metal[0]});
    }
    if (red || gold) {
      u.piboGroup.visible = false;
    } else {
      fabric(u.piboArch, '披帛过肩', (t,v) => {
        const a = t * Math.PI;
        return [Math.cos(a)*.38, -.11 + .25*Math.sin(a) + v*.045, -.023 - .24*Math.sin(a)];
      }, 28, 5, silk, {flex:.018, line:.43, edge:metal[0]});
    }

    // 云肩和领口连成一圈曲面，肩峰顺着肩线抬起。
    fabric(body,'云肩', (t,v) => {
      const a=v*Math.PI*2;
      const shoulder = Math.sin(a)**2;
      const radius = .106+t*(.11+.144*shoulder);
      const scallop = Math.sin(a*5+.4) * .022;
      return [Math.sin(a)*radius, .816 - t*(.186-.09*shoulder) + scallop*t*t,
        Math.cos(a)*radius*.85];
    }, 13, 48, gold?trim:robe, {line:.86, edge:metal[0], hem:trim[1], wash:.53});
  }
  root.HeroWardrobe = {skins, resolve, select, configure, syncFromWorld, dress, buildFace, animateFabric, get current(){return current;}, get owned(){return Array.from(ownedSet);}};
})(window);
