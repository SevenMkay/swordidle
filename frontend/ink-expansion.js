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
  function sculpt(id,kit){
    const {T,bone,add,oval,crag,stroke,points,both,eye,ink,slate,pale,jade,moss,gold,red,rust,frost,blue}=kit;
    const plum=0x643b53,wood=0x634331,teal=0x24585b,silver=0xb3c9c4,rose=0xda8079;
    const ring=(color,x,y,z,r,w,rx=0,ry=0)=>add(new T.TorusGeometry(r,w,6,24),color,x,y,z,rx,ry);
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
      const deer=id==='moss_stag',qilin=id==='jade_qilin',ram=id==='stone_ram',badger=id==='tea_badger',
        hare=id==='ice_hare',tiger=id==='west_tiger',wolf=id==='snow_wolf';
      const c=deer?0xb78753:qilin?jade:ram?0x746551:badger?0x6f5744:wolf?0x718ba2:pale;
      const y=badger?.53:hare?.58:deer||qilin?1.01:.8, h=hare?.89:badger?.66:deer||qilin?1.52:ram?1.12:1.03;
      const len=hare?.39:.683,wide=badger||ram||tiger?.436:.319;
      oval(c,0,y,-.025,wide,wide*1.04,len);
      oval(c,0,y+.047,len*.56,wide*1.07,wide*1.18,.411);
      stroke(c,[[0,y,len*.56],[0,h-.13,len*.92],[0,h,len]],[wide*.91,wide*.74,wide*.64]);
      both(s=>{
        if(deer||qilin)for(let i=0;i<6;i++)oval(qilin?gold:pale,s*wide*.86,y+.131+.054*(i%2),-.4+i*.128,.043,.046,.058);
        if(tiger)for(let i=0;i<6;i++)stroke(ink,[[0,1.197,-.45+i*.17],[s*.34,1.076,-.42+i*.168],[s*.45,.782,-.48+i*.18]],[.035,.071,.001],.75);
        if(wolf||qilin||tiger)for(let i=0;i<5;i++)stroke(qilin?(i%2?gold:teal):i%2?c:silver,[[s*.17,h-.048,.64],[s*.36,h-.15-i*.049,.44],[s*(.39+.028*i),h+.036-i*.145,.18]],[.115,.147,.002],.7);
        if(hare)oval(silver,s*.27,.442,-.23,.225,.332,.282);
      });
      paws(c,wide*.65,y,len*.62,deer?.105:hare?.123:tiger?.203:.16,deer||qilin||ram);
      bone('head',0,h-.14,len*.86);
      oval(c,0,h,len+.052,ram||tiger?.352:.29,.302,.318);
      const nose=len+(hare?.286:tiger?.425:.505);
      stroke(hare?c:pale,[[0,h-.065,len+.15],[0,h-.127,nose]],[.187,hare?.108:.127]);
      oval(hare?rose:ink,0,h-.094,nose,.088,.066,.064);
      both(s=>{
        eye(s*(tiger?.185:.164),h+.035,len+.292,s,hare?.067:.052);
        if(hare){
          oval(frost,s*.161,h+.437,len-.052,.112,.438,.095,-.26,0,-s*.224);
          oval(rose,s*.161,h+.46,len+.027,.061,.307,.046,-.26,0,-s*.224);
        }else if(ram){
          const coil=[];
          for(let i=0;i<=16;i++){
            const t=i/16,a=t*6.7;
            coil.push([s*(.226+t*.305),h+.048+Math.cos(a)*(.33-.18*t),len+.015-Math.sin(a)*(.34-.18*t)]);
          }
          stroke(gold,coil,[.134,.103,.065,.002],1,28);
        }else{
          if(tiger||badger)oval(ink,s*.236,h+.224,len-.01,.112,.126,.077);
          else points(c,[s*.178,h+.174,len],[s*.336,h+(wolf?.527:.369),len-.184],.123);
          if(deer||qilin)horn(s,.123,h+.192,len-.019,qilin?gold:wood,true);
          if(badger)stroke(ink,[[s*.09,h+.226,len+.163],[s*.17,h+.044,len+.301],[s*.073,h-.057,nose-.023]],[.071,.077,.019]);
          if(tiger||wolf)for(let i=0;i<3;i++)points(tiger?ink:pale,[s*.196,h+.144-i*.104,len+.277],[s*.384,h+.2-i*.134,len+.033],.045);
          if(qilin)stroke(gold,[[s*.122,h-.156,nose-.08],[s*.397,h-.21,nose],[s*.57,h-.392,len+.094]],[.027,.018,.002]);
        }
      });
      if(tiger)for(let i=0;i<3;i++)points(ink,[-.11,h+.138+i*.048,len+.318-i*.041],[.11,h+.138+i*.048,len+.318-i*.041],.021,.021);
      bone('tail',0,y,-len*.77);
      if(hare||deer||ram)oval(pale,0,y+.16,-len,.127,.162,.152);
      else if(tiger||qilin){
        stroke(qilin?teal:pale,[[0,y,-.5],[.18,.6,-.976],[.55,1.17,-1.021],[.413,1.43,-.71]],[.098,.065,.071,.018]);
        for(let i=0;i<4;i++)oval(qilin?gold:ink,.398+i*.046,.897+.086*i,-1.06,.074,.045,.081);
        if(qilin)stroke(gold,[[.47,1.29,-.9],[.392,1.56,-.68],[.58,1.78,-.433]],[.046,.148,.005]);
      }else stroke(badger?wood:slate,[[0,y,-.506],[.106,y-.014,-.91],[.35,y+.19,-1.169],[.55,y+.29,-1.231]],[.134,.21,.148,.004]);
    }
    function bird(){
      const heron=id==='reed_heron',owl=id==='moon_owl',raven=id==='grave_raven',feng=id==='dawn_feng';
      const c=heron?pale:owl?0x8197aa:raven?ink:feng?red:0x964326;
      const y=heron?1.04:owl?.76:1.14, h=heron?1.762:owl?1.214:feng?1.733:1.392;
      oval(c,0,y,0,owl?.456:.287,owl?.58:.346,heron?.561:.469,-.37);
      oval(owl?pale:heron?silver:raven?slate:gold,0,y-.019,.176,owl?.356:.232,.36,.281);
      if(heron||owl)both(s=>{
        points(ink,[s*.128,y,0],[s*.175,.067,.023],heron?.029:.065,.023);
        for(let i=-1;i<2;i++)points(gold,[s*.175,.064,.02],[s*.175+i*.094,.045,.228],.026);
      });
      if(heron||feng)stroke(c,[[0,y,.17],[0,y+.26,.405],[0,h-.133,.258],[0,h,.453]],[.186,.105,.081,.119]);
      bone('head',0,h-.153,.28);
      oval(c,0,h,.406,owl?.426:.208,owl?.358:.2,owl?.32:.228);
      points(raven?slate:gold,[0,h-.02,.562],[0,h-(owl?.167:.094),heron?1.272:owl?.807:.961],owl?.084:.094);
      both(s=>{
        if(owl){oval(pale,s*.182,h,.64,.189,.208,.088);points(blue,[s*.247,h+.16,.393],[s*.413,h+.482,.306],.111);}
        eye(s*(owl?.171:.109),h+.014,owl?.671:.58,s,owl?.082:.049);
        if(feng||heron)stroke(feng?gold:ink,[[0,h+.143,.407],[s*.138,h+.278,.231],[s*.245,h+.257,-.161]],[.045,.048,.001]);
      });
      if(raven)points(pale,[-.271,h-.083,.77],[.271,h-.083,.77],.029,.029);
      if(heron)oval(red,0,h+.18,.409,.118,.052,.125);
      both(s=>{
        bone('wing'+s,s*.174,y+.066,.057);
        const folded=owl||heron;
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
          stroke(i%3===0?(feng?gold:owl?pale:slate):c,[p,[s*(folded?.402:.651),y+(folded?-.036:.296)-i*.038,-i*.077],tip],[.097,.134,.002],.48);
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
          points(ink,k,[k[0]*1.246,.04,z*2.1],.064);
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
        eye(s*(crab?.276:.17),h+.057,.566,s,mantis?.093:.062);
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
        eye(s*.243,y+.119,.783,s,.067);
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
        for(const y of [.59,1.509])add(new T.CylinderGeometry(.31,.328,.114,8),ink,0,y,0);
        ring(gold,0,1.692,0,.161,.032);
        both(s=>points(ink,[s*.083,1.071,.434],[s*.241,1.161,.363],.044));
        bone('tail',0,.575,0);
        for(let i=-2;i<=2;i++)stroke(red,[[0,.591,0],[i*.061,.336,.025],[i*.096+.07,.091,.034]],[.063,.032,.004]);
      }else if(pod){
        oval(jade,0,.798,0,.298,.451,.32);
        paws(teal,.14,.547,.104,.094);
        both(s=>{bone('arm'+s,s*.228,.891,0);stroke(jade,[[s*.209,.928,0],[s*.431,.736,.183],[s*.583,1.03,.271]],[.086,.084,.049]);});
        bone('head',0,1.12,0);
        add(new T.CylinderGeometry(.546,.264,.446,12),moss,0,1.328,0);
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
          bone('wing'+s,s*.13,1.153,0);
          if(bat){
            const pts=[[.082,1.33],[.521,1.682],[1.246,1.545],[.93,1.261],[.921,1.08],[.638,1.106],[.477,.843],[.306,.995],[.103,.824]];
            const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(([x,y])=>[s*x,y,-.139*x]),3));
            g.setIndex([0,1,3,1,2,3,0,3,5,3,4,5,0,5,7,5,6,7,0,7,8]);g.computeVertexNormals();add(g,plum);
            for(const i of [2,4,6])stroke(ink,[[s*.081,1.329,0],[s*.52,1.685,-.068],[s*pts[i][0],pts[i][1],-.14*pts[i][0]]],[.04,.036,.009]);
          }else{
            oval(teal,s*.638,1.432,0,.604,.355,.074,0,0,s*.669);
            oval(jade,s*.468,.944,0,.424,.351,.085,0,0,-s*.802);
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
        stroke(c,neck,[.282,.294,.228,.188,.204],1,26);
        stroke(accent,neck.map(([u,v,w])=>[u,v-.047,w+.171]),[.156,.145,.112,.099,.089],.691,26);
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
          points(gold,[x+s*.089,y+.087,z+.309],[x+s*.421,y+.197,z-.092],.055);
          points(pale,[x+s*.147,y-.097,z+.41],[x+s*.135,y-.301,z+.465],.054);
          oval(ink,x+s*.089,y-.018,z+.466,.043,.04,.051);
          if(hydra){
            oval(plum,x+s*.217,y-.205,z-.166,.204,.398,.145,0,0,s*.371);
            for(let i=0;i<3;i++)points(rose,[x+s*.189,y-.139,z-.117],[x+s*(.435-.048*i),y+.071-i*.181,z-.172],.034);
          }else{
            horn(s,.172+x*s,y+.155,z-.04,long?gold:pale,long);
            for(let i=0;i<4;i++)stroke(i%2?accent:gold,[[x+s*.2,y-.06*i,z],[x+s*.399,y+.155-i*.144,z-.241],[x+s*(.57-.027*i),y+.28-i*.184,z-.63]],[.088,.107,.001],.61);
            stroke(gold,[[x+s*.166,y-.103,z+.436],[x+s*.506,y-.161,z+.527],[x+s*.737,y+.094,z+.31],[x+s*.977,y+.231,z+.128]],[.024,.019,.013,.002]);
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
        bone('arm'+s,.315+s*.171,1.437,-.147);
        stroke(c,[[.33,1.414,-.183],[.32+s*.483,1.151,.024],[.23+s*.463,1.356,.467]],[.141,.107,.067]);
        for(let j=-1;j<=1;j++)points(gold,[.23+s*.463,1.356,.467],[.23+s*.473+j*.141,1.204,.715],.043);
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
        for(let i=-1;i<=1;i++)points(tree?wood:boneKing?pale:gold,[fist[0]+i*.105,fist[1],.622],[fist[0]+i*.181,fist[1]-.209,.826],.066);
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
        eye(s*.151,1.708,.495,s,.081);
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
    if(['moss_stag','stone_ram','tea_badger','ice_hare','snow_wolf','jade_qilin','west_tiger'].includes(id))quadruped();
    else if(['reed_heron','grave_raven','sun_kite','moon_owl','dawn_feng'].includes(id))bird();
    else if(['ash_scorpion','jade_mantis','river_crab','bronze_beetle'].includes(id))crawlers();
    else if(['brocade_koi','ember_newt','seal_turtle'].includes(id))swimming();
    else if(['cave_bat','soul_lamp','lotus_moth','pod_imp'].includes(id))flying();
    else if(['ink_jiao','storm_long','nine_marsh'].includes(id))wyrm();
    else sovereign();
  }
  // 2D compatibility: draw articulated silhouettes with the same identifiers and pose timing.
  function vector(id,{joint,path,ink,line,oval,eye,pair,w,s,c,a,h}){
    const black='#1c222a',white='#f3e6c6',gold='#d2a04e',red='#ad3d28',jade='#39796a',blue='#64869d';
    const color=({moss_stag:'#a67142',tea_badger:'#604633',snow_wolf:blue,ice_hare:white,stone_ram:'#776957',west_tiger:white,
      dawn_feng:red,moon_owl:blue,grave_raven:'#33303e',reed_heron:white,sun_kite:'#984125',cave_bat:'#5b3754',bronze_beetle:gold,
      ash_scorpion:'#70354a',river_crab:blue,ember_newt:red,brocade_koi:white,soul_lamp:gold,old_huai:'#71533a',bone_regent:'#655968',
      cinder_lord:'#632737',rime_ape:blue,storm_long:gold,nine_marsh:'#613757',ink_jiao:'#264449'})[id]||jade;
    const lunge=a-c*.7, drift=w*3;
    joint('spine',100,110,drift+6*lunge,()=>{
      if(['moss_stag','tea_badger','snow_wolf','ice_hare','stone_ram','jade_qilin','west_tiger'].includes(id)){
        joint('tail',144,109,16*w,()=>path('M133 116Q172 101 176 74Q198 118 146 131Z',color));
        for(let k=0;k<4;k++){
          const x=[64,83,124,145][k];
          joint('paw'+k,x,119,((k===0||k===3)?1:-1)*s*22+9*lunge,()=>path(`M${x-9} 111h18l-6 28 5 28h-22l9-9Z`,k%2?color:black));
        }
        path('M44 96Q68 76 114 94Q166 73 162 122L136 137L105 125L64 140Z',color);
        if(id==='west_tiger')for(let i=0;i<5;i++)ink(`M${76+i*15} 91l10 3 -3 27Z`);
        joint('muzzle',56,94,-13*lunge,()=>{
          path('M17 103L32 79L36 49L54 70L74 55L68 82L80 100L61 113L32 116Z',color);
          if(id==='ice_hare')for(const x of [39,58])oval(x,51,8,33,white);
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
      }else if(['reed_heron','grave_raven','sun_kite','moon_owl','dawn_feng','cave_bat','lotus_moth','brocade_koi'].includes(id)){
        const fish=id==='brocade_koi',bat=id==='cave_bat';
        pair('pinion',()=>joint('fan',90,101,w*17-17*lunge,()=>{
          path(bat?'M96 105L64 49L9 67Q32 80 25 109Q55 100 66 137Z':'M98 99Q66 49 14 46L26 75L18 79L50 102L35 106L74 132Z',fish?red:color);
          line('M32 63L77 96',gold,3);
          if(id==='lotus_moth')oval(48,84,13,12,gold);
        }));
        path('M78 104Q101 49 121 100L111 139L137 172L98 154L73 174L85 136Z',color);
        if(id==='dawn_feng')line('M95 126Q70 176 43 181M108 136L163 175',gold,6);
        oval(96,79,id==='moon_owl'?30:22,23,color);eye(86,76);eye(105,76);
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
  root.InkExpansion={habitats,pairs,bosses,small,names,pools,pick,form,sculpt,vector};
})(window);
