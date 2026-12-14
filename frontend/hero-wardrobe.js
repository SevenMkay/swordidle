/* 形制仅挂在原有骨骼下。布片用同一套水墨着色器和风场，不另设动作时钟。 */
(function (root) {
  'use strict';
  const skins = [
    { id:'bamboo', name:'青篁客', note:'交领青袍 · 松束长发', swatch:'#39645b', costGold:0, costXianyu:0,
      robe:['#a3c2ae','#648d7c','#294a43'], trim:['#496c5d','#2d5146','#152e2b'],
      silk:['#f2e9d1','#c6c9af','#7e9786'], metal:['#bdb68d','#8b805d','#4a4937'] },
    { id:'mist', name:'鹤归云', note:'霜发玉笠 · 流云长袖', swatch:'#74b5c9', costGold:28000, costXianyu:0,
      robe:['#fcffff','#c7e8ee','#739aaa'], trim:['#40819a','#214e68','#142a42'],
      silk:['#ecffff','#92dcdf','#4387a0'], metal:['#ffffff','#aedee6','#47909b'] },
    { id:'lotus', name:'月下芙蕖', note:'藕荷纱笠 · 花瓣长裙', swatch:'#b57399', costGold:58000, costXianyu:0,
      robe:['#fff2f3','#eebcd0','#9c6484'], trim:['#854f79','#552f56','#281c39'],
      silk:['#ffece8','#ec98ad','#ae4e74'], metal:['#fff4cf','#e8b078','#7c4555'] },
    { id:'sun', name:'曜金君', note:'金沿轻笠 · 重叠云肩', swatch:'#cc8c29', costGold:0, costXianyu:180,
      robe:['#ffdf82','#d28a25','#814420'], trim:['#424050','#24232f','#100f1b'],
      silk:['#fff0ac','#edb142','#965420'], metal:['#fff7c3','#f5c252','#ab641d'] },
    { id:'ember', name:'丹枫影', note:'朱衣高束 · 燕尾短氅', swatch:'#b23831', costGold:0, costXianyu:320,
      robe:['#f8523b','#b11e29','#621523'], trim:['#452936','#2a1c29','#130f1d'],
      silk:['#ff9e63','#ec4129','#9b1422'], metal:['#ffe8aa','#de9355','#913522'] }
  ];
  const channels=['robe','trim','silk','metal','hat'];
  const labels=['主衣','镶边','披帛','金饰','头饰'];
  const saved=new Map();
  const clean=arr=>channels.map((_,i)=>Number.isInteger(arr?.[i])&&arr[i]>=0&&arr[i]<5?arr[i]:0);
  function tones(mid){
    const shade=(end,t)=>'#'+mid.match(/../g).map((c,i)=>Math.round(parseInt(c,16)*(1-t)+end[i]*t).toString(16).padStart(2,'0')).join('');
    return [shade([255,248,224],.43),'#'+mid,shade([8,13,31],.54)];
  }
  function scheme(hex){
    const list=hex.split(' ');
    return Object.fromEntries(channels.map((key,i)=>[key,tones(list[i])]));
  }
  // 每套保留专属原色。备选色将本套的明暗关系混入同一组矿物色。
  const colorways=[
    ['霁雪','e0ebed 38546e 93c5d8 d5decf b2c3d0'],
    ['绛夜','841c32 271e32 ce534a eaba68 4e2433'],
    ['松烟','225858 152c37 78aa93 c7b77a 245050'],
    ['沉香','5c364a 291e30 c89973 f4c672 492436'],
    ['幽蓝','345590 1b213e 82b7da c9dcee 212d51'],
    ['杏霞','edaf86 833c49 f5dec0 dfa75e d78269'],
    ['鸦青','252f3d 111722 647986 bcbec4 161e29'],
    ['藤萝','9d88bb 47355b f6c4d6 e9d6aa 877095'],
    ['琉璃','43a7a7 203a56 d2efde f7ca73 286374'],
    ['秋金','d99b37 493338 f6db8a fce0a0 8f5c31']
  ].map(([name,hex])=>({name,...scheme(hex)}));
  const designs=[
    ["magpie","玄翎使","乌纱展翅 · 飞鱼窄袖","sun","254267 142239 ae3634 e7bd71 20293d",0.94,0.78,0.045,0.078,0.04],
    ["sirocco","朔风游侠","缠巾覆面 · 斜肩长围","ember","b47743 462a26 982634 dcb16c 773431",0.76,0.59,0.057,0.075,0.056],
    ["jadepeak","玉虚真君","莲冠银簪 · 鹤羽宽袍","mist","e8eee4 386c6f 95cec4 e8c579 79a6a0",1.52,1.02,0.106,0.183,0.25],
    ["snowfall","雪岭侯","貂帽垂缨 · 雪裘披风","bamboo","485169 22263b e0d8cf d2a874 394457",1.34,0.9,0.075,0.109,0.062],
    ["river","听潮客","平檐竹笠 · 半蓑长衫","bamboo","407a80 243643 93cdc6 d5b576 9e7745",1.16,0.83,0.081,0.133,0.135],
    ["phoenix","丹凤仪","凤冠流苏 · 重羽霞帔","lotus","b41f36 582035 f6a34c f0c05d c8872f",1.49,1.045,0.154,0.156,0.208],
    ["crescent","月照纱","弯月银冠 · 星纱长帔","lotus","8277ab 373260 b1ddeb e3e5ff acaada",1.36,1.01,0.122,0.162,0.26],
    ["butterfly","蝶梦引","蝶翅双髻 · 燕尾花裙","lotus","327a88 25324b 7be3cc e6c979 4dada5",0.89,0.735,0.18,0.098,0.117],
    ["camellia","绯花令","山茶斜笠 · 叠瓣绣裙","lotus","efb8af 912d40 fff1d8 dab068 d05c67",1.15,0.972,0.164,0.138,0.158],
    ["sandstar","飞天谣","珠链额饰 · 双环舞帛","lotus","188e85 273558 f59352 f5c86f 26697b",1.03,0.928,0.104,0.084,0.056],
  ];
  for(const [id,name,note,base,hex,train,skirt,spread,sleeve,hang] of designs){
    const colors=scheme(hex);
    skins.push({id,name,note,base,train,skirt,spread,sleeve,hang,...colors,swatch:colors.robe[1],costGold:0,costXianyu:0});
  }
  const combinations=[
    [0,1,4,9],[2,6,7,1],[8,3,0,9],[6,4,1,0],[2,7,6,5],
    [1,9,2,0],[4,6,0,8],[6,9,7,1],[1,8,0,3],[9,6,5,7],
    [0,3,2,4],[4,8,1,5],[7,6,5,9],[2,1,8,0],[3,4,9,1]
  ];
  skins.forEach((s,i)=>{
    s.sex=(s.base||s.id)==='lotus'?'女':'男';
    s.presets=[{...s,name:'原色'},...combinations[i].map(j=>{
      const pack=colorways[j],variant={name:pack.name};
      channels.forEach(k=>{
        const tint=(s[k]||s.trim)[1];
        variant[k]=pack[k].map(tone=>'#'+[1,3,5].map(n=>
          Math.round(.85*parseInt(tone.slice(n,n+2),16)+.15*parseInt(tint.slice(n,n+2),16)).toString(16).padStart(2,'0')).join(''));
      });
      return variant;
    })];
  });
  const baseSkin=id=>skins.find(s=>s.id===id)||skins[0];
  function resolve(id,choices){
    const s=baseSkin(id);
    const dyes=clean(choices??saved.get(s.id));
    const colors=Object.fromEntries(channels.map((k,i)=>[k,s.presets[dyes[i]][k]]));
    return {...s,...colors,dyes,key:s.id+'-'+dyes.join(''),swatch:colors.robe[1]};
  }
  let ownedSet = new Set(['bamboo',...designs.map(row=>row[0])]);
  let current = resolve('bamboo');
  let focused = current;
  let apiCfg = { doAction: null, toast: () => {} };

  function fmtCost(s) {
    if (s.costXianyu > 0) return `${s.costXianyu.toLocaleString()} 仙玉`;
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
    const next = resolve(ownedSet.has(id) ? id : 'bamboo');
    const changed = current.key !== next.key;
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
          sk.costXianyu = Number(c.cost_xianyu || 0);
        }
      });
    }
    saved.clear();
    for(const skin of skins)if(wd.dyes?.[skin.id])saved.set(skin.id,clean(wd.dyes[skin.id]));
    const eq = String(wd.equipped || 'bamboo');
    const follow = focused.id===current.id || !ownedSet.has(current.id);
    applyEquipped(eq);
    focused = follow ? current : resolve(focused.id);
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
          '<section class="hw-dyes"><div class="hw-presets"></div><details><summary>分件染色</summary><section class="hw-parts"></section></details></section>' +
          '<div class="hw-foot"><small class="hw-note" aria-live="polite"></small><button type="button" class="btn-ink is-primary btn-xs hw-act-btn" data-hw-act="1" hidden></button></div>';
        this.onclick = async (e) => {
          const dye=e.target.closest('[data-color]');
          if(dye){
            if(!ownedSet.has(focused.id)||!apiCfg.doAction||this.pending)return;
            const pick=Number(dye.dataset.color),part=Number(dye.dataset.part);
            const dyes=focused.dyes.map((v,i)=>part<0||part===i?pick:v);
            this.pending=true;
            try{
              const result=await apiCfg.doAction('xx_wardrobe_equip',{skin_id:focused.id,dyes});
              if(result?.world)syncFromWorld(result.world);
            }finally{this.pending=false}
            return;
          }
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
        const zone=this.querySelector('.hw-dyes');
        zone.hidden=!ownedSet.has(focused.id);
        if(!zone.hidden && zone.dataset.key!==focused.key){
          zone.dataset.key=focused.key;
          const choices=part=>focused.presets.map((p,i)=>{
            const color=(part<0?p.robe:p[channels[part]]||costumeShapes[focused.id].hat)[1];
            const title=part<0?p.name:labels[part]+' · '+p.name;
            const active=part<0?focused.dyes.every(d=>d===i):focused.dyes[part]===i;
            return '<button type="button" data-part="'+part+'" data-color="'+i+'" title="'+title+'" aria-label="'+title+'" aria-pressed="'+active+'" style="--tone:'+color+'">'+(part<0?p.name:'')+'</button>';
          }).join('');
          zone.querySelector('.hw-presets').innerHTML=choices(-1);
          zone.querySelector('.hw-parts').innerHTML=labels.map((label,i)=>'<div><span>'+label+'</span>'+choices(i)+'</div>').join('');
        }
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

  const pigment = ([lit,mid,shadow]) => ({lit,mid,shadow,rim:lit});
  const handTones = {
    bamboo: {skin:'#ceaa9e',light:'#f3ddcb'},
    mist: {skin:'#cfb3b0',light:'#f5e6e0'},
    lotus: {skin:'#d8adb6',light:'#ffe9dd'},
    sun: {skin:'#c9a18e',light:'#ead1bb'},
    ember: {skin:'#cfa9a6',light:'#f1d8ce'},
  };
  const gauss = (n, width) => Math.exp(-((n/width)**2));

  function mergeSurfaces(parts) {
    const T=root.THREE, positions=[], normals=[], uv=[], indices=[];
    for (const part of parts) {
      const start=positions.length/3;
      for (const value of part.attributes.position.array) positions.push(value);
      for (const value of part.attributes.normal.array) normals.push(value);
      for (const value of part.attributes.uv.array) uv.push(value);
      for (const index of part.index.array) indices.push(start+index);
      part.dispose();
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    return geo;
  }

  function buildFace(id) {
    return root.HeroHeads.create(baseSkin(id).base||id);
  }

  const costumeShapes = {
    bamboo: { brim: .482, crown: .185, train:.97, skirt:.986, spread:.059, hat: ['#b4aa80','#766747','#3b332a'] },
    mist:   { brim: .455, crown: .185, train: 1.40, skirt: .96, spread: .057, hat: ['#f6fff8','#a9cfcd','#527783'] },
    lotus:  { brim: .415, crown: .165, train: 1.16, skirt: 1.03, spread: .139, hat: ['#ffe5e9','#cd8da8','#7d4c6e'] },
    sun:    { brim: .46, crown: .20, train: 1.10, skirt: .88, spread: .071, hat: ['#e1bd73','#a97732','#54402a'] },
    ember:  { brim: .43, crown: .155, train: .88, skirt: .69, spread: .049, hat: ['#a95049','#662e3a','#321d28'] }
  };

  // 绣片只绘制一次，红通道为丝光、绿通道为墨色。左右片共用反向展开的纹样。
  const embroidery = new Map();
  function stitchMap(id) {
    if (!root.document) return null;
    if (embroidery.has(id)) return embroidery.get(id);
    const cloth = root.document.createElement('canvas');
    cloth.width = cloth.height = 512;
    const pen = cloth.getContext('2d');
    pen.fillRect(0,0,512,512);
    pen.lineCap = 'round';
    const light = '#ff0000', dark = '#00ff00';
    function stroke(path, width, color=light) {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.stroke(new Path2D(path));
    }
    function leaf(x,y,dx,dy,w,color) {
      pen.save();
      pen.translate(x,y);
      pen.rotate(Math.atan2(dy,dx));
      const end = Math.hypot(dx,dy);
      pen.beginPath();
      pen.moveTo(0,0);
      pen.bezierCurveTo(end*.17,-w*.78,end*.56,-w,end,0);
      pen.bezierCurveTo(end*.41,-w*.34,end*.37,w*.68,0,0);
      pen.fillStyle = color;
      pen.fill();
      pen.restore();
    }
    if (id === 'bamboo' || id==='river') {
      stroke('M222 498 Q134 421 108 320 M105 310 Q87 249 121 167 M162 425 Q213 345 302 319 M113 338 Q88 275 24 270',5,dark);
      stroke('M181 498 Q73 359 92 236 M96 368 Q160 290 213 280 M117 336 L96 329 M94 261 L114 266',3);
      for (const [x,y,dx,dy] of [[109,204,-24,-91],[110,207,77,-93],[118,200,110,-37],
        [96,276,-62,-75],[88,275,-54,-19],[153,308,43,-82],[168,298,96,-49],
        [208,282,73,12],[206,369,73,-68],[225,357,118,-9],[213,362,61,53],[123,414,-81,-25]]) {
        leaf(x,y,dx,dy,15,dark);
        leaf(x-4,y+4,dx*.91,dy*.95,6,light);
      }
    } else if (id === 'lotus'||id==='camellia'||id==='butterfly') {
      stroke('M82 495 Q167 439 151 372 M157 478 Q251 447 327 366',4,dark);
      for (const [x,y,scale] of [[154,384,1],[307,392,.52],[71,272,.41]]) {
        pen.save(); pen.translate(x,y); pen.scale(scale,scale);
        for (const i of [0,1,-1,2,-2,3,-3]) {
          pen.save(); pen.rotate(i*.416);
          const h = 135-Math.abs(i)*11;
          const petal = 'M0 0 Q-53 -36 0 -'+h+' Q51 -38 0 0';
          pen.fillStyle = '#008600'; pen.fill(new Path2D(petal));
          stroke(petal,4); stroke('M0 -6 Q-8 -38 0 -68',2);
          pen.restore();
        }
        pen.restore();
      }
    } else if (id === 'ember'||id==='sirocco'||id==='phoenix') {
      for (const [x,y,r,s] of [[128,364,.5,1],[225,437,-.6,.59],[90,214,-.51,.48],[293,284,1,.31]]) {
        pen.save(); pen.translate(x,y); pen.rotate(r); pen.scale(s,s);
        for(let i=-2;i<=2;i++){
          pen.save(); pen.rotate(i*.74);
          leaf(0,0,0,-99+Math.abs(i)*19,33,light);
          leaf(0,-5,0,-67+Math.abs(i)*12,7,dark);
          pen.restore();
        }
        stroke('M0 0 Q3 28 -16 47',4); pen.restore();
      }
    } else {
      if(id === 'sun'||id==='sandstar'||id==='magpie') {
        pen.beginPath(); pen.arc(167,339,81,0,Math.PI*2);
        pen.lineWidth=7; pen.strokeStyle=light; pen.stroke();
        for(let i=0;i<16;i++){
          pen.save(); pen.translate(167,339); pen.rotate(i*Math.PI/8);
          leaf(0,-89,0,-39,11,light); pen.restore();
        }
      } else {
        stroke('M54 294 Q121 262 154 315 Q196 224 285 222 Q208 240 154 334 Q112 281 54 294',5,dark);
        stroke('M209 189 Q232 178 263 204 Q287 151 348 151',4,dark);
      }
      for (const [x,y] of [[20,395],[115,444],[230,366]]) {
        pen.save(); pen.translate(x,y);
        stroke('M0 0 C65 2 42 -43 79 -43 C119 -43 100 -3 82 -18 Q72 -33 92 -30 M3 11 Q54 15 63 -9 Q93 18 121 -10 Q135 -23 193 -26',6,dark);
        stroke('M12 19 Q44 24 66 6 Q103 25 126 -6 Q146 -19 182 -18',3);
        pen.restore();
      }
    }
    const map = new root.THREE.CanvasTexture(cloth);
    map.anisotropy = 4;
    embroidery.set(id,map);
    return map;
  }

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
      .replace('vec3 V = normalize(vViewPos);', 'vec3 V = normalize(vViewPos * mat3(viewMatrix));')
      .replace('float qiRim =', `
        float distanceToHem = min(min(vUv.x, 1.0 - vUv.x), vUv.y);
        float thread = smoothstep(.007, .014, distanceToHem) * (1.0 - smoothstep(.023, .043, distanceToHem));
        col = mix(col, uFabricEdge, thread * uFabricLine);
        float qiRim =`);
    if (opts.closed) {
      material.fragmentShader = material.fragmentShader.replace(
        'min(min(vUv.x, 1.0 - vUv.x), vUv.y)', 'vUv.y');
    }
    if (opts.weave) {
      material.extensions.derivatives = true;
      material.fragmentShader = material.fragmentShader.replace('float qiRim =', `
        float r = 1.0 - vUv.y;
        float spoke = vUv.x * 24.0;
        float woven = r * 36.0;
        float ribs = pow(max(0.,cos(spoke*6.283185)),12.) * smoothstep(.1,.5,r);
        float reed = sin(6.283185*woven + .4*sin(spoke*12.566));
        col *= 1.0 - .21*ribs*(1.0-smoothstep(.11,.48,fwidth(spoke)))
             + .087*reed*(1.0-smoothstep(.22,.56,fwidth(woven)));
        col = mix(col,uFabricEdge,.60*(1.0-smoothstep(.002,.008,abs(r-.92))));
        float qiRim =`);
    }
    if (opts.motif) {
      material.uniforms.uStitch = {value:stitchMap(opts.motif)};
      material.uniforms.uStitchScale = {value:opts.mirror ? -1 : 1};
      material.fragmentShader = material.fragmentShader
        .replace('uniform float uFabricLine;', 'uniform float uFabricLine; uniform sampler2D uStitch; uniform float uStitchScale;')
        .replace('float qiRim =', `
          vec2 stitches = texture2D(uStitch,vec2(.5+(vUv.x-.5)*uStitchScale,vUv.y)).rg;
          col = mix(col,uShadowColor*.57,stitches.g*.66);
          col = mix(col,uFabricEdge,stitches.r*(.45+.30*ndl));
          float selvedge = 1.0-smoothstep(.003,.011,abs(vUv.y-.063));
          col = mix(col,uFabricEdge,selvedge*.55);
          float qiRim =`);
    }
    if (opts.fiber) {
      material.uniforms.uHairFiber = {value:opts.fiber};
      material.uniforms.uFiberCount = {value:columns<=12 ? 8 : columns*.67};
      material.extensions.derivatives = true;
      material.fragmentShader = material.fragmentShader
        .replace('uniform float uFabricLine;', 'uniform float uFabricLine; uniform float uHairFiber; uniform float uFiberCount;')
        .replace('float qiRim =', `
          // 以纵向毛流为切线，掠光沿弧面移动。远景滤掉细丝，保留大束的明暗。
          vec3 along = dFdx(vWorldPos)*dFdy(vUv.x) - dFdy(vWorldPos)*dFdx(vUv.x);
          along *= inversesqrt(max(dot(along,along),1.e-23));
          vec3 H = normalize(V+L);
          float arc = dot(along,H);
          float streak = pow(max(0.,1.-arc*arc),19.)*smoothstep(.25,.95,ndl);
          float drift = sin(vUv.y*4.6+vUv.x*12.)*.087;
          float lock = vUv.x*uFiberCount + drift;
          float lanes = lock*5.7+.36*sin(4.1*lock+vUv.y*2.5);
          float thin = 1.-smoothstep(.16,.63,fwidth(lanes));
          float grain = thin*(.65*sin(lanes*6.283)+.35*sin(lanes*9.7));
          float sweep = (.62*sin(lock*6.283)+.38*sin(lock*12.0))*(1.-smoothstep(.19,.58,fwidth(lock)));
          float silver = smoothstep(.4,.73,uMidColor.g);
          vec3 gloss = mix(vec3(.20,.245,.32),vec3(.46,.48,.55),silver);
          col *= 1.+uHairFiber*(.135*grain+.095*sweep-.13+.14*ndl);
          col += gloss*uHairFiber*(.052+.19*max(0.,dot(N,H)))*streak*(1.+grain*.42+sweep*.41);
          col += gloss*fresnel*ndl*.18;
          float qiRim =`);
    }
    if (opts.flex) {
      material.uniforms.uFabricTime = { value: 0 };
      material.uniforms.uFabricFlow = { value: new T.Vector2() };
      material.uniforms.uFabricFlex = { value: opts.flex };
      material.uniforms.uFabricPhase = { value: opts.phase || 0 };
      material.uniforms.uFabricPin = { value: opts.pin || 0 };
      material.vertexShader = material.vertexShader
        .replace('uniform float uWindAmp;', `uniform float uWindAmp;
          uniform float uFabricTime, uFabricFlex, uFabricPhase, uFabricPin;
          uniform vec2 uFabricFlow;`)
        .replace('vec4 worldPos =', `
          float tail = clamp((1.0 - uv.y - uFabricPin) / (1.0 - uFabricPin), 0.0, 1.0);
          float gust = sin(uFabricTime*1.86 - tail*3.2 + .4);
          float wave = uFabricTime * 3.6 - tail * 6.6 + uFabricPhase;
          float fine = sin(wave * 1.42 + uv.x * 6.283185);
          vec3 offset = vec3(
            .56*gust + sin(wave)*(.32 + abs(uFabricFlow.y)*.2) + uFabricFlow.y*.92,
            sin(wave + .9)*.22 + fine*.085 + abs(uFabricFlow.x)*.35,
            cos(wave)*.29 + fine*.14 - uFabricFlow.x*1.12
          );
          pos += offset * (tail * tail * uFabricFlex);
          vec4 worldPos =`);
    }
    if (opts.stream) {
      // 将后发绕束发下方逐渐吹起，保留发根的贴合和长束的弧长。
      material.vertexShader = material.vertexShader.replace('vec4 worldPos =', `
        float pull = smoothstep(.28,1.38,uFabricFlow.x);
        float bend = pull * smoothstep(.0,.12,tail) * smoothstep(.0,.46,.17-position.y) * (.94+.065*gust);
        vec2 hairOffset = pos.yz - vec2(.17,-.16);
        pos.yz = vec2(.17,-.16) + mat2(cos(bend),sin(bend),-sin(bend),cos(bend))*hairOffset;
        vec4 worldPos =`);
    }
    if (material.transparent) material.depthWrite = false;
    const mesh = new T.Mesh(geo, material);
    if (opts.stride) {
      const {torsoGroup, leftLeg, rightLeg} = opts.stride;
      const step = new T.Vector2();
      material.uniforms.uLegSwing = {value:step};
      mesh.onBeforeRender = () => {
        const pitch = torsoGroup.rotation.x;
        step.set(pitch-leftLeg.rotation.x, pitch-rightLeg.rotation.x);
      };
      // 以腰为轴，向前的衽跟随迈出的腿，后片留给风场；在中缝处平滑过渡。
      material.vertexShader = material.vertexShader
        .replace('uniform float uWindAmp;', 'uniform float uWindAmp; uniform vec2 uLegSwing;')
        .replace('vec4 worldPos =', `
          float forward = smoothstep(-.035,.135,position.z);
          float swing = mix(uLegSwing.x,uLegSwing.y,smoothstep(-.12,.12,position.x));
          swing = clamp(swing-.107,0.0,.87)*forward*smoothstep(.01,.34,tail);
          float raised = max(.0,.055-pos.y);
          pos.z += raised*sin(swing);
          pos.y += raised*(1.0-cos(swing)) + .047*sin(swing);
          vec4 worldPos =`);
    }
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
      const travel = mode === 'idle' ? 0 : Math.min(1.5,motion)*.24;
      uniforms.uFabricFlow.value.set(pace + travel, sweep);
    }
  }

  // 手指由掌指、近端、远端关节三段组成，指腹随曲线收圆。
  const fingerLengths = [
    [.035,.022,.018], [.040,.024,.019], [.035,.022,.017], [.027,.018,.014]
  ];

  function handJoints(side, pose, index) {
    const startsX = [-.030,-.009,.013,.033];
    const startsY = [-.026,-.030,-.027,-.019];
    const length = fingerLengths[index];
    const extended = index < 2;
    let angles, spread;
    if (pose === 'seal') {
      angles = extended ? [-3 + index*2, 6, 4] : [61+index*3,88,31];
      // 食指、中指并拢留一条细缝，收拢的两指朝掌心折叠。
      spread = [.021,-.017,-.019,-.061][index];
    } else {
      angles = [10 + index*4,16 + index*3,11 + index*2];
      spread = [-.045,-.01,.045,.094][index];
    }
    const x = startsX[index], y = startsY[index];
    const points = [[side*x,y,.001]];
    let curl = 0;
    for (let i=0; i<3; i++) {
      curl += angles[i] * Math.PI / 180;
      const [px,py,pz] = points[i];
      points.push([
        px + side*length[i]*spread,
        py - length[i]*Math.cos(curl),
        pz + length[i]*Math.sin(curl)
      ]);
    }
    return points;
  }

  function buildHand(parent, pose, side, skin, makeInkMat) {
    const T = root.THREE;
    const skinParts = [], nailParts = [], digits = [];
    function volume(parts, center, size) {
      const mesh = new T.SphereGeometry(1, 24, 15);
      mesh.scale(...size);
      mesh.translate(...center);
      parts.push(mesh);
    }
    function palm() {
      const positions = [], uv = [], indices = [];
      const guide = [
        [.061,.023,.017],[.046,.027,.020],[.027,.031,.022],
        [.007,.038,.024],[-.013,.041,.023],[-.027,.036,.019],
        [-.035,.027,.015],[-.042,.002,.002]
      ];
      const columns = 28, rows = 28;
      const widths = new T.CatmullRomCurve3(guide.map(([y,w,d])=>new T.Vector3(y,w,d)));
      for (let i=0; i<=rows; i++) {
        const t = i/rows, point = widths.getPoint(t);
        const y = point.x, w = Math.max(.001,point.y), d = Math.max(.001,point.z);
        for (let j=0; j<=columns; j++) {
          const angle = 2*Math.PI*j/columns;
          const x = Math.sin(angle)*w;
          const fill = Math.sin(Math.PI*t) * Math.max(0,Math.cos(angle));
          // 鱼际肌与小鱼际连在同一张掌面上。
          const pad = (gauss(x*side+.025,.017)*.008 + gauss(x*side-.026,.014)*.005) * fill;
          positions.push(x,y,Math.cos(angle)*d+pad-.004*(1-t));
          uv.push(j/columns,1-t);
          const k = i*(columns+1)+j;
          if (i && j) indices.push(k-columns-2,k-1,k,k-columns-2,k,k-columns-1);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      skinParts.push(geo);
    }
    function append(parts,material,name) {
      const mesh=new T.Mesh(mergeSurfaces(parts),material);
      mesh.name=name;
      return mesh;
    }
    function digit(name, anchors, radii, grip = false) {
      const control = anchors.map(p => new T.Vector3(...p));
      // 将指根埋入掌背，避免并指和收指时露出任何敞口。
      if (!grip && name !== 'thumb') {
        const base = control[0];
        control.unshift(new T.Vector3(base.x*.86,base.y+.015,base.z-.005));
      }
      const points = control;

      const path = new T.CatmullRomCurve3(points);
      const samples = 36, radial = 18, stride = radial+1;
      const tube = new T.TubeGeometry(path,samples,1,radial);
      const attr = tube.attributes.position;
      const center = new T.Vector3();
      const last = points.length - 1;
      const lastStart = anchors.length === 4 ? .72 : .76;
      function radiusAt(t) {
        const s = t * (radii.length-1);
        const i = Math.min(radii.length-2,Math.floor(s));
        const tip = Math.max(0,(t-.87)/.13);
        const knuckle = grip ? 1 : 1 + .075*gauss(t-.45,.065) + .055*gauss(t-.69,.055);
        const root = grip ? 1 : T.MathUtils.lerp(.65,1,T.MathUtils.smoothstep(t,0,.17));
        return T.MathUtils.lerp(radii[i],radii[i+1],s-i)*root*knuckle*Math.sqrt(Math.max(.0004,1-tip*tip));
      }
      for (let i=0; i<=samples; i++) {
        const t = i/samples, width = radiusAt(t);
        path.getPointAt(t,center);
        for (let j=0; j<=radial; j++) {
          const k = i*stride+j;
          attr.setXYZ(k,center.x+(attr.getX(k)-center.x)*width,
            center.y+(attr.getY(k)-center.y)*width,center.z+(attr.getZ(k)-center.z)*width);
        }
      }
      tube.computeVertexNormals();
      skinParts.push(tube);
      digits.push({name,joints:anchors});

      // 指甲服从末节轴向，以薄椭圆贴在指背上。
      const t = lastStart + (1-lastStart)*.47;
      const origin = path.getPointAt(t);
      const tangent = path.getTangentAt(t).normalize();
      const outward = grip ? new T.Vector3(origin.x,0,origin.z) : new T.Vector3(0,-tangent.z,tangent.y);
      outward.addScaledVector(tangent,-outward.dot(tangent)).normalize();
      const across = new T.Vector3().crossVectors(tangent,outward).normalize();
      const width = radiusAt(t);
      origin.addScaledVector(outward,width*.96);
      const nail = new T.SphereGeometry(1,16,9);
      const length = points[last].distanceTo(points[last-1]);
      const matrix = new T.Matrix4().makeBasis(across,tangent,outward);
      nail.scale(width*.56,Math.min(.0076,length*.36),.00105);
      nail.applyMatrix4(matrix);
      nail.translate(origin.x,origin.y,origin.z);
      nailParts.push(nail);
    }
    if (pose === 'grip') {
      // 掌心抵住柄身，四指沿正向扣拢，拇指从相反方向压向食指。
      volume(skinParts,[.041,-.006,-.010],[.023,.054,.038]);
      volume(skinParts,[.025,-.015,-.037],[.027,.041,.026]);
      const radii = [.0123,.0127,.0115,.0097];
      const names = ['index','middle','ring','little'];
      for (let i=0; i<4; i++) {
        const y = .035 - .023*i;
        const r = .034 + .0010*i;
        const end = i === 3 ? 2.57 : 2.95;
        const turns = [-.18,.66,1.42,2.13,end];
        const anchors = turns.map((a,k) => [Math.cos(a)*r,
          y - .008*k/4 + (i-1)*.002*Math.sin(a),Math.sin(a)*r]);
        digit(names[i],anchors,[radii[i]*1.25,radii[i],radii[i]*.90,radii[i]*.78],true);
      }
      digit('thumb',[[.041,.018,-.031],[.025,.040,-.033],[.003,.048,-.035],
        [-.020,.041,-.031],[-.027,.024,-.020]],[.019,.015,.013,.010],true);
    } else {
      palm();
      const names = ['index','middle','ring','little'];
      for (let i=0; i<4; i++) {
        const w = [.012,.0124,.0115,.0099][i];
        digit(names[i],handJoints(side,pose,i),[w*1.12,w,w*.91,w*.81]);
      }
      const thumb = pose === 'seal'
        ? [[-.024,.015,.010],[-.035,-.004,.024],[-.025,-.019,.037],[-.006,-.020,.046],[.012,-.014,.048]]
        : [[-.026,.016,.011],[-.044,-.010,.023],[-.043,-.030,.032],[-.034,-.043,.039],[-.026,-.051,.042]];
      digit('thumb',thumb.map(([x,y,z]) => [side*x,y,z]),[.018,.014,.011,.009]);
    }
    const light = new T.Color(skin.light);
    const tone = new T.Color(skin.skin).lerp(light,.35);
    const mat = makeInkMat({
      lit:skin.light, mid:'#'+tone.getHexString(), shadow:'#956c6d', rim:'#f4cbc4', rimStrength:.10, cunfa:.04
    });
    const hand = append(skinParts,mat,'swordsman-hand-'+pose);
    const nails = makeInkMat({
      lit:'#eec8bf', mid:'#cc9f9d', shadow:'#926667', rim:'#f2e2d8', rimStrength:.17
    });
    hand.add(append(nailParts,nails,'swordsman-nails'));
    hand.userData.digits = digits;
    parent.add(hand);
    return hand;
  }

  // 靴筒跟小腿，靴楦跟踝。前掌为连续横截面，鞋底沿纵向起伏，鞋尖不分缝。
  function buildBoot(leg, side, trim, edge, makeInkMat, style) {
    const T = root.THREE, pi = Math.PI;
    const slender = style.sex === '女', scale = slender ? .91 : 1;
    const pale = ['mist','jadepeak','lotus','crescent','camellia'].includes(style.id);
    const upper = pale ? ['#fcf6e7','#d6d5cd','#727580'] :
      [slender ? '#585368' : '#46454d',slender ? '#322d40' : '#2c2930','#15141e'];
    const sole = ['#473c35','#2c2324','#141116'];
    const spline = points => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    // 从膝下向踝收束，腿肚饱满，后跟略向后移。
    const calf = spline([[.075,-.006,.078],[.071,-.012,.075],[.073,-.016,.083],
      [.068,-.016,.079],[.057,-.013,.068],[.050,-.009,.059],[.048,-.006,.055],[.054,-.003,.06]]);
    function shaft(t,v,offset=0) {
      const {x,y,z} = calf.getPoint(t);
      const a = v*2*pi, front = Math.cos(a);
      const fold = .0022*Math.sin(t*pi)*Math.sin(a*5+3*t) +
        .0024*Math.exp(-(((t-.8)*9)**2))*Math.sin(t*77+2*front);
      const r = offset+fold;
      return [Math.sin(a)*(x*(slender ? .96 : 1)+r),
        -.45-.467*t+.027*(1-t)**3*front, y+front*(z+r)];
    }
    const shaftGroup = new T.Group();
    shaftGroup.name = '随踝靴筒';
    leg.add(shaftGroup);
    const tube = (name,fn,rows,colors) => fabricMesh(shaftGroup,name,fn,rows,36,colors,makeInkMat,{closed:true,wash:.16});
    tube('云履长靴筒',shaft,34,upper);
    tube('锦缎靴口',(t,v)=>shaft(.012+.112*t+.046*t*Math.cos(v*2*pi),v,.0028),6,trim);
    for (const end of [0,1]) {
      tube('靴口金滚边',(t,v)=>shaft(.012+.106*end+.009*t+.046*end*Math.cos(v*2*pi),v,.0037),2,edge);
    }
    tube('束踝',(t,v)=>shaft(.752+.082*t+.036*Math.cos(2*pi*v),v,.003),5,trim);
    tube('束踝绲线',(t,v)=>shaft(.759+.008*t+.036*Math.cos(2*pi*v),v,.004),2,edge);
    // 如意云钩按靴筒曲面走线，两侧镜像，线尾渐细。
    const stitch = (name, parent, path, width, surface) => {
      const line = spline(path.map(([t,v])=>[t,v,0]));
      fabricMesh(parent,name,(t,v)=>{
        const p = line.getPoint(t), d = line.getTangent(t);
        const r = (v-.5)*width*(.06+Math.sin(pi*t)**.6);
        return surface(p.x-r*d.y,p.y+r*d.x,.0023);
      },30,2,edge,makeInkMat,{wash:.08});
    };
    stitch('侧绣流云',shaftGroup,[[.752,.22],[.551,.15],[.375,.125],[.246,.16],[.21,.227],
      [.252,.285],[.33,.272],[.344,.221],[.294,.206],[.276,.236]],.012,
      (t,v,h)=>shaft(t,side*v,h));
    stitch('侧绣云尾',shaftGroup,[[.68,.184],[.514,.2],[.405,.248],[.346,.32],[.24,.365],[.12,.37]],
      .018,(t,v,h)=>shaft(t,side*v,h));

    const shoe = new T.Group();
    shoe.name = 'swordsman-ankle';
    shoe.position.y = -.895;
    leg.add(shoe);
    // 足跟、踝口、脚背、跖围、圆头。宽度和偏心量分别控制缎靴与皂靴。
    const last = spline([[-.078,0,-.041],[-.071,.036,.009],[-.047,.053,.034],
      [.002,.056,.045],[.048,.055,.027],[.085,.054,.006],[.121,.061,-.014],
      [.164,.062,-.023],[.194,.052,-.025],[.214,.031,-.027],[.221,0,-.042]]);
    function section(t) {
      const {x:z,y:w,z:top} = last.getPoint(t);
      const rise = .009*T.MathUtils.smoothstep(z,.164,.221);
      const arch = .007*Math.exp(-(((z-.047)/.038)**2));
      return {z:z*(slender ? .95 : 1), w:w*scale, top, center:-side*.009*T.MathUtils.smoothstep(z,.095,.218),
        welt:-.072+rise+arch*.37, bottom:-.105+rise+arch};
    }
    function vamp(t,v,h=0) {
      const {z,w,top,center,welt} = section(t);
      const arch = Math.max(0,Math.sin(pi*v))**.78;
      return [center+(w+h)*Math.cos(pi*v),welt+(top-welt+h)*arch,z];
    }
    fabricMesh(shoe,'一片圆头靴面',vamp,44,22,upper,makeInkMat,{wash:.13});
    for (const sign of [-1,1]) {
      const sideVamp = (t,v,h)=>vamp(t,.5+sign*v,h);
      fabricMesh(shoe,'云头镶片',(t,v)=>sideVamp(.40+.52*t,.38-.145*Math.sin(t*pi)+.084*v*Math.sin(t*pi)**.65,.0016),
        26,5,trim,makeInkMat,{wash:.14});
      stitch('靴面卷草',shoe,[[.41,.38],[.58,.248],[.704,.185],[.755,.128],
        [.737,.079],[.684,.102],[.695,.141]],.023,sideVamp);
    }
    function bottom(t,v) {
      const {z,w,center,bottom} = section(t);
      return [center+w*(2*v-1),bottom,z];
    }
    fabricMesh(shoe,'整片靴底',bottom,44,4,sole,makeInkMat,{wash:0});
    function rim(t,v,extra=0) {
      const {z,w,center,welt,bottom} = section(v<.5 ? v*2 : 2-v*2);
      const bevel = Math.sin(t*pi);
      return [center+(v<.5 ? w : -w)*(1+.052*bevel+extra),
        welt+(bottom-welt)*t,z+(z-.057)*.016*bevel];
    }
    fabricMesh(shoe,'叠革靴底',rim,8,88,sole,makeInkMat,{closed:true,wash:.26});
    fabricMesh(shoe,'沿条压线',(t,v)=>rim(.16+.12*t,v,.012),2,88,edge,makeInkMat,{closed:true,wash:.05});
    return {shoe, shaftGroup};
  }

  function animateAnatomy(parts, mode, isYujian, time) {
    parts.rightGrip.visible = !isYujian;
    parts.rightSeal.visible = isYujian;
    parts.rightRest.visible = false;
    const seal = mode === 'cast' || mode === 'yujian_ride' || (isYujian && mode.startsWith('slash'));
    parts.leftSeal.visible = seal;
    parts.leftRest.visible = !seal;
    const riding = isYujian && (mode === 'idle' || mode === 'yujian_ride');
    for (const {shoe:boot, shaftGroup} of parts.footwear) {
      const leg = boot.parent, side = Math.sign(leg.position.x);
      boot.position.set(0,-.895,0);
      if (riding) {
        // 前后错步落在同一条脊线上。用坐骑局部坐标反求腿向，保留原髋关节和腿长。
        const anchor = parts.rideAnchor;
        const target = boot.position.set(side*.031,.105+parts.deck,side<0 ? .182 : -.156);
        target.applyQuaternion(anchor.quaternion).add(anchor.position).sub(leg.position);
        const reach = target.length();
        leg.quaternion.setFromUnitVectors(parts.down,target.normalize());
        boot.position.set(0,-reach,0);
        boot.quaternion.copy(leg.quaternion).invert().multiply(anchor.quaternion);
        boot.rotateY(side*.065);
      } else if (mode === 'walk' || (mode === 'idle' && !isYujian)) {
        // 支撑脚压平，摆动脚抬起后再放平。抵消髋部侧倾与呼吸位移。
        const pivot = leg.parent;
        const swing = mode === 'walk' ? Math.max(0,-side*Math.cos(time*11)) : 0;
        const roll = pivot.rotation.z;
        const reach = (leg.position.y+(pivot.position.y-.105)/Math.cos(roll)+leg.position.x*Math.tan(roll)) /
          Math.cos(leg.rotation.x)/Math.cos(leg.rotation.z+roll);
        boot.position.y = -reach+.047*swing;
        boot.rotation.set(-leg.rotation.x*(1-.32*swing),side*.085,-leg.rotation.z-roll);
      } else {
        boot.rotation.set(-.56*leg.rotation.x,side*.09,-.6*leg.rotation.z);
      }
      // 抬脚时压缩踝部布料，靴口仍固定在膝下，束带不会陷入鞋面。
      shaftGroup.scale.y = (-boot.position.y-.45)/.445;
      shaftGroup.position.y = .45*(shaftGroup.scale.y-1);
    }
  }

  function dressAnatomy(rig, skinId, trim, metal, makeInkMat) {
    const {leftLeg, rightLeg, leftArm, rightArm, handSword, fingerSpark} = rig.userData;
    const skin = handTones[baseSkin(skinId).base||skinId];
    function handAtWrist(arm, pose, side) {
      const hand = buildHand(arm, pose, side, skin, makeInkMat);
      hand.position.set(side * .018, -.527, .052);
      hand.rotation.x = pose === 'seal' ? -.12 : -.16;
      return hand;
    }
    const rightGrip = buildHand(handSword.parent, 'grip', 1, skin, makeInkMat);
    const rightSeal = handAtWrist(rightArm, 'seal', 1);
    const rightRest = handAtWrist(rightArm, 'rest', 1);
    const leftSeal = handAtWrist(leftArm, 'seal', -1);
    const leftRest = handAtWrist(leftArm, 'rest', -1);
    if (fingerSpark) {
      const [index, middle] = leftSeal.userData.digits;
      const a = index.joints[3], b = middle.joints[3];
      fingerSpark.position.set((a[0]+b[0])*.5, Math.min(a[1],b[1])-.017, (a[2]+b[2])*.5);
      leftSeal.add(fingerSpark);
    }
    const footwear = [leftLeg,rightLeg].map((leg,i)=>buildBoot(leg,i*2-1,trim,metal,makeInkMat,baseSkin(skinId)));
    const boots = footwear.map(pair=>pair.shoe);
    const rideAnchor = rig.userData.rideSwordAnchor;
    const deck = rideAnchor.userData.deckHeight ?? .008;
    rig.userData.anatomy = { rightGrip, rightSeal, rightRest, leftSeal, leftRest, boots,
      footwear, rideAnchor, deck, down:new root.THREE.Vector3(0,-1,0) };
    rig.userData.swordSealRight = rightSeal;
  }

  const swordsmanHair = {
    bamboo: { colors:['#333642','#1a1d29','#080a14'], part:1, polar:.88, length:.925, spread:.071, fringe:.019, drift:.046 },
    mist:   { colors:['#e2e8e7','#b3c2c7','#717e89'], part:-1, polar:1.01, length:.968, spread:.065, fringe:.017, drift:-.049 },
    sun:    { colors:['#46413e','#2d2727','#171519'], part:-1, polar:.81, length:.787, spread:.054, fringe:.013, drift:-.027 },
    ember:  { colors:['#564044','#31252a','#1b161c'], part:1, polar:.77, length:.903, spread:.064, fringe:.026, drift:.083 },
  };

  function dressSwordmanHair(head, id, tie, fabric, strand, leaf) {
    const T = root.THREE;
    const {colors, part, polar, length, spread, fringe, drift} = swordsmanHair[id];
    const scalp = (angle, polar, lift) => root.HeroHeads.scalp(id,angle,polar,lift);
    const direction = (angle, polar) => new T.Vector3(
      Math.sin(angle)*Math.sin(polar),Math.cos(polar),Math.cos(angle)*Math.sin(polar));
    const angle = Math.PI-.10*part;
    const axis = direction(angle,polar);
    const across = new T.Vector3(-axis.z,0,axis.x).normalize();
    const up = across.clone().cross(axis);
    const knot = new T.Vector3(...scalp(angle,polar,.032));
    const tail = new T.CatmullRomCurve3([
      knot, knot.clone().add(new T.Vector3(part*.009,-.012,-.039)),
      new T.Vector3(knot.x+drift*.23,knot.y-length*.20,-.220),
      new T.Vector3(knot.x+drift*.50,knot.y-length*.45,-.252),
      new T.Vector3(knot.x+drift*.67,knot.y-length*.72,-.282),
      new T.Vector3(knot.x+drift,knot.y-length,-.317),
    ]);
    const pin = .60;
    const columns = 88;
    const lanes = Array.from({length:columns+1}, (_,i) => {
      const azimuth = i%columns/columns*Math.PI*2;
      const front = Math.max(0,Math.cos(azimuth));
      const hairline = 2.22-1.12*front**.78-.44*gauss(Math.cos(azimuth),.32)
        + front**2*(.21*part*Math.sin(azimuth+.16)+.020*Math.sin(azimuth*11));
      const edge = direction(azimuth,hairline);
      const dot = T.MathUtils.clamp(edge.dot(axis),-1,1);
      const radial = edge.addScaledVector(axis,-dot).normalize();
      return { radial, arc:Math.acos(dot), x:radial.dot(across), y:radial.dot(up) };
    });

    // 每一列沿同一束头发从发际走到发尾，束发处共用一圈截面。
    fabric(head,'swordsman-scalp',(t,v) => {
      const lane = lanes[Math.round(v*columns)];
      const grain = .0010*Math.sin(v*Math.PI*30)+.00045*Math.sin(v*Math.PI*62);
      if (t <= pin) {
        const pull = t/pin;
        const arc = T.MathUtils.lerp(lane.arc,.136,pull);
        const ray = axis.clone().multiplyScalar(Math.cos(arc)).addScaledVector(lane.radial,Math.sin(arc));
        const lift = .003+Math.sin(pull*Math.PI)*(.011+grain*1.45);
        const surface = new T.Vector3(...scalp(Math.atan2(ray.x,ray.z),Math.acos(ray.y),lift));
        const bound = knot.clone().addScaledVector(across,.025*lane.x).addScaledVector(up,.017*lane.y);
        return surface.lerp(bound,T.MathUtils.smoothstep(pull,.70,1)).toArray();
      }
      const fall = (t-pin)/(1-pin);
      const uneven = T.MathUtils.smoothstep(fall,.58,1)*
        (.065+.036*lane.x+.031*Math.sin(v*6*Math.PI)+.022*Math.sin(v*10*Math.PI));
      const path = fall-uneven;
      const center = tail.getPoint(path);
      const tailUp = across.clone().cross(tail.getTangent(path)).normalize()
        .lerp(up,1-T.MathUtils.smoothstep(fall,0,.15)).normalize();
      const width = .025*(1-fall)+.006*fall+spread*Math.sin(Math.PI*fall)**.88;
      const depth = T.MathUtils.lerp(.017,.002,fall)
        +(.016+.007*Math.cos(v*10*Math.PI))*Math.sin(Math.PI*fall)**1.5;
      return center.addScaledVector(across,(width+grain*.65)*lane.x)
        .addScaledVector(tailUp,(depth+grain)*lane.y).toArray();
    },60,columns,colors,{wash:.12,fiber:.82,flex:.142,pin,stream:true});

    fabric(head,id === 'bamboo' ? '青玉束扣' : '束发扣',(t,v) => {
      const a = v*Math.PI*2;
      const edge = .0016*Math.sin(t*Math.PI);
      return knot.clone().addScaledVector(axis,(t-.45)*.017)
        .addScaledVector(across,(.027+edge)*Math.cos(a))
        .addScaledVector(up,(.019+edge)*Math.sin(a)).toArray();
    },8,40,tie,{line:.24,edge:tie[0],wash:.11});

    // 从偏分处拢向发结。外层提起，内层压过眉梢，末端离颊。
    const swept = id==='sun' ? .68 : id==='ember' ? 1.16 : 1;
    const mirrored = points => points.map(([x,y,z])=>[part*x,y,z]);
    const fringeLock = (name,path,w,flex,phase)=>strand(name,mirrored(path),
      t=>w*(.42+.93*Math.sin(Math.PI*(.08+.92*t)**.72))*(1-t**1.6)+.00012,colors,flex,phase);
    const dip = .020*swept;
    fringeLock('松风侧分',[
      [.034,.339,.066],[.015,.325,.101],[-.036,.298,.115],
      [-.081,.28-dip*.55,.099],[-.102,.212,.067],[-.105,.15,.055],[-.087,.091,.073]
    ],.022,.007,1.1);
    fringeLock('拂额流发',[
      [.045,.333,.064],[.029,.308,.107],[-.009,.274,.123],
      [-.051,.248-dip,.119],[-.084,.197-dip*.57,.097],
      [-.085,.128,.085],[-.067,.084,.09]
    ],fringe*.79,.008,.58);
    fringeLock('眉梢游丝',[
      [.03,.31,.104],[.006,.27,.126],[-.037,.25-dip,.119],
      [-.058,.229-dip,.114],[-.075,.19-dip,.103]
    ],.0027,.003,-.9);
    fringeLock('额心碎发',[
      [.038,.309,.102],[.024,.275,.118],[-.001,.258-dip,.123],
      [-.011,.234-dip,.126]
    ],.0016,.002,.7);
    fringeLock('反挑额发',[
      [.018,.339,.056],[.056,.308,.101],[.082,.27,.099],
      [.092,.242,.101],[.077,.208,.102],[.08,.167,.091]
    ],.015,.005,.3);
    fringeLock('折眉发丝',[
      [.021,.322,.078],[.059,.285,.109],[.069,.253,.109],[.064,.228,.11],
      [.056,.21,.111]
    ],.003,.002,.7);
    for (const side of [-1,1]) {
      const main = side === part;
      // 两侧拉出层叠的梳痕，留出一线耳廓，收回至高束的根部。
      for(let i=0;i<3;i++) {
        const lift=.007+i*.00055;
        strand('束发梳痕',[
          scalp(side*(.41+.20*i),.91+.28*i,.004),
          scalp(side*1.13,.83+.29*i,lift),
          scalp(side*1.69,.77+.31*i,lift+.003),
          scalp(side*2.21,.77+.23*i,.008),
          scalp(side*2.76,polar+.08*i,.007),knot.toArray()
        ],leaf(.001,.01,.0002),colors,.001,.6*i);
      }
      strand('swordsman-temple-lock',[
        scalp(side*.45,.73,.002),[side*.095,.28,.088],[side*.113,.218,.062],
        [side*.099,.153,.064],[side*.082,.086,.081],[side*.087,.033,.096],
        [side*.107,main ? -.058 : .009,.101]
      ],t=>.0002+.018*(1-t)**1.13*(.72+Math.sin(t*4.7)*.68),colors,.014,side*.73);
      strand('垂鬓',[
        scalp(side*.76,.99,.008),[side*.106,.207,.078],[side*.091,.139,.093],
        [side*.107,.067,.086],[side*.127,-.012,.106],
        [side*.113,main ? -.146 : -.061,.149]
      ],leaf(.004,.0035,.00016),colors,.026,side*.61);
      strand('耳前散发',[
        scalp(side*1.06,1.14,.002),[side*.115,.21,.039],[side*.11,.156,.047],
        [side*.103,.091,.033],[side*.111,.058,.026]
      ],leaf(.003,.003,.00012),colors,.006,side*.9);
      const wispEnd = side === part ? .97 : .83;
      const points = [.13,.30,.52,.71,wispEnd].map((progress,n) => {
        const p = tail.getPoint(progress);
        p.x += side*(.023+.067*Math.sin(progress*Math.PI*.66))*T.MathUtils.smoothstep(n,0,2.9);
        p.z += .017*Math.sin(progress*Math.PI);
        return p.toArray();
      });
      strand('马尾散发',points,leaf(.008,.012,.0008),colors,.115,side*.7,true);
    }
  }

  function dressLotusHair(head, tie, fabric, strand, leaf, id) {
    const ink = id==='crescent'?['#a6a4c9','#615e87','#353553']:
      id==='camellia'?['#674644','#422831','#1e1822']:['#393444','#211b2a','#100d19'];
    const hairLength=id==='crescent'?1.14:id==='butterfly'?.55:id==='sandstar'?.98:.76;
    const scalp = (angle, polar, lift) => root.HeroHeads.scalp('lotus',angle,polar,lift);
    fabric(head,'swordsman-scalp',(t,v) => {
      const a = v*2*Math.PI+.093*(1-t)*Math.sin(v*2*Math.PI-.52);
      const front = Math.max(0,Math.cos(a));
      const edge = 2.16-1.12*front**1.08-.28*gauss(Math.cos(a),.32)
        + .10*front*Math.sin(a-.29);
      const comb = Math.sin(a*8-14*t+2*Math.sin(a*2));
      const lift = .0025+Math.sin(t*Math.PI)*(.0076+.002*comb+.0011*Math.sin(a*19+t*6));
      return scalp(a,.014+t*edge,lift);
    },31,88,ink,{wash:.16,fiber:.62});

    fabric(head,'半挽发髻',(t,v) => {
      const a = v*2*Math.PI;
      const p = t*Math.PI;
      const chord = Math.sin(p)*(1+.057*Math.sin(a*8+p*4));
      return [-.032+.077*Math.sin(a)*chord,.29+.055*Math.cos(p)
        -.011*Math.sin(a)*Math.sin(p),-.122-.062*Math.cos(a)*chord];
    },22,48,ink,{fiber:.77,wash:.13});
    fabric(head,'素玉发梳',(t,v) => {
      const a = -.8+1.65*v;
      const r = .065+.004*Math.sin(t*Math.PI);
      return [-.031+Math.sin(a)*r,.306+.023*Math.cos(a)-.010*t,
        -.160-.015*Math.cos(a)-.010*t];
    },5,24,tie,{line:.45,edge:tie[0],wash:.20});

    fabric(head,'松垂长发',(t,v) => {
      const a = 1.03+v*(2*Math.PI-2.06);
      const edge = 1.76+.15*Math.cos(a);
      if(t < .26) {
        return scalp(a,root.THREE.MathUtils.lerp(.85,edge,t/.26),.0045);
      }
      const fall = (t-.26)/.74;
      const [x,y,z] = scalp(a,edge,.0045);
      const wave = Math.sin(a*11+fall*4);
      const drift = Math.sin(fall*Math.PI);
      const tip = (.067*Math.cos(a*3)+.062*Math.sin(a))*fall**3;
      // 后发在颈窝处向外让开披领，沿着后背的弧度逐渐收束。
      const back = root.THREE.MathUtils.smoothstep(-Math.cos(a),-.1,.82);
      const overCollar = root.THREE.MathUtils.smoothstep(fall,.025,.36);
      return [x*(1-.37*fall**2-.16*overCollar)+(.024*Math.sin(a)+.017*wave)*drift+.032*fall*fall,
        y-hairLength*fall+tip+.039*wave*fall**3,
        z-.065*fall-.104*fall*fall+.012*wave*drift-(.121+.049*back)*overCollar];
    },43,64,ink,{wash:.19,fiber:.80,flex:.107,pin:.27,stream:true});
    for(const side of [-1,1]) {
      const sweep = side * (id==='camellia' || id==='crescent' ? -1 : 1);
      const open = id==='phoenix'||id==='sandstar';
      const dip = open ? 0 : sweep>0 ? .02 : .011;
      const start = side*.013 - sweep*side*.005;
      strand('云鬓',[
        [start,.332,.061],[side*.032,.315,.105],[side*.065,.289-dip,.108],
        [side*.084,.234-dip*.76,.091],[side*.079,.166,.086],[side*.069,.119,.085],
        [side*.093,.035,.097]
      ],t=>.00024+.019*(1-t)**1.22*(.61+.93*Math.sin(t*4.2)),ink,.011,side*.5);
      strand('掠眉细发',[
        [start,.317,.081],[side*.031,.289,.117],[side*.056,.27-dip,.109],
        [side*.065,.224-dip*.57,.103],[side*.07,.172,.091]
      ],leaf(.002,.0023,.0001),ink,.003,side*.5);
      if(!open)strand('额发游丝',[
        [start,.31,.097],[side*.023,.277,.123],
        [side*.037,.26-dip,.12],[side*.05,.233-dip,.108],
      ],leaf(.001,.0008,.00012),ink,.002,side*.2);
      strand('绾发',[
        scalp(side*.21,.62,.003),scalp(side*.69,.98,.011),
        scalp(side*1.32,1.25,.009),scalp(side*1.81,1.19,.009),
        scalp(side*2.44,1.01,.008),scalp(side*2.95,.99,.001)
      ],leaf(.002,.007,.0001),ink,.001,side*.48);
      // 内层从耳下向肩后弯走，遮住原短发的齐边，侧转时也留出颌颈轮廓。
      strand('鬓下衬发',[
        [side*.089,.218,.05],[side*.084,.135,.052],[side*.068,.074,.047],
        [side*.063,.022,.049],[side*.074,-.035,.033],
        [side*.112,-.108,-.069],[side*.129,-.26,-.183]
      ],leaf(.008,.021,.001),ink,.04,side*.72);
      strand('垂云侧发',[
        scalp(side*.67,.86,.001),scalp(side*.98,1.39,.008),
        [side*.107,.166,.067],[side*.093,.097,.056],[side*.09,.018,.039],
        [side*.116,-.105,.044],[side*.151,-.203,.086],[side*.158,-.295,.09]
      ],t=>.0001+.021*(1-t)*(.62+.81*Math.sin(Math.PI*t)),ink,.053,side*.25);
      strand('芙蕖披发',[
        scalp(side*2.41,1.31,.004),[side*.097,.083,-.152],[side*.123,-.064,-.255],
        [side*.122,-.242,-.332],[side*.118,-.437,-.382],
        [side*.081+.039,side>0 ? -.742 : -.636,-.429]
      ],leaf(.013,.024,.0008),ink,.126,side*.42,true);
      strand('swordsman-temple-lock',[
        scalp(side*.66,.96,.004),[side*.097,.242,.088],[side*.104,.177,.064],
        [side*.084,.106,.07],[side*.091,.025,.087],[side*.139,-.121,.129],
        [side*.135,-.26,.155],[side*.109,side===1 ? -.369 : -.32,.162]
      ],t=>.0002+.011*(1-t)**1.03*(.76+.72*Math.sin(5*t)),ink,.052,side*.94);
      strand('鬓边碎发',[
        scalp(side*.50,.78,.010),scalp(side*.80,1.05,.017),
        [side*.114,.182,.035],[side*.138,.036,.042],[side*.154,-.110,.051],
        [side*.159,-.215,.056],
      ],leaf(.003,.0055,.0005),ink,.037,side*1.81);
    }
  }

  function dressRobeTorso(body, robe, trim, silk, fabric) {
    const T = root.THREE;
    const through = points => new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
    const folds = through([
      [.156,.039,.115],[.155,.177,.117],[.199,.416,.144],
      [.240,.631,.154],[.249,.703,.130],[.190,.763,.108],[.078,.824,.058],
    ]);
    function coatPoint(t,a,lift=0) {
      const section = folds.getPoint(t);
      const ripple = (.005*Math.sin(a*11+3*t)+.004*Math.sin(15*a-7*t))*Math.sin(Math.PI*t);
      return [Math.sin(a)*(section.x+ripple+lift),section.y-.013*t**8*Math.cos(a)+.4*lift*t**6,
        Math.cos(a)*(section.z+ripple+lift)];
    }
    fabric(body,'交领衣身',(t,v) => coatPoint(t,v*Math.PI*2),36,64,robe,{wash:.23,hem:trim[1]});

    fabric(body,'后领',(t,v) => {
      const a = .76+(Math.PI*2-1.52)*v;
      const rise = Math.sin(Math.PI*v)**.72;
      const back = Math.max(0,-Math.cos(a));
      return [Math.sin(a)*(.086-.005*t+.005*back),.802+t*(.005+.041*rise+.020*back),
        Math.cos(a)*(.073-.004*t+.025*back)-.004*t];
    },9,48,trim,{line:.40,edge:silk[1],wash:.19});
    function lapel(name, points, palette, lift, hem) {
      const route = through(points);
      fabric(body,name,(t,v) => {
        const path = route.getPoint(t);
        return coatPoint(path.x,path.y+path.z*(2*v-1),
          lift+.003*Math.sin(Math.PI*v));
      },34,9,palette,{line:.45,edge:hem,wash:.16});
    }
    lapel('素色里领',[[.995,-2.24,.33],[.955,-1.21,.33],[.856,-.58,.20],
      [.725,-.42,.16],[.52,.17,.18],[.303,.66,.21],[.177,.82,.16]],silk,.009,silk[0]);
    lapel('右衽',[[.998,2.24,.32],[.954,1.22,.33],[.852,.63,.25],
      [.718,.39,.24],[.51,-.26,.23],[.277,-.73,.26],[.19,-.75,.18]],trim,.015,silk[1]);
  }

  function dressLayers(u, palette, fabric, ribbon, leaf) {
    const {coatSkirtGroup:skirt, cloakGroup:cloak, torsoGroup:body, skinId:id} = u;
    const {robe, trim, silk, metal} = palette;
    const shape = palette.shape;
    const bamboo = id==='bamboo', lotus = shape.sex==='女'||id==='lotus', mist = id==='mist'||id==='jadepeak';
    const red = id==='ember', gold = id==='sun';
    const light = bamboo ? silk[0] : metal[0];
    const under = lotus || bamboo ? silk : trim;
    const cape = gold || bamboo ? trim : lotus ? silk : robe;
    const length = shape.skirt;
    const petals=['camellia','phoenix','butterfly'].includes(id);
    const short=petals||id==='sirocco';

    // 从后领顺到肩峰的披领，前片收进交领，后片盖住披风挂点。
    fabric(body,'云肩披领',(t,v) => {
      const a = (.92-.61*t)+(2*Math.PI-1.84+1.22*t)*v;
      const front = Math.max(0,Math.cos(a));
      const flap = Math.sin(4*a+.25)*t*t;
      const drop = (id==='butterfly'?.047:id==='crescent'?.178:id==='sandstar'?.066:gold ? .165 : lotus ? .129 : .133)+.065*front;
      const inset=shape.sex==='女'?.048:0;
      return [Math.sin(a)*(.081+.266*t+.012*flap),
        .84-.040*t-(drop-.040)*t*t+.018*flap-.033*(1-t)**3*front,
        Math.cos(a)*(.083+.126*t+.014*flap-inset*front)];
    },19,72,gold || bamboo || id==='magpie' || id==='crescent' ? trim : id==='sandstar'?silk:robe,
    {line:.67,edge:light,wash:.48,hem:trim[1],motif:id});

    fabric(body,'绞丝腰封',(t,v) => {
      const a = 2*Math.PI*v;
      const fold = .004*Math.sin(t*17+.83*Math.sin(a));
      return [(.169+.012*t+fold)*Math.sin(a),.235-.16*t+.017*Math.sin(a+.6),(.137+fold)*Math.cos(a)];
    },14,48,trim,{edge:light,line:.85,wash:.33,closed:true});

    // 里裙连成一圈，外衽在腰部交叠，到膝下才逐步开衩。
    fabric(skirt,'褶裥里裙',(t,v) => {
      const a = v*2*Math.PI;
      const fold = .011*Math.sin(12*a+3*t)*t;
      return [Math.sin(a)*(.155+.104*t+fold),.055-t*length*.94+.047*t*t*Math.cos(a),
        Math.cos(a)*(.126+.103*t+fold)-.047*t*t];
    },28,60,under,{flex:.103,pin:.14,wash:.53,line:.65,edge:light,stride:u,closed:true});
    for (const s of [-1,1]) {
      const arm = s<0 ? u.leftArm : u.rightArm;
      const sleeve = shape.sleeve || (mist ? .158 : lotus ? .144 : red ? .074 : .107);
      const sleeveName = lotus ? '芙蕖垂袖' : bamboo ? '青袍卷袖' : '广袖';
      fabric(arm,sleeveName,(t,v) => {
        const a = v*2*Math.PI;
        const dip = s*Math.sin(a);
        const crease = .009*Math.sin(7*a+3*t)*Math.sin(Math.PI*t*.82);
        const radius = .022+(sleeve-.022)*t**.63+.042*Math.sin(Math.PI*t)+crease;
        const hang = (shape.hang || (mist ? .246 : lotus ? .17 : red ? .029 : .092))*t*t*(.5+.5*dip);
        return [s*(-.058+.101*t)+Math.sin(a)*radius,.012-t*(red ? .363 : .426)-hang,
          Math.cos(a)*radius*.94-.029*t*t-.38*hang];
      },27,44,robe,{flex:red ? .028 : .06,pin:.23,line:.76,edge:light,
        hem:lotus ? robe[2] : trim[1],wash:.75,motif:id,mirror:s<0,closed:true});

      fabric(skirt,bamboo ? '青袍侧衽' : '外袍下摆',(t,v) => {
        const slit = -.085+.58*t**1.56;
        const a = s*(slit+(Math.PI-1.65*slit)*v)+.17*(1-t)-.12*t;
        const fold = (.019*Math.sin(7*a+2*t)+.009*Math.sin(13*a-4*t))*t**.72;
        const front = Math.cos(a);
        const radius = .169+(.135+shape.spread)*t**.83+fold;
        const hem = (.063*front+.047*Math.cos(2*a)+.025*Math.sin(3*a+.8))*t**3;
        const depth = .14+.145*t+fold+.022*Math.sin(t*Math.PI);
        return [Math.sin(a)*radius+.038*t*t,.055-t*(length+.016*s)+hem,
          front*depth-.076*t*t];
      },38,46,robe,{flex:.146,pin:.13,phase:s*.26,line:.82,edge:light,
        hem:lotus ? robe[2] : trim[1],wash:.72,motif:id,stride:u});

      // 披风折回到背部中线，在肩下形成覆叠，末端分开收成燕尾。
      const train = shape.train*(1+s*(id==='sirocco'?.29:.046));
      fabric(cloak,'披风主褶',(t,v) => {
        const flare = Math.sin(t*Math.PI*.76);
        const outer = .18+.16*flare+(id==='snowfall'?.276:red ? .09 : .005)*t;
        const inner = -.039+(id==='snowfall'?-.028:bamboo ? .072 : .17)*t*t;
        const fold = .027*Math.sin(v*10-3*t)*flare;
        const tip = (.12*Math.cos(v*4+.47)+.033*Math.sin(v*7))*t**3;
        return [s*(inner+(outer-inner)*v)+.072*t*t,
          .015-train*t+tip-.048*v*v, -.013-.23*t**1.6+fold+.065*v*v*(1-t)];
      },33,28,cape,{back:true,flex:.206,pin:.105,phase:s*.6,line:.84,edge:light,
        hem:gold || bamboo ? trim[2] : trim[1],wash:.64,motif:id,mirror:true});
      if (!bamboo) {
        ribbon(cloak,'披风次褶',[[s*.11,0,-.055],[s*.15,-train*.29,-.135],
          [s*.23,-train*.62,-.241],[s*.30,-train*.82,-.326],[s*.36,-train*.98,-.447]],
          leaf(.051,.049),gold ? robe : trim,
          {back:true,flex:.21,phase:s*.65+.42,line:.66,edge:light});
      }
      const trainSide = s===1 ? .95 : .78;
      if(!petals)ribbon(skirt,'束腰飘绦',[[s*.14,.084,.091],[s*.204,-.061,.123],
        [s*.264,-.29,.08],[s*.352,-length*.56,.029],[s*.43,-length*trainSide,-.172]],
        leaf(.017,.019,.006),gold || red ? trim : silk,
        {flex:.192,pin:.09,phase:s*.73+.8,line:.86,edge:light});
      if (lotus || mist) {
        const tail = s<0 ? u.piboTailL : u.piboTailR;
        ribbon(tail,'轻绸披帛', [[-s*.191,.14,-.053],[-s*.025,.045,-.091],[s*.114,-.274,-.138],
          [s*.201,-.66,-.331],[s*.143,-.94,-.415]], leaf(.019,mist ? .035 : .022), silk,
        {flex:.199, phase:s+3, line:.56, edge:light, wash:.34});
      }
    }
    if(!short)ribbon(skirt,'垂幅',[[-.047,.067,.153],[-.056,-length*.17,.201],[-.014,-length*.41,.221],
      [.057,-length*.69,.227],[.099,-length*.92,.201]],leaf(.055,.047,.026),under,
      {flex:.138,pin:.11,phase:.13,line:.85,edge:light,hem:under[2],wash:.57,stride:u});
    if ((!lotus && !mist)||id==='sandstar'||id==='butterfly') u.piboGroup.visible = false;
  }

  // 冠饰、肩帔、外裳均使用已有挂点，固定件以曲线扫掠，飘带沿用原风场。
  function dressSignature(u,hat,style,fabric,ribbon,leaf,makeInkMat){
    const {id,robe,trim,silk,metal,hat:dye,skirt:length}=style;
    const {torsoGroup:body,coatSkirtGroup:skirt,cloakGroup:cloak}=u;
    const T=root.THREE,{sin,cos,PI}=Math,tau=PI*2;
    const edge=metal[0],sides=fn=>{fn(-1);fn(1)};
    function bead(parent,at,r,color,scale=[1,1,1]){
      const mesh=new T.Mesh(new T.SphereGeometry(1,12,8),makeInkMat(pigment(color)));
      mesh.position.set(...at);mesh.scale.set(...scale.map(x=>x*r));mesh.name='玉珠';parent.add(mesh);
    }
    function cord(parent,points,r,color){
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const geo=new T.TubeGeometry(curve,points.length*4,r,7,false);
      const mesh=new T.Mesh(geo,makeInkMat(pigment(color)));
      mesh.name='嵌丝';parent.add(mesh);
    }
    function plume(parent,p,m,q,width,color,flex=0){
      const curve=new T.QuadraticBezierCurve3(...[p,m,q].map(a=>new T.Vector3(...a)));
      fabric(parent,'飞羽',(t,v)=>{
        const center=curve.getPoint(t),dir=curve.getTangent(t);
        const lateral=new T.Vector3(-dir.y,dir.x,.04).normalize();
        const span=width*Math.pow(Math.max(.0001,sin(PI*t)),.73)*(1.16-.55*t);
        center.addScaledVector(lateral,(v*2-1)*span);
        center.z+=span*.38*sin(v*PI);
        return center.toArray();
      },15,6,color,{line:.86,edge,flex,pin:.13,phase:p[0]*3,wash:.5});
    }
    function lathe(name,profile,color,tilt=0){
      const curve=new T.CatmullRomCurve3(profile.map(([x,y])=>new T.Vector3(x,y,0)));
      fabric(hat,name,(t,v)=>{
        const {x:r,y}=curve.getPoint(t),a=tau*v;
        return [r*sin(a),y+tilt*r*sin(a)-r*.115*cos(a),r*.94*cos(a)];
      },24,64,color,{closed:true,edge,line:1,wash:.36,weave:true});
    }
    function band(parent,y,r,d,height,color,slant=0){
      fabric(parent,'缠绫',(t,v)=>{
        const a=v*tau,k=1+.054*sin(PI*t);
        return [r*k*sin(a),y-height*t+slant*sin(a)+.009*cos(3*a),d*k*cos(a)];
      },8,44,color,{closed:true,edge,line:.75});
    }
    function pendant(s,x,y,z,L){
      cord(hat,[[s*x,y,z],[s*(x+.011),y-L*.53,z+.019],[s*(x+.008),y-L,z+.016]],.003,metal);
      for(const t of [.4,.73,1])bead(hat,[s*(x+.008),y-L*t,z+.016],t===1?.014:.008,t===1?silk:metal,[1,1.56,1]);
    }
    function veil(r,drop,slant,open=.87){
      fabric(hat,'透明侧纱',(t,v)=>{
        const a=open+v*(tau-2*open),w=r+.014*t*sin(a*11+3*t);
        return [w*sin(a),-.026-drop*t+.024*sin(PI*t)+r*(slant*sin(a)-.115*cos(a)),w*.94*cos(a)-t*t*.07];
      },20,72,silk,{edge,line:.92,flex:.11,opacity:.29,pin:.12});
    }
    function wrap(y,r,slant){
      band(body,y,r,.197,.13,silk,slant);
      band(body,y-.047,r+.012,.211,.116,silk,-slant*.46);
      for(const s of [-1,1])ribbon(cloak,'长围巾',[[s*.12,.064,-.039],[s*.3,.014,-.14],
        [s*.42,-.132,-.36],[s*.503,-.32,-.58],[s*.592,-.54+s*.12,-.86]],leaf(.063,.043,.022),silk,
        {flex:.24,back:true,edge,line:.84,phase:s});
    }
    // 前额落在帽组原点下方，头发与头模共用贴合曲面。
    if(id==='magpie'){
      lathe('折角乌纱',[[.002,.176],[.099,.178],[.132,.136],[.147,.054],[.159,-.042],[.142,-.06]],dye);
      band(hat,.022,.159,.151,.057,trim);
      for(let i=0;i<5;i++){
        fabric(body,'玄翎胸甲',(t,v)=>{
          const a=(v-.5)*2.45;
          return [(.228-.009*i)*sin(a),.693-.076*i-.107*t-.073*cos(a*3),
            (.212-.005*i+.016*t)*cos(a)];
        },7,36,i%2?trim:robe,{edge,line:.95,wash:.35});
      }
      sides(s=>{
        plume(hat,[s*.096,.033,-.074],[s*.332,.026,-.104],[s*.413,.086,-.17],.042,dye);
        cord(hat,[[s*.109,.045,-.065],[s*.296,.041,-.11],[s*.373,.072,-.159]],.005,metal);
        for(let i=0;i<3;i++)plume(body,[s*.12,.796-i*.026,.045],[s*.33,.843-i*.072,.091],
          [s*(.448-.039*i),.706-i*.099,-.072],.073,i===1?metal:trim);
      });
      bead(hat,[0,-.012,.155],.026,metal,[1,1.4,.58]);
    }else if(id==='sirocco'){
      lathe('漠北缠巾',[[.001,.12],[.117,.086],[.146,.018],[.149,-.065]],dye);
      for(let i=0;i<3;i++)band(hat,.064-.035*i,.15,.153,.064,i===1?trim:dye,i%2?.035:-.037);
      fabric(hat,'蒙面巾',(t,v)=>{
        const a=(v-.5)*3.76;
        return [sin(a)*(.133-.012*t),-.16-.154*t+.062*sin(a)**2+.015*sin(PI*t*6),.153*cos(a)+.033*t];
      },16,42,trim,{edge,line:.49});
      wrap(.864,.199,.051);
    }else if(id==='jadepeak'){
      lathe('束发玉冠',[[.002,.148],[.043,.136],[.065,.079],[.094,.038]],dye);
      for(let i=-3;i<=3;i++)plume(hat,[.011*i,.027,.025],[.032*i,.137,.105],[i*.047,.258-.042*Math.abs(i),.006],.035,i%2?metal:dye);
      cord(hat,[[-.208,.099,.02],[0,.085,.046],[.246,.071,.014]],.008,metal);
      bead(hat,[.237,.072,.014],.018,silk);
      sides(s=>{
        for(let j=0;j<7;j++)plume(body,[s*.19,.761,.03],[s*(.34+j*.021),.794-.047*j,.097],
          [s*(.638-.04*j),.985-.123*j,-.169],.056,j%2?robe:silk,.046);
      });
    }else if(id==='snowfall'){
      lathe('貂裘暖帽',[[.001,.183],[.112,.11],[.163,.015],[.165,-.056]],dye);
      band(hat,.041,.177,.181,.106,silk,.014);
      bead(hat,[0,.184,0],.026,metal);
      sides(s=>{
        pendant(s,.164,-.035,.052,.192);
        for(let i=0;i<9;i++){
          const f=i/8;
          plume(body,[s*.08,.825,.075],[s*(.19+.215*f),.938-.25*f,.184-.12*f],
            [s*(.165+.331*f),.638+.097*sin(PI*f)-.115*f,.245-.34*f],.082,silk,.022);
        }
      });
    }else if(id==='river'||id==='camellia'){
      const rose=id==='camellia',tilt=rose?.295:-.075,r=rose?.359:.532;
      lathe(rose?'斜簪花笠':'听潮平檐',rose?[[.001,.117],[.151,.069],[.291,-.018],[r,-.009]]:
        [[.001,.131],[.133,.101],[.208,.012],[.369,-.011],[r,-.025]],dye,tilt);
      veil(r,rose?.424:.288,tilt);
      if(rose){
        for(let i=0;i<11;i++){
          const a=i*2.4,rr=.071+.035*sin(12*a);
          plume(hat,[.209,.082,.138],[.21+.064*cos(a),.152+.044*sin(a),.204],
            [.205+rr*cos(a),.105+rr*sin(a),.165+i*.006],.049,i%2?trim:robe);
        }
        bead(hat,[.214,.117,.238],.02,metal);
        pendant(1,.263,.048,.17,.259);
      }else{
        for(let j=0;j<26;j++){
          const a=.59+5.1*j/25;
          plume(body,[.158*sin(a),.792,.112*cos(a)],[.411*sin(a),.71,.202*cos(a)],
            [.464*sin(a),.416+.074*sin(a*9),.276*cos(a)],.069,j%3?dye:trim,.055);
        }
      }
    }else{
      band(hat,.021,.144,.145,.046,dye,.005);
      sides(s=>{
        if(id==='phoenix'){
          for(let j=0;j<6;j++){
            const x=.086+.052*j;
            plume(hat,[s*.054,-.009,.108],[s*x,.124,.091],[s*x,.264-.029*j,-.05],.047,j%2?metal:dye);
            plume(body,[s*.09,.804,.05],[s*(.247+j*.032),.816-.052*j,.175],
              [s*(.55-.037*j),.885-j*.105,-.138],.068,j%2?robe:metal,.036);
          }
          for(let i=0;i<3;i++)pendant(s,.166+i*.039,.062-i*.016,.046,.244+i*.037);
        }else if(id==='crescent'){
          const points=Array.from({length:19},(_,i)=>{
            const a=i/18*2.21;
            return [s*.246*sin(a),.172-.232*cos(a),-.102];
          });
          cord(hat,points,.016,metal);
          plume(hat,[s*.129,-.028,.05],[s*.326,.105,0],[s*.198,.318,-.1],.042,dye);
          pendant(s,.191,.027,.053,.244);
        }else if(id==='butterfly'){
          bead(hat,[s*.127,.036,-.063],.086,['#494551','#262333','#141324']);
          for(let j=0;j<4;j++){
            const pt=[s*(.269+.036*sin(j)),.205-.074*j,-.045];
            plume(hat,[s*.134,.001,.033],[s*.235,.112-.049*j,.114],pt,.055,j%2?dye:silk);
            bead(hat,pt,.011,metal);
          }
          pendant(s,.168,-.022,.044,.122);
        }else{
          for(let j=0;j<3;j++){
            cord(hat,[[0,-.077+j*.033,.15],[s*.081,-.059+j*.021,.133],[s*.144,.009,.049]],.005,metal);
            plume(hat,[s*.094,0,.056],[s*.206,.052,.042],[s*(.157+.053*j),.168-.054*j,-.064],.044,dye);
          }
          pendant(s,.158,.023,.039,.286);
          ribbon(cloak,'飞天回环',[[s*.135,.063,0],[s*.405,.255,-.11],[s*.59,.096,-.169],
            [s*.634,-.335,-.24],[s*.446,-.538,-.32],[s*.493,-.853,-.47],[s*.601,-1.123,-.6]],
            leaf(.044,.06,.02),silk,{flex:.223,back:true,phase:s,edge,line:.91});
        }
      });
      if(id==='crescent')veil(.229,.75,0,1.05);
      bead(hat,[0,-.05,.151],.02,silk,[.89,1.63,.65]);
    }
    if(style.sex==='女'){
      // 交领外再围一层软缎，翠珠垂在领尖，腰绦覆盖裙片起缝。
      const depth=id==='phoenix'?.22:id==='sandstar'?.139:.19;
      fabric(body,'如意云领',(t,v)=>{
        const a=v*tau,flap=.5+.5*cos(6*a);
        const front=Math.max(0,cos(a));
        return [sin(a)*(.104+.188*t),.837-.121*t-
          (depth*front**3+.036*flap)*t*t,cos(a)*(.096+.119*t+.035*sin(t*PI))];
      },14,56,id==='phoenix'||id==='sandstar'?trim:silk,{line:1,closed:true,edge,wash:.47});
      bead(body,[0,.68-depth,.218],.022,metal,[1,1.58,.65]);
      sides(s=>{
        cord(body,[[s*.115,.779,.137],[s*.097,.71,.195],[s*.049,.711-depth*.57,.22],[0,.691-depth,.222]],.005,metal);
        for(let i=0;i<3;i++)bead(body,[s*(.072-.022*i),.714-depth*(.4+i*.211),.225],.008,metal);
      });
      band(body,.25,.179,.145,.114,trim,.012);
      sides(s=>{
        cord(body,[[s*.028,.218,.155],[s*.118,.129,.134],[s*.181,.193,.044]],.004,metal);
        bead(body,[s*.118,.122,.134],.012,metal,[1,1.66,.89]);
      });
    }
    // 非对称窄战袍、分瓣裙和长前襟使用不同的外层裁片。
    const petals=['camellia','phoenix','butterfly'].includes(id);
    if(petals){
      const n=id==='phoenix'?10:8;
      for(let j=0;j<n;j++){
        const a=j*tau/n,shift=cos(a);
        fabric(skirt,'叠瓣外裳',(t,v)=>{
          const k=v*2-1,b=a+.22*t+k*(.362+.062*sin(t*PI)),r=.206+(.192+style.spread)*t;
          const drop=length*(.83-.215*shift+.068*sin(3*a))*(1-.194*k*k*t*t);
          return [sin(b)*r,.039-t*drop,cos(b)*(.188+.252*t)-.052*t];
        },24,12,j%2?robe:trim,{stride:u,flex:.157,pin:.13,edge,line:.94,phase:a});
      }
    }else{
      for(const s of [-1,1]){
        const end=id==='sirocco'?.621+s*.201:length*(.94+.067*s);
        ribbon(skirt,'绣边襕衫',[[s*.079,.074,.154],[s*.112,-.154,.196],[s*.164,-end*.56,.248],[s*.279,-end,.193]],
          leaf(.028,.042,.035),s===1?trim:silk,{edge,line:.86,flex:.115,stride:u,phase:s});
      }
    }
  }

  function dress(rig, skin, G, makeInkMat) {
    const T = root.THREE, u = rig.userData;
    const {headGroup: head, torsoGroup: body} = u;
    const {id} = skin;
    const shape = skin.base ? skin : costumeShapes[id];
    const bamboo = id === 'bamboo', mist = id === 'mist', lotus = skin.sex === '女';
    const gold = id === 'sun';
    const robe = skin.robe || ['#f6f5e1','#d3d9c8','#657f75'];
    const trim = skin.trim || ['#647f71','#3b5c51','#283d38'];
    const silk = skin.silk || ['#dce9dc','#aec5b5','#507d6e'];
    const metal = skin.metal || ['#f7d69a','#b48e47','#594227'];
    u.skinId = id;
    u.outfitKey = skin.key;
    u.costumeLayers = [];

    // 只替换骨骼下的可见网格。绑带、武器和活动道具继续使用原来的挂点。
    // 远距/同城道友跳过 5 只高精度手指骨架（保留原骨骼轻手与全部衣袍/广袖/斗笠/发型/染色，零观感损失省 4 万面/人）
    const isPeerLod = Boolean(u._peerLod);
    const hidden = new Set([
      ...G.hairLockGeos, G.hairCapGeo, G.legHemFlapL, G.legHemFlapR,
      ...(isPeerLod ? [] : [G.bootShaftGeo, G.bootTrimGeo, G.footSoleGeo, G.footToeGeo, G.handGeo, G.swordSealGeo]),
      G.skirtSideL, G.skirtSideR, G.skirtBackL, G.skirtBackR, G.skirtTrimL, G.skirtTrimR, G.skirtFront,
      G.cloakMainGeo, G.cloakLiningGeo, G.craneWingLGeo, G.craneWingRGeo,
      G.mantleRimGeo, G.mantleLowerGeo, G.mantleUpperGeo,
      G.wideSleeveDrapeL, G.wideSleeveDrapeR, G.bellSleeveGeo, G.piboArchGeo, G.piboTailLGeo, G.piboTailRGeo,
      G.ribbonLGeo, G.ribbonRGeo,
      G.torsoGeo, G.lapelGeo, G.goldPipingGeo, G.standCollarGeo,
      G.upperArmGeo, G.hipTunicGeo, G.beltGeo,
    ]);
    const dyes = new Map();
    function dye(colors, ...geometries) {
      for (const geo of geometries) dyes.set(geo, colors);
    }
    dye(trim, G.forearmGeo, G.sheathBodyGeo, G.thighGeo, G.jadeTasselGeo);
    dye(metal, G.bracerTrimGeo, G.beltClaspGeo, G.claspJadeGeo, G.jadeDiscGeo);
    if (bamboo) {
      dye(trim,G.sheathCordGeo);
      dye(metal,G.sheathTipGeo,G.sheathBandGeo);
    }
    const retiredMeshes = [];
    rig.traverse(mesh => {
      if (hidden.has(mesh.geometry)) {
        retiredMeshes.push(mesh);
        return;
      }
      const uniforms = mesh.material?.uniforms;
      const colors = dyes.get(mesh.geometry);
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
    if (!isPeerLod) {
      dressAnatomy(rig, id, trim, metal, makeInkMat);
    }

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
    hat.position.y = .310;
    head.add(hat);
    // 脸材质跨角色共享，逐次绘制时从本角色读取摘戴状态。
    head.getObjectByName('ink-portrait')?.traverse(piece => {
      piece.onBeforeRender = () => {
        piece.material.uniforms.brimShade.value = hat.visible ? (skin.base ? (id==='river'||id==='camellia'?.84:.19) : 1) : 0;
        piece.material.uniformsNeedUpdate = true;
      };
    });
    if(skin.base){
      dressSignature(u,hat,skin,fabric,ribbon,leaf,makeInkMat);
    }else{
    const radius = shape.brim, height = shape.crown;
    const brimY = a => -.033 + .010*Math.sin(2*a+.31) - .083*Math.cos(a);
    function crownSurface(r, v) {
      const a = v * Math.PI * 2;
      const wr = radius * r * (1 + .006 * Math.cos(a * 5 + .4));
      const cone = 1 - Math.pow(r,1.36) - .063*Math.sin(2*Math.PI*r);
      return [Math.sin(a)*wr, height*cone + brimY(a)*r +
        .0016*r*Math.cos(a*24), Math.cos(a)*wr*.92];
    }
    fabric(hat, '斗笠曲面', crownSurface, 28, 96, skin.hat||shape.hat, { wash:.28, weave:true, edge:metal[0] });
    fabric(hat, '收边', (t,v) => {
      const p = crownSurface(.971 + t*.031,v);
      p[1] += .0035 * Math.sin(t * Math.PI) + .001;
      return p;
    }, 4, 96, metal, {wash:.18});
    if (gold || lotus || mist) {
      fabric(hat, "帽顶纹样", (t,v) => {
        const pattern = lotus ? .08 * Math.sin(v * 8 * Math.PI) : 0;
        const p = crownSurface(.39 + pattern + t*.021, v);
        p[1] += .0028;
        return p;
      }, 3, 64, metal, {wash:.15});
    }
    const knot = new T.Mesh(new T.SphereGeometry(1, 18, 10), makeInkMat(pigment(metal)));
    knot.scale.set(.032, lotus ? .014 : .019, .032);
    knot.position.set(0,height-.004,0);
    hat.add(knot);
    fabric(hat, '透明侧纱', (t,v) => {
      const open = .82;
      const a = open + v * (2 * Math.PI - 2 * open);
      const drape = Math.sin(Math.PI * v) ** .46;
      const p = crownSurface(.968,a/(2*Math.PI));
      const flare = (.016 + .014*Math.sin(12*a+t*1.5))*t;
      return [p[0]+Math.sin(a)*flare, p[1]-(.126+.107*drape+.014*Math.sin(3*a))*t,
        p[2]+Math.cos(a)*flare-.018*t*t];
    }, 14, 72, silk, {flex:.045, opacity:.28, wash:.35, line:.5, edge:metal[0]});
    for (const s of [-1,1]) {
      const tie = crownSurface(.88, .5-s*.131);
      tie[1] -= .004;
      if (bamboo) {
        ribbon(hat, '笠带', [tie,[s*.287,-.19,-.27],
          [s*.309,-.41,-.33],[s*.393,-.65,-.57],[s*.359,-.75,-.68]],leaf(.013,.012),trim,
        {back:true, flex:.151, phase:s*1.3, line:.44, edge:silk[1]});
      } else {
        ribbon(hat, '笠带', [tie,[s*.29,-.27,-.23],
          [s*.43,-.59,-.34],[s*.37,-.87,-.59],[s*.47,-.96,-.76]],
        leaf(.016,.016), silk, {back:true, flex:.17, phase:s*1.4, line:.62, edge:metal[0]});
      }
    }

    }
    function strand(name, anchors, width, color, flex, phase, stream=false) {
      const curve = new T.CatmullRomCurve3(anchors.map(point => new T.Vector3(...point)));
      const rows = 32, columns = 12;
      // 发片的宽轴沿面颊展开，厚度沿法向。沿曲线平行移动截面，防止转弯时突然翻成细线。
      const frame = curve.computeFrenetFrames(rows,false);
      if (!stream) {
        const across = new T.Vector3(0,0,1).cross(frame.tangents[0]).normalize();
        const angle = Math.atan2(across.dot(frame.binormals[0]),across.dot(frame.normals[0]));
        for (let i=0;i<=rows;i++) {
          const theta = angle+.2*Math.sin(phase+i/rows*3);
          frame.normals[i].applyAxisAngle(frame.tangents[i],theta);
          frame.binormals[i].applyAxisAngle(frame.tangents[i],theta);
        }
      }
      const centers=frame.tangents.map((_,i)=>curve.getPointAt(i/rows));
      fabric(head,name,(t,v)=>{
        const step = Math.round(t*rows);
        const place = centers[step].clone();
        const angle = v*2*Math.PI;
        const radius = width(t);
        const ridge = 1+.043*Math.cos(5*angle+phase+t);
        place.addScaledVector(frame.normals[step],Math.cos(angle)*radius*ridge);
        place.addScaledVector(frame.binormals[step],Math.sin(angle)*radius*.42*ridge);
        return place.toArray();
      },rows,columns,color,{flex,phase,fiber:.88,wash:.19,stream,pin:stream ? .08 : .38});
    }

    if (lotus) {
      dressLotusHair(head,silk,fabric,strand,leaf,id);
    } else {
      dressSwordmanHair(head,skin.base||id,gold ? metal : trim,fabric,strand,leaf);
    }
    dressRobeTorso(body,robe,trim,silk,fabric);
    dressLayers(u,{robe,trim,silk,metal,shape},fabric,ribbon,leaf);
  }
  root.HeroWardrobe = {skins, resolve, select, configure, syncFromWorld, dress, buildFace, animateFabric, animateAnatomy, get current(){return current;}, get owned(){return Array.from(ownedSet);}};
})(window);
