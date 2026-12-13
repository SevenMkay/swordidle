// 山海墨境 · 异兽卷。独立的资源身份，不改结算、境界与掉落表。
(function(root){
  'use strict';
  const habitats={
    bamboo:{moss_stag:'苔角灵鹿',jade_mantis:'翠刃螳',tea_badger:'茶山獾'},
    stream:{brocade_koi:'洄波锦鲤',river_crab:'青岩河将',reed_heron:'寒芦鹭'},
    tomb:{grave_raven:'衔骨鸦',soul_lamp:'引魂灯',cave_bat:'赤耳夜蝠'},
    pillars:{stone_ram:'盘角岩羊',bronze_beetle:'铜甲兜虫',seal_turtle:'负印龟'},
    crimson:{ember_newt:'火纹蜥',ash_scorpion:'焦尾蝎',sun_kite:'赤羽鸢'},
    frost:{snow_wolf:'踏雪狼',moon_owl:'望月枭',ice_hare:'霜耳玉兔'},
    lotus:{lotus_moth:'碧翅莲蝶',pod_imp:'莲蓬童子'}
  };
  const phantoms={sun_coil:'食日环虺',shade_parasol:'夜游伞灵',moon_ribs:'镂月骨鲲'};
  for(const [zone,id] of [['crimson','sun_coil'],['tomb','shade_parasol'],['stream','moon_ribs']]){
    habitats[zone][id]=phantoms[id];
  }
  // 每重剑冢各有守关形态和真身。倍率按旧妖王静立时三轴最大跨度计算。
  const pairs=[
    [['old_huai','千年枯槐妖王',2.12],['jade_qilin','苍木麒麟',2.48]],
    [['bone_regent','幽冥剑骨王',2.18],['nine_marsh','九泽三首蛇',2.66]],
    [['rime_ape','霜甲玄猿王',2.25],['west_tiger','凛天白虎',2.53]],
    [['cinder_lord','赤炎古魔尊',2.34],['dawn_feng','焚天丹凰',2.82]],
    [['ink_jiao','太虚玄墨蛟龙',2.56],['storm_long','应天金鳞龙',2.95]]
  ];
  const bosses=Object.fromEntries(pairs.flat().map(([id,name,scale])=>[id,{name,scale}]));
  const small=Object.assign({},...Object.values(habitats));
  const names={...small,...Object.fromEntries(pairs.flat().map(([id,name])=>[id,name]))};
  const pools=Object.fromEntries(Object.entries(habitats).map(([k,v])=>[k,Object.keys(v)]));
  function region(str){
    if(/雪|霜|冰|寒峰|frost/.test(str))return 'frost';
    if(/潭|水|溪|泽|滩|河|stream/.test(str))return 'stream';
    if(/墓|骨|冢|幽|魂|tomb/.test(str))return 'tomb';
    if(/莲|花|荷|lotus/.test(str))return 'lotus';
    if(/赤|炎|火|灼|crimson/.test(str))return 'crimson';
    if(/石|阵|岩|碑|pillars/.test(str))return 'pillars';
    return 'bamboo';
  }
  function pick(zone,r=Math.random()){
    const pool=pools[zone]||pools[region(zone)];
    return pool[Math.floor(r*pool.length)];
  }
  function form(stage,ratio=1){
    const pair=pairs[stage-2];
    return pair?pair[ratio<=.5?1:0][0]:'boss';
  }
  const contoured=new Set(['snow_wolf','moon_owl','ice_hare','west_tiger','sprout_cat','snow_marten','bone_hound','bell_pangolin']);
  // 墨兽塑形。按背腹、肩胛和关节的实际位置放截面，顶点色随曲面走。
  function sculptCreature(id,{T,bone,add,oval,stroke,both,eye}){
    const night=0x182638,shadow=0x324965,steel=0x58758d,mist=0x96b9c8,
      snow=0xf6f2e3,ice=0xcce5e7,brass=0xda9d48,blush=0xd78d88;
    const {sin,cos,PI}=Math;
    const mix=(a,b,t)=>a+(b-a)*t;
    const clamp=t=>Math.min(1,Math.max(0,t));
    function wash(a,b,u){
      const t=clamp(u);
      return [16,8,0].map(k=>mix((a>>k)&255,(b>>k)&255,t)/255);
    }
    // 截面顺序为轴向位置、半宽、下沿、上沿、横向偏移、最宽处偏移。
    // 沿 Y 轴塑形时下沿与上沿分别表示后缘和前缘。
    function loft(axis,rows,paint,around=24,{inset,body,steps=4}={}){
      const upright=axis==='y',n=(rows.length-1)*steps;
      const vertices=[],colors=[],uv=[],faces=[];
      function section(f){
        const i=Math.min(rows.length-2,Math.floor(f)),t=f-i;
        return Array.from({length:6},(_,k)=>{
          const a=rows[i][k]??0,b=rows[i+1][k]??0;
          const p=rows[i-1]?.[k]??a,q=rows[i+2]?.[k]??b;
          return mix(a,b,t*t*(3-2*t))+.5*t*(1-t)*((1-t)*(b-p)-t*(q-a));
        });
      }
      for(let i=0;i<=n;i++){
        const t=i/n,[level,w,lo,hi,offset,bias]=section(t*(rows.length-1));
        for(let j=0;j<=around;j++){
          const a=j*2*PI/around,h=cos(a);
          const x=offset+Math.max(.0001,w)*sin(a)*(1+bias*h);
          const d=mix(lo,hi,.5+.5*h)-(inset?inset(t,h,a):0);
          vertices.push(x,upright?level:d,upright?d:level);
          colors.push(...paint(t,h,a,level));
          uv.push(j*28/around,t*9,.52*clamp(w*9));
          if(i&&j){
            const m=i*(around+1)+j,b=m-around-1;
            if(upright)faces.push(b-1,b,m,b-1,m,m-1);
            else faces.push(b-1,m,b,b-1,m-1,m);
          }
        }
      }
      const g=new T.BufferGeometry();
      for(const [key,data] of [['position',vertices],['color',colors],['uv',uv]])
        g.setAttribute(key,new T.Float32BufferAttribute(data,3));
      g.userData.weight=1;
      g.setIndex(faces);g.computeVertexNormals();
      const norm=g.attributes.normal,v=new T.Vector3(),end=new T.Vector3();
      for(let i=0;i<=n;i++){
        const a=i*(around+1),b=a+around;
        v.fromBufferAttribute(norm,a).add(end.fromBufferAttribute(norm,b)).normalize();
        norm.setXYZ(a,v.x,v.y,v.z);norm.setXYZ(b,v.x,v.y,v.z);
      }
      if(body)blendJoint(g.attributes,body);
      add(g,night);
      return g.attributes;
    }
    // 静态建模时取样相邻躯干的法线与墨色，消除可动腿根的硬边。
    function blendJoint(limb,body){
      const n=new T.Vector3(),target=new T.Vector3();
      const p=body.position.array;
      for(let i=0;i<limb.position.count;i++){
        const x=limb.position.getX(i),y=limb.position.getY(i),z=limb.position.getZ(i);
        let nearest=-1,best=.102**2;
        for(let j=0;j<p.length;j+=3){
          const dz=p[j+2]-z;
          if(dz*dz>=best)continue;
          const dist=(p[j]-x)**2+(p[j+1]-y)**2+dz*dz;
          if(dist<best){nearest=j/3;best=dist}
        }
        if(nearest<0)continue;
        const k=1-T.MathUtils.smoothstep(Math.sqrt(best),.015,.102);
        for(const key of ['normal','color']){
          n.fromBufferAttribute(limb[key],i).lerp(target.fromBufferAttribute(body[key],nearest),k*.88);
          if(key==='normal')n.normalize();
          limb[key].setXYZ(i,n.x,n.y,n.z);
        }
        limb.uv.setZ(i,limb.uv.getZ(i)*(1-k*.92));
      }
    }
    // 毛簇、覆羽共用弯曲的叶状断面。指定宽轴以免羽片翻转。
    function plume(c,p,m,q,width,across,tip=c,depth=.35){
      const path=new T.QuadraticBezierCurve3(...[p,m,q].map(a=>new T.Vector3(...a)));
      const wide=new T.Vector3(...across).normalize(),v=new T.Vector3();
      const vertices=[],colors=[],faces=[];
      for(let i=0;i<=12;i++){
        const t=i/12,center=path.getPoint(t),tangent=path.getTangent(t);
        const normal=new T.Vector3().crossVectors(tangent,wide).normalize();
        const side=new T.Vector3().crossVectors(normal,tangent);
        const w=width*(.001+Math.pow(sin(PI*t),.67)*(1.33-.85*t));
        for(let j=0;j<8;j++){
          const a=j*PI/4;
          v.copy(center).addScaledVector(side,w*cos(a)).addScaledVector(normal,w*depth*sin(a));
          vertices.push(v.x,v.y,v.z);
          colors.push(...wash(c,tip,t*t+.13*sin(a)));
          if(i){
            const k=(i-1)*8+j,b=(i-1)*8+(j+1)%8;
            faces.push(k,b,k+8,b,b+8,k+8);
          }
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setIndex(faces);g.computeVertexNormals();add(g,c);
    }
    function wolf(){
      const coat=(t,h,a)=>wash(0x23394f,ice,.25-.74*h+.06*sin(9*a+15*t));
      // 从尾根到喉下连续过渡，腰窝抬高，肋弓下沉，肩峰前倾。
      const body=loft('z',[
        [-.809,0,.897,.898],[-.708,.195,.693,1.043],[-.54,.254,.621,1.105,0,.13],
        [-.32,.226,.679,1.082],[-.112,.216,.632,1.086],[.138,.269,.539,1.133],
        [.35,.303,.504,1.229,0,.12],[.542,.281,.58,1.348],[.702,.23,.814,1.379],
        [.822,.173,1.012,1.319],[.91,0,1.127,1.128]
      ],coat,32);
      both(s=>{
        for(let i=0;i<5;i++){
          const z=.73-.09*i,y=1.284-.089*i;
          plume(i===0?mist:steel,[s*.083,y+.019,z],[s*.33,y-.015,z-.111],
            [s*(.323+.031*sin(i)),y-.119+.071*cos(i*2.5),z-.452+i*.036],.104,[0,1,-.22],i%2?ice:mist,.58);
          plume(shadow,[s*.108,y-.027,z],[s*.377,y-.081,z-.175],
            [s*(.332-.014*i),y-.176+.034*sin(i),z-.403],.055,[0,1,0],mist,.48);
        }
        for(let i=0;i<3;i++){
          plume(ice,[s*.107,1.113,.733],[s*(.166-.03*i),.84,.756-.033*i],
            [s*(.196-.078*i),.614-.065*i,.468+.037*i],.102,[1,.21,0],snow,.58);
        }
      });
      both(s=>{
        for(const f of [1,-1]){
          const x=s*(f>0?.196:.175),z=f>0?.409:-.526;
          bone('leg'+s+':'+f,x,.887,z);
          // 前腿从肩胛收至腕骨，后腿依次交代膝、跗与趾根。
          const leg=f>0?[
            [.055,0,.473,.474],[.137,.067,.396,.535],[.211,.053,.367,.486],
            [.376,.063,.325,.464],[.553,.088,.244,.441],[.726,.125,.208,.515],
            [.895,.131,.239,.576],[1.021,.078,.31,.519],[1.11,0,.39,.391]
          ]:[
            [.07,0,-.559,-.558],[.14,.061,-.653,-.512],[.285,.049,-.699,-.579],
            [.365,.067,-.717,-.541],[.487,.084,-.619,-.378],[.61,.119,-.625,-.255],
            [.737,.143,-.704,-.279],[.884,.124,-.711,-.38],[.996,.053,-.638,-.452],
            [1.026,0,-.552,-.551]
          ];
          loft('y',leg.map(([y,w,a,b])=>[y,w,a,b,x*(1.12-y*.17-.42*clamp((y-.82)*5))]),
            (t,h,a,y)=>wash(steel,y<.414?snow:night,y<.414?1.7-y*4+.08*sin(a*6):.17+h*.25),20,{body});
          const toe=f>0?.519:-.523;
          stroke(ice,[[x*1.1,.173,toe-.078],[x*1.1,.092,toe-.028],[x*1.1,.065,toe+.097]],[.057,.099,.034],.79);
          for(let k=-1;k<=1;k++){
            const u=x*1.1+k*.057;
            stroke(snow,[[u,.091,toe],[u,.067,toe+.086],[u,.046,toe+.132-.017*k*k]],[.034,.047,.019],.89);
          }
        }
      });
      bone('tail',0,.881,-.601);
      stroke(steel,[[0,.91,-.582],[.062,.806,-.873],[.142,.525,-1.117],[.263,.387,-1.407],[.321,.503,-1.664]],[.092,.132,.156,.101,.001],.94,34,ice);
      both(s=>plume(shadow,[.035,.914,-.743],[.133+s*.162,.598,-1.121],[.246+s*.089,.457,-1.438],.089,[0,1,0],mist,.58));
      bone('head',0,1.121,.682);
      loft('z',[
        [.527,0,1.169,1.17],[.64,.197,1.002,1.357],[.795,.259,.951,1.437,0,.19],
        [.927,.247,.963,1.408,0,.14],[1.064,.175,.957,1.292],[1.172,.121,.947,1.183],
        [1.313,.094,.978,1.13],[1.37,0,1.063,1.064]
      ],(t,h,a)=>wash(shadow,snow,.21-.91*h+.12*cos(4*a)+t*.32),28);
      both(s=>{
        loft('y',[[1.212,0,.785,.786,.154*s],[1.323,.105,.662,.918,.161*s],[1.461,.083,.68,.827,.214*s],
          [1.612,.032,.67,.743,.271*s],[1.672,0,.687,.688,.285*s]],(t,h)=>wash(night,steel,.68+h*.24-t*.42),16);
        plume(night,[s*.171,1.31,.912],[s*.214,1.469,.854],[s*.279,1.617,.724],.076,[1,-.27*s,0],0xc9978c);
        for(let i=0;i<3;i++)plume(i===0?steel:ice,[s*.129,1.223-.068*i,1.055],
          [s*(.278+.009*i),1.226-.094*i,.861-.028*i],[s*(.36-.024*i),1.254-.141*i,.522+.066*i],.088,[0,1,0],i===2?mist:snow,.59);
        stroke(night,[[s*.078,1.169,1.118],[s*.166,1.207,1.04],[s*.248,1.269,.931]],[.009,.048,.002]);
        eye(s*.152,1.195,1.063,s,.049);
        stroke(ice,[[s*.066,1.213,1.11],[s*.157,1.263,1.03],[s*.221,1.33,.88]],[.007,.026,.001]);
        stroke(night,[[0,1.019,1.343],[s*.095,1.009,1.273],[s*.122,1.014,1.147],[s*.171,1.058,1.034]],[.007,.012,.009,.001]);
        for(let i=0;i<3;i++)oval(shadow,s*(.105+i*.014),1.064+.009*(i%2),1.261-i*.048,.009,.008,.009);
      });
      oval(night,0,1.087,1.328,.086,.052,.054,.23);
      stroke(ice,[[0,1.392,.955],[0,1.342,1.009],[0,1.219,1.131]],[.002,.027,.001],.58);
    }
    function owl(){
      // 胸骨向前，背线从肩胛向尾羽倾斜。前胸留出浅色羽领。
      loft('y',[
        [.274,0,-.179,-.178],[.313,.205,-.417,.044],[.465,.299,-.449,.205],
        [.679,.365,-.407,.327],[.906,.405,-.315,.406],[1.085,.354,-.216,.389],
        [1.213,.242,-.079,.316],[1.286,0,.087,.088]
      ],(t,h,a)=>wash(0x20304c,ice,(h-.39)*2+.09*cos(11*a-13*t)),36);
      both(s=>{
        for(let j=0;j<4;j++){
          const x=s*(.061+j*.073);
          plume(0xc3d6d9,[x,.983,.345-j*.024],[x*1.14,.712,.38-j*j*.008],
            [x*.91,.486+j*.032+.045*(j%2),.226-j*j*.012],.081,[1,0,-s*.18*j],snow,.36);
          for(let i=0;i<3;i++){
            const y=.843-.106*i+.028*j,z=.388-.024*i-.011*j*j-.014*i*i;
            plume(steel,[x,y,z-.039],[x*1.17,y-.062,z+.041],[x*.89,y-.106+.008*j,z-.038],.018,[1,0,0],shadow);
          }
        }
        for(let j=0;j<4;j++){
          const x=s*(j+.44)*.083;
          plume(shadow,[x*.9,1.077,.342],[x,1.009+.023*j,.497-.015*j*j],
            [x*.86,.806+.051*j,.397-.015*j*j],.092,[1,0,-s*.21*j],mist,.42);
        }
      });
      both(s=>{
        bone('leg'+s+':1',s*.148,.412,-.042);
        stroke(mist,[[s*.144,.466,-.086],[s*.161,.297,-.039],[s*.168,.093,.028]],[.113,.097,.04]);
        for(let j=-1;j<=1;j++){
          const x=s*.168+j*.096,z=.252-.041*j*j;
          stroke(brass,[[s*.164,.121,.011],[s*.168+j*.076,.085,.134],[x,.072,z-.04]],[.043,.032,.021]);
          stroke(night,[[x,.073,z-.047],[x+j*.012,.049,z],[x+j*.017,.009,z+.029]],[.022,.016,.001]);
        }
        stroke(night,[[s*.161,.098,.021],[s*.194,.067,-.076],[s*.204,.013,-.106]],[.029,.021,.001]);
      });
      bone('tail',0,.528,-.238);
      for(let i=-3;i<=3;i++){
        const k=Math.abs(i);
        plume(shadow,[i*.039,.613,-.191],[i*.079,.332,-.526],[i*.102,.115+.028*k,-.849+.068*k],.088,[1,0,0],i%2?steel:night,.34);
      }
      both(s=>{
        bone('wing'+s,s*.281,.968,.047);
        // 大、小覆羽与飞羽共享肩部支点，由外向内层叠。
        for(let i=0;i<6;i++){
          const p=[s*.241,1.033,.106-.046*i],m=[s*(.614-.011*i),.631+i*.041,.06-.13*i];
          const q=[s*(.361-.024*i),.25+.019*i,-.304-.102*i];
          plume(i%2?shadow:0x425f78,p,m,q,.153,[0,1,-.66],night,.46);
          // 羽轴贴着弧面，根端藏进覆羽。
          const shaft=Array.from({length:9},(_,j)=>{
            const t=.34+.66*j/8;
            const pt=p.map((x,k)=>mix(mix(x,m[k],t),mix(m[k],q[k],t),t));
            pt[0]+=s*.067*sin(t*PI);
            return pt;
          });
          stroke(steel,shaft,[.003,.009,.001]);
        }
        for(let i=0;i<5;i++){
          const x=.405+.033*sin(i*.79);
          plume(i%2?steel:0x668299,[s*.249,1.089,.205-.089*i],
            [s*.604,.904,.201-.133*i],[s*x,.548+.042*i,-.049-.125*i],.13,[0,1,-.88],shadow,.56);
        }
        for(let j=0;j<4;j++)
          plume(shadow,[s*.238,1.16,.146-.069*j],[s*.509,1.069,.249-.124*j],
            [s*(.457-.014*j),.804+.026*j,.138-.158*j],.124,[0,.35,1],mist,.63);
      });
      bone('head',0,1.081,.103);
      loft('y',[
        [.948,0,.188,.189],[1.009,.22,-.038,.419],[1.106,.347,-.132,.504],
        [1.252,.418,-.181,.531],[1.414,.415,-.173,.501],[1.531,.322,-.071,.419],
        [1.58,.171,.019,.32],[1.592,0,.158,.159]
      ],(t,h,a)=>wash(night,0x6589a1,.3+.44*t-.24*h+.09*cos(11*a)),36);
      both(s=>{
        // 面盘由颊羽向眼窝汇拢，额羽向外上方挑起。
        for(let i=0;i<10;i++){
          const a=(i-4.6)*.322;
          const tip=[s*(.158+.273*cos(a)),1.282+.245*sin(a),.477-.165*cos(a)];
          plume(i<5?ice:steel,[s*.138,1.284,.469],[s*(.186+.16*cos(a)),1.29+.18*sin(a),.591-.083*cos(a)],
            tip,.089,[-s*sin(a),cos(a),0],i<6?snow:mist,.68);
        }
        for(let i=0;i<3;i++)plume(i===1?steel:shadow,[s*.154,1.391,.308-.084*i],
          [s*.376,1.537,.233-.11*i],[s*(.516+.032*i),1.812-.091*i,.037-.086*i],.117,[1,-s*.28,.13],i===0?mist:night,.54);
        const x=s*.173,y=1.292;
        oval(night,x,y,.506,.131,.13,.051,0,s*.24);
        oval(brass,x,y,.541,.096,.099,.042,0,s*.24);
        oval(0xffcd62,x,y-.013,.555,.081,.078,.035,0,s*.24);
        oval(0x121821,x,y,.572,.055,.067,.024,0,s*.24);
        oval(snow,x-.019,y+.028,.595,.017,.017,.01);
        stroke(night,[[s*.02,1.276,.56],[s*.151,1.384,.569],[s*.289,1.438,.478],[s*.418,1.511,.279]],[.018,.041,.047,.002]);
        plume(snow,[s*.025,1.309,.552],[s*.139,1.488,.626],[s*.447,1.551,.273],.062,[0,1,0],ice,.46);
        stroke(brass,[[0,1.47,.474],[s*.078,1.486,.449],[s*.118,1.538,.376]],[.013,.012,.001]);
      });
      loft('y',[[1.09,0,.582,.583],[1.149,.031,.548,.619],[1.222,.057,.484,.636],
        [1.267,.049,.471,.601],[1.309,0,.49,.491]],(t,h)=>wash(night,brass,1.7*h-1.53*Math.abs(t-.59)),16);
    }
    function hare(){
      const pearl=0xf4f0e4,shade=0x88a9bf;
      const body=loft('z',[
        [-.674,0,.393,.394],[-.595,.203,.201,.591],[-.45,.311,.113,.735,0,-.19],
        [-.248,.337,.101,.799,0,-.16],[-.047,.298,.128,.784,0,-.2],[.131,.242,.204,.797],
        [.293,.214,.273,.881],[.406,.201,.401,.953],[.506,.152,.551,.887],[.582,0,.702,.703]
      ],(t,h,a)=>wash(shade,pearl,.62+h*.173+t*.16+.025*sin(8*a+t*11)),32);
      both(s=>{
        // 颈下蓬毛压住肩前缘，随胸廓而动。
        for(let i=0;i<3;i++){
          const x=s*(.047+i*.055);
          plume(ice,[x,.693,.452-.016*i],[x*1.36,.505,.562-.035*i],
            [x*.77,.345+.043*i,.419-.009*i],.074,[1,.08,-s*.19*i],pearl,.7);
        }
      });
      bone('tail',0,.403,-.542);
      stroke(ice,[[0,.383,-.536],[.019,.47,-.675],[.022,.553,-.761],[0,.659,-.788]],[.067,.118,.085,.001],.95,22,snow);
      both(s=>{
        plume(snow,[0,.384,-.59],[s*.14,.477,-.719],[s*.077,.579,-.773],.073,[0,1,0],pearl,.65);
      });
      both(s=>{
        bone('leg'+s+':-1',s*.174,.494,-.311);
        // 髋部藏进弓背，膝向前折，长跖贴地。
        loft('y',[
          [.076,0,-.441,-.44,.202*s],[.133,.074,-.546,-.166,.218*s],
          [.213,.113,-.559,-.018,.236*s],[.317,.142,-.519,.064,.237*s],
          [.435,.143,-.517,.04,.23*s],[.56,.128,-.479,-.083,.194*s],
          [.627,.052,-.421,-.161,.108*s],[.67,0,-.291,-.29,.097*s]
        ],(t,h,a)=>wash(shade,pearl,.473+.258*t+.056*h+.02*cos(7*a)),24,{body});
        loft('z',[
          [-.539,0,.109,.11],[-.443,.072,.033,.175],[-.279,.081,.022,.153],
          [-.109,.084,.019,.124],[.046,.088,.014,.142],[.127,.072,.019,.103],[.172,0,.055,.056]
        ].map(([z,w,l,h])=>[z,w,l,h,s*(.242+.036*z)]),(t,h)=>wash(shade,snow,.62+.32*h+.21*t),16);
        bone('leg'+s+':1',s*.115,.513,.274);
        loft('y',[
          [.064,0,.365,.366],[.127,.061,.275,.398],[.193,.05,.236,.352],[.277,.061,.168,.332],
          [.374,.077,.146,.369],[.486,.078,.184,.399],[.597,.042,.207,.356],[.629,0,.303,.304]
        ].map(([y,w,l,h])=>[y,w,l,h,s*(.068+.142*y-.091*clamp((y-.4)*6))]),(t,h)=>wash(mist,pearl,.75-.39*t+.21*h),16,{body});
        loft('z',[[.249,0,.115,.116],[.31,.065,.026,.162],[.398,.078,.017,.139],
          [.504,.077,.014,.12],[.558,.062,.02,.089],[.589,0,.048,.049]]
          .map(([z,w,l,h])=>[z,w,l,h,s*.089]),(t,h)=>wash(mist,pearl,.64+.39*h),16);
        for(const j of [-1,1])stroke(shade,[[s*.089+j*.027,.083,.557],[s*.089+j*.025,.069,.576],[s*.089+j*.022,.044,.582]],[.001,.005,.001]);
      });
      bone('head',0,.743,.323);
      loft('z',[
        [.109,0,.859,.86],[.137,.092,.771,.962],[.208,.18,.71,1.042],[.314,.218,.674,1.099],
        [.445,.256,.647,1.117,0,-.16],[.561,.242,.638,1.063,0,-.26],
        [.682,.179,.648,.948,0,-.22],[.763,.109,.671,.828],[.818,0,.749,.75]
      ],(t,h,a)=>wash(0xa8c0c7,pearl,.684+.214*h+.048*sin(6*a+t*6)),32);
      both(s=>{
        // 两耳取不同后倾角，耳缘厚、耳心凹，颜色直接画在同一张曲面。
        const sweep=s<0?.154:.022,lean=s<0?.025:.105;
        const rows=[[.949,0,.319,.32,.096],[1.037,.058,.24,.401,.116],[1.19,.075,.17,.302,.141],
          [1.362,.092,.098,.207,.178],[1.543,.088,.047,.133,.226],[1.664,.056,.048,.109,.262],
          [1.703,.022,.057,.084,.27],[1.709,0,.07,.071,.27]];
        loft('y',rows.map(([y,w,l,h,x])=>{
          const t=clamp((y-1)/.71);
          return [y-t*lean,w,l-t*sweep,h-t*sweep,s*(x+lean*t*t)];
        }),(t,h,a)=>{
          const rim=wash(0x6795b1,pearl,1.31-1.18*t+.12*h);
          const pink=wash(0xb16070,0xf7c2af,.34+.44*t+.18*h);
          const mask=clamp((h-.66+.07*cos(6*t))*9)*clamp((t-.107)*12)*clamp((.856-t)*12);
          return rim.map((v,k)=>mix(v,pink[k],mask));
        },32,{inset:(t,h)=>.039*clamp((h-.66)*3)*sin(t*PI)**2});
        plume(mist,[s*.154,.918,.409],[s*.221,.924,.285],[s*.261,1.036,.149],.049,[0,1,0],ice,.49);
        for(let j=0;j<2;j++)plume(ice,[s*.146,.801-j*.059,.633],[s*.271,.796-j*.067,.477],
          [s*(.264-j*.036),.821-j*.106,.307],.061,[0,1,0],pearl,.48);
        const x=s*.17;
        oval(0x392633,x,.844,.667,.057,.066,.032,0,s*.808,s*.093);
        oval(0xad5650,x+s*.01,.836,.681,.044,.051,.024,0,s*.808);
        oval(0x2c1d2a,x+s*.016,.851,.689,.032,.044,.018,0,s*.808);
        oval(0xfffbea,x+s*.013,.868,.705,.012,.013,.01);
        stroke(shadow,[[s*.134,.879,.707],[s*.183,.907,.647],[s*.231,.917,.538]],[.002,.012,.001]);
        stroke(0x735058,[[0,.738,.814],[s*.034,.715,.8],[s*.086,.723,.778]],[.005,.007,.001]);
        for(let j=0;j<3;j++){
          stroke(steel,[[s*.09,.759-j*.013,.772],[s*.219,.769-j*.028,.795],[s*(.337+j*.028),.793-j*.052,.73]],[.004,.003,.0005]);
        }
      });
      stroke(blush,[[-.039,.766,.799],[0,.749,.814],[.039,.766,.799]],[.004,.018,.004]);
      stroke(0xb68943,[[0,1.041,.589],[0,1.001,.643],[0,.953,.677]],[.001,.014,.001]);
    }
    // 林兽共用肩、腕、髋、跗的关节关系，轮廓取自各自的背腹曲线。
    // 白虎的面盘按下颌、颧弓、眉骨逐层放样，额纹直接写入皮毛。
    function tigerHead(){
      const ivory=0xfaf7ed,coal=0x142034,pearl=0xd5e1e7;
      bone('head',0,1.076,.782);
      loft('y',[
        [.713,0,1.072,1.073],[.76,.177,.844,1.286],[.849,.302,.69,1.326],
        [.945,.377,.624,1.33],[1.056,.401,.612,1.315],[1.161,.37,.615,1.302],
        [1.252,.349,.628,1.271],[1.346,.32,.658,1.199],[1.424,.24,.708,1.097],
        [1.472,.12,.786,1.025],[1.484,0,.916,.917]
      ],(t,h,a,y)=>{
        const r=Math.acos(h),side=Math.abs(sin(a));
        const cheek=clamp((1.124-y)*9+side*.4);
        // 眉尾到后颊的三道断纹和王字额纹，内收于眼眶边缘。
        const u=y-.061*cos(r*4+.52)-.022*sin(9*r);
        const bar=clamp((.022+.014*side-Math.abs((u+.024)%.148-.074))*145)
          *clamp((r-.676)*5)*clamp((y-.826)*11);
        const v=y-.138*r*r-.008*cos(9*r);
        const brow=Math.max(...[1.268,1.342,1.405].map((k,i)=>
          clamp((.021-.021*r-Math.abs(v-k))*158)*clamp((.535-.051*i-r)*13)));
        const mask=Math.max(bar,brow,clamp((.081-r)*34)*clamp((y-1.22)*21));
        return wash(pearl,ivory,cheek).map((c,i)=>mix(c,[.071,.11,.17][i],mask));
      },72,{steps:9});
      // 下巴和鼻梁有独立侧影，鼻翼向两边展开。
      loft('z',[[1.105,0,1.074,1.075],[1.209,.158,.937,1.246],[1.318,.118,.935,1.181],
        [1.426,.123,.921,1.102],[1.505,.094,.942,1.059],[1.53,0,1.007,1.008]],
        (t,h)=>wash(0x8398aa,pearl,.55+.34*h),22);
      both(s=>{
        // 黑缘低圆耳，耳背留一块白斑。
        const ear=(c,x,y,z,w,l,d)=>oval(c,s*x,y,z,w,l,d,-.39,.49*s,-s*.54);
        ear(coal,.303,1.364,.772,.122,.143,.067);
        ear(ivory,.317,1.382,.724,.067,.068,.029);
        ear(0xa9afb5,.319,1.365,.812,.092,.102,.043);
        ear(0x4f4850,.327,1.359,.829,.057,.069,.033);
        // 眼窝与鼻侧的泪线连在一起，压低眉峰，外眼角略抬。
        const p=(x,y,z)=>[s*x,y,z];
        stroke(ivory,[p(.069,1.162,1.289),p(.183,1.227,1.225),p(.281,1.233,1.159),p(.34,1.191,1.075)],[.008,.056,.053,.006]);
        stroke(coal,[p(.099,1.048,1.362),p(.118,1.124,1.303),p(.215,1.177,1.239),p(.314,1.198,1.135)],[.003,.019,.031,.002]);
        eye(...p(.189,1.136,1.25),s,.061);
        stroke(coal,[p(.129,1.125,1.28),p(.206,1.086,1.253),p(.293,1.103,1.176),p(.368,1.167,1.039)],[.005,.016,.024,.002]);
        for(let j=0;j<3;j++){
          const y=1.035-.085*j;
          plume(ivory,p(.192,y,1.175),p(.432-j*.013,y-.024,.996),
            p(.405-j*.039,y-.14,.817),.081,[0,1,-.24],0xb6cad6,.47);
        }
        loft('z',[[1.156,0,.957,.958,.197],[1.262,.133,.861,1.056,.147],
          [1.375,.137,.827,1.047,.123],[1.464,.099,.85,1.018,.089],[1.502,0,.946,.947,.074]]
          .map(([z,r,l,h,x])=>[z,r,l,h,s*x]),(t,h)=>wash(0xafc5cd,ivory,.82+h*.19),20);
        stroke(ivory,[p(.163,.865,1.351),p(.155,.794,1.364),p(.148,.722,1.33)],[.035,.025,.002]);
        stroke(coal,[p(0,.935,1.491),p(.019,.883,1.48),p(.117,.836,1.434),p(.204,.846,1.32),p(.265,.873,1.215)],[.01,.012,.015,.016,.002]);
        for(let i=0;i<3;i++){
          const y=.966-.034*i;
          for(let j=0;j<3;j++)oval(steel,...p(.102+.033*j,y+.008*j,1.49-.014*j-.007*i),.008,.009,.007);
          stroke(0x63707a,[p(.145,y,1.443),p(.314,y+.03-.033*i,1.491),p(.515-.038*i,y+.012-.079*i,1.397)],[.0045,.003,.001]);
        }
      });
      loft('y',[[.915,0,1.478,1.479],[.946,.061,1.449,1.539],[.996,.124,1.424,1.558],
        [1.029,.105,1.428,1.543],[1.042,0,1.493,1.494]],(t,h)=>wash(coal,0xb57169,clamp((t-.36)*2.3)*clamp(h*1.6)),24);
      both(s=>stroke(coal,[[s*.046,.961,1.54],[s*.086,.991,1.545],[s*.118,1.003,1.498]],[.003,.014,.004]));
      bone('jaw',0,.863,1.096);
      loft('z',[[.97,0,.803,.804],[1.179,.188,.7,.939],[1.334,.193,.723,.919],
        [1.431,.129,.778,.894],[1.464,0,.854,.855]],(t,h)=>wash(0xb3c7d1,ivory,.84-.3*h),20);
      oval(0x3b1a26,0,.88,1.269,.176,.055,.198);
      oval(0xae5360,0,.914,1.32,.118,.03,.117);
      both(s=>stroke(ivory,[[s*.121,.827,1.388],[s*.117,.902,1.385],[s*.114,.931,1.371]],[.022,.014,.001]));
    }

    function tigerPaw(x,z,heel){
      // 同一掌垫延伸到趾端，三个趾缝留在前缘。
      loft('z',[[-.204,0,.11,.111],[-.15,.092,.037,.222],[-.091,.139,.014,.248],
        [-.008,.166,.009,.197],[.076,.184,.008,.164],[.145,.173,.009,.145],
        [.199,.117,.018,.113],[.225,0,.061,.062]]
        .map(([d,w,l,h])=>[z+d,w*heel,l,h,x]),(t,h,a)=>{
          const split=clamp((t-.55)*6)*clamp((cos(PI*sin(a)*3.72)-.89)*6);
          return wash(0x738896,snow,.84+.27*h+t*.11-.6*split);
        },40,{steps:5,inset:(t,h,a)=>.018*clamp((t-.54)*6)*clamp(h*4)*clamp((cos(PI*sin(a)*3.72)-.62)*2.7)});
      for(const j of [-1,0,1]){
        const u=x+j*.081;
        stroke(steel,[[u,.135,z+.085],[u,.121,z+.158],[u,.078,z+.219-.02*j*j],[u,.02,z+.201-.019*j*j]],[.001,.005,.006,.001]);
      }
    }
    function forestBeast(){
      const tiger=id==='west_tiger',cat=id==='sprout_cat',hound=id==='bone_hound',marten=id==='snow_marten';
      const base=tiger?0xcad5dc:cat?0xcb7734:hound?0x313241:0xdce8ec;
      const deep=tiger?0x202d43:cat?0x693520:hound?0x191623:0x7596ae;
      const bib=cat?0xffda96:hound?0x947b6e:snow;
      const bulk=tiger?1.37:cat?.79:hound?.99:.726;
      const long=tiger?1.32:cat?.804:hound?1:1.045;
      const lift=tiger?1.065:cat?.786:hound?.949:.609;
      const headSize=cat?.923:hound?1:.691;
      const front=.607*long,h=1.072*lift;
      function pattern(t,h,a){
        const f=.34-.69*h+.059*sin(8*a+12*t);
        const natural=wash(base,bib,f);
        if(!tiger&&!cat)return natural;
        // 纹路在肋弓转折处分叉，随背部截面收尖，避免凸起的条带。
        const z=t*(tiger?11.6:6)+(tiger?.16*sin(19*t+h*2)+.06*cos(36*t-2*h):0)+.19*sin(Math.acos(h)*2.4+.7)+.09*sin(10*t)+.029*cos(6*a+3*t);
        const row=Math.floor(z+.5),d=Math.abs(z-row);
        const width=(.19+.056*cos(row*2.89))*clamp((h+.42+.238*sin(row*3.7))*1.24);
        const fork=.083*clamp((h+.52)*2)*clamp(1-h*1.36);
        const mask=Math.max(clamp((width-d)*12),clamp((fork-Math.abs(d-.21-.125*h))*25)*clamp(sin(row*4)*2)*(tiger?.78:1));
        const stripe=wash(deep,night,.12);
        return natural.map((v,i)=>mix(v,stripe[i],mask*(tiger?1:.87)));
      }
      const spine=tiger?[
        [-.821,0,.795,.796],[-.755,.176,.597,1.043],[-.595,.254,.487,1.164],
        [-.439,.258,.48,1.167],[-.286,.239,.493,1.131],[-.111,.247,.468,1.126],
        [.068,.264,.422,1.151],[.222,.278,.4,1.2],[.365,.302,.404,1.278],
        [.489,.295,.479,1.313],[.58,.271,.61,1.328],[.69,.24,.709,1.285],[.824,0,1.032,1.033]
      ]:[
        [-.852,0,.811,.812],[-.768,.171,.658,.998],[-.576,.266,.562,1.139],
        [-.365,.241,.619,1.127],[-.168,.212,.625,1.084],[.014,.237,.562,1.089],
        [.205,.282,.489,1.124],[.393,.31,.455,1.229],[.547,.279,.563,1.287],
        [.665,.232,.751,1.272],[.755,.136,.876,1.182],[.829,0,1.041,1.042]
      ];
      const body=loft('z',spine.map(([z,w,low,high])=>{
        const arch=cat?.116*cos(3*z):marten?.045*cos(5*z):0;
        return [z*long,w*bulk,low*lift,high*lift+arch,.0,.069];
      }),pattern,tiger?44:32,{steps:tiger?16:cat?9:4});
      if(cat){
        // 卷起的笋箨由深到浅包向中心，叶尖错开。
        loft('y',[[.821,0,-.172,-.171],[.934,.145,-.32,-.05],[1.096,.127,-.346,-.096],
          [1.289,.071,-.304,-.169],[1.477,0,-.297,-.296]],t=>wash(0x245547,0xcdcc66,t),20);
        for(let j=0;j<3;j++)for(let i=0;i<5;i++){
          const a=i*.4*PI+j*.641,x=sin(a),z=cos(a),y=.797+j*.143,r=.174-j*.039;
          plume(j===0?0x1c584c:0x558745,[x*r*.39,y,-.182+z*r*.35],
            [x*r*1.61,y+.171,-.216+z*r*1.68],[x*r*.536,y+.364,-.255+z*r*.63],
            r*.71,[z,0,-x],j>0?0xdce27e:0x8ac565,.52);
        }
        both(s=>plume(0x448264,[0,1.217,-.238],[s*.099,1.421,-.207],[s*.267,1.478,-.353],.051,[0,1,0],0xd3da62));
      }
      both(s=>{
        if(tiger)return;
        if(hound)for(let i=0;i<5;i++){
          const z=.384-i*.225;
          stroke(0xcab899,[[0,1.073,z],[s*.215,.998,z-.044],[s*.265,.743,z-.122],[s*.234,.586,z-.212]],[.027,.052,.041,.001],.63);
        }
        for(let i=0;i<4;i++){
          const y=(1.173-.113*i)*lift;
          plume(i===0?base:bib,[s*.092*bulk,y,.564*long],[s*.317*bulk,y-.082,.461*long],
            [s*(.324+.025*sin(i*2))*bulk,y-.078-i*.03,(.13+i*.051)*long],.091*bulk,[0,1,-.2],i%2?base:bib,.64);
        }
      });
      both(s=>{
        for(const f of [-1,1]){
          const x=s*bulk*(f>0?.197:.169),z=long*(f>0?.406:-.516);
          bone('leg'+s+':'+f,x,.829*lift,z);
          const leg=f>0?[
            [.064,0,.491,.492],[.13,.077,.369,.544],[.216,.068,.333,.484],
            [.386,.087,.283,.467],[.546,.106,.205,.427],[.696,.135,.194,.525],
            [.88,.134,.191,.566],[1.011,.078,.267,.486],[1.094,0,.39,.391]
          ]:[
            [.053,0,-.593,-.592],[.136,.068,-.695,-.518],[.26,.059,-.743,-.591],
            [.349,.084,-.761,-.546],[.505,.097,-.599,-.33],[.592,.134,-.59,-.231],
            [.732,.138,-.708,-.293],[.916,.126,-.714,-.376],[1.019,.076,-.628,-.438],[1.058,0,-.522,-.521]
          ];
          loft('y',leg.map(([y,w,a,b])=>[y*lift,w*bulk*(tiger?1.21:1),a*long,b*long,x*(1.14-.16*y-.426*clamp((y-.81)*5))]),
            (t,h,a,y)=>{
              const v=y/lift;
              if(tiger&&v>.324&&v<.824){
                const line=Math.abs(sin(21*v+.53*cos(a*1.51)));
                return wash(deep,base,clamp((line-.51+.355*h)*6));
              }
              return wash(base,marten?deep:bib,1.27-3*v+.08*cos(6*a));
            },20,{body,steps:tiger?9:4});
          const toe=(f>0?.514:-.512)*long;
          if(tiger){tigerPaw(x*1.11,toe,f>0?1:.94);continue}
          const size=bulk;
          stroke(bib,[[x*1.1,.167*lift,toe-.082*long],[x*1.11,.081*lift,toe],[x*1.11,.064*lift,toe+.102*size]],[.059*size,.099*size,.034*size],.82);
          for(let k=tiger?-1.5:-1;k<=1.5;k++){
            const u=x*1.11+k*.064*size;
            stroke(marten?deep:bib,[[u,.09*lift,toe],[u,.078*lift,toe+.082*size],[u,.049*lift,toe+(.145-.018*k*k)*size]],[.036*size,.055*size,.019*size],.9);
            if(hound)stroke(night,[[u,.068,toe+.119*size],[u,.053,toe+.156*size],[u,.021,toe+.176*size]],[.021,.016,.001]);
          }
        }
      });
      bone('tail',0,.807*lift,-.684*long);
      const tail=tiger?[[0,.869,-.894],[.053,.591,-1.256],[.288,.327,-1.515],[.645,.278,-1.661],[.909,.454,-1.602],[.942,.634,-1.443]]:
        cat?[[0,.681,-.533],[.089,.73,-.906],[.331,1.004,-1.136],[.419,1.326,-1.014],[.281,1.378,-.84]]:
        marten?[[0,.503,-.714],[.037,.472,-1.079],[.25,.766,-1.385],[.43,1.029,-1.131],[.422,1.101,-.86]]:
        [[0,.775,-.684],[.076,.773,-1.063],[.217,1.038,-1.332],[.263,1.18,-1.047]];
      const tailPigment=(t,a)=>wash(base,deep,Math.max(clamp((t-.862)*12),
        clamp((cos(PI*(t*(tiger?20:10)+.044*sin(a*3)))-.402)*2.9)*clamp((t-.087)*22)));
      stroke(base,tail,tiger?[.122,.095,.076,.068,.066,.036]:[.081,.132,.136,.097,.001],
        1,tiger||cat?102:44,tiger||cat?tailPigment:deep);
      if(tiger)return tigerHead();
      bone('head',0,h-.085,front);
      const pt=(x,y,z)=>[x*headSize,h+y*headSize,front+z*headSize];
      const snout=hound?.555:cat?.334:.402;
      const w=cat?.288:hound?.257:.25;
      const skull=[[-.118,0,-.048,-.047],[-.027,.73,-.151,.218],[.104,1,-.22,.307],
        [.205,.94,-.248,.271],[snout*.772,.612,-.233,.113],[snout*.966,.415,-.194,.013],[snout,0,-.097,-.096]];
      loft('z',skull.map(([z,k,lo,hi])=>[front+z*headSize,k*w*headSize,h+lo*headSize,h+hi*headSize,0,-.06]),
        (t,h,a)=>wash(hound?0xdbc9ac:base,bib,.18-h*.59+t*.22),32);
      both(s=>{
        if(marten){
          oval(deep,...pt(s*w*.832,.236,.022),.105*headSize,.117*headSize,.061*headSize,-.28,s*.254,-s*.433);
          oval(blush,...pt(s*w*.832,.237,.061),.07*headSize,.077*headSize,.032*headSize,-.28,s*.254,-s*.433);
        }else{
          loft('y',[[.085,0,.056,.057,.143],[.185,.114,-.019,.164,.184],[.311,.076,-.024,.092,.241],[.453,0,-.056,-.055,.304]]
            .map(([y,r,a,b,x])=>[h+y*headSize,r*headSize,front+a*headSize,front+b*headSize,x*s*headSize]),
            (t,h)=>wash(deep,base,h-.22*t),16);
          plume(blush,pt(s*.161,.153,.163),pt(s*.231,.301,.144),pt(s*.294,.417,-.022),.066,[1,-s*.22,0],deep);
        }
        for(let j=0;j<3;j++){
          plume(j===0?base:bib,pt(s*.133,.062-.076*j,.259),pt(s*(w+.082),.032-.083*j,.121),
            pt(s*(w+.089-.027*j),.112-.162*j,-.079+.033*j),.073*headSize,[0,1,.07],j===1?snow:base,.61);
        }
        const ex=w*.557,ez=snout*.71;
        eye(...pt(s*ex,.051,ez),s,.067*headSize);
        stroke(deep,[pt(s*.037,.058,ez+.049),pt(s*ex,.121,ez-.009),pt(s*w,.196,.103)],[.009,.041*headSize,.001]);
        if(cat){
          for(let j=0;j<3;j++)stroke(deep,[pt(s*.207,.037-.057*j,ez-.021),
            pt(s*(w-.044),.042-.062*j,.191),pt(s*(w+.044),.087-.094*j,.033)],[.004,.021*headSize,.001]);
        }
        oval(bib,...pt(s*.066,-.128,snout-.039),.104*headSize,.086*headSize,.069*headSize);
        stroke(night,[pt(0,-.148,snout+.014),pt(s*.071,-.193,snout+.003),pt(s*.149,-.164,snout-.064)],[.008,.011,.001]);
        if(hound)stroke(snow,[pt(s*.122,-.166,snout-.031),pt(s*.124,-.219,snout-.019),pt(s*.096,-.325,snout-.027)],[.038,.028,.001]);
        for(let j=0;j<3;j++)stroke(hound?snow:deep,[pt(s*.116,-.121-j*.019,snout+.009),pt(s*.26,-.094-j*.048,snout+.041),pt(s*(.443-.036*j),-.093-j*.089,snout-.061)],[.006,.004,.001]);
      });
      oval(night,...pt(0,-.084,snout+.009),.081*headSize,.049*headSize,.045*headSize);
      if(cat){
        both(s=>plume(0x215b47,pt(0,.09,.255),pt(s*.049,.189,.274),pt(s*.119,.255,.177),.023,[1,0,0],0xa4cc58));
      }
    }
    function pangolin(){
      const clay=0x926345,dark=0x493532,cream=0xeec683;
      const spine=[[-.824,0,.369,.37],[-.721,.209,.249,.621],[-.564,.307,.228,.791],
        [-.345,.378,.201,.918],[-.113,.403,.181,.974],[.123,.393,.186,.938],
        [.326,.337,.202,.854],[.51,.252,.233,.711],[.641,.17,.289,.601],[.739,0,.433,.434]];
      // 甲片按背弧错缝。根部压进底皮，沿甲脊拱起，末端盖住下一行。
      function armor(rows,tail){
        const sections=rows.map(([z,w,lo,hi])=>new T.Vector3(z,w,lo));
        const curve=new T.CatmullRomCurve3(sections,false,'catmullrom');
        const roof=new T.CatmullRomCurve3(rows.map(([z,w,lo,hi])=>new T.Vector3(z,w,hi)),false,'catmullrom');
        const count=tail?7:8;
        for(let i=0;i<count;i++){
          const start=1-(i+.56)/(count+1),n=tail?2:4;
          for(let j=-n;j<=n;j++){
            const turn=(j+(i%2?.25:-.25))*(tail?.632:.426);
            const vertices=[],colors=[],indices=[];
            for(let r=0;r<=7;r++)for(let k=0;k<=6;k++){
              const t=r/7,x=k/3-1;
              const u=clamp(start-(1.52*t-.33*x*x*t)/(count+1));
              const {x:z,y:w,z:lo}=curve.getPoint(u),hi=roof.getPoint(u).z;
              const h=(hi-lo)*.5,across=(tail?.438:.295)*(.062+.93*sin(PI*t)**.53);
              const a=turn+across*x;
              const ridge=(tail?.74:1)*(.017+.071*sin(PI*.75*t)-.026*x*x-.028*(1-t)**3);
              vertices.push((w+ridge)*sin(a),lo+h+(h+ridge)*cos(a),z);
              const tint=wash(dark,(i+j)%3?0xbe8244:0xca9d65,.15+.66*t+.22*(1-Math.abs(x)));
              const glow=wash(0xa77547,cream,1-Math.abs(x));
              colors.push(...tint.map((v,b)=>mix(v,glow[b],r===7?.86:r===6?.37:0)));
              if(r&&k){
                const b=r*7+k;
                indices.push(b-8,b-7,b,b-8,b,b-1);
              }
            }
            const g=new T.BufferGeometry();
            g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
            g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
            g.setIndex(indices);g.computeVertexNormals();add(g,dark);
          }
        }
      }
      const body=loft('z',spine,(t,h)=>wash(dark,cream,.082-.51*h),28);
      armor(spine,false);
      both(s=>{
        for(const f of [1,-1]){
          const x=s*.239,z=f*.374;
          bone('leg'+s+':'+f,x,.432,z);
          loft('y',[[.046,0,.031,.032],[.092,.077,-.063,.127],[.193,.082,-.123,.086],
            [.279,.095,-.136,.081],[.394,.104,-.097,.142],[.511,.071,-.064,.114],[.588,0,.024,.025]]
            .map(([y,w,a,b])=>[y,w,z+(f===1?a:-b),z+(f===1?b:-a),x*(1.43-y*.872)]),
            (t,h)=>wash(dark,clay,.32+.61*t),16,{body});
          for(let i=-1;i<=1;i++){
            const u=s*.311+i*.059,l=f===1?.286:.204;
            stroke(clay,[[x*1.22,.159,z],[u,.098,z+.067],[u,.093,z+.144]],[.026,.054,.039]);
            stroke(cream,[[u,.092,z+.119],[u,.076,z+l*.821],[u,.016,z+l-.023*i*i]],[.041,.028,.001]);
          }
        }
      });
      bone('tail',0,.424,-.614);
      const tail=[[-1.728,0,.121,.122],[-1.576,.064,.084,.184],[-1.381,.103,.092,.244],
        [-1.152,.151,.11,.323],[-.942,.189,.161,.421],[-.739,.211,.221,.556],[-.566,.194,.262,.581],[-.471,0,.427,.428]];
      loft('z',tail,(t,h)=>wash(dark,clay,.32-.499*h),20);
      armor(tail,true);
      bone('head',0,.47,.51);
      loft('z',[[.409,0,.454,.455],[.514,.14,.332,.604],[.66,.191,.294,.631],[.788,.175,.274,.576],
        [.895,.129,.251,.471],[1.041,.077,.223,.368],[1.173,.054,.216,.308],[1.232,0,.251,.252]],
        (t,h,a)=>wash(clay,cream,.19-.63*h+.051*cos(6*a)),24);
      both(s=>{
        eye(s*.132,.453,.87,s,.052);
        stroke(brass,[[s*.049,.501,.873],[s*.137,.517,.812],[s*.178,.516,.656]],[.008,.026,.002]);
        stroke(dark,[[0,.237,1.214],[s*.059,.241,1.124],[s*.11,.299,.914]],[.005,.012,.001]);
        for(let i=0;i<3;i++)plume(clay,[s*.057,.527-i*.046,.785],[s*.206,.525-i*.051,.715],
          [s*.23,.547-i*.074,.563],.061,[0,1,.15],cream,.67);
      });
      oval(night,0,.267,1.206,.059,.038,.044);
      stroke(brass,[[-.167,.421,.631],[0,.21,.653],[.167,.421,.631]],[.012,.022,.012]);
      add(new T.TorusGeometry(.043,.012,6,16),brass,0,.211,.654);
      oval(brass,0,.143,.662,.078,.083,.076);
      stroke(dark,[[0,.093,.719],[0,.126,.736],[0,.16,.736]],[.005,.009,.004]);
    }
    // 食日环虺。躯干由颈根回绕成一圈，腹下为开口，日轮悬于蛇身中央。
    function sunCoil(){
      const red=0xb42b20,rust=0x601824,gilt=0xffc165,Y=1.128;
      const arc=(f,r=.694)=>{
        const b=f*PI*1.94-.206;
        return [sin(b)*r,Y-cos(b)*r,-.161+.189*cos(1.37*b)];
      };
      const coil=Array.from({length:31},(_,i)=>arc(i/30));
      stroke(rust,coil,[.179,.168,.156,.137,.106,.076,.011],1,178,(t,a)=>
        wash(0x41182b,red,.55+.21*cos(a)+.24*sin(34*t)).map((c,k)=>mix(c,[1,.686,.247][k],clamp((sin(99*t+.5*sin(4*a))-.68)*3.6))));
      for(let i=0;i<21;i++){
        const t=.114+i*.038;
        plume(i%2?red:rust,arc(t,.697),arc(t+.014,.969),arc(t+.054,i%2?.97:1.09),.078,[0,0,1],i%2?0xfc5622:gilt,.58);
      }
      stroke(rust,[arc(0),[-.23,.49,.242],[-.17,.68,.45],[0,.796,.502]],[.17,.189,.158,.174],1,30,gilt);
      bone('orbit',0,Y,-.127);
      add(new T.TorusGeometry(.346,.019,8,48),brass,0,Y,-.127);
      oval(0xe25c22,0,Y,-.127,.226,.226,.181);
      oval(gilt,0,Y,-.081,.196,.196,.185);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        const p=(r,d)=>[r*sin(a+d),Y+r*cos(a+d),-.126];
        plume(brass,p(.218,0),p(.319,0),p(.433,.339),.046,[cos(a),-sin(a),0],gilt);
      }
      bone('head',0,.756,.41);
      loft('z',[[.249,0,.791,.792],[.389,.182,.632,.96],[.568,.316,.637,1.022],
        [.739,.26,.657,.978],[.868,.183,.67,.876],[.991,.106,.72,.818],[1.022,0,.759,.76]],
        (t,h)=>wash(gilt,red,.49+1.31*h),28);
      both(s=>{
        const p=(x,y,z)=>[s*x,y,z];
        for(let j=0;j<3;j++)plume(rust,p(.151,.872-j*.068,.606),p(.428,.928-j*.11,.539),p(.607-.046*j,1.096-j*.205,.292),.094,[0,1,0],0xff8034,.54);
        stroke(gilt,[p(.138,.954,.592),p(.291,1.043,.488),p(.357,1.253,.32)],[.063,.044,.001]);
        eye(...p(.187,.853,.828),s,.076);
        stroke(rust,[p(.076,.865,.898),p(.181,.924,.81),p(.372,1.022,.567)],[.004,.046,.001]);
        stroke(night,[p(0,.742,1.013),p(.167,.702,.862),p(.27,.757,.697)],[.006,.017,.002]);
        stroke(snow,[p(.141,.729,.893),p(.158,.635,.918),p(.116,.542,.864)],[.03,.023,.001]);
      });
      plume(brass,[0,.95,.565],[0,1.098,.709],[0,.893,.893],.067,[1,0,0],gilt);
    }

    // 夜游伞灵。扇面共用顶点，逐瓣抬起伞骨，檐边垂符。
    function parasol(){
      const paper=0xda4840,wine=0x6d1737,peach=0xffcf90;
      stroke(night,[[0,.974,0],[0,.66,0],[.048,.412,.037],[-.041,.174,.045],[-.215,.117,.075],[-.27,.228,.078]],
        [.144,.104,.067,.059,.052,.013],1,40,brass);
      for(let i=0;i<3;i++)add(new T.TorusGeometry(.085-i*.004,.016,6,16),brass,.028,.519-i*.04,.019,PI/2);
      bone('canopy',0,1.164,0);
      const N=14,V=[],I=[],C=[];
      function canopy(r,a){
        const x=.942*r,fold=cos(a*N);
        return [x*sin(a),1.763-.512*Math.pow(r,1.62)+(.035*fold-.056)*r*r,x*cos(a)];
      }
      for(let i=0;i<=24;i++)for(let j=0;j<N*6;j++){
        const r=i/24,a=j*PI/(N*3);
        V.push(...canopy(r,a));
        C.push(...(i===23||i===19?wash(brass,peach,.58):wash(wine,paper,.45+.36*cos(a*N)-.28*r+.35*sin(PI*r))));
        if(i){
          const u=(i-1)*N*6+j,v=(i-1)*N*6+(j+1)%(N*6);
          I.push(u,u+N*6,v,v,u+N*6,v+N*6);
        }
      }
      const roof=new T.BufferGeometry();
      roof.setAttribute('position',new T.Float32BufferAttribute(V,3));
      roof.setAttribute('color',new T.Float32BufferAttribute(C,3));
      roof.setIndex(I);roof.computeVertexNormals();add(roof,wine);
      for(let j=0;j<N;j++){
        const a=j*2*PI/N,point=canopy(1,a);
        stroke(wine,[canopy(0,a),canopy(.4,a),canopy(.77,a),canopy(1.04,a)],[.009,.011,.014,.008]);
        const [x,y,z]=point;
        oval(brass,x,y,z,.033,.036,.033);
        if(cos(a)<.88&&j%2){
          stroke(brass,[point,[x,y-.141,z]],[.009,.007]);
          plume(peach,[x,y-.108,z],[x*1.02,y-.303,z],[x*.88,y-.471+.1*sin(j),z*1.06],.058,[cos(a),0,-sin(a)],paper);
        }
      }
      loft('y',[[1.647,0,0,.001],[1.745,.144,-.144,.144],[1.81,.103,-.103,.103],[1.847,.046,-.046,.046],
        [1.929,.071,-.071,.071],[2.041,0,0,.001]],(t,h)=>wash(wine,brass,.49+.34*h+.2*sin(t*16)),20);
      bone('head',0,1.001,0);
      loft('y',[[.479,0,.031,.032],[.686,.269,-.21,.264],[.962,.41,-.359,.35],
        [1.241,.339,-.32,.3],[1.448,0,0,.001]],(t,h)=>wash(night,0x633254,.38+h*.22),28);
      both(s=>{
        for(let j=0;j<3;j++)plume(j===1?brass:night,[s*.15,.876-j*.068,.036],[s*.512,.979-j*.149,.185],
          [s*(.784-.077*j),1.122-.33*j,-.089],.089,[0,1,0],j===1?peach:wine);
      });
      oval(0xffefc0,0,.947,.301,.317,.215,.149);
      oval(0xe16b20,0,.943,.387,.183,.183,.082);
      oval(night,0,.944,.445,.079,.161,.037);
      oval(snow,-.066,1.014,.482,.04,.042,.019);
      both(s=>stroke(night,[[-.392,.99,.242],[-.199,.946+.17*s,.396],[0,.946+.204*s,.388],[.199,.946+.17*s,.396],[.392,.99,.242]],[.002,.032,.037,.032,.002]));
    }

    // 镂月骨鲲。肋弓之间保留真实空隙，月珠从侧面可见。
    function moonRibs(){
      const boneWhite=0xf2e6c8,cyan=0x61e9d6,deep=0x12314c,teal=0x187a82;
      stroke(teal,[[0,.781,-.947],[0,1.019,-.537],[0,1.205,.009],[0,1.104,.544]],[.048,.096,.119,.158],1,34,boneWhite);
      for(let i=0;i<6;i++){
        const f=i/5,z=.389-f*1.123,y=1.163-.253*f*f,r=.419-.201*f*f;
        both(s=>{
          stroke(boneWhite,[[0,y,z],[s*r*.731,y-.069,z-.041],[s*r,y-r*.794,z-.113],
            [s*r*.69,y-r*1.56,z-.177],[s*.048,y-r*1.901,z-.274]],[.058,.056,.045,.031,.001],.67,20,teal);
        });
        plume(deep,[0,y,z],[0,y+.217,z-.041],[0,y+.305-.139*f,z-.244],.079,[0,0,1],cyan);
      }
      bone('throat',0,.817,-.091);
      oval(teal,0,.817,-.091,.229,.231,.23);
      oval(cyan,0,.838,-.079,.237,.213,.207);
      add(new T.TorusGeometry(.264,.013,6,36),brass,0,.817,-.091,0,PI/2);
      bone('tail',0,.833,-.827);
      for(const s of [-1,1])for(let i=0;i<4;i++){
        plume(i===0?brass:deep,[0,.851,-.793],[.03*s,.889+s*(.296-.063*i),-1.124],
          [.117*s,.842+s*(.652-.182*i),-1.408-.036*i],.124,[0,1,0],i===0?boneWhite:cyan,.48);
      }
      both(s=>{
        bone('wing'+s,s*.28,.839,.426);
        for(let j=0;j<5;j++){
          plume(j?teal:brass,[s*.236,.858,.498-.032*j],[s*.659,.796-.029*j,.339-.11*j],
            [s*(1.069-.085*j),.925-.157*j,-.308-.083*j],.119,[0,.43,1],j?cyan:boneWhite,.36);
        }
      });
      bone('head',0,.911,.434);
      loft('z',[[.16,0,1.097,1.098],[.312,.256,.736,1.263],[.459,.412,.536,1.327],
        [.692,.429,.546,1.215],[.909,.313,.593,1.071],[1.107,.17,.682,.932],[1.219,0,.818,.819]],
        (t,h,a)=>wash(deep,boneWhite,.54+h*1.48+.09*sin(a*9)),32);
      both(s=>{
        const p=(x,y,z)=>[s*x,y,z];
        oval(night,...p(.302,.966,.89),.121,.125,.087,0,.69*s,0);
        oval(cyan,...p(.342,.968,.951),.069,.071,.05,0,.69*s,0);
        oval(deep,...p(.364,.969,.984),.019,.052,.014,0,.69*s,0);
        stroke(brass,[p(.064,1.016,.978),p(.33,1.103,.834),p(.469,1.154,.377)],[.006,.036,.001]);
        stroke(teal,[p(.18,1.159,.619),p(.351,1.401,.448),p(.359,1.579,.147),p(.601,1.688,-.082)],[.096,.068,.04,.001],1,24,cyan);
        stroke(teal,[p(.361,1.477,.297),p(.503,1.442,.155),p(.671,1.566,.079)],[.048,.029,.001],1,12,cyan);
        stroke(boneWhite,[p(0,.731,1.16),p(.248,.694,.967),p(.39,.765,.698)],[.004,.027,.002]);
        stroke(brass,[p(.117,.803,1.157),p(.327,.631,1.299),p(.568,.411,1.008),p(.791,.535,.386)],[.018,.014,.011,.001]);
      });
    }
    if(id==='sun_coil')sunCoil();
    else if(id==='shade_parasol')parasol();
    else if(id==='moon_ribs')moonRibs();
    else if(id==='bell_pangolin')pangolin();
    else if(id==='ice_hare')hare();
    else if(id==='moon_owl')owl();
    else if(id==='snow_wolf')wolf();
    else forestBeast();
  }
  function sculpt(id,kit){
    if(contoured.has(id)||phantoms[id])return sculptCreature(id,kit);
    const {T,bone,add,oval,crag,stroke,points,both,eye,ink,slate,pale,jade,moss,gold,red,rust,frost,blue}=kit;
    const plum=0x643b53,wood=0x634331,teal=0x24585b,silver=0xb3c9c4,rose=0xda8079;
    const ring=(color,x,y,z,r,w,rx=0,ry=0)=>add(new T.TorusGeometry(r,w,8,48),color,x,y,z,rx,ry);
    function leaf(c,p,q,bend,width){
      const v=new T.Vector3(...q).sub(new T.Vector3(...p)),axis=new T.Vector3(v.z,0,-v.x).normalize();
      if(!axis.lengthSq())axis.set(1,0,0);
      const vertices=[],tri=[];
      for(let i=0;i<=6;i++){
        const t=i/6,f=Math.sin(t*Math.PI);
        for(const k of [-1,0,1]){
          const pt=new T.Vector3(...p).addScaledVector(v,t).addScaledVector(axis,k*width*f);
          vertices.push(pt.x,pt.y+f*(bend-Math.abs(k)*width*.42),pt.z);
        }
        if(i)for(let j=0;j<2;j++){const a=(i-1)*3+j;tri.push(a,a+3,a+1,a+1,a+3,a+4);}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(tri);g.computeVertexNormals();add(g,c);
    }
    function horn(s,x,y,z,c,branched=false){
      const p=[s*x,y,z],q=[s*(x+.19),y+.31,z-.19];
      stroke(c,[p,q,[s*(x+.26),y+.6,z-.46]],[.085,.053,.002]);
      if(branched){
        stroke(c,[q,[s*(x+.35),y+.46,z-.11],[s*(x+.39),y+.57,z-.01]],[.047,.033,.002]);
        points(c,[s*(x+.1),y+.2,z-.09],[s*(x+.06),y+.43,z+.12],.04);
      }
    }
    function paws(c,width,height,length,thickness,hoof=false){
      for(const f of [-1,1])both(s=>{
        const x=width*s,z=length*f;
        bone('leg'+s+':'+f,x,height,z);
        const knee=[x*1.11,height*.49,z-f*.125], foot=[x*1.18,.105,z+.04];
        stroke(c,[[x,height,z],knee,foot],[thickness,thickness*.68,thickness*.43]);
        oval(hoof?ink:c,foot[0],.09,foot[2]+.065,thickness*.71,.084,thickness*.98);
        if(!hoof)for(let i=-1;i<=1;i++)points(pale,[foot[0]+i*.063,.097,foot[2]+.12],[foot[0]+i*.079,.046,foot[2]+thickness*1.5],.03);
      });
    }
    function quadruped(){
      const deer=id==='moss_stag',qilin=id==='jade_qilin',ram=id==='stone_ram',badger=id==='tea_badger',tiger=id==='west_tiger';
      const c=deer?0xb78753:qilin?jade:ram?0x746551:badger?0x6f5744:pale;
      const y=badger?.53:deer||qilin?1.01:.8, h=badger?.66:deer||qilin?1.52:ram?1.12:1.03;
      const len=.683,wide=badger||ram||tiger?.436:.319;
      oval(c,0,y,-.025,wide,wide*1.04,len);
      oval(c,0,y+.047,len*.56,wide*1.07,wide*1.18,.411);
      stroke(c,[[0,y,len*.56],[0,h-.13,len*.92],[0,h,len]],[wide*.91,wide*.74,wide*.64]);
      both(s=>{
        if(deer||qilin)for(let i=0;i<6;i++)oval(qilin?gold:pale,s*wide*.86,y+.131+.054*(i%2),-.4+i*.128,.043,.046,.058);
        if(tiger)for(let i=0;i<6;i++)stroke(ink,[[0,1.197,-.45+i*.17],[s*.34,1.076,-.42+i*.168],[s*.45,.782,-.48+i*.18]],[.035,.071,.001],.75);
        if(qilin||tiger)for(let i=0;i<5;i++)stroke(qilin?(i%2?gold:teal):i%2?c:silver,[[s*.17,h-.048,.64],[s*.36,h-.15-i*.049,.44],[s*(.39+.028*i),h+.036-i*.145,.18]],[.115,.147,.002],.7);
      });
      paws(c,wide*.65,y,len*.62,deer?.105:tiger?.203:.16,deer||qilin||ram);
      bone('head',0,h-.14,len*.86);
      oval(c,0,h,len+.052,ram||tiger?.352:.29,.302,.318);
      const nose=len+(tiger?.425:.505);
      stroke(pale,[[0,h-.065,len+.15],[0,h-.127,nose]],[.187,.127]);
      oval(ink,0,h-.094,nose,.088,.066,.064);
      both(s=>{
        const ex=tiger||ram?.181:.161;
        eye(s*ex,h+.035,len+.298,s,.052);
        stroke(qilin?gold:badger||tiger?ink:ram?wood:silver,[[s*.047,h+.092,len+.352],[s*.174,h+.135,len+.283],[s*.312,h+.179,len+.02]],[.003,.026,.001]);
        // 鼻翼、颊毛与颌线和头骨一起转动。
        stroke(ink,[[0,h-.16,nose+.012],[s*.066,h-.19,nose],[s*.136,h-.164,nose-.105]],[.009,.012,.001]);
        if(tiger||badger)for(let i=-1;i<=1;i++)
          stroke(ink,[[s*.101,h-.125,nose-.033],[s*.268,h-.114+i*.036,nose+.032],[s*.452,h-.149+i*.071,nose-.023]],[.007,.005,.001]);
        for(let i=0;i<3;i++)
          stroke(qilin?teal:i===1?pale:c,[[s*.214,h-.045-i*.061,len+.151],[s*.266,h-.106-i*.063,len+.053],[s*(.402-i*.051),h-.048-i*.131,len-.097]],[.065,.069,.001],.67);
        if(deer||qilin)stroke(qilin?gold:rose,[[s*.198,h+.219,len+.079],[s*.249,h+.285,len-.019],[s*.329,h+.355,len-.144]],[.021,.041,.002]);
        if(qilin||ram)for(let i=0;i<2;i++)
          stroke(qilin?gold:wood,[[s*.043,h-.2,nose-.134],[s*(.047+i*.05),h-.318,nose-.088],[s*(.083+i*.06),h-.508+i*.08,nose-.214]],[.031,.041,.001]);
        if(ram){
          const coil=[];
          for(let i=0;i<=16;i++){
            const t=i/16,a=t*6.7;
            coil.push([s*(.226+t*.305),h+.048+Math.cos(a)*(.33-.18*t),len+.015-Math.sin(a)*(.34-.18*t)]);
          }
          stroke(gold,coil,[.134,.103,.065,.002],1,28);
        }else{
          if(tiger||badger)oval(ink,s*.236,h+.224,len-.01,.112,.126,.077);
          else points(c,[s*.178,h+.174,len],[s*.336,h+.369,len-.184],.123);
          if(deer||qilin)horn(s,.123,h+.192,len-.019,qilin?gold:wood,true);
          if(badger)stroke(ink,[[s*.09,h+.226,len+.163],[s*.17,h+.044,len+.301],[s*.073,h-.057,nose-.023]],[.071,.077,.019]);
          if(tiger)for(let i=0;i<3;i++)points(ink,[s*.196,h+.144-i*.104,len+.277],[s*.384,h+.2-i*.134,len+.033],.045);
          if(qilin)stroke(gold,[[s*.122,h-.156,nose-.08],[s*.397,h-.21,nose],[s*.57,h-.392,len+.094]],[.027,.018,.002]);
        }
      });
      if(tiger)for(let i=0;i<3;i++)points(ink,[-.11,h+.138+i*.048,len+.318-i*.041],[.11,h+.138+i*.048,len+.318-i*.041],.021,.021);
      bone('tail',0,y,-len*.77);
      if(deer||ram)oval(pale,0,y+.16,-len,.127,.162,.152);
      else if(tiger||qilin){
        stroke(qilin?teal:pale,[[0,y,-.5],[.18,.6,-.976],[.55,1.17,-1.021],[.413,1.43,-.71]],[.098,.065,.071,.018]);
        for(let i=0;i<4;i++)oval(qilin?gold:ink,.398+i*.046,.897+.086*i,-1.06,.074,.045,.081);
        if(qilin)stroke(gold,[[.47,1.29,-.9],[.392,1.56,-.68],[.58,1.78,-.433]],[.046,.148,.005]);
      }else stroke(badger?wood:slate,[[0,y,-.506],[.106,y-.014,-.91],[.35,y+.19,-1.169],[.55,y+.29,-1.231]],[.134,.21,.148,.004]);
    }
    function bird(){
      const heron=id==='reed_heron',raven=id==='grave_raven',feng=id==='dawn_feng';
      const c=heron?pale:raven?ink:feng?red:0x964326;
      const y=heron?1.04:1.14, h=heron?1.762:feng?1.733:1.392;
      oval(c,0,y,0,.287,.346,heron?.561:.469,-.37);
      oval(heron?silver:raven?slate:gold,0,y-.019,.176,.232,.36,.281);
      if(heron)both(s=>{
        points(ink,[s*.128,y,0],[s*.175,.067,.023],.029,.023);
        for(let i=-1;i<2;i++)points(gold,[s*.175,.064,.02],[s*.175+i*.094,.045,.228],.026);
      });
      if(heron||feng)stroke(c,[[0,y,.17],[0,y+.26,.405],[0,h-.133,.258],[0,h,.453]],[.186,.105,.081,.119]);
      bone('head',0,h-.153,.28);
      oval(c,0,h,.406,.208,.2,.228);
      points(raven?slate:gold,[0,h-.02,.562],[0,h-.094,heron?1.272:.961],.094);
      both(s=>{
        eye(s*.109,h+.014,.585,s,.049);
        const brow=.621;
        stroke(feng?gold:heron?slate:pale,[[s*.04,h+.042,brow],[s*.115,h+.113,brow-.037],[s*.211,h+.181,.328]],[.006,.025,.001]);
        for(let i=0;i<3;i++)stroke(feng?rust:c,[[s*.113,h-.031,.441],[s*.204,h-.059-i*.041,.337],[s*.268,h+.024-i*.112,.098]],[.052,.073,.001],.62);
        stroke(ink,[[0,h-.094,heron?1.272:.961],[s*.046,h-.079,heron?.89:.713],[s*.087,h-.059,.567]],[.002,.01,.001]);
        if(feng||heron)stroke(feng?gold:ink,[[0,h+.143,.407],[s*.138,h+.278,.231],[s*.245,h+.257,-.161]],[.045,.048,.001]);
      });
      if(raven)points(pale,[-.271,h-.083,.77],[.271,h-.083,.77],.029,.029);
      if(heron)oval(red,0,h+.18,.409,.118,.052,.125);
      both(s=>{
        bone('wing'+s,s*.174,y+.066,.057);
        const folded=heron;
        // 覆羽压住长飞羽的根部。
        for(let j=0;j<6;j++){
          const tip=folded?[s*(.392+.039*j),y-.211+.039*j,-.41+.078*j]:[s*(.974-.067*j),y+.391-.069*j,-.054-.091*j];
          stroke(j%3===0?(feng?gold:heron?slate:silver):c,[[s*.151,y+.14,.153],[s*(folded?.329:.519),y+(folded?.034:.28)-j*.024,.093-j*.055],tip],[.089,.117,.001],.64);
        }
        if(feng){
          for(let j=0;j<10;j++){
            const x=1.61-j*.087;
            const tip=[s*x,2.137-j*.126,-.233-j*.083];
            stroke([gold,red,rust][j%3],[[s*.217,1.22,.133],[s*.694,1.464-j*.047,-.134],tip],[.126,.162,.002],.49);
            points(gold,[s*.695,1.496-j*.047,-.058],tip,.025);
          }
          return;
        }
        for(let i=0;i<8;i++){
          const tip=folded?[s*(.42+.026*i),y-.38+.04*i,-.53+i*.088]:[s*(1.357-i*.087),y+.486-i*.089,-.249-i*.089];
          const p=[s*.164,y+.134,.236-i*.054];
          stroke(heron||raven?silver:gold,[p,[s*(folded?.433:.651),y+(folded?.031:.371)-i*.038,.016-i*.077],tip],[.004,.014,.001]);
          stroke(i%3===0?slate:c,[p,[s*(folded?.402:.651),y+(folded?-.036:.296)-i*.038,-i*.077],tip],[.097,.134,.002],.48);
        }
      });
      bone('tail',0,y,-.27);
      for(let i=-2;i<=2;i++){
        const end=feng?[i*.574,.033+Math.abs(i)*.21,-1.747]:[i*.131,y-.327,-.96+.083*Math.abs(i)];
        stroke(feng?[gold,red,teal,rust,gold][i+2]:c,[[0,y,-.214],[i*.157,y-.17,-.623],[i*.364,end[1]+.17,end[2]-.116],end],[.065,.127,.08,.002],.48);
      }
    }
    function crawlers(){
      const crab=id==='river_crab',scorp=id==='ash_scorpion',beetle=id==='bronze_beetle',mantis=id==='jade_mantis';
      const c=crab?0x426875:scorp?0x522c3e:beetle?0x80612b:jade;
      const y=mantis?.896:.534;
      oval(c,0,y,-.076,crab?.699:mantis?.203:.434,mantis?.231:.316,crab?.476:.633,mantis?-.53:0);
      if(mantis)stroke(jade,[[0,.604,-.46],[0,.975,.21],[0,1.49,.472]],[.198,.119,.128]);
      if(beetle){
        both(s=>oval(0x947538,s*.183,.67,-.16,.278,.302,.566));
        stroke(ink,[[0,.73,.417],[0,.942,.773],[0,1.366,.667]],[.111,.065,.003]);
        points(gold,[0,.986,.748],[0,1.194,.968],.057);
      }
      both(s=>{
        // 甲壳的花纹沿椭球表面走，螳螂背部随躯干前倾。
        for(let i=0;i<3;i++){
          const z=-.309+i*.178,tilt=mantis?-.53:0;
          const d=Math.sqrt(1-(z/(beetle?.566:crab?.476:.633))**2);
          const band=Array.from({length:9},(_,j)=>{
            const a=j*.176,x=(beetle?.279:crab?.703:mantis?.206:.437)*d*Math.sin(a);
            const h=(mantis?.235:beetle?.306:.32)*d*Math.cos(a);
            return [s*(x+(beetle?.183:0)),(beetle?.67:y)+h*Math.cos(tilt)-z*Math.sin(tilt),
              (beetle?-.16:-.076)+z*Math.cos(tilt)+h*Math.sin(tilt)];
          });
          stroke(beetle?gold:scorp?rose:mantis?moss:frost,band,[.004,.019,.001]);
        }
      });
      if(scorp){
        bone('tail',0,.564,-.463);
        const arc=[[0,.556,-.432],[0,.573,-.785],[0,.852,-1.066],[.036,1.267,-1.041],[.056,1.586,-.724],[.109,1.6,-.273]];
        stroke(ink,arc,[.147,.119,.096]);
        for(const p of arc)oval(c,...p,.17,.171,.19);
        stroke(rust,[arc[5],[.123,1.519,-.086],[.12,1.243,.034]],[.122,.089,.001]);
      }
      both(s=>{
        for(let i=0;i<(crab||scorp?4:3);i++){
          const z=(i-1.53)*.251;
          bone('leg'+s+':'+(i%2?1:-1),s*.176,y,z);
          const k=[s*(crab?.91:.66),mantis?.902:.624,z*1.68];
          points(c,[s*.13,y,z],k,.076,.053);
          oval(beetle||scorp?gold:teal,...k,.071,.077,.073);
          stroke(ink,[k,[k[0]*1.144,.294,z*1.907],[k[0]*1.246,.04,z*2.1]],[.067,.038,.002]);
        }
        if(!beetle){
          bone('arm'+s,s*.25,y+.064,.264);
          if(mantis){
            points(jade,[s*.07,1.16,.351],[s*.592,1.491,.624],.058,.079);
            stroke(moss,[[s*.592,1.491,.624],[s*.569,1.192,.857],[s*.241,.807,.921]],[.075,.109,.017]);
            for(let i=0;i<4;i++)points(pale,[s*(.55-i*.056),1.21-i*.096,.846],[s*(.433-i*.061),1.174-i*.099,.88],.035);
          }else{
            const x=s*.812;
            points(c,[s*.246,.524,.261],[x,.633,.674],.109,.134);
            oval(crab?rust:c,x,.678,.773,.234,.21,.253);
            for(const f of [-1,1])stroke(crab?rust:c,[[x+f*.114,.698,.842],[x+f*.183,.858,1.032],[x+f*.065,.992,1.178]],[.126,.089,.003]);
          }
        }
      });
      bone('head',0,y+.119,.326);
      const h=mantis?1.52:.69;
      crag(c,0,h,.472,mantis?.314:.252,.158,.196,.03);
      both(s=>{
        if(crab)stroke(teal,[[s*.143,h,.457],[s*.228,h+.092,.484],[s*.299,h+.185,.562]],[.074,.045,.055]);
        eye(s*(crab?.299:.17),h+(crab?.185:.057),.566,s,mantis?.093:.062);
        stroke(beetle?gold:pale,[[s*.079,h-.018,.597],[s*.122,h-.117,.696],[s*.052,h-.159,.72]],[.037,.042,.001]);
        if(mantis||beetle)stroke(ink,[[s*.092,h+.085,.454],[s*.164,h+.32,.52],[s*.351,h+.47,.318]],[.021,.012,.002]);
      });
    }
    function swimming(){
      const fish=id==='brocade_koi',turtle=id==='seal_turtle',c=fish?pale:turtle?teal:0x843529;
      const y=fish?1.032:turtle?.432:.328;
      oval(c,0,y,0,turtle?.672:.359,fish?.444:.268,.723);
      if(turtle){
        oval(jade,0,.632,-.043,.745,.464,.796);
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          crag(i%2?moss:teal,Math.cos(a)*.44,.844,Math.sin(a)*.46,.317,.199,.315,a);
        }
        add(new T.BoxGeometry(.491,.368,.485),gold,0,1.149,0);
        ring(red,0,1.424,0,.142,.058);
      }else for(let i=-2;i<=2;i++){
        oval(fish?rust:gold,0,y+(fish?.352:.226)-i*i*.024,i*.219,.181,.109,.151);
        if(!fish)points(rust,[0,y+.262,i*.211],[0,y+.504,i*.211-.14],.076);
      }
      if(!fish)paws(c,turtle?.517:.323,y,.409,turtle?.152:.109);
      bone('head',0,y,.446);
      oval(c,0,y+.056,.616,.306,.268,.334);
      both(s=>{
        eye(s*.234,y+.119,.78,s,.061);
        stroke(ink,[[0,y-.019,.943],[s*.147,y-.041,.883],[s*.291,y+.008,.666]],[.009,.013,.001]);
        for(let i=0;i<3;i++)stroke(fish?rust:turtle?gold:0xffac45,[[s*.114,y+.246,.593-.065*i],[s*.299,y+.112,.571-.064*i],[s*.274,y-.081,.551-.059*i]],[.003,.027,.001]);
        if(fish)stroke(gold,[[s*.089,y,.911],[s*.313,y-.153,.995],[s*.591,y-.095,.629]],[.021,.014,.001]);
      });
      if(fish)both(s=>{
        bone('wing'+s,s*.269,y,.252);
        leaf(red,[s*.214,y,.282],[s*.822,y-.288,-.132],.146,.198);
      });
      bone('tail',0,y,-.462);
      if(fish){
        for(const f of [-1,1])stroke(red,[[0,y,-.497],[.08,y+f*.241,-.903],[.23,y+f*.535,-1.241]],[.167,.202,.002],.43);
      }else stroke(c,[[0,y,-.48],[.016,.27,-.899],[.336,.223,-1.158],[.714,.224,-1.021]],[.167,.112,.075,.002]);
    }
    function flying(){
      const bat=id==='cave_bat',lamp=id==='soul_lamp',pod=id==='pod_imp';
      if(lamp){
        oval(0xeec482,0,1.048,0,.43,.53,.43);
        for(let i=0;i<8;i++){
          const x=Math.cos(i*.7854),z=Math.sin(i*.7854);
          stroke(wood,[[.237*x,.619,.237*z],[.435*x,1.056,.435*z],[.224*x,1.487,.224*z]],[.018,.017,.023]);
        }
        for(const y of [.59,1.509]){
          add(new T.CylinderGeometry(.31,.328,.114,16),ink,0,y,0);
          ring(gold,0,y,0,.324,.016,Math.PI/2);
        }
        stroke(red,[[0,1.341,.352],[-.064,1.228,.427],[.036,1.181,.43],[-.031,.985,.437],[.05,.888,.41]],[.004,.021,.011,.027,.001]);
        ring(gold,0,1.692,0,.161,.032);
        both(s=>points(ink,[s*.083,1.071,.434],[s*.241,1.161,.363],.044));
        bone('tail',0,.575,0);
        for(let i=-2;i<=2;i++)stroke(red,[[0,.591,0],[i*.061,.336,.025],[i*.096+.07,.091,.034]],[.063,.032,.004]);
      }else if(pod){
        oval(jade,0,.798,0,.298,.451,.32);
        paws(teal,.14,.547,.104,.094);
        both(s=>{bone('arm'+s,s*.228,.891,0);stroke(jade,[[s*.209,.928,0],[s*.431,.736,.183],[s*.583,1.03,.271]],[.086,.084,.049]);});
        bone('head',0,1.12,0);
        add(new T.CylinderGeometry(.534,.264,.446,32),moss,0,1.328,0);
        ring(teal,0,1.549,0,.51,.043,Math.PI/2);
        for(let i=0;i<7;i++)oval(teal,.348*Math.sin(i*.897),1.544,.348*Math.cos(i*.897),.108,.04,.112);
        for(let i=0;i<7;i++)oval(gold,.348*Math.sin(i*.897),1.563,.348*Math.cos(i*.897),.083,.065,.083);
        for(let i=-2;i<=2;i++)leaf(rose,[0,1.15,0],[i*.331,1.32,.542-.164*i*i],.092,.146);
        both(s=>eye(s*.172,1.354,.388,s,.066));
        stroke(jade,[[0,1.51,0],[.054,1.814,0],[.312,1.96,0]],[.041,.031,.003]);
      }else{
        oval(bat?plum:teal,0,1.093,0,.19,.392,.17);
        oval(bat?ink:jade,0,1.324,.092,.246,.227,.209);
        both(s=>{
          eye(s*.11,1.367,.249,s,.066);
          if(bat)points(red,[s*.14,1.416,.063],[s*.279,1.823,.021],.129);
          else stroke(ink,[[s*.04,1.43,.021],[s*.18,1.83,0],[s*.38,1.796,.092]],[.02,.014,.004]);
          if(bat){
            stroke(ink,[[s*.105,1.399,.139],[s*.182,1.557,.128],[s*.274,1.831,.017]],[.042,.064,.001]);
            points(pale,[s*.079,1.237,.272],[s*.056,1.142,.299],.029);
          }else oval(gold,s*.38,1.796,.092,.039,.041,.043);
        });
        both(s=>{
          bone('wing'+s,s*.13,1.153,0);
          if(bat){
            const pts=[[.082,1.33],[.521,1.682],[1.246,1.545],[.93,1.261],[.921,1.08],[.638,1.106],[.477,.843],[.306,.995],[.103,.824]];
            const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(([x,y])=>[s*x,y,-.139*x]),3));
            g.setIndex([0,1,3,1,2,3,0,3,5,3,4,5,0,5,7,5,6,7,0,7,8]);g.computeVertexNormals();add(g,plum);
            for(const i of [2,4,6])stroke(ink,[[s*.081,1.329,0],[s*.52,1.685,-.068],[s*pts[i][0],pts[i][1],-.14*pts[i][0]]],[.04,.036,.009]);
          }else{
            oval(teal,s*.638,1.432,0,.604,.355,.074,0,0,s*.669);
            oval(jade,s*.468,.944,0,.424,.351,.085,0,0,-s*.802);
            for(let i=0;i<5;i++){
              stroke(i%2?moss:gold,[[s*.137,1.173,.039],[s*.481,1.338-i*.076,.077],[s*(.661+i*.083),1.836-i*.151,.021]],[.009,.014,.001]);
              oval(pale,s*(.461+.057*i),.736+.045*i,.073,.027,.031,.016);
            }
            oval(gold,s*.819,1.496,.067,.143,.146,.032);
            oval(ink,s*.821,1.494,.092,.098,.106,.017);
            stroke(jade,[[s*.454,.968,0],[s*.771,.544,-.08],[s*.552,.121,0]],[.133,.049,.001]);
          }
        });
      }
    }
    function wyrm(){
      const hydra=id==='nine_marsh',long=id==='storm_long',c=hydra?0x4c385a:long?0xbd843b:0x244c50;
      const accent=hydra?rose:long?pale:0x64ae9d;
      const coil=[];
      for(let i=0;i<=30;i++){
        const t=i/30,a=t*10.73;
        coil.push([Math.sin(a)*(1.31-.92*t),.144+.495*t,Math.cos(a)*(1.31-.92*t)]);
      }
      stroke(c,coil,[.004,.139,.227,.248,.298],1,64);
      for(let i=4;i<30;i+=2){
        const [x,y,z]=coil[i];points(accent,[x,y+.122,z],[x*1.17,y+.323,z*1.17],.075);
      }
      for(const side of (hydra?[-1,0,1]:[0])){
        const x=hydra?side*.866:-.274, y=hydra?2.272-.407*Math.abs(side):2.333,z=.561-Math.abs(side)*.175;
        bone('crest'+side,0,.579,0);
        const neck=[[0,.437,.061],[hydra?x*.459:long?-.35:.417,.836,.185],[hydra?x*1.113:long?.69:.54,y-.677,-.309],[x-.07,y-.078,-.153],[x,y,z]];
        stroke(c,neck,[.282,.294,.228,.188,.204],1,68);
        stroke(accent,neck.map(([u,v,w])=>[u,v-.047,w+.171]),[.156,.145,.112,.099,.089],.691,68);
        if(!hydra){
          const curve=new T.CatmullRomCurve3(neck.map(p=>new T.Vector3(...p)));
          for(let j=2;j<16;j++){
            const p=curve.getPointAt(j/17);
            stroke(j%3?accent:gold,[[p.x,p.y,p.z-.139],[p.x+.065,p.y+.078,p.z-.312],[p.x+.118,p.y+.241,p.z-.528]],[.097,.077,.001],.58);
          }
        }
        oval(c,x,y,z,.291,.251,.371);
        oval(c,x,y-.083,z+.277,.229,.156,.267);
        oval(accent,x,y-.196,z+.239,.209,.071,.29);
        both(s=>{
          eye(x+s*.203,y+.032,z+.195,s,.074);
          stroke(gold,[[x+s*.083,y+.089,z+.319],[x+s*.227,y+.148,z+.151],[x+s*.414,y+.239,z-.141]],[.026,.061,.001]);
          stroke(ink,[[x,y-.141,z+.53],[x+s*.193,y-.158,z+.398],[x+s*.236,y-.116,z+.182]],[.01,.019,.001]);
          stroke(accent,[[x,y+.077,z+.389],[x+s*.094,y+.221,z+.142],[x+s*.178,y+.225,z-.101]],[.005,.028,.002]);
          if(!hydra)for(let j=0;j<3;j++){
            stroke(j===1?gold:accent,[[x+s*.116,y-.177,z+.314],[x+s*(.134+.061*j),y-.326,z+.219],[x+s*(.297+.06*j),y-.512+j*.074,z-.088],[x+s*.394,y-.421+j*.118,z-.385]],[.027,.042,.025,.001],.67);
          }
          points(pale,[x+s*.147,y-.097,z+.41],[x+s*.135,y-.301,z+.465],.054);
          oval(ink,x+s*.089,y-.018,z+.466,.043,.04,.051);
          if(hydra){
            oval(plum,x+s*.217,y-.205,z-.166,.204,.398,.145,0,0,s*.371);
            for(let i=0;i<3;i++)points(rose,[x+s*.189,y-.139,z-.117],[x+s*(.435-.048*i),y+.071-i*.181,z-.172],.034);
          }else{
            horn(s,.172+x*s,y+.155,z-.04,long?gold:pale,long);
            for(let i=0;i<4;i++)stroke(i%2?accent:gold,[[x+s*.2,y-.06*i,z],[x+s*.399,y+.155-i*.144,z-.241],[x+s*(.57-.027*i),y+.28-i*.184,z-.63]],[.088,.107,.001],.61);
            stroke(gold,[[x+s*.166,y-.103,z+.436],[x+s*.506,y-.161,z+.527],[x+s*.737,y+.094,z+.31],[x+s*.977,y+.231,z+.128]],[.024,.019,.013,.002],1,25);
          }
        });
        if(long){
          ring(gold,x,y+.14,z-.431,.714,.023);
          both(s=>{
            for(let j=0;j<6;j++){
              const tip=[s*(1.704-.093*j),2.48-.201*j,-.827-.074*j];
              stroke(j%2?gold:teal,[[.4,1.553,-.197],[s*.861,1.971-.09*j,-.528],tip],[.086,.145,.002],.43);
            }
          });
        }
      }
      if(!hydra)both(s=>{
        bone('arm'+s,.415+s*.158,1.437,-.147);
        const x=.27+s*.789;
        stroke(c,[[.414,1.414,-.183],[.415+s*.622,1.219,.024],[x,1.356,.467]],[.147,.111,.081]);
        oval(c,x,1.351,.484,.126,.084,.111);
        for(let j=-1;j<=1;j++)stroke(gold,[[x+j*.054,1.356,.48],[x+j*.123,1.342,.623],[x+j*.157,1.201,.723]],[.044,.036,.001]);
      });
    }
    function sovereign(){
      const tree=id==='old_huai',ape=id==='rime_ape',boneKing=id==='bone_regent';
      const c=tree?wood:ape?blue:boneKing?slate:0x47242b;
      if(tree){
        for(let i=0;i<8;i++){
          const x=Math.sin(i*.785),z=Math.cos(i*.785);
          stroke(i%2?wood:0x44332c,[[0,1.566,0],[x*.237,.909,z*.237],[x*.433,.273,z*.433],[x*.965,.023,z*.923]],[.265,.219,.145,.014]);
        }
      }else paws(c,.286,.784,.159,.244);
      oval(c,0,1.043,0,ape?.654:.445,.697,.413);
      if(ape)oval(silver,0,1.191,.246,.512,.507,.231);
      both(s=>{
        for(let j=0;j<4;j++){
          const w=ape?.47:.366;
          stroke(tree?moss:ape?frost:boneKing?wood:rust,[[s*.071,1.381-j*.109,.381],[s*w*.681,1.294-j*.123,ape?.449:.346],[s*w,1.362-j*.092,.196]],[.012,.039,.003]);
        }
      });
      if(boneKing){
        for(let i=0;i<5;i++)stroke(pale,[[-.457,1.436-i*.123,.119],[0,1.271-i*.099,.442],[.457,1.436-i*.123,.119]],[.047,.044,.047]);
        for(let i=-3;i<=3;i++){
          const x=i*.339;
          points(silver,[0,.968,-.182],[x,2.342-.115*Math.abs(i),-.474],.105);
          points(gold,[x*.215-.11,1.306,-.251],[x*.215+.11,1.306,-.251],.026,.026);
        }
      }
      if(!ape&&!tree)for(let i=-2;i<=2;i++)stroke(i%2?ink:red,[[i*.128,.82,.2],[i*.214,.538,.045],[i*.357,.073,-.547]],[.173,.143,.001],.54);
      both(s=>{
        bone('arm'+s,s*.416,1.369,0);
        const fist=[s*.864,ape?.283:.751,.486];
        stroke(c,[[s*.347,1.363,0],[s*.874,1.135,.032],fist],[ape?.368:.269,.252,ape?.317:.176]);
        crag(ape?silver:tree?wood:ink,...fist,ape?.335:.232,ape?.32:.245,.281,s*.263);
        for(let i=-1;i<=1;i++){
          const x=fist[0]+i*.125;
          oval(tree?wood:ape?slate:c,x,fist[1],.696,.095,.138,.112);
          stroke(tree?wood:boneKing?pale:gold,[[x,fist[1],.729],[x+i*.044,fist[1]-.082,.832],[x+i*.041,fist[1]-.228,.849]],[.059,.045,.001]);
        }
        if(tree){
          stroke(wood,[[s*.333,1.355,0],[s*.831,1.846,-.135],[s*1.211,2.133,.051],[s*1.252,2.463,-.071]],[.175,.121,.053,.001]);
          for(let i=0;i<4;i++){
            const x=s*(.481+i*.214);
            points(wood,[x,1.514+i*.168,0],[x-s*.136,2.172+i*.084,-.159],.079);
            for(let j=0;j<3;j++)leaf(j%2?moss:teal,[x,2.077+i*.06,-.127],[x+s*(.336-j*.209),2.272+i*.073,.071+j*.059],.136,.177);
          }
        }else{
          crag(ape?frost:boneKing?pale:gold,s*.572,1.48,0,.344,.276,.392,s*.39);
          for(let j=0;j<4;j++)points(ape?pale:boneKing?silver:rust,[s*(.426+.108*j),1.519,-.029],[s*(.496+.181*j),2.081-j*.061,-.31],.113);
        }
      });
      bone('head',0,1.491,.091);
      crag(tree?wood:ape?slate:boneKing?pale:ink,0,1.688,.178,.432,.419,.391,.04);
      both(s=>{
        eye(s*.151,1.708,.495,s,.078);
        stroke(tree?moss:ape?frost:boneKing?ink:rust,[[s*.039,1.796,.534],[s*.142,1.984,.407],[s*.306,2.047,.179]],[.009,.039,.003]);
        for(let i=0;i<3;i++)stroke(tree?wood:ape?silver:boneKing?pale:0x7d3828,[[s*.178,1.671-i*.057,.457],[s*.293,1.605-i*.081,.442],[s*(.453-.073*i),1.512-i*.106,.457]],[.028,.053,.001]);
        points(tree?moss:ape?frost:ink,[s*.046,1.782,.54],[s*.386,1.9,.358],.072);
        if(!ape)horn(s,.228,1.948,.129,tree?wood:boneKing?pale:gold,tree);
        if(ape){
          for(let i=0;i<4;i++)points(pale,[s*.242,1.807-i*.086,.231],[s*.573,1.877-i*.153,.087],.128);
          oval(silver,0,1.527,.48,.269,.158,.138);
        }
        points(pale,[s*.152,1.419,.533],[s*.213,1.636,.661],.058);
        if(!tree&&!ape&&!boneKing)for(let i=0;i<4;i++)stroke(i%2?gold:red,[[s*.291,1.597,.127],[s*.481,1.891,-.187],[s*(.361+i*.163),2.461-i*.119,-.444]],[.095,.161,.001],.64);
      });
      if(tree)for(let i=-3;i<=3;i++)stroke(moss,[[i*.084,1.53,.412],[i*.092,1.264,.494],[i*.124,.762+Math.abs(i)*.115,.323]],[.057,.046,.001]);
      if(boneKing)ring(gold,0,1.736,-.364,.742,.031);
      if(ape)crag(ink,0,1.59,.604,.144,.074,.09);
    }
    if(['moss_stag','stone_ram','tea_badger','jade_qilin','west_tiger'].includes(id))quadruped();
    else if(['reed_heron','grave_raven','sun_kite','dawn_feng'].includes(id))bird();
    else if(['ash_scorpion','jade_mantis','river_crab','bronze_beetle'].includes(id))crawlers();
    else if(['brocade_koi','ember_newt','seal_turtle'].includes(id))swimming();
    else if(['cave_bat','soul_lamp','lotus_moth','pod_imp'].includes(id))flying();
    else if(['ink_jiao','storm_long','nine_marsh'].includes(id))wyrm();
    else sovereign();
  }
  // 2D compatibility: draw articulated silhouettes with the same identifiers and pose timing.
  function vector(id,{joint,path,ink,line,oval,eye,pair,w,s,c,a,h}){
    const black='#1c222a',white='#f3e6c6',gold='#d2a04e',red='#ad3d28',jade='#39796a',blue='#64869d';
    const color=({moss_stag:'#a67142',tea_badger:'#604633',stone_ram:'#776957',west_tiger:white,
      dawn_feng:red,grave_raven:'#33303e',reed_heron:white,sun_kite:'#984125',cave_bat:'#5b3754',bronze_beetle:gold,
      ash_scorpion:'#70354a',river_crab:blue,ember_newt:red,brocade_koi:white,soul_lamp:gold,old_huai:'#71533a',bone_regent:'#655968',
      cinder_lord:'#632737',rime_ape:blue,storm_long:gold,nine_marsh:'#613757',ink_jiao:'#264449'})[id]||jade;
    const lunge=a-c*.7, drift=w*3;
    joint('spine',100,110,drift+6*lunge,()=>{
      if(id==='sun_coil'){
        joint('orbit',100,92,24*w+41*lunge,()=>{
          oval(100,92,29,29,null,gold,3);
          for(let i=0;i<8;i++)joint('ray'+i,100,92,i*45,()=>ink('M96 70Q90 60 110 53Q102 59 103 71Z',gold));
          oval(100,92,18,18,'#f3842e',red,3);
          oval(96,87,10,10,'#ffc963',null);
        });
        for(let i=0;i<18;i++)joint('flame'+i,100,92,20*i,()=>path('M90 38Q91 22 115 14Q104 24 105 36Z',i%2?red:gold,'#782630',1));
        oval(100,92,56,56,null,'#441529',23);oval(100,92,56,56,null,red,17);
        for(let i=0;i<14;i++)joint('stripe'+i,100,92,i*360/14,()=>ink('M91 29L98 32L102 46L96 44Z',gold));
        joint('head',100,143,-12*lunge+6*w,()=>{
          pair('horn',()=>{
            path('M89 131Q67 128 70 101L84 121L95 125Z',gold);
            path('M87 126L50 115L64 135L55 138L79 153Z','#7f2036');
          });
          path('M66 139Q99 97 134 139L119 165Q99 176 81 165Z',red);
          pair('fang',()=>{
            ink('M68 128Q90 135 96 147Q76 144 68 128Z');eye(84,140);
            path('M80 156L89 160L88 178Q79 170 80 156Z',white);
          });
          ink('M84 154Q101 159 117 154Q100 166 84 154Z');
        });
      }else if(id==='shade_parasol'){
        line('M100 119Q114 183 81 178Q69 176 75 164',black,9);
        line('M88 177Q69 181 75 164',gold,5);
        pair('fin',()=>path('M76 96L29 84L51 112L37 120L61 123L44 142L81 130Z','#522643'));
        path('M62 79Q45 134 100 150Q155 134 138 79Z','#372338');
        joint('eye',100,110,5*w-12*lunge,()=>{
          path('M57 110Q94 71 143 110Q100 156 57 110Z',white,black,4);
          oval(100,111,19,19,'#d67722');oval(100,111,8,17,black);oval(95,103,4,4,white,null);
        });
        joint('canopy',100,86,w*7+9*lunge,()=>{
          path('M92 36L100 12L108 36Z',gold);
          path('M15 87Q98 -23 185 87Q176 100 160 90Q148 99 132 90Q120 104 100 90Q82 104 68 90Q56 99 40 90Q24 100 15 87Z','#c33842');
          for(const x of [18,40,68,100,132,160,182]){
            line('M100 33Q'+(100+.75*(x-100))+' 51 '+x+' 90','#631c3a',2);
            oval(x,90,3,3,gold,null);
            if(x<45||x>155)path('M'+x+' 91l-4 23 5 12 4 -21Z',gold);
          }
          line('M26 77Q99 94 174 77',gold,3);
        },1-.21*c+.05*a,1);
      }else if(id==='moon_ribs'){
        const aqua='#43cebf',deep='#15455a';
        joint('tail',142,101,w*16+13*lunge,()=>path('M137 101Q149 73 185 50L173 84L185 76L166 101L185 127L171 121L181 148Z',jade));
        line('M49 81Q105 53 151 101',deep,11);
        for(let i=0;i<5;i++)ink('M'+(74+i*14)+' '+(75+i*i)+'q0 -23 22 -26l-12 27Z',jade);
        oval(104,100,21,21,aqua,gold,3);
        for(let i=0;i<6;i++)line('M'+(66+i*13)+' '+(73+i*i)+'q-5 26 14 '+(62-i*i*1.7),white,6);
        joint('head',62,95,-12*lunge+4*w,()=>{
          path('M12 111Q42 48 75 73Q96 126 36 125Z',white);
          ink('M14 110Q44 121 78 87Q74 146 14 110Z',deep);
          path('M45 80Q57 65 49 49L39 31L55 43L66 31L59 54L74 38Q76 64 45 80Z',jade);
          oval(43,96,11,10,black);oval(43,96,6,6,aqua,null);
          line('M24 113C12 153 72 168 81 126',gold,2);
        });
        joint('fin',72,101,14*w+21*lunge,()=>path('M70 99Q109 109 131 157L109 139L113 155L92 135L89 146Z',jade));
      }else if(id==='bell_pangolin'){
        const bronze='#91603b',sand='#c89556';
        joint('tail',130,114,w*8+5*lunge,()=>{
          path('M122 93Q147 111 183 132Q151 141 121 127Z',bronze);
          line('M139 112L145 127L135 128M152 120L158 130L149 131',sand,3);
        });
        for(const x of [63,115])joint('paw'+x,x,118,(x===63?1:-1)*s*17+11*lunge,()=>{
          path('M'+x+' 116q7 21 -8 30l-4 6 24 -2q8 -22 2 -32Z',bronze);
          line('M'+(x-7)+' 149l-4 4m10 -4 -3 4m10 -4 -2 4',gold,2);
        });
        path('M40 108C53 48 132 39 144 110L146 121Q107 141 52 129Z',bronze);
        for(let i=0;i<3;i++)for(let j=0;j<5;j++){
          const x=53+15*j+6*(i%2),y=67+15*i+4*(j-2)**2;
          path('M'+x+' '+y+'q14 -6 20 8l-1 10q-13 -2 -19 -18Z',i%2?sand:'#aa774e','#61432e',1);
        }
        joint('head',55,108,-8*lunge+3*w,()=>{
          path('M70 103Q49 80 32 112L14 132Q31 133 49 123L63 124Z',sand);
          eye(42,111);oval(16,130,4,3,black);
          line('M53 124L54 136',gold,3);oval(54,139,6,7,gold);
        });
      }else if(id==='snow_wolf'||id==='west_tiger'||id==='sprout_cat'||id==='bone_hound'||id==='snow_marten'){
        const wolf=id==='snow_wolf',cat=id==='sprout_cat',hound=id==='bone_hound',tiger=id==='west_tiger';
        const coat=wolf?blue:cat?'#c67339':hound?'#40394b':'#e1ebef';
        joint('tail',135,102,10*w+13*lunge,()=>{
          if(!wolf){
            const d=tiger?'M133 101C153 97 167 157 183 119':'M133 101C164 132 185 70 157 57';
            line(d,black,tiger?11:18);line(d,coat,tiger?8:15);
            if(tiger)line('M149 105L143 111M158 113L152 119M166 123L161 130M176 128L179 135M181 123L186 126',black,4);
            else if(cat)line('M145 105L148 113M161 97L167 103M165 85L174 85M162 70L170 67',black,4);
            return;
          }
          path('M130 91C161 90 160 126 185 113Q180 134 163 133L167 137Q143 135 130 111Z','#425873');
          ink('M156 122Q175 128 185 113Q179 136 161 133L165 129L158 130Z','#d9edf0');
        });
        for(const far of [true,false]){
          joint('hind'+far,130,107,(far?-1:1)*s*17-16*lunge,()=>{
            path(far?'M119 101L137 107L128 126L138 140L134 161H115Q114 155 125 153L128 143L111 125Z':
              'M124 92Q145 93 139 113L133 125L146 142L141 166H120Q119 159 132 157L135 144L116 128Q108 117 124 92Z',far?'#324963':coat);
            if(!far)ink('M134 150L144 148L141 165H121L132 157Z','#e3f2f3');
          });
          joint('fore'+far,70,104,(far?1:-1)*s*20+17*lunge,()=>{
            path(far?'M61 100L76 109L74 137L79 155L76 161H54Q52 155 67 153L62 128Z':
              'M56 96L74 98L69 125L62 153L63 166H39Q36 158 52 155L57 125Z',far?'#324963':coat);
            if(!far)ink('M55 141L64 142L62 155V165H40Q40 159 52 155Z','#e3f2f3');
          });
          if(far){
            path(tiger?'M43 83Q56 57 84 70Q109 77 121 73Q143 70 146 101L139 116Q109 114 95 122Q52 143 43 83Z':
              'M44 82Q56 55 79 69Q99 87 125 85Q145 83 143 107L124 115Q108 108 91 119Q71 133 57 117Z',wolf?'#354e66':coat);
            ink('M69 89Q87 96 127 92L111 99L131 99L119 106Q95 111 78 121Z',coat);
            if(tiger)ink('M70 67L79 68Q74 86 86 111Q71 101 70 67M86 71L94 73L90 93L96 114L85 92ZM102 74L109 75L109 109L103 95ZM120 74L130 73L117 103Z');
            else if(hound||cat)for(let j=0;j<5;j++)ink('M'+(75+j*12)+' '+(j===0?72:83)+'l8 3 5 26Z',hound?white:black);
            if(cat){
              path('M92 82Q86 64 98 45L106 30Q115 43 123 75L116 86Z',jade);
              ink('M95 83Q111 72 104 51Q114 59 114 66L119 59L117 79ZM106 43L99 23L114 33L122 24L115 46Z','#98b961');
            }
          }
        }
        joint('muzzle',58,83,-14*lunge+2*w,()=>{
          if(tiger){
            for(const x of [38,65])oval(x,61,9,10,black);
            joint('jaw',48,97,-25*a-7*c,()=>path('M24 95L53 91Q43 119 23 106Z',coat));
            path('M15 94L28 74Q40 49 65 65Q78 77 72 103L60 98L55 112L46 101L26 104Z',coat);
            ink('M31 75L54 71L43 84ZM47 88L72 76L65 86ZM51 92L74 91L70 97Z');
            line('M36 64L52 65M34 69L50 70M44 61L39 73',black,2.5);
            eye(39,79);ink('M13 92L25 89L22 99L16 98Z');
            line('M27 99L36 101L49 96',black,2);
            path('M30 101L34 109L37 101Z',white);
            return;
          }
          if(id==='snow_marten'){
            for(const x of [37,62])oval(x,60,10,11,coat);
            path('M18 94Q24 76 33 64Q56 47 71 73L83 78L72 83L82 91L67 95L68 111L55 102L30 105Z',coat);
          }else path('M16 93L32 79L34 66L34 42L48 59L67 39L63 66L83 73L74 76L91 90L78 89L86 104L70 99L64 118L50 101L28 104Z',hound?white:coat);
          ink('M19 94L37 87L54 79L49 88L74 84L60 93L71 96L59 111L48 98L27 102Z','#dfedef');
          ink('M33 77L55 70L44 83Z');eye(41,79);
          ink('M14 92L24 90L21 99L16 97Z');
          if(hound)path('M31 101L37 113L40 100Z',white);
          if(!tiger&&id!=='snow_marten')ink('M40 63L37 48L46 60ZM51 62L63 47L59 64Z');
          line('M21 99Q34 100 41 93',black,1.6);
        });
      }else if(id==='ice_hare'){
        joint('tail',144,114,12*w,()=>path('M138 110Q149 91 167 99L163 105L172 106Q169 126 147 126Z',white));
        path('M57 96Q69 86 104 88C143 83 162 109 151 144Q140 165 96 159Q55 157 57 96Z','#dce9e7');
        joint('haunch',122,123,9*s-13*lunge,()=>{
          path('M142 113Q162 122 149 154L138 160L104 163Q93 162 102 155L121 151C86 151 89 116 122 106',white);
          line('M121 151Q139 150 146 143','#8ca8b8',2.5);
        });
        for(const x of [69,84])joint('paw'+x,x,122,10*lunge-10*s,()=>path('M'+(x-8)+' 121q1 13 -4 29q-15 5 -10 12h19l11 -34Z',white));
        joint('muzzle',74,92,-7*lunge+2*w,()=>{
          path('M48 82C25 23 49 14 59 46L70 75Q91 13 106 26Q115 40 76 93Z','#c5e1e7');
          ink('M53 75Q34 26 49 40Q58 52 61 76ZM73 75Q93 28 101 32Q103 43 78 79Z','#da998e');
          path('M29 106Q42 72 64 72Q90 72 96 94L102 99L92 101L97 106L80 109Q61 131 34 115Z',white);
          oval(54,95,5,6,'#663345');oval(53,93,1.7,1.7,white,null);
          ink('M27 106L35 105L31 111Z','#bd6a74');
          line('M39 108L16 102M40 110L14 113M40 112L22 121',blue,1.2);
        });
      }else if(id==='moon_owl'){
        path('M80 125L72 158L99 146L128 158L118 118Z','#283e55');
        pair('claw',()=>path('M76 127L87 131L85 151L94 160L81 157L76 163L74 156L63 159L75 150Z',gold));
        path('M61 79Q43 125 85 143L100 148L121 140Q151 114 138 79Z','#c6d9dd');
        pair('wing',()=>{
          for(let i=0;i<3;i++)ink('M'+(80+5*i)+' '+(100+10*i)+'l6 3 1 7Z',blue);
          joint('fan',66,86,3*w+13*c+41*a,()=>{
            path('M70 78Q31 81 44 145L50 136L54 148Q71 132 75 88Z','#314866');
            ink('M65 83Q39 88 46 124L52 115L55 125L66 105L58 108Z',blue);
          });
        });
        joint('head',100,76,5*w-7*lunge,()=>{
          path('M59 77L48 36L72 52Q99 41 128 52L152 36L141 79Q135 103 100 108Q64 102 59 77Z','#344d68');
          pair('disk',()=>{
            ink('M99 81Q94 54 62 58L71 68L62 67Q62 91 84 97L80 91L94 95Z','#dfebea');
            oval(81,77,10,10,gold);oval(82,76,5,7,black);oval(80,73,2,2,white,null);
            ink('M56 55Q86 57 98 78L78 68Z');
          });
          path('M94 84L100 79L106 84L100 97Z',gold);
          line('M89 53Q100 64 111 53',gold,2.6);
        });
      }else if(['moss_stag','tea_badger','stone_ram','jade_qilin'].includes(id)){
        joint('tail',144,109,16*w,()=>path('M133 116Q172 101 176 74Q198 118 146 131Z',color));
        for(let k=0;k<4;k++){
          const x=[64,83,124,145][k];
          joint('paw'+k,x,119,((k===0||k===3)?1:-1)*s*22+9*lunge,()=>path(`M${x-9} 111h18l-6 28 5 28h-22l9-9Z`,k%2?color:black));
        }
        path('M44 96Q68 76 114 94Q166 73 162 122L136 137L105 125L64 140Z',color);
        joint('muzzle',56,94,-13*lunge,()=>{
          path('M17 103L32 79L36 49L54 70L74 55L68 82L80 100L61 113L32 116Z',color);
          if(id==='stone_ram'){oval(65,75,23,22,gold);oval(65,76,12,12,black);}
          if(id==='moss_stag'||id==='jade_qilin')line('M52 76L76 36L78 14M68 49L97 35M46 79L28 42L31 20M29 45L14 36',gold,5);
          if(id==='tea_badger')ink('M27 94L52 68L64 69L38 105Z');
          eye(39,88);oval(20,104,6,4,black);
        });
      }else if(['ink_jiao','nine_marsh','storm_long'].includes(id)){
        oval(98,151,74,26,color);line('M43 149Q86 174 151 147',gold,4);
        for(const i of (id==='nine_marsh'?[-1,0,1]:[0]))joint('neck'+i,100,145,5*w+8*lunge,()=>{
          const x=90+i*54,y=56+Math.abs(i)*19;
          const d=`M103 150C${x-34} 112 ${x+52} 88 ${x} ${y}`;
          line(d,black,29);line(d,color,24);
          oval(x,y,23,15,color);eye(x-9,y-4);
          if(id!=='nine_marsh')line(`M${x} ${y-8}l16 -23 15 -8m-15 8 1 -13`,gold,5);
          else path(`M${x+10} ${y-12}l14 -11 -4 32Z`,red);
        });
      }else if(['reed_heron','grave_raven','sun_kite','dawn_feng','cave_bat','lotus_moth','brocade_koi'].includes(id)){
        const fish=id==='brocade_koi',bat=id==='cave_bat';
        pair('pinion',()=>joint('fan',90,101,w*17-17*lunge,()=>{
          path(bat?'M96 105L64 49L9 67Q32 80 25 109Q55 100 66 137Z':'M98 99Q66 49 14 46L26 75L18 79L50 102L35 106L74 132Z',fish?red:color);
          line('M32 63L77 96',gold,3);
          if(id==='lotus_moth')oval(48,84,13,12,gold);
        }));
        path('M78 104Q101 49 121 100L111 139L137 172L98 154L73 174L85 136Z',color);
        if(id==='dawn_feng')line('M95 126Q70 176 43 181M108 136L163 175',gold,6);
        oval(96,79,22,23,color);eye(86,76);eye(105,76);
        if(!fish&&!bat&&id!=='lotus_moth')path(id==='reed_heron'?'M88 83L98 85L44 126Z':'M90 84H103L93 103Z',gold);
        if(bat||id==='lotus_moth')line('M84 64L70 32M106 65L121 33',black,5);
        if(fish)oval(103,115,13,17,red);
      }else if(['old_huai','bone_regent','cinder_lord','rime_ape'].includes(id)){
        pair('shoulder',()=>joint('forearm',63,88,14*w+24*lunge,()=>{
          path('M77 83L35 71L19 138L49 154L74 122Z',color);
          if(id==='old_huai')line('M42 82L27 38L45 18M29 49L13 36',color,8);
          else path('M34 76L22 42L55 65L64 41L69 83Z',id==='rime_ape'?white:gold);
        }));
        path('M58 75L137 72L129 132L159 172L103 157L46 175L71 121Z',color);
        path('M70 41L99 24L130 39L120 84L96 96L74 77Z',id==='bone_regent'?white:color);
        eye(86,58);eye(110,58);
        if(id==='cinder_lord')path('M71 46L56 13L99 36L142 12L126 54Z',red);
        if(id==='bone_regent')for(let i=0;i<4;i++)line(`M76 ${98+i*10}q26 14 48 0`,white,3);
      }else if(id==='soul_lamp'||id==='pod_imp'){
        joint('tassel',100,113,18*w,()=>line('M100 106L88 148L104 179M105 113L120 154',red,8));
        oval(100,93,47,49,color);
        if(id==='soul_lamp'){oval(100,38,13,17,gold);path('M59 44H141V58H59ZM67 127H133V140H67Z',black);}
        else {oval(100,56,54,22,jade);for(let i=0;i<5;i++)oval(62+19*i,55,6,6,gold);}
        eye(80,88);eye(116,88);
      }else{
        if(id==='ash_scorpion'||id==='ember_newt')line(id==='ash_scorpion'?'M111 97Q172 16 108 25L84 49':'M115 99Q192 84 159 30',color,14);
        pair('legs',side=>{for(let i=0;i<3;i++)joint('claw'+i,91,105,side*s*12+8*lunge,()=>{
          path(`M94 110L${35-i*4} ${66+i*30}l-15 33 21 -19Z`,color);
        });});
        oval(100,107,id==='river_crab'?54:34,47,color);
        if(id==='seal_turtle')path('M69 70H131V114H69Z',gold);
        if(id==='bronze_beetle')path('M98 92L86 24L102 36L116 20L105 95Z',black);
        if(id==='river_crab'||id==='jade_mantis'||id==='ash_scorpion')pair('pincer',()=>joint('hook',59,117,18*lunge,()=>path('M75 130L28 143L18 112L38 130L43 106Z',id==='river_crab'?red:color)));
        oval(100,139,27,19,color);eye(86,139);eye(111,139);
      }
    });
  }
  root.InkExpansion={habitats,pairs,bosses,small,names,pools,pick,form,sculpt,vector,contoured,phantoms};
})(window);
