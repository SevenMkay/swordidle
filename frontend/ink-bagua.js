// 太极八卦剑盘 · SVG。养成用原节点，演卦只保留本页的上下卦。
(function (root) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const seq = (n, fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
  // 从上到下绘制。实爻为阳，断爻为阴。上下卦的排列与剑脉方位分开。
  const trigrams = [
    ['gua_qian','乾','天','111'], ['gua_dui','兑','泽','011'],
    ['gua_li','离','火','101'], ['gua_zhen','震','雷','001'],
    ['gua_xun','巽','风','110'], ['gua_kan','坎','水','010'],
    ['gua_gen','艮','山','100'], ['gua_kun','坤','地','000']
  ];
  const byId = Object.fromEntries(trigrams.map(([id,char,sign,bits],i)=>[id,{i,char,sign,bits}]));
  // 行为上卦，列为下卦，名称仅供图谱显示。
  const pairs = [
    '乾为天 天泽履 天火同人 天雷无妄 天风姤 天水讼 天山遁 天地否',
    '泽天夬 兑为泽 泽火革 泽雷随 泽风大过 泽水困 泽山咸 泽地萃',
    '火天大有 火泽睽 离为火 火雷噬嗑 火风鼎 火水未济 火山旅 火地晋',
    '雷天大壮 雷泽归妹 雷火丰 震为雷 雷风恒 雷水解 雷山小过 雷地豫',
    '风天小畜 风泽中孚 风火家人 风雷益 巽为风 风水涣 风山渐 风地观',
    '水天需 水泽节 水火既济 水雷屯 水风井 坎为水 水山蹇 水地比',
    '山天大畜 山泽损 山火贲 山雷颐 山风蛊 山水蒙 艮为山 山地剥',
    '地天泰 地泽临 地火明夷 地雷复 地风升 地水师 地山谦 坤为地'
  ].map(row=>row.split(' '));
  // 四道合璧重卦占四正，其余按两仪分列。卦纹按卦名组合，父节点只决定修行路径。
  const seals = ['hex_jiji','hex_huan','hex_pure_kan','hex_yi','hex_qian','hex_pure_kun',
    'hex_tai','hex_pure_qian','hex_dayou','hex_xian','hex_pure_li','hex_guimei'];
  const at = (r,a) => [+(r*Math.sin(a*Math.PI/180)).toFixed(2), +(-r*Math.cos(a*Math.PI/180)).toFixed(2)];
  const arc = (r,a,b) => `M${at(r,a)}A${r} ${r} 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${at(r,b)}`;
  const band = (lo,hi,a,b) => `${arc(hi,a,b)}L${at(lo,b)}A${lo} ${lo} 0 ${b-a>180?1:0} 0 ${at(lo,a)}Z`;
  const g = (xy,content,rotate=0) => `<g transform="translate(${xy}) rotate(${rotate})">${content}</g>`;
  const text = (s,y,size,color,x=0,other='') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${other}>${esc(s)}</text>`;
  const path = (d,stroke,width=1,fill='none',opacity=1) => `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" opacity="${opacity}"/>`;
  const ring = (r,stroke,width=1,fill='none',opacity=1) => `<circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"/>`;
  const ink='#090909', paper='#fff', contrast='url(#bw-contrast)';
  const diamond = (r,a,size,color)=>g(at(r,a),path(`M0 -${size} L${size*.67} 0 0 ${size} -${size*.67} 0Z`,'none',0,color),a);
  const bars = (bits,w,h,color) => {
    const pitch=h/bits.length, t=pitch*.685, cut=w*.108;
    return seq(bits.length,i=>{
      const y=(i+.5)*pitch-(h+t)/2;
      const rect=(x,width)=>`<rect x="${x}" y="${y.toFixed(2)}" width="${width}" height="${t.toFixed(2)}" rx=".52" fill="${color}"/>`;
      return bits[i]==='1'?rect(-w/2,w):rect(-w/2,w/2-cut)+rect(cut,w/2-cut);
    });
  };
  // 宣纸与浓墨共用一个半圆分界，重卦跨中线时卦纹、卦名各用反色。
  const defs = `<defs>
    <radialGradient id="bw-paper" cx=".45" cy=".47" r=".55">
      <stop stop-color="#fff"/><stop offset=".79" stop-color="#fefefe"/><stop offset="1" stop-color="#eaeaea"/>
    </radialGradient>
    <radialGradient id="bw-black" cx=".42" cy=".47" r=".61">
      <stop stop-color="#050505"/><stop offset=".71" stop-color="#111"/><stop offset="1" stop-color="#040404"/>
    </radialGradient>
    <linearGradient id="bw-contrast" gradientUnits="userSpaceOnUse" x1="-1" x2="1">
      <stop offset=".5" stop-color="#080808"/><stop offset=".5" stop-color="#fff"/>
    </linearGradient>
    <linearGradient id="bw-fade" x2="0" y2="1">
      <stop stop-color="#131313"/><stop offset="1" stop-color="#131313" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bw-mist" x2="0" y2="1">
      <stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="bw-horizon"><circle r="197"/></clipPath>
    <path id="bw-brush" d="M-19 -3Q-20 -16 -5 -18Q12 -20 18 -10L15 -10Q22 -3 17 9L18 4Q15 16 0 18Q-15 18 -18 8L-15 10Q-21 5 -19 -3Z"/>
    <path id="bw-cranes" d="M0 0q6 -2 10 3q2 -6 10 -8Q13 -2 10 6Q5 1 0 0m-12 6q5 -1 8 3q2 -4 8 -5q-5 2 -8 8Q-7 7 -12 6m-12 -8q4 0 6 2q1 -4 6 -6Q-17 -2 -18 2Z"/>
  </defs>
  <style>
    .bagua-wheel-svg.bw {filter:drop-shadow(0 3px 5px #0002);overflow:visible;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    .bw text {font-family:"Songti SC","Noto Serif SC","Microsoft YaHei UI","PingFang SC",sans-serif;font-weight:600;text-rendering:geometricPrecision;text-anchor:middle;dominant-baseline:central;pointer-events:none}
    .bw [role="button"] {cursor:pointer;outline:none}
    .bw text[font-size="26"],.bw text[font-size="23"] {font-family:"Songti SC","SimSun",serif;font-weight:700}
    .bw .is-ring-4 text {font-weight:600}
    .bw .bw-label {font-family:"Songti SC","Noto Serif SC","SimSun",serif;font-weight:700}
    .bw .bw-ink text,.bw .bw-label {paint-order:stroke;stroke-width:.45}
    .bw .bw-decor,.bw .bw-ink {pointer-events:none}
    .bw .bw-active {opacity:0;transition:opacity .16s}
    .bw [role="button"]:hover > .bw-active {opacity:.13}
    .bw [role="button"]:active > .bw-active {opacity:.28}
    .bw [role="button"]:focus-visible > .bw-active {opacity:.44;stroke:currentColor;stroke-width:3}
    .bagua-wheel-svg.bw .bg-node {opacity:1;filter:none}
    .bw .bw-glisten {animation:bw-orbit 58s linear infinite;transform-box:fill-box;transform-origin:center}
    .bw .bw-flame {animation:bw-pulse 2.55s ease-in-out infinite alternate}
    @keyframes bw-orbit {to{transform:rotate(360deg)}}
    @keyframes bw-pulse {from{opacity:.55}to{opacity:1}}
    @media(prefers-reduced-motion:reduce){.bw .bw-glisten,.bw .bw-flame{animation:none}.bw .bw-active{transition:none}}
  </style>`;

  // 用远山、皴线和干笔残锋留出墨色层次。图形只生成一次，点卦时不重新取样。
  function landscape(side){
    const color=side<0?ink:paper;
    const wash=side<0?'url(#bw-fade)':'url(#bw-mist)';
    const ridge=(x,y,s,opacity,shape)=>`<g transform="translate(${x} ${y}) scale(${s})" opacity="${opacity}">
      ${path(shape+' V62H-90Z','none',0,wash)}
      ${path(shape,color,.72,'none',.84)}
      ${path('M-42 18l15 -14 -9 13 18 -20 -5 11 9 -4 -14 20 3 -11 -25 21ZM0 -23l-6 22 5 -6 -4 19 13 -21 -6 3 3 -10ZM34 8l14 18 -22 -15 4 1 -14 -21Z','none',0,wash,.7)}
      ${path('M-9 16l9 -17 -6 17M-44 25l5 -4M15 0l11 21 -6 -4 5 13M-59 30l-12 9',color,1.3,'none',.45)}
    </g>`;
    const first='M-90 32L-80 25 -74 26 -56 10 -52 15 -42 6 -35 8 -21 -7 -15 -6 -12 -12 -8 -13 0 -26 7 -19 10 -12 14 -13 19 -4 22 -4 33 6 39 5 47 15 53 13 55 17 62 18 80 36';
    const second='M-90 25L-75 18 -65 18 -58 12 -55 13 -40 -1 -33 5 -22 -9 -17 -6 -7 -14 1 -24 7 -11 13 -9 32 9 36 6 52 17 64 17 77 29';
    return `<g transform="scale(${side} 1)" fill="${color}">
      ${ridge(105,side*17-97,.84,.135,first)}
      ${ridge(144,side*17-70,.88,.12,second)}
      ${ridge(130,45,1.42,.14,second)}
      ${ridge(59,82,1.1,.12,first)}
      ${ridge(102,121,1.38,.19,first)}
      ${ridge(43,148,.91,.13,second)}
      <use href="#bw-cranes" transform="translate(99 ${side*12-95}) scale(.68)" opacity=".63"/>
      <use href="#bw-cranes" transform="translate(80 88) scale(.54)" opacity=".56"/>
      ${seq(11,j=>path(`M${17+j%4*14} ${115+j*6}q18 -1.8 ${79-j*3} 0q-19 1 -37 0`,'none',0,color,.09))}
    </g>`;
  }
  // 同一笔起落之间留出飞白，毛边沿圆弧走向收尖。
  function sweep(r,a,length,width,color){
    return seq(6,j=>{
      const start=a+j*2.4, end=a+length-j*(j%2?3:1);
      const radius=r+j*width/5;
      return path(`${arc(radius,start,end)}A${radius+width*.27} ${radius+width*.27} 0 0 0 ${at(radius+width*.25,start+4)}Z`,
        'none',0,color,.76-j*.087);
    });
  }
  function frame(){
    return `<g class="bw-decor">
      ${ring(224,ink,1.35,'url(#bw-paper)')}
      ${path('M0 -224A224 224 0 0 1 0 224Z','none',0,'url(#bw-black)')}
      <g clip-path="url(#bw-horizon)">${landscape(-1)}${landscape(1)}</g>
      ${ring(198,contrast,1.35)}${ring(201,contrast,.7,'none',.73)}${ring(222,contrast,.8)}
      ${sweep(222,201,115,5,ink)}${sweep(223,7,128,4,ink)}
      ${sweep(222,110,80,3,ink)}${sweep(224,298,70,2.7,ink)}
      ${seq(2,i=>`<g transform="scale(${i?1:-1} 1)" fill="${i?paper:ink}">
        ${seq(39,j=>{
          const r=213+(j*37%18),[x,y]=at(r,(j*73+8)%180);
          return `<circle cx="${x}" cy="${y}" r="${(j%7+1)*.18}" opacity=".45"/>`;
        })}
      </g>`)}
    </g>`;
  }
  const plate=frame();
  function button(key,label,body,attrs='',selected,cls=''){
    const pressed=selected===undefined?'':`aria-pressed="${selected}"`;
    return `<g class="${cls}" role="button" tabindex="0" data-bw-key="${esc(key)}" aria-label="${esc(label)}" ${pressed} ${attrs}>
      <title>${esc(label)}</title>${body}</g>`;
  }
  const action=(k,label,body,sel)=>button(k,label,body,`data-bw-action="${k}"`,sel);
  const highlight = (d,color=contrast)=>`<path d="${d}" fill="${color}" class="bw-active" pointer-events="none"/>`;
  function seal(x,y,k,caption,hint,selected=false){
    const d='M-22 -24 L-17 -29 H17 L22 -24 V24 L17 29 H-17 L-22 24Z';
    const base=path(d,selected?'#611e16':'#977345',1.2,selected?'url(#bw-red)':'url(#bw-ivory)');
    const inside=path('M-18 -21L-14 -25H14L18 -21V21L14 25H-14L-18 21Z',selected?'#e7c68b':'#aa874f',.9);
    const c=selected?cream:'#463525';
    return g([x,y],action(k,hint,`<rect x="-28" y="-30" width="56" height="60" fill="transparent"/>`+
      base+inside+text(caption[0],-11,19,c)+text(caption[1],10,19,c)+highlight(d),k==='trace'?selected:undefined));
  }
  function arrows(prev,next){
    return [-1,1].map((s,i)=>{
      const shape='M-21 0 Q-21 -20 0 -20 Q21 -20 21 0 Q21 20 0 20 Q-21 20 -21 0Z';
      const art=path(shape,'#a98754',1.15,'url(#bw-ivory)')+ring(17,'#a6874e',.8)+
        path(`M${-s*4} -8L${s*6} 0L${-s*4} 8`,'#724323',2.8)+highlight(shape);
      return g([s*198,195],button(i?'next':'prev',i?'同环下一位':'同环上一位',
        '<rect x="-30" y="-30" width="60" height="60" fill="transparent"/>'+art,
        `data-bagua-jump="${esc(i?next:prev)}"`));
    }).join('');
  }
  function center(selected){
    const R=54;
    const scales=seq(2,i=>g([0,0],seq(5,j=>{
      const color=i?'#fff0ba':'#986a31';
      return path(`M${-51+j*1.6} -2Q${-48+j*2.8} -40 ${-4-j*3} -50Q${-43+j*4} -35 ${-51+j*1.6} -2`,
        'none',0,color,.59-j*.067);
    })+path('M-47 5 Q-44 31 -17 39M-48 12 Q-43 27 -31 33',i?'#f6cd80':'#b29152',.94,'none',.82)+
      g([-41,-3],ring(1.34,'none',0,i?cream:'#ae7739')),i*180));
    // 阴中抱阳，阳中抱阴。
    const curl=seq(2,i=>g([0,0],seq(4,j=>path(
      `M${-47+j*2.1} 1Q${-44+j*2.5} 37 ${-2-j} 48Q-42 40 ${-47+j*2.1} 1`,
      'none',0,i?'#ebcb83':'#aa834b',.41-j*.069)),i*180));
    const core=ring(59,'#5a4122',1.6,brass)+ring(56,'#ffe5a2',1,'url(#bw-moon)')+
      path('M0 -54A54 54 0 0 1 0 54A27 27 0 0 0 0 0A27 27 0 0 1 0 -54Z','#b99250',1.2,'url(#bw-night)')+
      curl+scales+ring(R,'#543a1d',1.1)+ring(52.8,'#fada93',.75,'none',.82)+
      `<g class="bw-glisten"><circle r="57" fill="none" stroke="#ffecb6" stroke-width="1.9" stroke-dasharray="19 6 2 11 2 76"/></g>`+
      (selected==='taiji_core'?ring(59,coral,2.8):'')+`<circle class="bw-active" r="54" fill="#dfb952"/>`;
    const eyes=['yang_white','yin_black'].map((id,i)=>{
      const active=selected===id;
      return g([0,i?27:-27],button('eye'+i,i?'阴眼 · 选中阴仪':'阳眼 · 选中阳仪',
        ring(18,'none',0,'transparent')+ring(12,active?'#e2ac4c':'#c29552',active?2:1,'none',active?1:.59)+
        ring(9,gold,1.15,i?'url(#bw-night)':'url(#bw-moon)')+
        `<circle cx="-2.6" cy="-3" r="1.86" fill="#fff" opacity=".83"/><circle class="bw-active" r="14" fill="#fbac40"/>`,
        `data-bagua-jump="${id}"`,active));
    }).join('');
    return button('taiji_core','太极 · 本命剑胚',core,'data-bagua-select="taiji_core"',selected==='taiji_core','bg-node is-ring-0 is-lit'+(selected==='taiji_core'?' is-selected':''))+eyes;
  }
  function position(n){
    const angle=Number(n.angle)||0,slot=seals.indexOf(n.id);
    switch(Number(n.ring)){
      case 1:return [59,108,angle,21];
      case 2:return [59,108,Math.sign(angle)*(Math.abs(angle)<90?34.5:145.5),34.5];
      case 3:return [108,162,angle,22.5];
      default:return [162,209,slot===-1?angle:slot*30,15];
    }
  }
  function pairOf(n){
    const name=String(n.short||n.name||'').replace(/^[䷀-䷿]\s*/,'');
    for(let i=0;i<pairs.length;i++){
      const j=pairs[i].indexOf(name);
      if(j>=0)return [i,j];
    }
    return null;
  }
  function badge(n,selected){
    const [,hi,angle]=position(n);
    let mark='';
    if(n.can_unlock){
      const color=n.id===selected?'#fff1ae':n.polarity==='yin'?'#ffcb63':coral;
      mark=`<g class="bw-flame">${diamond(hi-1,angle,5.4,color)}</g>`;
    }
    if(!(n.unlocked&&n.max_lv>1))return mark;
    // 级别紧靠卦纹一侧，避开相邻两圈的文字。
    const offset=(Math.round(angle/90)*90-angle)*.63;
    return mark+g(at(hi-26,angle+offset),`<rect x="-14.5" y="-6.6" width="29" height="13.2" rx="5" fill="#192929" stroke="#e8c172"/>`+
      text(`${n.lv}/${n.max_lv}`,0,10.6,cream));
  }
  function node(n,selected,route,trace){
    const [lo,hi,a,half]=position(n);
    const r=(lo+hi)/2,i=Number(n.ring),current=n.id===selected;
    const yin=n.polarity==='yin',cross=n.polarity==='cross'||n.polarity==='both';
    const d=band(lo,hi,a-half,a+half), inset=band(lo+3,hi-3,a-half+1.22,a+half-1.22);
    const active=current||route.has(n.id),dim=trace&&!active,enabled=n.can_unlock||n.unlocked;
    const solid=current||cross||n.unlocked||(trace&&active);
    const c=solid||yin?cream:'#352617';
    const fill=current?'url(#bw-red)':trace&&active?(yin?'url(#bw-green)':'#825124'):n.unlocked?
      (yin?'#225b59':'#8c5228'):cross?'url(#bw-confluence)':yin?'url(#bw-depth)':'url(#bw-silk)';
    const detail=solid||yin?'#e5c17f':'#936530';
    const state=n.unlocked?'lit':n.can_unlock?'avail':'locked';
    const title=n.name||n.short||'';
    let body='';
    const trig=byId[n.id];
    if(i===1){
      const luminary=yin?path('M3 -5A5.7 5.7 0 1 0 5 3A5.4 5.4 0 0 1 3 -5Z','none',0,detail):
        ring(3.4,detail,.78,detail)+seq(8,j=>path(`M${at(4.6,j*45)}L${at(6.1,j*45)}`,detail,1.2));
      body=text(yin?'阴':'阳',2,26,c)+g([0,-17],luminary)+
        path('M-7 20Q0 17 7 20L0 21Z','none',0,detail);
    }else if(i===2){
      const glyph=String(n.name).split('·')[0].trim();
      const bits=({xiang_taiyang:'11',xiang_shaoyang:'10',xiang_shaoyin:'01',xiang_taiyin:'00'})[n.id];
      body=text(glyph,Math.abs(a)>90?-1:1,17.9,c);
      if(bits)body+=g([0,Math.abs(a)>90?15.1:-15.1],bars(bits,20,8,detail));
    }else if(trig){
      body=g([0,-10.2],bars(trig.bits,30,18.7,c))+text(trig.char,10.6,18.9,c);
    }else{
      const pair=pairOf(n);
      const name=pair?pairs[pair[0]][pair[1]]:'';
      const glyph=pair&&pair[0]!==pair[1]?name.slice(2):n.glyph||n.short;
      const hex=pair?bars(trigrams[pair[0]][3]+trigrams[pair[1]][3],17.6,19,detail):'';
      // 卦纹和卦名沿环的切线错开，保持字身直立。
      const [x,y]=at(1,a), side=Math.abs(x)>.7;
      const tangent=v=>side?[-y/x*v,v]:[v,-x/y*v];
      body=g(tangent(side?-9.8:glyph.length===1?-12:-18),hex)+
        g(tangent(side?9.8:11),text(glyph,0,16.4,c));
    }
    const art=path(d,'#8f723c',1.05,fill,solid?.99:.86)+
      path(inset,'none',0,'url(#bw-waves)',i===4?.13:.2)+
      path(inset,active||enabled?detail:'#ba9657',current?1.65:.94,'none',active||enabled?.98:.62)+
      (current?path(band(lo+1.6,hi-1.6,a-half+.55,a+half-.55),'#ffdc8e',1.7):'')+
      (active&&!current?path(arc(hi-3,a-half+2,a+half-2),yin?'#f8cb71':coral,2.7):'')+
      (i>=3?seq(2,j=>diamond(r,a+(j?1:-1)*(half-2.05),3.2,active?cream:gold)):'')+
      g(at(r,a),body);
    const label=title+(n.unlocked?'，已点亮':n.can_unlock?'，可点亮':'，未点亮');
    return button(n.id,label,`<path d="${d}" fill="transparent"/><g class="bw-ink" opacity="${dim?.39:1}">${art}</g>`+highlight(inset),
      `data-bagua-select="${esc(n.id)}"`, current,
      `bg-node is-ring-${i} is-${state} is-${yin?'yin':cross?'neutral':'yang'}${current?' is-selected':''}`);
  }
  // 错卦逐爻反转阴阳，综卦反读六爻。
  const inverse=(i,flip)=>trigrams.findIndex(t=>t[3]===(flip
    ? trigrams[i][3].replace(/[01]/g,b=>b==='1'?'0':'1')
    : [...trigrams[i][3]].reverse().join('')));
  function divination(nodes,view){
    const {upper,lower}=view;
    const name=pairs[upper][lower],match=nodes.find(n=>{
      const pair=+n.ring===4&&pairOf(n);
      return pair&&pair[0]===upper&&pair[1]===lower;
    });
    const choices=['upper','lower'].map((layer,j)=>trigrams.map(([id,char,sign,bits],i)=>{
      const a=nodes.find(n=>n.id===id)?.angle??(-157.5+45*i);
      const lo=j?101:161,hi=j?161:209,on=view[layer]===i;
      const yin=a>0,ink=on||yin?cream:'#382a17';
      const d=band(lo,hi,a-22.5,a+22.5);
      const [x,y]=at(1,a),shift=Math.abs(x)<.5?-8*x/y:0;
      const face=path(d,'#957748',1.15,on?(j?'url(#bw-green)':'url(#bw-red)'):yin?'url(#bw-depth)':'url(#bw-silk)',.97)+
        path(d,'none',0,'url(#bw-waves)',.18)+
        path(band(lo+3,hi-3,a-21.3,a+21.3),on?'#f6d88b':'#b09158',on?1.9:.94,'none',on?1:.62)+
        g(at((lo+hi)/2,a),g([-shift,-9.8],bars(bits,28,16.4,ink))+text(char+sign,9.2,j?17.3:16.4,ink,shift))+
        (on?diamond(hi-1,a,5.8,'#ffe8a5'):'')+highlight(d);
      return action(layer+i,(j?'下卦':'上卦')+' · '+char+'为'+sign,face,on);
    }).join('')).join('');
    const badge=match?button('locate','返回剑盘并查看'+name,
      `<rect x="-50" y="48" width="100" height="37" rx="16" fill="transparent"/>
       <rect x="-43" y="53" width="86" height="26" rx="13" stroke="#f4ce87" fill="url(#bw-red)"/>`+
       text('查看剑脉',65.5,14,cream)+`<rect class="bw-active" fill="#eac56d" x="-43" y="53" width="86" height="26" rx="13"/>`,
       `data-bagua-jump="${esc(match.id)}"`):text('卦象预览',65.5,15,'#dac496');
    const disk=ring(101,'#714c25',2.3,brass)+ring(97.5,'#ffdd91',1.2,'url(#bw-night)')+ring(93,'#b59659',.8)+
      text('外圈上卦 · 内圈下卦',-58,13.1,'#f0d59d')+
      g([-31,-24],bars(trigrams[upper][3],45,24,'#ffcb82'))+
      g([-31,5],bars(trigrams[lower][3],45,24,'#94e3cb'))+
      text('上 · '+trigrams[upper][1],-24,15.6,'#ffcb82',32)+text('下 · '+trigrams[lower][1],5,15.6,'#94e3cb',32)+
      text(name,34,23,'#fff7d7','0','aria-live="polite"');
    return choices+disk+badge+
      seal(-195,-191,'swap','互换','互换上下卦')+seal(195,-191,'return','回盘','返回剑盘',true)+
      seal(-195,191,'complement','错卦','错卦 · 六爻阴阳互换')+seal(195,191,'reverse','综卦','综卦 · 将六爻上下倒转');
  }

  function cultivation(nodes,selected,view){
    const lookup=new Map(nodes.map(n=>[n.id,n])),route=new Set();
    const visit=id=>{
      if(route.has(id)||!lookup.has(id))return;
      route.add(id);
      (lookup.get(id).parents||[]).forEach(visit);
    };
    visit(selected);
    // 沿前置关系描金，不让跨阴阳的连线遮住盘心。
    const cur=lookup.get(selected);
    const level=Number(cur?.ring)||1;
    const row=nodes.filter(n=>+n.ring===level).sort((a,b)=>position(a)[2]-position(b)[2]);
    const k=row.indexOf(cur);
    const steps=row.length?arrows(row[(k<0?0:k+row.length-1)%row.length].id,row[(k+1)%row.length].id):'';
    const sectors=nodes.filter(n=>+n.ring!==0).map(n=>node(n,selected,route,view.trace)).join('');
    const marks=nodes.filter(n=>+n.ring>0&&(!view.trace||route.has(n.id))).map(n=>badge(n,selected)).join('');
    return sectors+center(selected)+'<g class="bw-decor">'+marks+'</g>'+
      seal(-195,-191,'trace','溯源',view.trace?'显示全部卦位':'高亮关联的前置剑脉',view.trace)+
      seal(195,-191,'divine','演卦','演卦 · 组合上下卦',true)+steps;
  }
  const ornaments=`<g class="bw-decor" stroke="#a87e3f" stroke-width="1.5" opacity=".68">
    ${seq(2,i=>`<g transform="scale(${i?-1:1},1)">
      <use href="#bw-cloud" transform="translate(127 -197) scale(.54)"/>
      <use href="#bw-cloud" transform="translate(117 204) scale(.73)"/>
      <use href="#bw-cloud" transform="translate(187 138) scale(.48)"/>
      <use href="#bw-cloud" transform="translate(180 -131) scale(.55)"/>
    </g>`)}
  </g>`;
  let lastNodes=[],lastSelected='';
  const view={trace:false,preview:false,upper:0,lower:7};
  function reset(){view.preview=false;view.trace=false;}
  function render(nodes,selected){
    if(selected!==lastSelected)view.preview=false;
    lastNodes=nodes;lastSelected=selected;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="bagua-wheel-svg bw" viewBox="-230 -230 460 460" role="group"
      aria-label="${view.preview?'六十四卦演卦预览':'太极八卦剑盘'}" data-bw-mode="${view.preview?'preview':'wheel'}">
      ${defs}${ornaments}${plate}${view.preview?divination(nodes,view):cultivation(nodes,selected,view)}
    </svg>`;
  }
  function activate(key){
    switch(key){
      case 'trace': view.trace=!view.trace; break;
      case 'divine':{
        const choice=lastNodes.find(n=>n.id===lastSelected);
        const base=byId[lastSelected]?.i;
        [view.upper,view.lower]=pairOf(choice||{})??(base!==undefined?[base,base]:[view.upper,view.lower]);
        view.preview=true;
        break;
      }
      case 'return':view.preview=false;break;
      case 'swap':[view.upper,view.lower]=[view.lower,view.upper];break;
      case 'complement':[view.upper,view.lower]=[inverse(view.upper,true),inverse(view.lower,true)];break;
      case 'reverse':[view.upper,view.lower]=[inverse(view.lower,false),inverse(view.upper,false)];break;
      default:{
        const m=/^(upper|lower)([0-7])$/.exec(key);
        if(m)view[m[1]]=Number(m[2]);
      }
    }
  }
  if(root.document){
    // 选择卦位会刷新整个抽屉。键盘操作后恢复原地焦点。
    const focus=key=>root.document.querySelector('.bagua-wheel-svg [data-bw-key="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
    root.document.addEventListener('click',event=>{
      const target=event.target.closest?.('.bw [data-bw-key]');
      if(!target){
        if(event.target.closest?.('[data-cult-seg],[data-bagua-step],[data-tab],[data-drawer]'))reset();
        return;
      }
      const key=target.dataset.bwAction;
      if(key){
        activate(key);
        target.closest('.bw').outerHTML=render(lastNodes,lastSelected);
        if(!event.detail)focus(({divine:'return',return:'divine'})[key]||key);
      }else{
        view.preview=false;
        if(!event.detail)requestAnimationFrame(()=>focus(target.dataset.baguaJump||target.dataset.baguaSelect));
      }
    },true);
    root.document.addEventListener('keydown',event=>{
      const target=event.target.closest?.('.bw [data-bw-key]');
      if(!target)return;
      const wheel=target.closest('.bw');
      const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
      if(event.key==='Enter'||event.key===' '){
        if(!event.repeat)target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      }else if(event.key==='Escape'&&view.preview){
        wheel.querySelector('[data-bw-action="return"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
      }else if(keys.includes(event.key)){
        const focusable=[...wheel.querySelectorAll('[data-bw-key]')];
        const delta=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;
        focusable[(focusable.indexOf(target)+delta+focusable.length)%focusable.length].focus({preventScroll:true});
      }else return;
      event.preventDefault();event.stopPropagation();
    },true);
  }
  root.InkBagua={render,bars,byId};
})(window);
