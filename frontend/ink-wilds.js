// 山海墨境 · 荒灵卷。关节采用与初卷相同的局部 +Z 朝向，矢量版从同一份造型投影。
(function(root) {
  'use strict';
  const book=root.InkExpansion;
  const habitats={
    bamboo:{leaf_viper:'青箬叶蝮',vine_imp:'藤面山魈',sprout_cat:'春笋狸'},
    stream:{bell_jelly:'琉灯水母',mist_ray:'云翅鳐',pearl_clam:'含月珠蚌'},
    tomb:{paper_shade:'招魂纸幡',grave_pede:'噬魂蜈',bone_hound:'骨面獒'},
    pillars:{lodestone:'悬磁石灵',bell_pangolin:'金铃穿山甲',rune_snail:'云纹蜗'},
    crimson:{magma_rhino:'熔甲犀',fire_wasp:'焰腹蜂',kiln_imp:'丹炉精'},
    frost:{snow_yak:'披霜牦牛',ice_narwhal:'冰角鲸',snow_marten:'雪绒貂'},
    lotus:{twin_bloom:'并蒂花灵',jade_peafowl:'翠屏灵孔雀'}
  };
  // 各区域的巡山妖王。按击败次数轮值，与剑冢阶段表相互独立。
  const patrols={
    stream:[['tide_whale','覆海龙鲸',2.76],['black_tortoise','盘渊玄武',2.65],['abyss_ray','沧澜烛鳐王',2.97]],
    tomb:[['hundred_eyes','百目蜈皇',2.62],['nine_tails','九尾冥狐',2.55],['funeral_bell','黄泉葬钟王',2.71]],
    pillars:[['six_arms','六臂镇岳尊',2.58],['thunder_kui','震霄雷夔',2.44]],
    crimson:[['sun_crow','吞日金乌',2.91],['taotie','焚谷饕餮',2.68],['ember_queen','焚业莲母',2.88]],
    lotus:[['lotus_mayura','青莲孔雀明王',2.86],['twin_chi','双生玉螭',2.98]]
  };
  const small=Object.assign({},...Object.values(habitats));
  const bosses=Object.fromEntries(Object.values(patrols).flat().map(([key,name,scale])=>[key,{name,scale}]));
  for(const [zone,entries] of Object.entries(habitats)){
    Object.assign(book.habitats[zone],entries);
    book.pools[zone].push(...Object.keys(entries));
  }
  Object.assign(book.small,small);
  Object.assign(book.bosses,bosses);
  Object.assign(book.names,small);
  for(const [key,spec] of Object.entries(bosses))book.names[key]=spec.name;
  const field=(zone,round=0)=>patrols[zone]?.[round%patrols[zone].length][0];
  // 靠近目标后停止侧移，给近战动作留出稳定的落点。
  const gait={};
  for(const [style,ids] of Object.entries({
    weave:['leaf_viper','grave_pede','bone_hound','snow_marten','sprout_cat','nine_tails','hundred_eyes','twin_chi'],
    glide:['abyss_ray','funeral_bell','ember_queen','bell_jelly','mist_ray','paper_shade','lodestone','fire_wasp','ice_narwhal','tide_whale','sun_crow',...Object.keys(book.phantoms)],
    rush:['vine_imp','magma_rhino','snow_yak','thunder_kui','taotie'],
    guard:['pearl_clam','bell_pangolin','rune_snail','kiln_imp','twin_bloom','jade_peafowl','black_tortoise','six_arms','lotus_mayura']
  }))for(const key of ids)gait[key]=style;
  const {sin,cos,PI}=Math;
  const ink=0x191e2b, coal=0x33303c, ivory=0xf6e9cd, gold=0xe1ac52, red=0xb5312b,
    rust=0xd25429, rose=0xe99391, green=0x438a69, fern=0x9eb865, teal=0x226264,
    aqua=0x75dfd2, plum=0x593555, lilac=0xb79bc9, blue=0x365372, ice=0xa2d8e5,
    stone=0x695e64, bronze=0x946338;
  function sculpt(id,{bone,oval,stroke,crag,eye,T,add}) {
    const both=fn=>{fn(-1);fn(1)};
    const tip=(c,p,q,r)=>stroke(c,[p,q],[r,.002],1,3);
    const arc=(c,p,m,q,r,w=.05,end=.002)=>stroke(c,[p,m,q],[r,w,end],1,9);
    const bead=(c,x,y,z,r)=>oval(c,x,y,z,r,r,r);
    function ring(c,x,y,z,r,w,vertical=true){
      const pts=[];
      for(let i=0;i<=24;i++){
        const a=i*PI/12;
        pts.push([x+sin(a)*r,y+(vertical?cos(a)*r:0),z+(vertical?0:cos(a)*r)]);
      }
      stroke(c,pts,[w,w],1,26);
    }
    function horns(x,y,z,c,branch=false){
      both(s=>{
        arc(c,[s*x,y,z],[s*(x+.26),y+.22,z-.12],[s*(x+.39),y+.54,z-.35],.102,.061);
        if(branch)arc(c,[s*(x+.18),y+.14,z-.09],[s*(x+.36),y+.28,z+.02],[s*(x+.42),y+.37,z+.15],.057,.036);
      });
    }
    function mask(y,z,r,c,mark){
      oval(c,0,y,z,r,.86*r,.88*r);
      both(s=>{
        eye(s*r*.49,y+.06*r,z+r*.71,s,r*.215);
        arc(mark,[s*.12*r,y+.16*r,z+.88*r],[s*.52*r,y+.326*r,z+.674*r],[s*1.07*r,y+.61*r,z+.23*r],.065*r,.111*r);
        arc(mark,[s*.761*r,y+.024*r,z+.576*r],[s*.744*r,y-.207*r,z+.57*r],[s*.502*r,y-.426*r,z+.651*r],.012*r,.042*r);
        arc(mark,[s*.021*r,y+.356*r,z+.799*r],[s*.233*r,y+.534*r,z+.669*r],[s*.416*r,y+.696*r,z+.304*r],.009*r,.031*r);
        tip(ivory,[s*r*.38,y-.37*r,z+.69*r],[s*r*.42,y-.86*r,z+.82*r],.097*r);
      });
      crag(mark,0,y+.455*r,z+.759*r,.11*r,.24*r,.096*r,.2);
    }
    function paws(c,x,y,z,r,hoof=false){
      for(const f of [-1,1])both(s=>{
        const a=s*x,b=f*z;
        bone('leg'+s+':'+f,a,y,b);
        arc(c,[a,y,b],[a*1.14,y*.5,b-f*.13],[a*1.21,.12,b+.02],r,r*.73,r*.53);
        oval(hoof?ink:c,a*1.21,.097,b+.085,r*.84,.092,r*1.08);
        if(hoof)arc(bronze,[a*1.21,.171,b+.098],[a*1.21,.123,b+.085+r*1.06],[a*1.21,.038,b+.085+r],.009,.013);
        else for(let j=-1;j<=1;j++)oval(c,a*1.21+j*r*.438,.07,b+.085+r*.82,r*.328,.056,r*.503);
        if(!hoof)for(let i=-1;i<=1;i++)tip(ivory,[a*1.21+i*r*.41,.109,b+.14],[a*1.21+i*r*.47,.041,b+.15+r],.026);
      });
    }
    function beasts(){
      const cat=id==='sprout_cat', fox=id==='nine_tails', dog=id==='bone_hound',
        rhino=id==='magma_rhino', yak=id==='snow_yak', pang=id==='bell_pangolin', taotie=id==='taotie';
      const c=cat?0xcb8143:fox?ivory:dog?coal:rhino?0x553437:yak?blue:pang?bronze:taotie?0x62403c:ivory;
      const heavy=rhino||yak||taotie;
      const y=heavy?.81:pang?.51:.63, x=heavy?.51:pang?.37:.286, h=taotie?1.02:pang?.45:heavy?.88:.835;
      const r=taotie?.615:heavy?.407:pang?.209:cat?.338:.288;
      oval(c,0,y,-.06,x,x*.98,.699);
      oval(c,0,y+.045,.316,x*1.05,x*1.13,.43);
      if(pang||rhino)for(let i=0;i<5;i++)for(let j=-2;j<=2;j++){
        const a=j*.58;
        crag(rhino?(i%2?coal:stone):(i%2?bronze:0xb38551),sin(a)*x,y+x*cos(a),.42-i*.246,.183,.138,.221,a);
        if(rhino)tip(rust,[sin(a)*x,y+x*cos(a),.34-i*.246],[sin(a)*x*1.29,y+x*cos(a)*1.34,.15-i*.246],.055);
      }
      if(cat)for(let i=0;i<4;i++){
        const t=i*.16;
        oval(i%2?fern:green,0,1.01+t,-.21,.29-t*.36,.17,.25-t*.29);
        tip(fern,[0,1.01+t,-.21],[i%2?.29:-.32,1.28+t,-.29],.105);
      }
      both(s=>{
        if(yak||dog||taotie)for(let i=0;i<7;i++){
          const z=.47-i*.15;
          arc(yak?(i%2?ice:ivory):dog?ivory:rust,[s*x*.48,y+x*.61,z],[s*x,y+.09,z-.13],[s*x*1.16,y-(yak?.58:.26),z-.33],.095,.115);
        }
        if(!heavy&&!pang)for(let i=0;i<4;i++)
          arc(cat?0xeab461:dog?bronze:ice,[s*.108,.736,.491],[s*.201,.657-i*.053,.588],[s*(.327-.049*i),.62-.084*i,.421],.079,.068);
        if(fox||id==='snow_marten')for(let i=0;i<4;i++)
          tip(i%2?ice:ivory,[s*.13,.82-i*.04,.43],[s*.466,.99-i*.123,.25],.116);
      });
      paws(c,x*.64,y,.372,heavy?.215:pang?.119:.135,heavy);
      bone('head',0,h,.456);
      mask(h,.665,r,dog?ivory:c,fox||taotie?red:pang?gold:ink);
      if(taotie){
        oval(ink,0,.77,1.134,.501,.307,.148);
        for(let i=-3;i<=3;i++){
          const a=i*.122;
          tip(ivory,[a,.978-i*i*.011,1.233],[a*.96,.77+.015*i*i,1.299],.058);
          tip(gold,[a,.54+.01*i*i,1.217],[a,.68+.008*i*i,1.292],.051);
        }
        both(s=>{
          for(let j=0;j<3;j++)arc(j===1?bronze:gold,[s*.296,1.278-j*.111,1.071],[s*.482,1.306-j*.133,.931],[s*.621,1.172-j*.13,.641],.009,.03);
          arc(ink,[s*.533,1.249,.663],[s*.754,1.19,.381],[s*.906,1.411,.201],.117,.102);
        });
        both(s=>arc(gold,[s*.4,.77,1.158],[s*.621,.86,1.254],[s*.641,1.207,1.16],.1,.072));
      }else{
        const muzzle=cat?.164:pang?.4:.32;
        arc(pang?bronze:heavy?stone:ivory,[0,h-.09,.69],[0,h-.12,.775+muzzle*.55],[0,h-.14,.753+muzzle],r*.59,r*.46,r*.28);
        oval(ink,0,h-.102,.795+muzzle,r*.31,r*.21,r*.23);
        both(s=>{
          arc(ink,[0,h-.138-r*.14,.794+muzzle],[s*r*.198,h-.14-r*.207,.762+muzzle],[s*r*.457,h-.154,.719+muzzle*.68],.008,.011);
          if(!heavy&&!pang)for(let i=0;i<3;i++){
            arc(i===1?(fox?red:cat?bronze:blue):ivory,[s*r*.56,h-.036*i,.756],[s*r*.931,h-.051*i,.724],[s*r*(1.453-.094*i),h+.077-i*.132,.46],.044,.059);
          }
        });
      }
      if(rhino)arc(ivory,[0,.842,1.078],[0,1.156,1.289],[0,1.563,1.386],.145,.098);
      if(pang){ring(gold,0,.36,.792,.129,.024);bead(gold,0,.22,.816,.091)}
      both(s=>{
        if(yak||taotie){
          const a=taotie?1.29:1.03;
          stroke(taotie?gold:ivory,[[s*.26,a,.613],[s*.726,a+.037,.589],[s*.904,a+.373,.41],[s*.681,a+.684,.265]],[.164,.129,.076,.001]);
        }else if(!rhino&&!pang){
          tip(c,[s*r*.64,h+.13,.632],[s*r*1.09,h+(fox?.62:.44),.535],.129);
          tip(fox?red:rose,[s*r*.64,h+.156,.698],[s*r*.998,h+(fox?.55:.391),.593],.068);
          if(cat||fox)for(let i=0;i<3;i++)arc(ink,[s*.122,h-.063,.942],[s*.31,h-.06+i*.038,.962],[s*.521,h-.124+i*.085,.921],.012,.009);
        }
      });
      if(fox){
        for(let i=-4;i<=4;i++){
          const u=i/4;
          bone('crest'+i,0,.65,-.432);
          const z=-1.18+u*u*.74+.167*sin(i*3.8), y=1.87-u*u*.95+.155*cos(i*4);
          const a=[u*1.54,y,z];
          const start=[0,.66,-.402],mid=[u*.837,.96-u*u*.5,-.97+u*u*.51];
          const sweep=.227*cos(i*1.64),curl=[u*1.68+sweep,y+.559+.054*cos(i),z+.334];
          const peak=[u*1.66,y+.24,z+.064],fur=i%2?0xecdac8:ivory,tip=i%2?plum:red;
          if(T)stroke(fur,[start,mid,a,peak,curl],[.082,.17,.218,.176,.001],.94,40,tip);
          else{
            stroke(fur,[start,mid,a],[.082,.17,.204]);
            arc(tip,a,peak,curl,.191,.146);
          }
          for(const side of [-1,1]){
            stroke(tip,[[a[0],y-.036,z],[peak[0]+side*.113,y+.196,z+.031],
              [curl[0]+side*.128,y+.367,z+.215],[curl[0]+side*.151,y+.477,z+.287]],[.023,.076,.046,.001],.65);
          }
          arc(gold,[a[0]-.058,y-.112,z+.169],[peak[0]-.04,y+.105,z+.202],[curl[0],y+.454,z+.312],.005,.019);
        }
      }else{
        bone('tail',0,y,-.52);
        if(pang||heavy)arc(c,[0,y,-.53],[.16,.36,-.913],[.38,.139,-1.313],pang?.263:.074,pang?.189:.052);
        else stroke(c,[[0,y,-.53],[.085,.87,-1.017],[.338,1.31,-1.02],[.491,1.536,-.609]],[.087,.163,cat?.134:.229,.002]);
      }
    }
    // 覆海龙鲸。额吻、鳃盖、腹褶、尾柄用同一条纵剖面，纹样沿剖面贴体。
    function dragonWhale(){
      const navy=0x103343, sea=0x186068, foam=0x9bdaca, brass=0xc89040, bright=0xffdd91;
      const profile=[
        [1.59,1.015,.003,.003],[1.552,1.048,.225,.132],[1.43,1.063,.431,.287],
        [1.21,1.09,.598,.421],[.91,1.107,.679,.507],[.58,1.117,.708,.55],
        [.19,1.112,.684,.568],[-.27,1.081,.599,.485],[-.73,1.055,.433,.366],
        [-1.117,1.122,.281,.264],[-1.478,1.267,.175,.187],[-1.775,1.513,.133,.143],
        [-1.952,1.715,.127,.089],[-2.047,1.755,.021,.014]
      ];
      function station(t){
        const i=Math.min(profile.length-2,Math.floor(t)),u=t-i;
        return profile[i].map((a,k)=>{
          const b=profile[i+1][k],p=profile[Math.max(0,i-1)][k],q=profile[Math.min(profile.length-1,i+2)][k];
          return a+.5*u*(b-p+u*(2*p-5*a+4*b-q+u*(3*(a-b)+q-p)));
        });
      }
      function skin(t,a,r=0){
        const [z,y,w,h]=station(t);
        const ribs=.011*Math.pow(Math.max(0,-cos(a)),2)*sin(25*a)*Math.max(0,sin(t*PI/9));
        return [sin(a)*(w+r+ribs),y+cos(a)*(h+r+ribs),z];
      }
      // 曲面同时生成亮暗色带，画卷端保留相同截面和鳍的轮廓。
      function sheet(rows,cols,sample,paint,closed=false){
        if(!T)return;
        const vertices=[],colors=[],idx=[];
        for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
          const u=i/rows,v=j/cols,k=i*(cols+1)+j;
          vertices.push(...sample(u,v));
          const [c,d,f]=paint(u,v);
          for(const b of [16,8,0])colors.push((((c>>b)&255)*(1-f)+((d>>b)&255)*f)/255);
          if(i&&j)idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        g.setIndex(idx);g.computeVertexNormals();
        if(closed){
          const n=g.attributes.normal,p=new T.Vector3(),q=new T.Vector3();
          for(let i=0;i<=rows;i++){
            const a=i*(cols+1),b=a+cols;
            p.fromBufferAttribute(n,a).add(q.fromBufferAttribute(n,b)).normalize();
            n.setXYZ(a,p.x,p.y,p.z);n.setXYZ(b,p.x,p.y,p.z);
          }
        }
        add(g,navy);
      }
      if(T)sheet(78,64,(u,v)=>skin(u*13,v*2*PI),(u,v)=>{
        const a=2*PI*v,h=cos(a)+.032*sin(u*39)+.026*cos(11*a);
        const band=-.23-.22*sin(PI*u);
        if(h<band)return [foam,ivory,Math.min(1,.3+(band-h)*2.5)];
        return [navy,sea,Math.max(0,1-Math.abs(h-.16)*1.24)];
      },true);
      else{
        const path=profile.map(([z,y])=>[0,y,z]);
        stroke(sea,path,profile.map(p=>p[2]));
        stroke(ivory,profile.slice(0,10).map(([z,y,w,h])=>[0,y-h*.63,z]),profile.slice(0,10).map(p=>p[2]*.45));
      }
      function line(c,s,knots,widths,lift=.012){
        stroke(c,knots.map(([t,a])=>skin(t,s*a,lift)),widths,.8);
      }
      both(s=>{
        // 弧形口裂、下颌须、喉腹纵褶。眼睛落在口角后方。
        line(ink,s,[[0,1.81],[1,1.828],[2,1.87],[3,1.946],[4,1.881],[4.69,1.784]],[.017,.026,.024,.017,.002]);
        line(bright,s,[[.2,1.98],[1.5,1.984],[3,2.039],[4.3,1.934]],[.008,.013,.01,.001]);
        for(let i=0;i<5;i++){
          const a=2.17+i*.177;
          line(0x547e77,s,[[.42,a],[1.8,a],[4.5,a],[6.7,a+.085],[8.56,a+.099]],[.001,.009,.012,.006,.001],.007);
        }
        const [x,y,z]=skin(3.74,s*1.402,-.014);
        eye(x,y,z,s,.102);
        line(bright,s,[[1.4,0],[2.31,.246],[3.24,.35],[4.29,.217],[5.05,.153]],[.002,.015,.025,.013,.001]);
        line(aqua,s,[[2.37,0],[3.37,.169],[4.65,0]],[.002,.04,.003]);
        line(navy,s,[[2.32,1.396],[3.44,1.162],[4.18,1.081],[5.1,1.272],[5.99,1.205]],[.009,.062,.075,.045,.003]);
        line(gold,s,[[2.16,1.283],[3.08,1.119],[4.14,1.008],[4.91,1.116],[5.42,1.032]],[.002,.022,.034,.014,.001],.063);
        line(foam,s,[[4.16,1.65],[4.77,1.507],[5.26,1.61],[5.81,1.427]],[.003,.025,.018,.002]);
        for(let i=0;i<3;i++){
          const k=5.29+i*.319;
          line(i===0?gold:foam,s,[[k-.41,1.83],[k,1.534],[k+.07,1.223],[k-.031,.915]],[.002,.036,.026,.002]);
        }
        for(let i=0;i<11;i++){
          const k=6.43+i*.417;
          line(i%4===0?gold:aqua,s,[[k-.244,1.018],[k,.703],[k+.034,.387]],[.002,.024-.0009*i,.002]);
          bead(bright,...skin(k+.052,1.237*s,.004),.021-.0009*i);
        }
        // 胡须向外兜转，根部离开眼窝和口裂。
        stroke(gold,[skin(2.2,1.99*s),[s*.609,.861,1.485],[s*.959,.785,1.375],
          [s*1.153,.891,1.075],[s*1.271,1.087,.894],[s*1.351,1.124,.879]],[.037,.029,.019,.014,.01,.001],.79,24);
        stroke(foam,[skin(2.29,2.077*s),[s*.573,.79,1.351],[s*.837,.648,1.188],[s*.99,.665,.837]],[.02,.016,.013,.001]);
        // 角根埋入眉骨，分叉顺水势向后扫。
        const base=skin(4.36,s*.717,-.143);
        stroke(brass,[base,[s*.527,1.657,.645],[s*.634,1.953,.269],
          [s*.617,2.11,-.106],[s*.791,2.285,-.49]],[.133,.115,.081,.047,.002],.94,24);
        arc(gold,[s*.584,1.818,.45],[s*.823,2.056,.363],[s*.907,2.157,.112],.068,.038);
        arc(bright,skin(4.26,s*.757,-.055),[s*.649,1.872,.478],[s*.652,2.012,.12],.007,.014);
        for(let i=0;i<3;i++){
          const k=4.98+i*.47;
          stroke(i===1?foam:sea,[skin(k-.22,s*.79,-.095),skin(k+.19,s*.849,.029),
            [s*(.694+i*.032),1.623,.237-i*.209],[s*(.836+i*.059),1.765-i*.065,-.213-i*.342]],[.048,.1,.075,.001],.66);
        }
        line(gold,s,[[3.28,.694],[4.11,.966],[4.89,1.013],[5.55,.908],[6.067,.784]],[.001,.015,.027,.016,.001],.034);
      });
      // 三片有弧度的背帆，轮廓回钩，后缘顺脊线收拢。
      for(const [k,span,rise] of [[4.85,2.68,.581],[7.21,1.94,.359],[9.13,1.45,.225]]){
        function sail(t,v){
          const [z,y,,h]=station(k+span*v*(1-t));
          const sweep=rise*(.74*t*t+.66*t);
          return [.041*sin(PI*v)*sin(PI*t),y+h-.048+rise*t+.089*sin(t*PI)*(1-v*1.91),
            z-sweep+.092*sin(PI*t)*v];
        }
        sheet(18,12,sail,(t,v)=>[navy,v>.82?foam:teal,.36+.54*t+.082*sin(v*23)]);
        for(let j=0;j<=5;j++){
          const path=Array.from({length:7},(_,i)=>sail(i/6,j/5));
          stroke(j===0?brass:j===5?foam:sea,path,j===0?[.052,.041,.003]:[.018,.011,.002]);
        }
        stroke(bright,Array.from({length:9},(_,j)=>sail(j/8,.24)),[.004,.015,.002]);
      }
      // 按展长和弦长构建带厚度的胸鳍与新月尾鳍，骨线沿鳍面展开。
      function fin(s,tail){
        function surface(t,v){
          const bow=sin(PI*t),width=(tail?.527:.61)*bow**.74+(tail?.247:.398)*(1-t);
          return tail ? [s*(.034+1.15*t),1.686+.128*t+.204*t*t+.128*bow-.17*v*bow,
              -1.758-.295*t-.509*t*t-v*width] :
            [s*(.52+1.337*t),1.046-.247*bow+.529*t**3+.124*bow*sin(v*PI)-.147*v*(1-t),
              .589-.658*t-.764*t*t-v*width];
        }
        sheet(26,14,surface,(t,v)=>[navy,t>.844?foam:sea,Math.min(1,.27+.57*v+.14*sin(28*v+3*t))]);
        for(let j=0;j<=6;j++){
          const path=Array.from({length:9},(_,i)=>surface(i/8,j/6));
          if(!T&&j%2===1)stroke(sea,path,[.074,.15,.083,.004]);
          stroke(j===0?gold:j===6?foam:j%2?teal:0x5bb0a4,path,j===0?[.051,.038,.018,.001]:[.011,.014,.009,.001],.72);
        }
        for(let i=0;i<5;i++)bead(bright,...surface(.34+i*.089,.247+.113*sin(i)),.023-i*.0026);
      }
      both(s=>fin(s,true));
      both(s=>{bone('wing'+s,s*.549,1,.333);fin(s,false)});
    }
    function waters(){
      const ray=id==='mist_ray',c=ray?blue:ice;
      oval(c,0,.987,.126,ray?.424:.522,ray?.19:.443,.874);
      oval(ivory,0,.805,.294,.435,ray?.082:.327,.663);
      if(!ray){
        stroke(ivory,[[0,1.181,.692],[0,1.39,1.164],[0,1.68,1.702]],[.102,.053,.001]);
        const spiral=Array.from({length:35},(_,i)=>{
          const t=i/34,r=.09*(1-t);
          return [r*sin(25*t),1.195+.436*t+.04*t*t+r*cos(25*t),.73+.965*t];
        });
        stroke(blue,spiral,[.015,.009,.001]);
      }
      both(s=>{
        eye(s*.283,ray?1.036:1.068,.761,s,.065);
        arc(ink,[0,.946,.973],[s*.175,.93,.933],[s*.323,.94,.8],.009,.016);
        for(let i=0;i<4;i++){
          const x=s*(ray?.409:.508)*Math.sqrt(1-(.37-.18*i)**2);
          arc(ray?aqua:blue,[x,1.037,.45-.16*i],[x*1.034,.978,.42-.16*i],[x*.864,ray?.87:.748,.391-.16*i],.004,.019);
        }
        if(ray)arc(ice,[s*.192,.985,.689],[s*.272,1.12,.965],[s*.469,1.27,1.036],.092,.074);
      });
      both(s=>{
        bone('wing'+s,s*.328,1,.13);
        for(let i=0;i<(ray?7:4);i++){
          const reach=ray?1.475-i*.113:.811-i*.079;
          stroke(i===0?ivory:i%3===2?teal:c,[[s*.233,1,.523-i*.144],[s*reach*.68,1.116-i*.037,.27-i*.136],[s*reach,1.432-i*.107,-.32-i*.067]],[.127,.161,.006],.59);
        }
      });
      bone('tail',0,1,-.486);
      arc(c,[0,1,-.431],[.064,1.121,-.995],[.044,1.578,ray?-1.811:-1.221],.255,ray?.051:.174,ray?.002:.106);
      if(!ray)both(s=>arc(c,[.044,1.547,-1.211],[s*.309,1.688,-1.28],[s*.612,1.883,-1.337],.111,.154));
    }
    function birds(){
      const sun=id==='sun_crow',king=id==='lotus_mayura',c=sun?ink:king?teal:green;
      if(!sun){
        const n=king?8:5;
        for(let i=-n;i<=n;i++){
          const t=i/n*1.36, r=king?1.68:1.152;
          const x=r*sin(t),y=.682+r*cos(t),z=-.64-.23*cos(t);
          bone('crest'+i,0,.624,-.32);
          arc(i%2?teal:green,[0,.62,-.32],[x*.62,y*.576+.31,z+.004],[x,y,z],.052,.156,.099);
          arc(king?gold:fern,[0,.622,-.263],[x*.62,y*.576+.324,z+.144],[x,y,z+.044],.006,.014,.006);
          oval(king?gold:fern,x,y,z,.147,.234,.073,0,0,-t);
          oval(blue,x,y,z+.057,.103,.153,.053,0,0,-t);
          bead(king?rose:aqua,x,y,z+.116,.065);
          tip(gold,[x,y,z],[x+sin(t)*.307,y+.307*cos(t),z-.092],.035);
        }
      }else{
        ring(rust,0,1.402,-.785,.879,.081);
        ring(gold,0,1.402,-.773,.726,.024);
        for(let i=0;i<14;i++){
          const a=i*PI/7;
          arc(i%2?red:gold,[sin(a)*.82,1.402+cos(a)*.82,-.785],
            [sin(a+.14)*1.09,1.402+cos(a+.14)*1.09,-.802],
            [sin(a+.36)*1.321,1.402+cos(a+.36)*1.321,-.89],.041,.114);
        }
      }
      oval(c,0,.896,0,.35,.446,.579);
      if(king){
        ring(gold,0,1.71,.048,.46,.026);
        // 莲座和垂璎将明王的轮廓与幼雀分开。
        for(let i=0;i<14;i++){
          const a=i*PI/7,x=sin(a),z=cos(a);
          arc(i%2?rose:ivory,[0,.08,0],[x*.614,.243,z*.614],[x*.976,.524+.141*(i%2),z*.976],.074,.186);
        }
        for(let i=0;i<3;i++)arc(gold,[-.273,1.227-i*.121,.402],[0,1.07-i*.112,.547],[.273,1.227-i*.121,.402],.019,.026,.019);
        crag(rose,0,.893,.552,.083,.106,.049);
      }
      for(const side of sun?[-1,0,1]:[-1,1]){
        const x=side*.19,z=side?0:.35;
        bone('leg'+(side||1)+':'+(side?1:-1),x,.63,z);
        arc(gold,[x,.66,z],[x,.316,z-.134],[x,.11,z+.04],.085,.053,.046);
        for(let i=-1;i<=1;i++)tip(bronze,[x,.11,z+.04],[x+i*.118,.036,z+.258],.045);
      }
      bone('head',0,.94,.262);
      const y=sun?1.37:1.657;
      arc(c,[0,.897,.239],[0,1.219,.413],[0,y,.512],.273,.165,.162);
      oval(c,0,y,.575,.244,.227,.285);
      if(king)for(let i=-2;i<=2;i++)tip(gold,[i*.072,1.829,.571],[i*.161,2.281-.067*Math.abs(i),.435],.079);
      tip(gold,[0,y-.034,.738],[0,y-.157,1.169],.134);
      both(s=>{
        eye(s*.144,y+.023,.766,s,.054);
        arc(sun?rust:gold,[s*.106,y+.143,.512],[s*.167,y+.39,.396],[s*.114,y+.526,.282],.051,.039);
        if(!sun)bead(aqua,s*.114,y+.526,.282,.057);
        arc(sun?gold:ivory,[s*.036,y+.039,.844],[s*.153,y+.085,.775],[s*.281,y+.136,.458],.012,.024);
        arc(ink,[0,y-.157,1.162],[s*.059,y-.099,.974],[s*.11,y-.067,.79],.004,.012);
      });
      both(s=>{
        bone('wing'+s,s*.2,1,.16);
        for(let i=0;i<(sun?9:5);i++){
          const reach=sun?1.895-i*.104:king?1.001-i*.073:.676-i*.056;
          const top=sun?2.304-i*.213:1.193-i*.16;
          arc(sun?gold:aqua,[s*.202,1.121,.239],[s*reach*.533,1.353-i*.092,.133],[s*reach,top,-.3-i*.043],.005,.017);
          stroke(i%3===0?gold:i%2?c:sun?red:blue,[[s*.171,1.072,.171],[s*reach*.533,1.305-i*.092,.032],[s*reach,top,-.3-i*.043]],[.096,.157,.002],.62);
        }
      });
    }
    function coils(){
      const twin=id==='twin_chi',turtle=id==='black_tortoise';
      if(turtle){
        oval(teal,0,.762,0,.816,.545,.916);
        for(let i=0;i<9;i++){
          const a=i*PI*2/9;
          crag(i%2?blue:green,sin(a)*.573,.949,cos(a)*.661,.303,.24,.326,a);
        }
        for(let i=0;i<9;i++){
          const a=i*PI*2/9;
          const plate=Array.from({length:7},(_,j)=>{
            const u=a+j*PI/3;
            return [sin(a)*.573+.201*sin(u),1.09+.032*cos(u-a),cos(a)*.661+.215*cos(u)];
          });
          stroke(gold,plate,[.018,.017]);
        }
        ring(gold,0,.797,0,.833,.045,false);
        crag(ink,0,1.156,0,.496,.296,.448);
        paws(teal,.478,.675,.495,.265);
        bone('head',0,.736,.651);
        mask(.751,.998,.326,green,gold);horns(.14,.867,1.01,gold);
      }else{
        const pts=[];
        for(let i=0;i<=22;i++){
          const t=i/22,a=t*PI*3.46;
          pts.push([(1-.58*t)*sin(a),.117+.407*t,(1-.58*t)*cos(a)]);
        }
        stroke(twin?teal:green,pts,[.001,.142,.216,.192],1,48);
        if(twin){ring(gold,0,1.398,-.51,1.124,.028);bead(rose,0,1.741,.646,.167)}
      }
      for(const side of twin?[-1,1]:[1]){
        const c=turtle?ink:twin?(side<0?teal:ivory):green;
        const y=turtle?1.953:twin?2.077:1.438, x=twin?side*.614:turtle?-.205:0;
        bone('coil'+side,0,turtle?.81:.401,0);
        const body=[[0,turtle?.806:.376,-.284],[side*.696,y*.57,-.414],[side*(twin?.996:.449),y*.889,-.138],[x,y,.434]];
        stroke(c,body,[.235,.184,.151,.163],1,21);
        stroke(twin?gold:fern,body.map(([a,b,d])=>[a,b-.068,d+.135]),[.112,.083,.053,.08]);
        oval(c,x,y,.54,.275,.199,.338);
        both(s=>{
          eye(x+s*.155,y+.051,.785,s,.058);
          arc(twin?gold:fern,[x+s*.035,y+.106,.821],[x+s*.15,y+.149,.673],[x+s*.302,y+.139,.405],.011,.028);
          arc(ink,[x,y-.053,.861],[x+s*.144,y-.078,.793],[x+s*.247,y-.054,.597],.008,.013);
          oval(ink,x+s*.063,y+.036,.858,.017,.009,.025);
          if(turtle||twin)for(let i=0;i<3;i++)
            arc(i===1?gold:turtle?teal:rose,[x+s*.146,y-.013,.502],[x+s*.274,y-.041*i,.357],[x+s*.401,y+.182-i*.182,.131],.032,.069);
          tip(ivory,[x+s*.126,y-.09,.752],[x+s*.126,y-.296,.828],.044);
          if(twin){
            arc(gold,[x+s*.144,y+.088,.46],[x+s*.245,y+.336,.253],[x+s*.281,y+.476,.025],.063,.048);
            arc(rose,[x+s*.165,y,.701],[x+s*.42,y-.211,.589],[x+s*.656,y-.148,.177],.031,.021);
            for(let i=0;i<4;i++)tip(aqua,[x+s*.12,y+.087-i*.057,.459],[x+s*(.364+i*.054),y+.253-i*.151,.088],.089);
          }else tip(fern,[x+s*.1,y+.072,.521],[x+s*.48,y+.243,.12],.117);
        });
        if(!twin)arc(red,[x,y-.067,.796],[x+.027,y-.16,1.001],[x-.106,y-.114,1.205],.022,.018);
      }
    }
    function crawlers(){
      const queen=id==='hundred_eyes',n=queen?13:9;
      for(let i=0;i<n;i++){
        const t=i/(n-1),x=.37*sin(t*PI*2), y=.18+(queen?1.54:.642)*t**3,z=t*1.96-1;
        const r=(queen?.213:.159)*(.61+.52*t);
        oval(i%2?plum:coal,x,y,z,r*1.29,r,r*1.23);
        stroke(queen?gold:rust,Array.from({length:9},(_,j)=>{
          const a=(j-4)*.389;
          return [x+r*1.26*sin(a),y+r*.97*cos(a),z-r*.32];
        }),[.005,.022,.006]);
        both(s=>{
          arc(queen?gold:rust,[x,y,z],[x+s*r*1.73,y+.062,z-.124],[x+s*r*2.309,y*.71-.089,z-.227],.047,.054);
          if(queen)eye(x+s*r*.84,y+r*.608,z+.075,s,.067);
        });
      }
      const y=queen?1.732:.816;
      bone('head',0,y-.134,.905);
      mask(y,1.025,queen?.371:.248,queen?red:bronze,gold);
      both(s=>{
        arc(ivory,[s*.144,y-.117,1.153],[s*.237,y-.191,1.462],[s*.062,y-.139,1.611],.069,.052);
        arc(gold,[s*.131,y+.166,1.128],[s*.339,y+.454,1.187],[s*.528,y+.411,1.323],.029,.021);
      });
      if(queen)both(s=>{
          bone('arm'+s,s*.206,1.33,.746);
          arc(plum,[s*.153,1.34,.778],[s*.787,1.613,.416],[s*.89,2.159,.243],.159,.135,.083);
          arc(ivory,[s*.89,2.159,.243],[s*.801,2.36,.641],[s*.536,2.364,.989],.13,.092);
          for(let i=0;i<4;i++)eye(s*(.487+.116*i),1.446+i*.164,.686-i*.089,s,.064);
      });
      bone('tail',0,.164,-.915);
      both(s=>arc(red,[0,.17,-.928],[s*.262,.496,-1.262],[s*.177,.811,-1.39],.088,.067));
    }
    function floating(){
      const jelly=id==='bell_jelly',paper=id==='paper_shade',kiln=id==='kiln_imp',
        rock=id==='lodestone',flower=id==='twin_bloom';
      if(jelly){
        oval(ice,0,1.398,0,.627,.486,.627);
        oval(blue,0,1.229,0,.616,.246,.612);
        ring(aqua,0,1.219,0,.605,.042,false);
        for(let j=0;j<12;j++){
          const a=j*PI/6;
          const rib=Array.from({length:9},(_,i)=>{
            const t=i*.231;
            return [.631*sin(t)*sin(a),1.398+.49*cos(t),.631*sin(t)*cos(a)];
          });
          stroke(j%2?ivory:teal,rib,[.009,.017,.006]);
          bead(ivory,sin(a)*.569,1.156,cos(a)*.569,.038);
        }
        bead(aqua,0,1.879,0,.081);
        both(s=>eye(s*.186,1.28,.586,s,.086));
      }else if(paper){
        oval(ink,0,1.235,0,.317,.462,.231);
        crag(ivory,0,1.471,.122,.321,.451,.198);
        both(s=>{
          tip(red,[s*.052,1.504,.313],[s*.213,1.574,.267],.051);
          arc(rose,[s*.09,1.403,.318],[s*.102,1.305,.289],[s*.081,1.216,.257],.026,.015);
        });
        stroke(bronze,[[-.761,1.872,0],[.756,1.872,0]],[.044,.044]);
        ring(gold,0,1.99,0,.137,.024);
        both(s=>{
          arc(gold,[0,1.741,.256],[s*.151,1.781,.173],[s*.287,1.737,.109],.009,.019);
          bead(red,s*.727,1.872,0,.069);
          arc(red,[s*.714,1.865,0],[s*.757,1.514,.044],[s*.851,1.236,-.083],.024,.037);
        });
      }else if(rock){
        crag(blue,0,1,0,.503,.624,.436,.38);
        crag(aqua,0,1.015,.397,.223,.327,.141);
        eye(0,1.052,.521,1,.093);
        ring(gold,0,1,0,.751,.028);
        both(s=>{
          arc(aqua,[s*.072,1.13,.388],[s*.291,1.258,.313],[s*.268,1.434,.153],.012,.027);
          arc(gold,[s*.227,.794,.317],[s*.293,.941,.347],[s*.273,1.009,.311],.002,.023);
        });
        bone('orbit',0,1,0);
        for(let i=0;i<6;i++){
          const a=i*PI/3;
          crag(i%2?stone:teal,.762*sin(a),1+.113*sin(2*a),.762*cos(a),.169,.267,.183,a);
        }
      }else if(kiln){
        oval(bronze,0,.88,0,.532,.524,.531);
        ring(gold,0,1.263,0,.458,.054,false);
        ring(gold,0,.605,0,.452,.023,false);
        for(let i=0;i<14;i++)bead(gold,sin(i*PI/7)*.47,1.152,cos(i*PI/7)*.47,.028);
        oval(coal,0,1.316,0,.48,.137,.48);
        for(let i=-1;i<=1;i++)arc(i?rust:gold,[i*.188,1.364,0],[i*.196+.073,1.591,0],[i*.268-.078,i?1.842:2.084,0],.077,.124);
        both(s=>{ring(gold,s*.526,1.006,0,.187,.048);eye(s*.183,1.036,.46,s,.073)});
        for(let i=-2;i<=2;i++)oval(red,i*.122,.767,.528-i*i*.015,.041,.106,.039);
      }else if(flower){
        for(let i=0;i<8;i++){
          const a=i*PI/4;
          arc(green,[0,.438,0],[.353*sin(a),.514,.353*cos(a)],[.683*sin(a),.26,.683*cos(a)],.076,.158);
        }
        both(s=>{
          bone('coil'+s,0,.394,0);
          const y=s<0?1.585:1.218;
          arc(green,[0,.371,0],[s*.185,.844,.098],[s*.414,y,0],.119,.082,.084);
          for(let i=0;i<8;i++){
            const a=i*PI/4;
            arc(s===1?rose:ivory,[s*.414,y,0],[s*.414+.257*sin(a),y+.257*cos(a),.046],[s*.414+.456*sin(a),y+.456*cos(a),-.112],.083,.139);
          }
          for(let j=0;j<10;j++)bead(s>0?ivory:rose,s*.414+.194*sin(.2*PI*j),y+.194*cos(.2*PI*j),.214,.027);
          oval(gold,s*.414,y,.113,.228,.229,.174);eye(s*.414,y,.28,s,.083);
        });
        return;
      }
      const n=paper?5:kiln?3:rock?4:8;
      for(let i=0;i<n;i++){
        const a=2*PI*i/n,x=sin(a),z=cos(a);
        if(paper){
          const k=(i-2)*.311;
          bone('crest'+i,k,1.858,0);
          stroke(i%2?ivory:0xd1aa6b,[[k,1.858,-.114],[k*1.14,1.061,-.132],[k*1.08,.556,.046],[k*1.259,.092+.13*(i%3),-.215]],[.108,.119,.106,.004],.48);
          arc(red,[k*1.142,.985,.031],[k*1.14+.05,.765,.085],[k*1.12,.59,.109],.011,.038);
        }else{
          const h=jelly?1.23:.584;
          bone('crest'+i,.32*x,h,.32*z);
          arc(jelly?(i%2?teal:aqua):kiln?bronze:stone,[.31*x,h,.31*z],[.437*x,h*.52,.448*z],[.442*x+.175*z,.063+.096*(i%2),.56*z-.14*x],.083,jelly?.042:.093,kiln?.062:.003);
        }
      }
    }
    function shells(){
      if(id==='pearl_clam'){
        oval(plum,0,.479,0,.79,.283,.644);
        oval(rose,0,.613,.087,.723,.16,.596);
        for(let j=0;j<21;j++){
          const a=j*2*PI/21;
          bead(j%2?ivory:gold,.717*sin(a),.603,.08+.585*cos(a),.044);
        }
        bead(ivory,0,.862,.263,.272);
        bead(0xffffff,-.109,1.037,.426,.041);
        both(s=>eye(s*.099,.896,.496,s,.056));
        bone('lid',0,.59,-.483);
        for(let i=-5;i<=5;i++){
          const a=i*.24;
          arc(i%2?rose:ivory,[0,.575,-.512],[.496*sin(a),.639+.601*cos(a),-.484],[.877*sin(a),.903+.843*cos(a),-.269],.066,.175,.103);
        }
      }else{
        oval(green,0,.282,0,.409,.239,.866);
        oval(bronze,0,.836,-.168,.457,.648,.652);
        both(s=>{
          const pts=[];
          for(let i=0;i<=23;i++){
            const r=.051+i*.022,a=i*.474;
            pts.push([s*(.472-.213*r),.836+r*sin(a),-.168+r*cos(a)]);
          }
          stroke(gold,pts,[.035,.056],1,56);
          for(let i=0;i<13;i++){
            const a=i*PI*2/13;
            arc(0xc88c46,[s*.284,.836+.424*sin(a),-.168+.424*cos(a)],[s*.174,.836+.611*sin(a),-.168+.611*cos(a)],[0,.836+.657*sin(a),-.168+.657*cos(a)],.007,.022,.011);
          }
        });
        bone('head',0,.336,.451);
        arc(green,[0,.301,.414],[0,.497,.736],[0,.706,.764],.289,.254,.178);
        both(s=>{
          arc(fern,[s*.064,.631,.778],[s*.22,.893,.755],[s*.293,1.117,.954],.052,.034,.036);
          eye(s*.293,1.117,.954,s,.093);
        });
      }
    }
    function wasp(){
      oval(ink,0,1,.018,.291,.288,.356);
      both(s=>{
        for(let i=0;i<3;i++)arc(ink,[s*.167,.979,.23-i*.174],[s*.334,.691,.251-i*.223],[s*.464,.537,.106-i*.271],.034,.027);
      });
      bone('tail',0,1,-.114);
      for(let i=0;i<6;i++){
        const r=.137+.161*sin(i*.612);
        oval(i%2?rust:ink,0,1.016+.041*i,-.274-i*.122,r,r,.152);
      }
      tip(gold,[0,1.19,-.806],[0,1.336,-1.286],.111);
      bone('head',0,1,.214);
      mask(1,.457,.299,gold,red);
      both(s=>{
        arc(ink,[s*.108,1.201,.495],[s*.122,1.477,.413],[s*.374,1.622,.497],.032,.024);
        bead(rust,s*.374,1.622,.497,.042);
      });
      both(s=>{
        bone('wing'+s,s*.244,1.158,0);
        for(let i=0;i<2;i++){
          arc(i?rust:ivory,[s*.209,1.112,0],[s*.75,1.405,-i*.287],[s*(1.221-i*.281),1.542,-.343-i*.505],.067,.166);
          tip(gold,[s*.227,1.219,0],[s*(1.224-i*.282),1.542,-.343-i*.505],.054);
        }
      });
    }
    function sentinels(){
      const lord=id==='six_arms',kui=id==='thunder_kui',c=lord?plum:kui?teal:bronze;
      oval(c,0,1,0,.475,.682,.387);
      // 颈饰沿胸腹下垂，法相抬臂时仍固定在躯干。
      both(s=>{
        for(let j=0;j<3;j++)arc(lord?gold:kui?aqua:green,[s*.316,1.386-j*.106,.114],[s*.247,1.21-j*.111,.313],[0,1.144-j*.117,.395],.021,.031,.014);
        for(let j=0;j<4;j++)arc(kui?teal:lord?plum:green,[s*.201,1.386,.133],[s*.397,1.359-j*.078,.136],[s*.55,1.475-j*.144,-.066],.087,.096);
      });
      crag(lord?red:kui?gold:fern,0,.902,.409,.094,.146,.052);
      if(kui){
        ring(gold,0,1.532,-.477,.885,.044);
        for(let i=0;i<8;i++)crag(aqua,sin(i*PI/4)*.879,1.532+.879*cos(i*PI/4),-.47,.131,.168,.123,i);
        bone('leg1:1',0,.715,0);
        arc(teal,[0,.86,0],[0,.445,-.163],[0,.147,.059],.317,.223,.243);
        crag(ink,0,.146,.122,.352,.174,.39);
      }else if(lord){
        ring(gold,0,1.673,-.32,.767,.04);
        ring(bronze,0,1.673,-.321,.651,.016);
        for(let i=0;i<10;i++){
          const a=i*PI/5;
          arc(i%2?plum:red,[.219*sin(a),1,.219*cos(a)],[.43*sin(a),.494,.43*cos(a)],[.71*sin(a),.078,.71*cos(a)],.101,.164);
        }
      }else{
        both(s=>{
          bone('leg'+s+':1',s*.179,.71,0);
          arc(c,[s*.172,.715,0],[s*.266,.407,.143],[s*.298,.08,0],.169,.104,.102);
          oval(ink,s*.298,.088,.088,.134,.094,.201);
        });
      }
      bone('head',0,1.353,0);
      mask(1.556,.126,kui?.487:.385,kui?teal:ivory,lord?red:kui?gold:green);
      if(lord){
        for(let i=-2;i<=2;i++)tip(gold,[i*.124,1.815,.185],[i*.217,2.381-.083*Math.abs(i),.028],.116);
        eye(0,1.741,.451,1,.061);
      }else if(kui){
        both(s=>stroke(gold,[[s*.251,1.715,.163],[s*.764,1.697,.17],[s*.864,2.193,.061],[s*.567,2.292,.044]],[.145,.127,.083,.003]));
        oval(ink,0,1.43,.539,.288,.172,.123);
        both(s=>oval(0x080717,s*.113,1.458,.642,.052,.071,.022,0,s*.22,s*.31));
        ring(gold,0,1.318,.659,.094,.018);
      }else for(let i=-3;i<=3;i++)tip(i%2?green:fern,[i*.081,1.71,0],[i*.213,2.218-.096*Math.abs(i),-.141],.091);
      both(s=>{
        for(const i of lord?[-1,0,1]:[0]){
          const y=1.202+i*.199, x=lord?1.03-.144*Math.abs(i):.708;
          const handY=lord?1.26+i*.83:kui?.641:.306;
          bone(lord?'palm'+s+':'+i:'arm'+s,s*.314,y,0);
          arc(c,[s*.289,y,0],[s*x,(y+handY)*.54,.036],[s*x,handY,.409],.176,.129,.124);
          ring(lord?gold:kui?aqua:fern,s*x,handY,.383,.145,.024);
          bead(lord?bronze:green,s*x,handY,.431,.154);
          if(lord)bead(rose,s*x,handY,.568,.066);
          for(let k=-1;k<=1;k++)tip(ivory,[s*x+k*.066,handY,.511],[s*x+k*.105,handY+(i>0?.18:-.165),.703],.041);
          if(lord)ring(gold,s*x,handY,.416,.204,.022);
        }
      });
    }
    // 三处巡山地的第三位妖王。投影画稿与立体骨架共用笔触与转轴。
    function abyssRay(){
      const night=0x173548,surf=0x3b9896;
      stroke(night,[[0,1,-1.06],[0,1,-.44],[0,1,.25],[0,.95,.81],[0,.83,1.07]],[.074,.31,.51,.33,.012],.76,32,surf);
      stroke(ivory,[[0,.94,-.58],[0,.73,.06],[0,.69,.59],[0,.81,1.03]],[.039,.261,.154,.01],.7);
      for(let j=0;j<6;j++){
        const z=.48-.193*j;
        arc(j%2?surf:gold,[0,1.32-.041*j,z],[0,1.54-.033*j,z-.16],[0,1.49-.025*j,z-.51],.083,.065);
      }
      both(s=>{
        eye(.254*s,1.08,.872,s,.067);
        arc(gold,[.09*s,1.19,.86],[.34*s,1.217,.741],[.62*s,1.34,.55],.019,.061);
        stroke(surf,[[.18*s,.85,.739],[.45*s,.82,1.23],[.83*s,1.04,1.32],[.92*s,1.3,1.08]],[.117,.093,.047,.002],.78,17,gold);
        arc(ivory,[.25*s,.76,.87],[.64*s,.56,.99],[1.05*s,.62,.67],.034,.016);
      });
      bone('tail',0,1,-.68);
      stroke(night,[[0,1,-.61],[0,.96,-1.45],[0,1.33,-1.99],[0,1.47,-2.49]],[.161,.072,.037,.002],1,17,aqua);
      both(s=>arc(surf,[0,1.18,-1.78],[s*.17,1.31,-2],[s*.34,1.41,-2.36],.05,.103));
      both(s=>{
        bone('wing'+s,s*.26,1,.15);
        for(let j=0;j<12;j++){
          const u=j/11,v=1-u;
          const edge=[s*(.68+1.35*v**.76),.68+.98*v*v,.51-1.73*u-.6*Math.sin(PI*u)];
          const root=[s*.15,.98,.54-u*1.18],mid=[s*(.66+.51*v),.87+.27*v,.72-1.48*u];
          stroke(j<2?teal:j%2?night:0x205067,[root,mid,edge],[.147,.149,.004],.43,16,j%3?surf:aqua);
          if(j%2===0)stroke(j?surf:gold,[[root[0],1.13,root[2]],[mid[0],mid[1]+.11,mid[2]],edge],[.013,.029,.003]);
          if(j>1&&j<9)bead(aqua,.84*edge[0],edge[1]*.8+mid[1]*.2+.048,edge[2]*.8+mid[2]*.2,.032);
        }
      });
    }
    function funeralBell(){
      const verdigris=0x47716c,brass=0xbc8647;
      // A flared bronze bell, three relief bands, and a suspended clapper.
      stroke(coal,[[0,.55,0],[0,.67,0],[0,1.08,0],[0,1.67,0],[0,1.98,0],[0,2.05,0]],
        [.81,.739,.603,.56,.38,.09],1,38,verdigris);
      for(const [y,r,w] of [[.56,.824,.068],[.73,.749,.035],[1.63,.561,.061],[1.81,.503,.034],[1.99,.315,.044]]){
        ring(brass,0,y,0,r,w,false);
      }
      for(let i=0;i<16;i++){
        const q=i*PI/8,p=(y,r)=>[r*sin(q),y,r*cos(q)];
        arc(verdigris,p(.72,.74),p(1,.635),p(1.59,.573),.023,.039,.012);
        crag(gold,...p(.635,.784),.05,.113,.05,.19);
        bead(gold,...p(1.755,.542),.041);
      }
      ring(brass,0,2.18,0,.228,.07);
      bone('seal',0,.58,0);
      stroke(gold,[[0,.62,0],[0,.29,0],[0,.159,0],[0,.013,0]],[.053,.07,.16,.003]);
      bone('head',0,1.26,.48);
      stroke(ivory,[[0,.74,.67],[0,1.07,.65],[0,1.4,.583],[0,1.64,.53]],[.072,.273,.347,.04],.74);
      crag(red,0,1.472,.891,.069,.178,.06,.08);
      both(s=>{
        eye(.154*s,1.24,.91,s,.079);
        arc(ink,[s*.038,1.26,.98],[s*.186,1.352,.914],[s*.41,1.48,.74],.028,.069);
        tip(ivory,[s*.19,1.08,.86],[s*.23,.813,.958],.072);
        arc(gold,[s*.25,1.41,.632],[s*.542,1.71,.588],[s*.612,2.19,.345],.116,.078);
      });
      both(s=>{
        bone('arm'+s,s*.42,1.58,0);
        arc(verdigris,[s*.344,1.4,.08],[s*.887,1.963,0],[s*1.13,1.48,.16],.163,.111,.052);
        for(let j=0;j<5;j++)ring(j%2?gold:brass,s*(1.1+.038*j),1.48-j*.127,.167,.094,.018,j%2===0);
        const x=s*1.26;
        stroke(red,[[x,1,.15],[x,.72,.15],[x,.451,.15],[x,.24,.15]],[.059,.208,.119,.003],1,15,gold);
        ring(gold,x,.911,.15,.163,.031,false);ring(gold,x,.456,.15,.124,.024,false);
        arc(0xfec769,[x,.48,.254],[x,.699,.357],[x,.89,.283],.008,.046);
        for(let j=-1;j<=1;j++)arc(plum,[x,.476,.15],[x+j*.109,.16,.18],[x+j*.171,.086,-.05],.042,.029);
      });
    }
    function emberQueen(){
      const wine=0x721e38,fire=0xff7637;
      bone('petal',0,.44,0);
      for(let j=0;j<16;j++){
        const q=j*PI/8,R=j%2?1.23:.87,H=j%2?.65:1.04;
        const p=(r,y)=>[r*sin(q),y,r*cos(q)];
        stroke(j%2?wine:red,[p(.048,.414),p(.42,.21),p(.82*R,.321),p(R,H)],[.127,.239,.17,.005],.55,16,j%2?rust:fire);
        stroke(gold,[p(.42,.401),p(.77*R,.431),p(R,H)],[.021,.033,.002]);
      }
      bone('core',0,.7,0);
      stroke(ink,[[0,.33,0],[0,.69,0],[0,1,0],[0,1.25,0],[0,1.49,0]],[.49,.365,.155,.303,.092]);
      for(let i=0;i<3;i++)ring(gold,0,.74+i*.093,0,.341-.049*i,.024,false);
      ring(wine,0,1.47,-.37,.878,.078);ring(gold,0,1.47,-.37,.844,.028);
      for(let i=-6;i<=6;i++){
        const p=r=>[r*sin(i*PI/9),1.47+r*cos(i*PI/9),-.369];
        arc(i%2?gold:rust,p(.851),p(.998),p(i%2?1.08:1.22),.035,.084);
      }
      bone('head',0,1.39,.03);
      stroke(ivory,[[0,1.342,.165],[0,1.63,.096],[0,1.84,.046],[0,1.98,0]],[.04,.281,.267,.061],.94);
      both(s=>{
        eye(s*.121,1.613,.344,s,.045);
        arc(wine,[s*.029,1.64,.381],[s*.153,1.708,.334],[s*.333,1.783,.185],.016,.043);
        arc(gold,[s*.029,1.722,.338],[s*.255,1.927,.192],[s*.37,2.18,.024],.027,.078);
        arc(wine,[s*.163,1.804,0],[s*.448,1.375,-.135],[s*.584,.733,-.51],.132,.116);
        bead(fire,s*.271,1.474,.194,.052);
      });
      crag(red,0,1.926,.294,.076,.242,.052,.08);
      both(s=>{
        bone('arm'+s,s*.24,1.26,0);
        for(let i=0;i<3;i++){
          const y=.9+i*.458,x=s*(i===1?1.23:.919);
          stroke(wine,[[s*.19,1.291,0],[s*.58,.96+.211*i,.021],[x,y,.282]],[.144,.082,.042],.93,15,fire);
          ring(gold,x,y,.299,.129,.019);
          bead(fire,x,y,.299,.081);
          for(let j=-1;j<=1;j++)arc(i%2?red:gold,[x,y-.106,.3],[x+s*(.087+.055*j),y+.043,.33],[x+s*(.084+.107*j),y+.26+.06*j,.28],.029,.039);
        }
      });
    }
    switch(id){
      case 'abyss_ray':return abyssRay();
      case 'funeral_bell':return funeralBell();
      case 'ember_queen':return emberQueen();
      case 'tide_whale':return dragonWhale();
      case 'mist_ray':case 'ice_narwhal':return waters();
      case 'sun_crow':case 'jade_peafowl':case 'lotus_mayura':return birds();
      case 'leaf_viper':case 'black_tortoise':case 'twin_chi':return coils();
      case 'grave_pede':case 'hundred_eyes':return crawlers();
      case 'pearl_clam':case 'rune_snail':return shells();
      case 'vine_imp':case 'six_arms':case 'thunder_kui':return sentinels();
      case 'fire_wasp':return wasp();
      case 'bell_jelly':case 'paper_shade':case 'lodestone':case 'twin_bloom':case 'kiln_imp':return floating();
      default:return beasts();
    }
  }
  // 按深度排好笔触后缓存正交投影。SVG 与 Canvas 只在换帧时更新关节角度。
  const drawings=new Map();
  function drawing(id){
    if(drawings.has(id))return drawings.get(id);
    const strokes=[];
    let pivot=[0,0],name='core';
    const project=(x,y,z)=>[.8*x-.6*z,-.95*y+.31*(.6*x+.8*z),.6*x+.8*z+.32*y];
    function bone(key,x,y,z){pivot=project(x,y,z);name=key}
    function push(color,pts,depth){
      strokes.push({name,pivot,pts,depth,fill:'#'+color.toString(16).padStart(6,'0')});
    }
    function oval(color,x,y,z,u,v,w,rx,ry,rz=0,n=14){
      const [a,b,d]=project(x,y,z),pts=[];
      const width=Math.hypot(.8*u,.6*w),height=Math.hypot(.95*v,.31*w);
      for(let i=0;i<n;i++){
        const t=i*2*PI/n,h=cos(t)*width,k=sin(t)*height;
        pts.push([a+h*cos(rz)+k*sin(rz),b+k*cos(rz)-h*sin(rz)]);
      }
      push(color,pts,d);
    }
    function stroke(color,points,widths){
      const path=points.map(p=>project(...p)),l=[],r=[];
      let depth=0;
      for(let i=0;i<path.length;i++){
        const p=path[i],a=path[i-1]||p,b=path[i+1]||p;
        const t=Math.atan2(b[1]-a[1],b[0]-a[0]);
        const k=i*(widths.length-1)/(path.length-1),j=Math.floor(k);
        const radius=widths[j]+(k-j)*((widths[j+1]??widths[j])-widths[j]);
        const dx=sin(t)*radius,dy=cos(t)*radius;
        l.push([p[0]-dx,p[1]+dy]);r.push([p[0]+dx,p[1]-dy]);depth+=p[2];
      }
      push(color,l.concat(r.reverse()),depth/path.length);
    }
    function eye(x,y,z,s,r){
      oval(ink,x,y,z,r*1.48,r,r);
      oval(gold,x,y,z+r*.61,r,r*.68,r);
      oval(ink,x+s*r*.24,y,z+r,r*.28,r*.6,r*.28);
    }
    sculpt(id,{bone,oval,stroke,eye,crag:(c,x,y,z,u,v,w,r)=>oval(c,x,y,z,u,v,w,0,0,r,6)});
    const bounds=strokes.flatMap(p=>p.pts);
    const axis=i=>{
      const pts=bounds.map(p=>p[i]),a=Math.min(...pts),b=Math.max(...pts);
      return [(a+b)/2,b-a];
    };
    const [x,width]=axis(0),[y,height]=axis(1),scale=162/Math.max(width,height);
    const px=v=>Math.round(100+(v-x)*scale),py=v=>Math.round(100+(v-y)*scale);
    const groups=[];
    for(const p of strokes.sort((a,b)=>a.depth-b.depth)){
      let g=groups.at(-1);
      if(!g||g.pivot!==p.pivot){
        g={name:p.name,x:px(p.pivot[0]),y:py(p.pivot[1]),pivot:p.pivot,marks:[]};
        groups.push(g);
      }
      g.marks.push({d:'M'+p.pts.map(([a,b])=>px(a)+' '+py(b)).join('L')+'Z',fill:p.fill});
    }
    drawings.set(id,groups);return groups;
  }
  function vector(id,{joint,path,w,s,c,a,h}){
    const lean=a-.7*c;
    joint('wild-body',100,114,w*2+s*3+lean*4,()=>{
      for(const g of drawing(id)){
        const n=g.name,side=n.includes('-')?-1:1;
        let angle=0;
        if(n.startsWith('leg'))angle=side*(s*16-lean*9);
        else if(n.startsWith('wing'))angle=side*(w*13+lean*10);
        else if(n.startsWith('crest'))angle=3*w+side*4*lean;
        else if(n.startsWith('arm')||n.startsWith('palm'))angle=side*(w*5+s*9+lean*17);
        else if(n!=='core')angle=w*6+lean*9;
        joint(n,g.x,g.y,angle,()=>{for(const p of g.marks)path(p.d,p.fill,'#1b222a',.89)});
      }
    },1,1,-5*lean,h*3-w*2);
  }
  root.InkWilds={small,bosses,habitats,patrols,field,gait,sculpt,vector};
})(window);
