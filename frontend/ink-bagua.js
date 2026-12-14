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
  const ink='#211f1d', paper='#fff3da', contrast='url(#bw-contrast)';
  const bars = (bits,w,h,color) => {
    const pitch=h/bits.length, t=pitch*.685, cut=w*.108;
    return seq(bits.length,i=>{
      const y=(i+.5)*pitch-(h+t)/2;
      const rect=(x,width)=>`<rect x="${x}" y="${y.toFixed(2)}" width="${width}" height="${t.toFixed(2)}" rx=".52" fill="${color}"/>`;
      return bits[i]==='1'?rect(-w/2,w):rect(-w/2,w/2-cut)+rect(cut,w/2-cut);
    });
  };
  // 奶白宣纸与玄墨分别铺底。固定噪声种子，切换卦位时纸纹和墨晕不会跳动。
  const defs = `<defs>
    <radialGradient id="bw-paper" cx=".33" cy=".39" r=".69">
      <stop stop-color="#fffbf1"/><stop offset=".28" stop-color="#fff7e7"/>
      <stop offset=".61" stop-color="#f8eed9"/><stop offset=".85" stop-color="#eddec3"/>
      <stop offset="1" stop-color="#d6bfa0"/>
    </radialGradient>
    <radialGradient id="bw-black" cx=".18" cy=".28" r=".84">
      <stop stop-color="#383b3b"/><stop offset=".28" stop-color="#17191a"/>
      <stop offset=".62" stop-color="#080a0c"/><stop offset=".87" stop-color="#292b2b"/>
      <stop offset="1" stop-color="#101011"/>
    </radialGradient>
    <radialGradient id="bw-pearl" cx=".31" cy=".23" r=".82">
      <stop stop-color="#fffcf4"/><stop offset=".67" stop-color="#fcefd9"/><stop offset="1" stop-color="#d6bc96"/>
    </radialGradient>
    <radialGradient id="bw-drop" cx=".34" cy=".22" r=".8">
      <stop stop-color="#444446"/><stop offset=".51" stop-color="#16171a"/><stop offset="1" stop-color="#050607"/>
    </radialGradient>
    <linearGradient id="bw-haze" gradientUnits="userSpaceOnUse" x1="-1" x2="1">
      <stop offset=".5" stop-color="#b28a58"/><stop offset=".5" stop-color="#c3c3bd"/>
    </linearGradient>
    <linearGradient id="bw-grain" gradientUnits="userSpaceOnUse" x1="-1" x2="1">
      <stop offset=".5" stop-color="#663e15"/><stop offset=".5" stop-color="#f9f7ef"/>
    </linearGradient>
    <clipPath id="bw-edge"><circle r="222"/></clipPath>
    <clipPath id="bw-core"><circle r="58"/></clipPath>
    <filter id="bw-wash" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".013 .02" numOctaves="4" seed="22" result="cloud"/>
      <feColorMatrix in="cloud" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.3 0 0 0 -.86" result="wet"/>
      <feComposite in="SourceGraphic" in2="wet" operator="in"/>
    </filter>
    <filter id="bw-tooth" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".43 .55" numOctaves="3" seed="8"/>
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -1.29" result="fiber"/>
      <feComposite in="SourceGraphic" in2="fiber" operator="in"/>
    </filter>
    <filter id="bw-bleed" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".025 .039" numOctaves="4" seed="5" result="paper"/>
      <feDisplacementMap in="SourceGraphic" in2="paper" scale="28" xChannelSelector="R" yChannelSelector="B"/>
    </filter>
    ${seq(2,i=>`<linearGradient id="bw-${i?'reverse':'contrast'}" gradientUnits="userSpaceOnUse" x1="-1" x2="1">
      <stop offset=".5" stop-color="${i?paper:ink}"/><stop offset=".5" stop-color="${i?ink:paper}"/>
    </linearGradient>`)}
  </defs>
  <style>
    .bagua-wheel-svg.bw {filter:drop-shadow(0 3px 4px rgba(66,45,24,.12));overflow:visible;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none}
    .bw text {font-family:"Songti SC","Noto Serif SC","Microsoft YaHei UI","PingFang SC",sans-serif;text-rendering:geometricPrecision;text-anchor:middle;dominant-baseline:central;pointer-events:none}
    .bw [role="button"] {cursor:pointer;outline:none}
    .bw .bw-decor,.bw .bw-ink {pointer-events:none}
    .bw .bw-active {opacity:0;transition:opacity .16s}
    @media (hover:hover) {.bw [role="button"]:hover > .bw-active {opacity:.1}}
    .bw [role="button"]:active > .bw-active {opacity:.22}
    .bw [role="button"]:focus-visible > .bw-active {opacity:.38;stroke:#888;stroke-width:3}
    .bagua-wheel-svg.bw .bg-node {opacity:1;filter:none}
    .bw .bw-reading {animation:bw-show .2s ease-out}
    @keyframes bw-show {from{opacity:0}to{opacity:1}}
    @media(prefers-reduced-motion:reduce){.bw .bw-reading{animation:none}.bw .bw-active{transition:none}}
    .web-drawer-body:has(.bagua-wheel-svg.bw) {scrollbar-gutter:stable}
    .bagua-wheel-wrap:has(> .bw:not([data-bw-info="node"])) ~ .bagua-dock {display:none}
  </style>`;

  // 笔腹随弧线压下、收尖。淡墨打底，几缕窄笔在水痕边缘留白。
  function brush(r,a,length,width,color,opacity){
    const points=[];
    for(let i=0;i<=18;i++){
      const t=i/18, depth=Math.sin(Math.PI*t)*(1+.22*Math.sin(8*t));
      points.push(at(r-width*depth,a+length*t));
    }
    return path(arc(r,a,a+length)+'L'+points.reverse().join(' ')+'Z','none',0,color,opacity);
  }
  function flyWhite(r,a,length,color,alpha){
    return seq(7,j=>brush(r-j*1.42,a+(j*13)%17,length-(j*7)%21,1+j%3*.42,color,alpha*(1-.08*j)));
  }
  const plate=`<g class="bw-decor">
    ${ring(222,'none',0,'url(#bw-paper)')}
    ${path('M0 -222A222 222 0 0 1 0 222Z','none',0,'url(#bw-black)')}
    <g clip-path="url(#bw-edge)">
      <g filter="url(#bw-bleed)">
        ${brush(221,3,135,51,'#030507',.75)}
        ${brush(188,4,93,25,'#a4a5a2',.23)}
        ${brush(180,4,80,16,'#101113',.72)}
        ${brush(163,37,132,48,'#46494a',.57)}
        ${brush(159,42,97,21,'#06080a',.94)}
        ${brush(138,60,109,29,'#a4a5a1',.23)}
        ${brush(115,4,133,32,'#030508',.9)}
        ${brush(100,78,90,26,'#969792',.21)}
        ${brush(205,94,70,20,'#afb2b0',.18)}
        ${brush(195,102,69,24,'#060709',.64)}
        ${brush(211,181,146,43,'#b28759',.12)}
        ${brush(195,200,120,42,'#fff9ee',.64)}
        ${brush(151,210,123,20,'#c49a65',.17)}
        ${brush(122,200,134,37,'#fffbf1',.56)}
        ${brush(176,274,82,17,'#b28b5c',.13)}
      </g>
      <rect x="-223" y="-223" width="446" height="446" fill="url(#bw-haze)" filter="url(#bw-wash)" opacity=".31"/>
      ${flyWhite(197,12,75,'#ece6d9',.16)}${flyWhite(151,93,78,'#edeae1',.15)}
      ${flyWhite(217,210,111,'#85613b',.12)}${flyWhite(103,290,56,'#ac8051',.09)}
      <rect x="-223" y="-223" width="446" height="446" fill="url(#bw-grain)" filter="url(#bw-tooth)" opacity=".059"/>
    </g>
    ${ring(222,ink,1.25)}${ring(219,contrast,.92,'none',.66)}
    ${brush(224.2,186,131,3.1,ink,.92)}${brush(224.5,5,126,3.7,ink,.88)}
    ${brush(222.8,295,83,1.8,ink,.85)}${brush(223,106,97,2.2,ink,.81)}
    ${ring(198,contrast,1.14,'none',.57)}
    ${ring(153,contrast,1,'none',.45)}
    ${ring(104,contrast,1,'none',.45)}
  </g>`;
  const fish=`<g clip-path="url(#bw-core)">
    ${ring(58,'none',0,'url(#bw-paper)')}
    ${path('M0 -58A58 58 0 0 1 0 58A29 29 0 0 0 0 0A29 29 0 0 1 0 -58Z','none',0,'url(#bw-black)')}
    <circle r="59" fill="url(#bw-haze)" filter="url(#bw-wash)" opacity=".26"/>
    ${flyWhite(56.5,5,104,'#e5dfcf',.31)}${flyWhite(56.6,186,108,'#9c744b',.25)}
    ${brush(58,6,142,2.4,'#fff2db',.61)}${brush(58,183,152,2.7,'#423322',.78)}
  </g>`;
  function button(key,label,body,attrs='',selected,cls=''){
    const pressed=selected===undefined?'':`aria-pressed="${selected}"`;
    return `<g class="${cls}" role="button" tabindex="0" data-bw-key="${esc(key)}" aria-label="${esc(label)}" ${pressed} ${attrs}>
      ${body}</g>`;
  }
  const action=(k,label,body,sel)=>button(k,label,body,`data-bw-action="${k}"`,sel);
  const highlight = (d,color=contrast)=>`<path d="${d}" fill="${color}" class="bw-active" pointer-events="none"/>`;
  // 只保留四角的操作图标，用可访问名称描述用途。
  const icons={
    trace:'M0 7V1M-9 -5V0H9V-5M0 0V-5M-12 -8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M-3 -8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M6 -8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M-3 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    divine:'M-10 -9H10M-10 -3H-3M3 -3H10M-10 3H10M-10 9H-3M3 9H10',
    prev:'M4 -9L-5 0L4 9', next:'M-4 -9L5 0L-4 9',
    swap:'M-11 -5H10L4 -11M11 5H-10L-4 11',
    return:'M-10 -4H4A7 7 0 0 1 4 10H-5M-3 -11L-10 -4L-3 3',
    complement:'M0 -11A11 11 0 1 1 0 11A11 11 0 1 1 0 -11Z',
    reverse:'M-10 -1A10 10 0 0 1 8 -6L10 -3M10 -10V-3H3M10 1A10 10 0 0 1 -8 6L-10 3M-10 10V3H-3'
  };
  function control(x,y,key,label,on=false,jump){
    const c=on?paper:ink;
    const art=`<rect x="-30" y="-30" width="60" height="60" fill="transparent"/>
      ${ring(21.5,ink,1.2,on?'url(#bw-drop)':'url(#bw-paper)',.96)}
      <path d="${icons[key]}" fill="none" stroke="${c}" stroke-width="${key==='divine'?3:2.1}" stroke-linecap="round" stroke-linejoin="round"/>
      ${key==='complement'?path('M0 -11A11 11 0 0 1 0 11Z','none',0,c):''}
      <circle r="22" fill="${c}" class="bw-active"/>`;
    return g([x,y],jump?button(key,label,art,`data-bagua-jump="${esc(jump)}"`):
      action(key,label,art,key==='trace'?on:undefined));
  }
  function arrows(prev,next){
    return control(-195,191,'prev','同环上一位',false,prev)+control(195,191,'next','同环下一位',false,next);
  }
  function center(selected){
    const active=selected==='taiji_core';
    const core=ring(62,contrast,active?2.8:1.1,'none',active?1:.55)+
      fish+
      ring(58,contrast,1.2)+`<circle class="bw-active" r="58" fill="#888"/>`;
    const eyes=['yang_white','yin_black'].map((id,i)=>{
      const on=selected===id,c=i?ink:paper;
      return g([0,i?29:-29],button('eye'+i,i?'阴眼 · 阴仪':'阳眼 · 阳仪',
        ring(20,'none',0,'transparent')+(on?ring(15,c,1.4):'')+
        ring(10,'none',0,i?'url(#bw-drop)':'url(#bw-pearl)')+`<circle r="17" class="bw-active" fill="${c}"/>`,
        `data-bagua-jump="${id}"`,on));
    }).join('');
    return button('taiji_core','太极 · 本命剑胚',core,'data-bagua-select="taiji_core"',active,'bg-node is-ring-0 is-lit'+(active?' is-selected':''))+eyes;
  }
  function position(n){
    const angle=Number(n.angle)||0,slot=seals.indexOf(n.id);
    switch(Number(n.ring)){
      case 1:return [62,104,angle,21];
      case 2:return [62,104,Math.sign(angle)*(Math.abs(angle)<90?34.5:145.5),34.5];
      case 3:return [104,153,angle,22.5];
      case 4:return [153,198,slot===-1?angle:slot*30,15];
      case 5:return [n.sub_ring==='outer'?153:104,n.sub_ring==='outer'?153:104,angle,8];
      default:return [198,229,Number(n.branch_idx??0)*30-180,15];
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
  // 子起一阳，午起一阴，逐月自下而上变爻。入口只替换演卦的图形。
  const trigramIndex=bits=>trigrams.findIndex(t=>t[3]===bits);
  const months=Array.from('子丑寅卯辰巳午未申酉戌亥',(char,i)=>{
    const count=1+i%6;
    const bits=(i<6?'0':'1').repeat(6-count)+(i<6?'1':'0').repeat(count);
    const upper=trigramIndex(bits.slice(0,3)),lower=trigramIndex(bits.slice(3));
    return {char,upper,lower,name:pairs[upper][lower]};
  });
  // 十二地支缩为一圈月相：演卦模式预览十二消息卦，修行模式为外圈十二基础卦点（可点亮升层）。
  function branches(view,nodes,selected,route,trace){
    const branchByIdx=new Map();
    for(const n of (nodes||[])){
      if(+n.ring===6 && n.branch_idx!==undefined) branchByIdx.set(Number(n.branch_idx),n);
    }
    return months.map(({char,upper,lower,name},i)=>{
      const a=i*30-180,d=band(198,229,a-15,a+15);
      const phase=(i%6+1)/6, r=7.6, rx=Math.abs(1-2*phase)*r;
      const limb=`M0 -${r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${phase>.5?1:0} 0 -${r}Z`;
      const c=i<6?ink:paper, back=i<6?'url(#bw-pearl)':'url(#bw-drop)';
      if(view.preview || !branchByIdx.has(i)){
        const on=view.preview&&view.upper===upper&&view.lower===lower;
        const face=g(at(210,a),ring(r,c,1.2,back)+path(limb,'none',0,c)+
          (on?ring(10.2,i%6===0?contrast:c,1.7):''));
        return action('month'+i,`${char} · ${name}，查看消息卦`,
          path(d,'none',0,'transparent')+face+highlight(d),on);
      }
      const n=branchByIdx.get(i), current=n.id===selected, active=route&&route.has(n.id);
      const st=n.unlocked?'lit':n.can_unlock?'avail':'locked';
      const ringClr=i%6===0?contrast:c;
      const halo=current?ring(12.2,ringClr,2.2):(n.unlocked?ring(10.8,ringClr,1.6):(n.can_unlock?`<circle r="11.2" fill="none" stroke="${contrast}" stroke-width="1.5" stroke-dasharray="2.8 2"/>`:''));
      const lvBadge=n.unlocked?`<text x="0" y="${r+7.2}" text-anchor="middle" font-size="6.8" font-weight="800" fill="${ringClr}">${n.lv}</text>`:(n.can_unlock?`<circle cx="0" cy="${r+3.4}" r="2.0" fill="${contrast}"/>`:'');
      const face=g(at(210,a),ring(r,c,1.25,back)+path(limb,'none',0,c)+halo+lvBadge);
      const label=`${n.name||char+' · '+name}${n.lv?` Lv.${n.lv}/${n.max_lv}`:''}${n.unlocked?'，已点亮':n.can_unlock?'，可点亮':'，未点亮'}`;
      return button(n.id,label,path(d,'none',0,'transparent')+`<g class="bw-ink" opacity="${trace&&!active?.2:1}">${face}</g>`+highlight(d),
        `data-bagua-select="${esc(n.id)}"`,current,
        `bg-node is-ring-6 is-minor is-${st} is-${n.polarity==='yin'?'yin':'yang'}${current?' is-selected':''}`);
    }).join('');
  }
  // 环线基础脉窍珠点（16 枚基础卦点：内环 r=104 与外环 r=153 交界珠，纯基础加伤害/属性）
  function minorPearl(n,selected,route,trace){
    const rPos=n.sub_ring==='outer'?153:104, a=Number(n.angle)||0, current=n.id===selected;
    const active=route.has(n.id), st=n.unlocked?'lit':n.can_unlock?'avail':'locked';
    const isDarkSide=a>0&&a<180;
    const strokeClr=isDarkSide?paper:ink, fillOff=isDarkSide?'#252728':'#f8eed9', fillOn=isDarkSide?'url(#bw-pearl)':'url(#bw-drop)';
    const dotClr=isDarkSide?ink:paper;
    const label=`${n.name||n.short||'基础窍'}${n.lv?` Lv.${n.lv}/${n.max_lv}`:''}${n.unlocked?'，已点亮':n.can_unlock?'，可点亮':'，未点亮'}`;
    const body=`<circle r="15" fill="transparent"/>`+
      `<g class="bw-ink" opacity="${trace&&!active?.22:1}">`+
      (current?ring(11.0,contrast,2.2):'')+
      (n.can_unlock&&!current?`<circle r="9.8" fill="none" stroke="${contrast}" stroke-width="1.5" stroke-dasharray="2.6 2"/>`:'')+
      ring(n.unlocked?7.6:6.4,strokeClr,n.unlocked?1.6:1.25,n.unlocked?fillOn:fillOff,n.unlocked?1:(n.can_unlock?.98:.78))+
      (n.unlocked?`<text x="0" y="2.4" text-anchor="middle" font-size="7.2" font-weight="800" fill="${dotClr}">${n.lv}</text>`:(n.can_unlock?`<circle r="2.2" fill="${contrast}"/>`:''))+
      `</g><circle r="10.5" fill="${strokeClr}" class="bw-active"/>`;
    return g(at(rPos,a),button(n.id,label,body,`data-bagua-select="${esc(n.id)}"`,current,
      `bg-node is-ring-5 is-minor is-${st} is-${n.polarity==='yin'?'yin':'yang'}${current?' is-selected':''}`));
  }
  // 卦爻按从上至下的次序绘制，上爻朝外。重卦上下各三爻，中间留白。
  const images={xiang_taiyang:'11',xiang_shaoyang:'10',xiang_shaoyin:'01',xiang_taiyin:'00'};
  function sigil(n,a){
    const c=a===0?contrast:a===180?'url(#bw-reverse)':a>0&&a<180?paper:ink;
    if(+n.ring===1){
      if(n.polarity==='yin')return path('M3 -11A11.5 11.5 0 1 0 11 6A11 11 0 0 1 3 -11Z','none',0,c);
      return ring(6.6,'none',0,c)+seq(8,j=>path(`M${at(9,j*45)}L${at(12.5,j*45)}`,c,1.85));
    }
    if(images[n.id])return g([0,0],bars(images[n.id],23,13,c),a);
    const trig=byId[n.id];
    if(trig)return g([0,0],bars(trig.bits,35,24,c),a);
    const pair=pairOf(n);
    if(!pair)return '';
    return g([0,0],pair.map((index,j)=>g([0,j?6.7:-6.7],bars(trigrams[index][3],22,11.5,c))).join(''),a);
  }
  function sector(lo,hi,a,half,current,lit,linked){
    const span=half*.64;
    const edge=lit?path(arc(lo+1.8,a-span,a+span),contrast,1.6):'';
    if(!current&&!linked)return edge;
    const mark=current?path(band(lo+2,hi-2,a-half+1,a+half-1),'none',0,contrast,.095):'';
    return edge+mark+path(arc(hi-2.5,a-span,a+span),contrast,current?3.5:2.3);
  }
  function node(n,selected,route,trace){
    const [lo,hi,a,half]=position(n), current=n.id===selected;
    const d=band(lo,hi,a-half,a+half),active=route.has(n.id);
    const state=n.unlocked?'lit':n.can_unlock?'avail':'locked';
    const label=(n.name||n.short||'')+(n.unlocked?'，已点亮':n.can_unlock?'，可点亮':'，未点亮');
    const available=n.can_unlock&&!current&&!n.unlocked?
      path(arc(hi-1.3,a-4.5,a+4.5),contrast,1.9):'';
    const art=sector(lo,hi,a,half,current,n.unlocked,trace&&active)+available+g(at((lo+hi)/2,a),sigil(n,a));
    return button(n.id,label,`<path d="${d}" fill="transparent"/><g class="bw-ink" opacity="${trace&&!active?.19:1}">${art}</g>`+highlight(d),
      `data-bagua-select="${esc(n.id)}"`,current,
      `bg-node is-ring-${Number(n.ring)} is-${state} is-${n.polarity==='yin'?'yin':n.polarity==='yang'?'yang':'neutral'}${current?' is-selected':''}`);
  }
  // 错卦逐爻反转阴阳，综卦反读六爻。
  const inverse=(i,flip)=>trigramIndex(flip
    ? trigrams[i][3].replace(/[01]/g,b=>b==='1'?'0':'1')
    : [...trigrams[i][3]].reverse().join(''));
  // 演卦时六爻自下而上排成一卦，每行保留独立的整条点按范围。
  function lines(upper,lower){
    const bits=trigrams[upper][3]+trigrams[lower][3];
    return seq(6,i=>{
      const line=6-i,solid=bits[i]==='1',pos='初二三四五上'[line-1];
      const d='M-50 -15H50V15H-50Z';
      return g([0,(i-2.5)*30+(i<3?-3:3)],action('yao'+line,`${pos}爻 · ${solid?'阳变阴':'阴变阳'}`,
        path(d,'none',0,'transparent')+bars(bits[i],78,16,contrast)+highlight(d),solid));
    });
  }
  function divination(nodes,view){
    const {upper,lower}=view;
    const choices=['upper','lower'].map((layer,j)=>trigrams.map(([id,char,sign,bits],i)=>{
      const a=nodes.find(n=>n.id===id)?.angle??(-157.5+45*i);
      const lo=j?104:153,hi=j?153:198,on=view[layer]===i;
      const c=a>0?paper:ink;
      const d=band(lo,hi,a-22.5,a+22.5);
      const art=g(at((lo+hi)/2,a),bars(bits,j?32:36,22,c),a);
      const face=path(d,'none',0,'transparent')+sector(lo,hi,a,22.5,on,false,false)+art+highlight(d);
      return action(layer+i,(j?'下卦':'上卦')+' · '+char+'为'+sign,face,on);
    }).join('')).join('');
    return choices+lines(upper,lower)+
      control(-195,-191,'swap','互换上下卦')+control(195,-191,'return','返回剑盘',true)+
      control(-195,191,'complement','错卦 · 反转阴阳')+control(195,191,'reverse','综卦 · 倒转六爻');
  }

  function cultivation(nodes,selected,view,routeOut){
    const lookup=new Map(nodes.map(n=>[n.id,n])),route=routeOut||new Set();
    const visit=id=>{
      if(route.has(id)||!lookup.has(id))return;
      route.add(id);
      (lookup.get(id).parents||[]).forEach(visit);
    };
    visit(selected);
    // 仅强调前置卦位，避免连线遮住盘心。
    const cur=lookup.get(selected);
    const level=Number(cur?.ring)||1;
    const row=nodes.filter(n=>+n.ring===level && (level!==5 || n.sub_ring===cur?.sub_ring)).sort((a,b)=>position(a)[2]-position(b)[2]);
    const k=row.indexOf(cur);
    const steps=row.length?arrows(row[(k<0?0:k+row.length-1)%row.length].id,row[(k+1)%row.length].id):'';
    const show=view.inspect||view.trace?selected:'';
    const sectors=nodes.filter(n=>+n.ring>=1&&+n.ring<=4).map(n=>node(n,show,route,view.trace)).join('');
    const pearls=nodes.filter(n=>+n.ring===5).map(n=>minorPearl(n,show,route,view.trace)).join('');
    return sectors+pearls+center(show)+
      control(-195,-191,'trace',view.trace?'显示全部卦位':'溯源 · 查看前置剑脉',view.trace)+
      control(195,-191,'divine','演卦 · 组合上下卦',true)+steps;
  }
  let lastNodes=[],lastSelected='';
  // 说明只在点击后展开到圆盘下方，原本的节点详情和点亮按钮仍由修行面板负责。
  const meaning={
    taiji_core:['太极','阴阳相抱，两仪由此分化。'],
    yang_white:['阳仪','白鱼为阳，黑鱼中的白眼也属阳。'],
    yin_black:['阴仪','黑鱼为阴，白鱼中的黑眼也属阴。'],
    xiang_taiyang:['太阳','上下皆为阳爻，阳气最盛。'],
    xiang_shaoyang:['少阳','下阴上阳，阴中生阳。'],
    xiang_shaoyin:['少阴','下阳上阴，阳中生阴。'],
    xiang_taiyin:['太阴','上下皆为阴爻，阴气最盛。']
  };
  const guaMeaning=[
    '三爻皆阳，天行刚健。','上爻为阴，泽面开阔。',
    '外实中虚，火光向上。','一阳生于下，春雷初动。',
    '一阴生于下，风入无形。','中间一阳，如水行于深谷。',
    '上爻为阳，山止于巅。','三爻皆阴，大地承载万物。'
  ];
  const view={trace:false,preview:false,inspect:false,upper:0,lower:7,action:''};
  function reset(){view.preview=false;view.trace=false;view.inspect=false;view.action='';}
  const wheelTitle=()=>view.preview?'六十四卦演卦预览':'太极八卦剑盘';
  const wheelMode=()=>view.preview?'preview':'wheel';
  const infoMode=()=>view.preview?'pair':view.inspect?'node':'off';
  const box=()=>`-230 -230 460 ${infoMode()==='off'?460:526}`;
  function explainPair(upper,lower){
    const [,a,x]=trigrams[upper],[,b,y]=trigrams[lower];
    return `上卦为${a}（${x}），下卦为${b}（${y}）。`;
  }
  function explainNode(n){
    if(meaning[n.id])return meaning[n.id];
    const trig=byId[n.id];
    if(trig)return [trig.char+'卦 · 核心点位',trig.char+'为'+trig.sign+'，'+guaMeaning[trig.i]];
    if(+n.ring===5||+n.ring===6){
      const lvStr=n.max_lv>1?` Lv.${n.lv||0}/${n.max_lv}`:'';
      const d=String(n.desc||'基础卦点，纯粹增强基础属性。').replace(/^[^：]+：\s*/,'');
      return [`${n.short||n.name}${lvStr} · 基础卦点`,d.length>28?d.slice(0,27)+'…':d];
    }
    const pair=pairOf(n);
    return [n.short||n.name,pair?explainPair(...pair):''];
  }
  function explainChange(){
    const {action:key,upper,lower}=view;
    if(key.startsWith('month')){
      const i=Number(key.slice(5)),{char}=months[i];
      return char+'月 · '+['一','二','三','四','五','六'][i%6]+(i<6?'阳':'阴')+'自下而生，点爻可变卦。';
    }
    if(key.startsWith('yao')){
      const line=Number(key.slice(3)),bits=trigrams[upper][3]+trigrams[lower][3];
      return '初二三四五上'[line-1]+'爻变'+(bits[6-line]==='1'?'阳':'阴')+' · '+explainPair(upper,lower);
    }
    if(key==='divine')return '外圈选上卦，内圈选下卦，点爻可变卦。';
    if(key==='swap')return '上下互换 · '+explainPair(upper,lower);
    if(key==='complement')return '错卦 · 六爻的阴阳全部互换。';
    if(key==='reverse')return '综卦 · 将六爻的次序上下倒转。';
    return explainPair(upper,lower);
  }
  function reading(){
    if(infoMode()==='off')return '';
    const {preview,upper,lower}=view;
    const selected=lastNodes.find(n=>n.id===lastSelected);
    if(!preview&&!selected)return '';
    const [title,detail]=preview?[pairs[upper][lower],explainChange()]:explainNode(selected);
    const match=preview&&lastNodes.find(n=>{
      const pair=+n.ring===4&&pairOf(n);
      return pair&&pair[0]===upper&&pair[1]===lower;
    });
    const caption=view.trace&&!preview?
      (selected.parents?.length?'溯源 · 亮起的卦位是这条剑脉的起点。':'太极是所有剑脉的起点。'):detail;
    const jump=match?g([-182,250],button('locate','返回剑盘并查看'+title,
      `<rect x="-44" y="-20" width="88" height="40" fill="transparent"/>`+
      text('查看剑脉',0,15,ink)+path('M-30 13H30',ink,.9)+highlight('M-39 -17H39V17H-39Z',ink),
      `data-bagua-jump="${esc(match.id)}"`)):'';
    return `<g class="bw-reading">
      ${text(title,249,21,ink,0,'aria-live="polite" font-weight="600"')}
      ${text(caption,276,16,'#444')}
      ${jump}
    </g>`;
  }
  const interactiveLayers=()=>{
    if(view.preview)return branches(view,lastNodes,lastSelected,null,false)+divination(lastNodes,view)+reading();
    const route=new Set();
    const cult=cultivation(lastNodes,lastSelected,view,route);
    const show=view.inspect||view.trace?lastSelected:'';
    return branches(view,lastNodes,show,route,view.trace)+cult+reading();
  };
  function render(nodes,selected){
    if(selected!==lastSelected)view.preview=false;
    lastNodes=nodes;lastSelected=selected;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="bagua-wheel-svg bw" viewBox="${box()}" role="group"
      aria-label="${wheelTitle()}" data-bw-mode="${wheelMode()}" data-bw-info="${infoMode()}">
      ${defs}${plate}<g class="bw-controls">${interactiveLayers()}</g>
    </svg>`;
  }
  function activate(key){
    view.action=key;
    switch(key){
      case 'trace':view.trace=!view.trace;view.inspect=true;break;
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
        const month=/^month(\d+)$/.exec(key);
        if(month){
          const {upper,lower}=months[Number(month[1])];
          Object.assign(view,{upper,lower,preview:true});
          break;
        }
        const yao=/^yao([1-6])$/.exec(key);
        if(yao){
          const number=Number(yao[1]), layer=number>3?'upper':'lower';
          const bits=[...trigrams[view[layer]][3]], pos=(6-number)%3;
          bits[pos]=bits[pos]==='1'?'0':'1';
          view[layer]=trigramIndex(bits.join(''));
          break;
        }
        const m=/^(upper|lower)([0-7])$/.exec(key);
        if(m)view[m[1]]=Number(m[2]);
      }
    }
  }
  function refresh(wheel){
    wheel.setAttribute('aria-label',wheelTitle());
    wheel.setAttribute('viewBox',box());
    wheel.dataset.bwMode=wheelMode();
    wheel.dataset.bwInfo=infoMode();
    wheel.querySelector('.bw-controls').innerHTML=interactiveLayers();
  }
  if(root.document){
    // 选择卦位会刷新整个抽屉。键盘操作后恢复原地焦点。
    const focus=key=>root.document.querySelector('.bagua-wheel-svg [data-bw-key="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
    root.document.addEventListener('click',event=>{
      const target=event.target.closest?.('.bw [data-bw-key]');
      if(!target){
        const wheel=event.target.closest?.('.bw');
        if(wheel){
          reset();
          refresh(wheel);
        }else if(event.target.closest?.('[data-bagua-step]')){
          reset();
          view.inspect=true;
        }else if(event.target.closest?.('[data-cult-seg],[data-tab],[data-drawer]'))reset();
        return;
      }
      const key=target.dataset.bwAction;
      if(key){
        activate(key);
        refresh(target.closest('.bw'));
        if(!event.detail)focus(({divine:'return',return:'divine'})[key]||key);
      }else{
        const id=target.dataset.baguaJump||target.dataset.baguaSelect;
        const same=id===lastSelected&&(target.dataset.baguaSelect||target.dataset.bwKey.startsWith('eye'));
        view.inspect=view.preview||!view.inspect||!same;
        if(!view.inspect)view.trace=false;
        view.preview=false;
        if(!event.detail)requestAnimationFrame(()=>focus(id));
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
      }else if(event.key==='Escape'&&view.inspect){
        reset();
        refresh(wheel);
        focus(target.dataset.bwKey);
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
