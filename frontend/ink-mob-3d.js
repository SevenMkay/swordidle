// 山海墨境 · 立体墨兽。模型朝局部 +Z，父节点负责世界朝向。每个关节合批，共享物种几何体。
(function(root){
  'use strict';
  const T=root.THREE;
  if(!T)return;
  const ink=0x20232a, slate=0x455057, pale=0xffefd0, jade=0x477f70, moss=0x899a69;
  const gold=0xd8a650, red=0xb53b27, rust=0xc5572c, frost=0x92bfcb, blue=0x41647b;
  const templates=new Map();
  const vertexShader=`
    precision highp float;
    attribute vec3 pigment;
    uniform vec3 uPlayer;
    varying vec3 vPlayer;
    varying vec3 vBase,vNormalInk,vPoint,vView;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vPlayer=(viewMatrix*vec4(uPlayer,1.)).xyz;
      vPoint=position;
      vBase=pigment;
      vNormalInk=normalMatrix*normal;
      vView=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`;
  const fragmentShader=`
    precision highp float;
    varying vec3 vBase,vNormalInk,vPoint,vView;
    uniform float uHitFlash;
    uniform float uOcclusion;
    varying vec3 vPlayer;
    float hash(vec3 p){
      p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);
    }
    float noise3(vec3 p){
      vec3 k=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(k),hash(k+vec3(1,0,0)),f.x),
                     mix(hash(k+vec3(0,1,0)),hash(k+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(k+vec3(0,0,1)),hash(k+vec3(1,0,1)),f.x),
                     mix(hash(k+vec3(0,1,1)),hash(k+vec3(1,1,1)),f.x),f.y),f.z);
    }
    void main(){
      // Feather only the part of a giant between the camera and the player.
      if(uOcclusion>0. && -vView.z>vPlayer.z-1.){
        vec2 separation=vView.xy+vPlayer.xy*vView.z/max(.01,-vPlayer.z);
        float coverage=smoothstep(.78,1.63,length(separation*vec2(1.13,.84)));
        if(coverage<1. && fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984)))>coverage)discard;
      }
      vec3 N=normalize(vNormalInk), V=normalize(vView);
      if(!gl_FrontFacing) N=-N;
      float pools=noise3(vPoint*8.)-.5;
      float fibre=noise3(vec3(vPoint.x*53.,vPoint.y*16.,vPoint.z*42.)+pools*2.);
      float dry=noise3(vPoint*vec3(92.,21.,88.)+pools*3.);
      float d=dot(N,normalize(vec3(-.46,.78,.48)))+.30*pools+.13*(fibre-.5);
      float light=.49+.19*smoothstep(-.26,-.08,d)+.24*smoothstep(.15,.28,d)+.16*smoothstep(.59,.73,d);
      vec3 carbon=vec3(.068,.079,.10);
      vec3 col=mix(carbon,vBase*light,.91)+vec3(.08,.064,.036)*max(d,0.);
      col+=pools*.145+(dry-.5)*.079;
      col=mix(col,carbon,smoothstep(.62,.88,dry)*.24*(1.-max(0.,d)));
      col=mix(col,vec3(.99,.925,.76),smoothstep(.65,.93,fibre)*.26*max(.0,d));
      float edge=abs(dot(N,V))+.085*pools;
      col=mix(carbon,col,smoothstep(.11,.34,edge));
      col=mix(col,vec3(1.,.84,.65),clamp(uHitFlash*.5,0.,.55)*smoothstep(.08,.44,edge));
      gl_FragColor=vec4(col,1.);
    }`;
  function build(id,elite){
    const parts=[];
    let current;
    function bone(name,x=0,y=0,z=0) {
      current={name,pivot:new T.Vector3(x,y,z),points:[],normals:[],pigments:[]};
      parts.push(current);
    }
    function add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
      const pos=g.attributes.position,norm=g.attributes.normal;
      const rot=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
      const p=new T.Vector3(),n=new T.Vector3(),base=current.pivot;
      const count=g.index?g.index.count:pos.count;
      for(let j=0;j<count;j++){
        const i=g.index?g.index.getX(j):j;
        p.fromBufferAttribute(pos,i).applyQuaternion(rot);
        n.fromBufferAttribute(norm,i).applyQuaternion(rot);
        current.points.push(p.x+x-base.x,p.y+y-base.y,p.z+z-base.z);
        current.normals.push(n.x,n.y,n.z);
        current.pigments.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255);
      }
      g.dispose();
    }
    function oval(c,x,y,z,u,v,w,rx=0,ry=0,rz=0) {
      add(new T.SphereGeometry(1,14,10).scale(u,v,w),c,x,y,z,rx,ry,rz);
    }
    function crag(c,x,y,z,u,v,w,r=0) {
      add(new T.DodecahedronGeometry(1,0).scale(u,v,w),c,x,y,z,.08,r,r*.36);
    }
    // Variable-width brush volumes along a curved centreline, with transported rings.
    function stroke(c,points,radii,flat=1,segments=0){
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const n=segments||Math.max(5,points.length*3),k=9;
      const basis=curve.computeFrenetFrames(n,false),pos=[],indices=[];
      const p=new T.Vector3(),v=new T.Vector3();
      for(let i=0;i<=n;i++){
        const t=i/n, f=t*(radii.length-1),b=Math.floor(f);
        const radius=Math.max(.001,radii[b]+((radii[b+1]??radii[b])-radii[b])*(f-b));
        curve.getPointAt(t,p);
        for(let j=0;j<k;j++){
          const theta=2*Math.PI*j/k;
          v.copy(p).addScaledVector(basis.normals[i],Math.cos(theta)*radius)
            .addScaledVector(basis.binormals[i],Math.sin(theta)*radius*flat);
          pos.push(v.x,v.y,v.z);
          if(i){
            const a=(i-1)*k+j,b=(i-1)*k+(j+1)%k;
            indices.push(a,b,a+k,b,b+k,a+k);
          }
        }
      }
      for(let i=1;i<k-1;i++)indices.push(0,i+1,i,n*k,n*k+i,n*k+i+1);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();add(g,c);
    }
    const points=(c,p,q,r=.065,end=.001)=>stroke(c,[p,q],[r,end],1,2);
    const both=fn=>{fn(-1);fn(1)};
    function eye(x,y,z,side,size=.05){
      oval(ink,x,y,z,size*1.2,size*.88,size*1.4);
      oval(gold,x+side*size*.24,y+.005,z+size*.62,size*.91,size*.58,size);
      oval(ink,x+side*size*.47,y+.004,z+size*1.38,size*.22,size*.54,size*.31);
    }
    bone('core');
    if(root.InkExpansion?.names[id]){
      root.InkExpansion.sculpt(id,{T,bone,add,oval,crag,stroke,points,both,eye,ink,slate,pale,jade,moss,gold,red,rust,frost,blue});
    }else if(id==='flame_fox'||id==='boar_demon'){
      const fox=id==='flame_fox',fur=fox?rust:0x604739;
      oval(fur,0,.79,0,fox?.33:.5,fox?.37:.54,.79,-.06);
      oval(fur,0,.84,.39,fox?.36:.53,fox?.43:.61,.48);
      oval(fox?pale:slate,0,.73,.56,.31,.38,.28,.38);
      both(s=>{
        for(let i=0;i<4;i++)stroke(fox?0xe3a059:ink,[[s*.14,fox?1.09:1.33,.51-i*.16],[s*.19,fox?1.13:1.56,.4-i*.16],[s*.21,fox?1.07:1.36,.15-i*.16]],[.07,fox?.04:.14,.001],.55);
      });
      for(const f of [1,-1])both(s=>{
        const x=s*(fox?.205:.295),z=.43*f;
        bone('leg'+s+':'+f,x,.77,z);
        const knee=[x,.41,z-(f===1?.06:-.16)],ankle=[x,.13,z+(f===1?.08:-.12)];
        stroke(fur,[[x,.86,z],knee,ankle],[fox?.156:.197,fox?.098:.15,.074]);
        stroke(ink,[knee,ankle,[x,.09,ankle[2]+.1]],[.083,.071,.055]);
        oval(ink,x,.085,ankle[2]+.07,.092,.069,.145);
      });
      bone('head',0,.96,.48);
      oval(fur,0,1.01,.78,fox?.32:.43,fox?.295:.4,.36,.21);
      stroke(fox?pale:fur,[[0,1,.84],[0,.9,1.06],[0,.85,1.26]],[.254,.17,fox?.065:.205]);
      oval(ink,0,.87,1.265,fox?.081:.2,fox?.06:.155,.075);
      both(s=>{
        points(ink,[s*.21,1.14,.77],[s*(fox?.35:.5),fox?1.56:1.43,.6],fox?.149:.18);
        points(fox?0xd78761:0xa7725e,[s*.22,1.21,.86],[s*.326,fox?1.49:1.39,.665],.085);
        eye(s*(fox?.18:.26),1.055,1.032,s,.052);
        points(ink,[s*.14,1.086,1.073],[s*.32,1.16,.91],.031);
        if(fox)for(let i=0;i<4;i++) {
          stroke(pale,[[s*.187,1.02-i*.069,.888],[s*.294,.958-i*.071,.742],[s*(.42-i*.029),1.01-i*.136,.472]],[.071,.102,.001],.77);
          stroke(i%2?red:rust,[[s*.233,1.09,.64-i*.166],[s*.334,1.024,.4-i*.146],[s*.377,.806,.23-i*.154]],[.092,.063,.001],.62);
        }
        else stroke(pale,[[s*.16,.75,1.15],[s*.32,.79,1.23],[s*.41,.98,1.16],[s*.42,1.09,1.06]],[.082,.069,.036,0]);
      });
      bone('tail',0,.86,-.53);
      if(fox){
        stroke(rust,[[0,.83,-.5],[.02,.788,-.99],[.18,1.32,-1.248],[.32,1.71,-.89],[.17,1.846,-.52]],[.122,.274,.388,.311,.105]);
        stroke(pale,[[.31,1.634,-1.011],[.292,1.78,-.801],[.1,1.837,-.448],[-.278,1.611,-.172]],[.274,.279,.174,.001]);
        for(let i=0;i<7;i++){
          const x=.57-i*.095;
          stroke(i%2?red:0xe67c3f,[[x*.36,1.02,-1.19],[x,1.41,-1.438],[x+.041,1.81,-1.208],[x-.062,1.999,-.781+i*.034]],[.072,.092,.084,.001],.65);
          stroke(pale,[[x,1.655,-.94],[x-.06,1.862,-.666],[x-.259,1.835-i*.021,-.165]],[.086,.099,.001],.57);
        }
      }else stroke(ink,[[0,.86,-.62],[0,1,-.94],[.17,1.13,-.92],[.23,1,-.81],[.09,.94,-.84]],[.044,.035,.03,.028,.009]);
    }else if(id==='ink_toad'||id==='treasure'){
      const lucky=id==='treasure', skin=lucky?0xc38b34:jade;
      oval(skin,0,.62,-.12,.75,.59,.77);
      oval(skin,0,.85,.32,.71,.4,.53);
      both(s=>{
        oval(skin,.39*s,1.12,.46,.205,.225,.22);
        eye(.4*s,1.15,.63,s,.126);
        for(let i=0;i<6;i++)oval(lucky?gold:moss,s*(.18+.16*(i%3)),1.13-.054*(i%3)-.15*Math.floor(i/3),-.1-.41*Math.floor(i/3),.09,.06,.09);
      });
      if(lucky) {
        add(new T.TorusGeometry(.36,.085,8,30),gold,0,1.37,-.35,-.24);
        both(s=>{points(gold,[s*.15,1.21,-.34],[s*.15,1.55,-.34],.04,.04);points(gold,[-.16,1.38+s*.16,-.34],[.16,1.38+s*.16,-.34],.04,.04)});
      }
      bone('throat',0,.79,.51);
      oval(lucky?gold:pale,0,.54,.54,.55,.413,.412);
      stroke(ink,[[-.59,.78,.53],[0,.88,.94],[.59,.78,.53]],[.007,.027,.007]);
      stroke(lucky?red:jade,[[-.26,.55,.895],[-.14,.64,.937],[.13,.54,.944],[.24,.6,.902]],[.003,.028,.022,.001]);
      both(s=>{
        bone('leg'+s+':-1',s*.47,.57,-.21);
        oval(skin,s*.65,.42,-.34,.346,.386,.529,.34);
        stroke(skin,[[s*.69,.49,-.13],[s*.86,.16,-.61],[s*.89,.12,.03]],[.23,.16,.05]);
        bone('leg'+s+':1',s*.5,.71,.39);
        stroke(skin,[[s*.43,.79,.32],[s*.67,.35,.46],[s*.64,.1,.72]],[.2,.14,.084]);
        for(let i=-1;i<=1;i++)points(skin,[s*.64,.1,.72],[s*(.71+.15*i),.049,.96-.045*i*i],.061,.027);
      });
    } else if(id==='bamboo_puppet'){
      const cane=(p,q,r)=>{
        points(0x7d8942,p,q,r,r*.84);
        for(const t of [.12,.55,.92]){
          const at=v=>p.map((x,i)=>x+(q[i]-x)*v);
          points(0x414a2a,at(t),at(t+.04),r*1.12,r*1.12);
          points(0xd3b66d,at(t+.04),at(t+.06),r*1.06,r*1.06);
        }
      };
      cane([0,.71,0],[0,1.62,0],.086);
      cane([-.46,1.26,0],[.47,1.36,0],.085);
      for(let i=0;i<3;i++)stroke(0xb59453,[[-.34+i*.05,1.27-i*.14,0],[0,1.12-i*.12,.19],[.34-i*.05,1.29-i*.14,0]],[.029,.045,.025]);
      add(new T.CylinderGeometry(.21,.36,.27,9),0x594334,0,.774,0);
      both(s=>{
        bone('leg'+s+':1',s*.18,.75,0);
        cane([s*.17,.78,0],[s*.29,.43,.12],.087);cane([s*.29,.43,.12],[s*.295,.083,-.05],.066);
        oval(ink,s*.29,.075,.052,.105,.07,.189);
        bone('arm'+s,s*.39,1.32,0);
        const y=s===1?.26:.57;
        cane([s*.38,1.31,0],[s*.623,.878,.096],.092);
        cane([s*.623,.878,.096],[s*.63,y,.38],.078);
        for(let i=-1;i<=1;i++)points(moss,[s*.63,y,.38],[s*.64+i*.117,y-.193,.49],.041);
      });
      bone('head',0,1.38,0);
      oval(ink,0,1.5,0,.228,.247,.211);
      both(s=>oval(gold,s*.084,1.486,.19,.04,.016,.022));
      add(new T.ConeGeometry(.695,.394,19),0xb68d4b,0,1.804,0,.124,0,-.113);
      for(let i=0;i<19;i++){
        const a=i*6.283/19,x=Math.sin(a)*.692,z=Math.cos(a)*.692;
        points(i%3?0x715329:0xdabe81,[.019,2,.019],[x,1.607-x*.113-z*.124,z],.007,.019);
      }
      stroke(jade,[[.02,1.98,0],[.25,2.122,.034],[.52,2.034,0]],[.01,.091,.002],.28);
    }else if(id==='serpent_demon'){
      const coil=[];
      for(let i=0;i<17;i++){
        const t=i/16,a=t*11;
        coil.push([(.96-.55*t)*Math.sin(a),.12+.44*t,(.96-.56*t)*Math.cos(a)]);
      }
      stroke(0x325d59,coil,[.001,.162,.211,.238,.198],1,53);
      bone('neck',-.33,.54,0);
      stroke(jade,[[-.32,.49,0],[.24,.83,.05],[.37,1.36,-.15],[-.081,1.73,.112],[-.228,1.61,.45]],[.23,.226,.18,.146,.154]);
      stroke(0xd7d6a2,[[-.33,.48,.19],[.225,.83,.233],[.37,1.37,.01],[-.058,1.693,.25]],[.088,.123,.095,.058]);
      oval(0x35605c,-.223,1.621,.51,.259,.162,.356,.19);
      both(s=>{
        eye(-.223+s*.167,1.68,.696,s,.068);
        points(gold,[-.223+s*.142,1.69,.456],[-.223+s*.24,1.955,.234],.061);
        points(pale,[-.223+s*.124,1.52,.701],[-.223+s*.142,1.372,.744],.041);
      });
      stroke(red,[[-.22,1.51,.82],[-.24,1.435,1.02],[-.18,1.365,1.14]],[.014,.011,.002]);
    }else if(id==='spider_demon'){
      crag(0x383644,0,.794,-.364,.656,.67,.729,.4);
      oval(ink,0,.541,.38,.434,.344,.469);
      stroke(red,[[.021,1.166,-.689],[-.099,1.396,-.421],[.128,1.363,-.363],[-.071,1.228,.009]],[.024,.075,.06,.006]);
      both(s=>{
        eye(s*.116,.644,.793,s,.067);eye(s*.261,.637,.699,s,.046);
        stroke(pale,[[s*.176,.504,.78],[s*.208,.36,.969],[s*.119,.267,1.043]],[.072,.058,.002]);
        for(let i=0;i<4;i++){
          const z=(i-1.5)*.498, x=.96-.08*Math.abs(i-1.5);
          bone('leg'+s+':'+(i%2?1:-1),s*.28,.59,z*.32);
          const k=[s*x,1.027-.089*i,z];
          points(slate,[s*.24,.61,z*.35],k,.088,.068);
          points(ink,k,[s*1.17,.036,z*1.45],.086);
          oval(0x874337,...k,.081,.08,.084);
        }
      });
    }else if(id==='golem'||id==='shield'){
      const guard=id==='shield',shell=guard?0x293743:0x59665f,accent=guard?gold:0x80c4a0;
      crag(shell,0,1.03,0,.69,.624,.476,.26);
      crag(ink,0,.72,0,.498,.289,.396,-.27);
      stroke(accent,[[-.338,1.42,.27],[.078,1.204,.454],[-.108,1.15,.459],[.128,.862,.378]],[.012,.067,.041,.004]);
      bone('head',0,1.41,0);
      crag(slate,0,1.59,.066,.352,.354,.312,.265);
      crag(ink,0,1.541,.207,.322,.21,.237);
      both(s=>points(guard?red:accent,[s*.045,1.572,.426],[s*.24,1.604,.376],.032,.014));
      if(guard)stroke(red,[[0,1.773,0],[0,2.055,-.12],[.064,2.053,-.517],[.153,1.862,-.747]],[.077,.143,.097,.002],.52);
      both(s=>{
        bone('leg'+s+':1',s*.272,.73,0);
        crag(shell,s*.318,.48,0,.237,.39,.281,.22*s);
        crag(slate,s*.36,.185,.11,.308,.228,.38,-.127*s);
        bone('arm'+s,s*.565,1.321,0);
        crag(shell,s*.642,1.34+s*.083,0,.391,.379,.386,s*.4);
        crag(guard?gold:moss,s*.692,1.515+s*.087,.065,.311,.171,.316,-.2);
        crag(slate,s*.825,.867,.179,.282,.45,.331,.374);
        crag(shell,s*.866,.64,.327,.289,.295,.333,-.146);
        if(s===1&&guard){
          crag(gold,.675,1.027,.602,.61,.807,.183);
          crag(0x205151,.675,1.027,.659,.54,.729,.178);
          stroke(pale,[[.75,1.56,.759],[.546,1.006,.845],[.779,1.049,.853],[.63,.511,.757]],[.004,.067,.048,.005]);
        }
      });
    }else if(id==='lotus_demon'){
      oval(0x34594d,0,1.162,0,.473,.378,.481);
      for(let i=0;i<7;i++){
        const a=i*Math.PI*2/7,x=Math.sin(a),z=Math.cos(a);
        stroke(jade,[[.24*x,1.13,.24*z],[x*.38,.727,z*.38],[z*.265,.381,-x*.265],[.514*z,.096,-.559*x]],[.099,.074,.039,.001]);
      }
      for(let i=-1;i<=1;i++)eye(.186*i,1.125,.431-.037*i*i,i||1,.065);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a),wide=i%2;
        bone('petal',0,1.276,0);
        stroke(wide?0xbd5260:0xf0b89b,[[0,1.28,0],[x*.51,1.44,z*.51],[x*(wide?.943:.671),wide?1.593:2.018,z*(wide?.943:.671)]],[.066,.244,.001],.55);
      }
    }else if(id==='split'||id==='mini'){
      const mini=id==='mini';
      oval(ink,0,1.14,0,.168,.424,.177);
      oval(slate,0,1.387,.08,.21,.209,.212);
      both(s=>{
        eye(s*.089,1.423,.254,s,.049);
        stroke(ink,[[s*.072,1.51,.111],[s*.203,1.75,.092],[s*.314,1.712,.065]],[.031,.022,.002]);
        if(mini&&s<0)return;
        bone('wing'+s,s*.078,1.208,0);
        for(let i=0;i<5;i++){
          const h=1.84-i*.321,z=-.124*i;
          stroke(i%2?0x2a2d47:0x474562,[[s*.055,1.23,0],[s*.532,1.427-i*.192,z],[s*(1.247-i*.088),h,z-.14]],[.084,.203,.002],.49);
        }
        stroke(pale,[[s*.115,1.194,.08],[s*.624,1.448,.027],[s*.519,1.344,.051],[s*1.075,1.607,-.076]],[.009,.053,.027,.005]);
        oval(red,s*.565,1.173,-.061,.132,.106,.056);
      });
    } else {
      const boss=id==='boss',ice=id==='frost_wraith',cloth=ice?blue:boss?0x392939:0x3b494c,edge=ice?frost:boss?gold:0xc0b7a0;
      // Tattered folds have different lengths and describe a flared robe in the round.
      add(new T.CylinderGeometry(.269,.48,1.071,13),cloth,0,.917,0);
      for(let i=0;i<15;i++){
        const t=i*2*Math.PI/15,x=Math.sin(t),z=Math.cos(t);
        stroke(i%3===0?edge:i%3===1?ink:cloth,[[.205*x,1.347,.205*z],[.362*x,.829,.362*z],[.49*x,.432,.49*z],[.65*x+.17,.09+.19*(i%3),.66*z-.148]],[.085,.127,.111,.002],.63);
      }
      oval(ink,0,1.393,0,.397,.312,.278);
      bone('head',0,1.437,0);
      oval(ice?blue:ink,0,1.656,-.028,.315,.394,.309);
      crag(pale,0,1.619,.204,.207,.265,.162,.01);
      both(s=>{
        points(ink,[s*.034,1.634,.344],[s*.17,1.684,.31],.035,.011);
        points(edge,[s*.071,1.262,.294],[s*.511,1.671,.041],.094);
        if(ice) for(let i=0;i<4;i++) {
          points(i%2?pale:frost,[s*.221,1.343,.078-i*.068],[s*(.45+.136*i),2.14-.128*i,-.118*i],.157);
          stroke(i%2?blue:frost,[[s*.135,1.791,-.098],[s*.334,1.497,-.281],[s*.583,1.235,-.626],[s*.91,.847,-.927]],[.081,.173,.125,.001],.59);
        }
        if(boss){
          points(gold,[s*.142,1.821,.173],[s*.402,2.245,.038],.119);
          add(new T.BoxGeometry(.356,1.271,.249),slate,s*.563,1.371,-.391,-.26,0,-s*.264);
          points(gold,[s*.436,.945,-.152],[s*.689,1.982,-.411],.027,.019);
        }
      });
      if(boss) {
        points(gold,[0,1.807,.199],[0,2.34,.107],.19);
        crag(red,0,1.914,.31,.073,.126,.071);
      }
      both(s=>{
        bone('arm'+s,s*.339,1.375,.004);
        if(ice){
          stroke(blue,[[s*.291,1.392,0],[s*.63,1.262,.098],[s*.97,.981,.144],[s*1.16,.612,-.12]],[.139,.154,.096,.001]);
          stroke(frost,[[s*.35,1.401,.077],[s*.722,1.237,.168],[s*1.122,.902,.133]],[.106,.095,.001],.65);
          return;
        }
        stroke(cloth,[[s*.291,1.392,0],[s*.561,1.102,.042],[s*.72,.847,.327]],[.184,.224,.29]);
        stroke(ice?frost:boss?red:ink,[[s*.451,1.217,-.041],[s*.676,.865,-.067],[s*.89,.445,-.493]],[.128,.213,.003],.48);
        oval(edge,s*.72,.83,.358,.282,.265,.133,.61);
        oval(ink,s*.72,.784,.438,.217,.18,.125,.61);
        if(boss){
          crag(gold,s*.52,1.394,0,.342,.193,.317,s*.36);
          stroke(red,[[s*.492,1.531,.167],[s*.678,1.23,.045],[s*.846,.966,-.317],[s*1.207,1.245,-.754]],[.054,.144,.087,.001],.52);
          for(let j=0;j<3;j++)crag(0x815733,s*(.585+.078*j),1.321-.109*j,.03,.291,.091,.25,s*.35);
        }
        if(!ice&&!boss&&s===1){
          points(gold,[.426,.612,.612],[.911,.944,.612],.047,.047);
          points(pale,[.638,.81,.613],[-.357,1.851,.626],.106,.021);
          points(slate,[.657,.794,.665],[-.35,1.844,.646],.051,.002);
        }
      });
      if(!ice)stroke(red,[[.394,1.012,-.063],[.012,1.001,.442],[-.47,.954,.052],[-.961,1.106,-.294],[-1.179,.929,-.6]],[.071,.092,.07,.082,.001],.48);
    }
    if(elite&&id!=='boss'){
      bone('seal',0,1,0);
      stroke(red,[[.28,1.04,.291],[.397,.844,.537],[.42,.49,.588]],[.053,.102,.024],.45);
      points(gold,[.385,.909,.599],[.419,.664,.624],.021,.009);
    }
    return parts.filter(p=>p.points.length).map(p=>{
      const geo=new T.BufferGeometry();
      for(const [name,data] of [['position',p.points],['normal',p.normals],['pigment',p.pigments]])
        geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
      geo.userData._sharedGeo=true;
      geo.computeBoundingSphere();
      return {geo,name:p.name,pivot:p.pivot};
    });
  }
  function dimensions(group){
    const bounds=new T.Box3().setFromObject(group,true);
    const size=bounds.getSize(new T.Vector3());
    return {span:Math.max(size.x,size.y,size.z),top:bounds.max.y,bottom:bounds.min.y};
  }
  let oldSpan;
  function create(id,elite=false){
    const safeId=(typeof id==='string'&&id)?id:'wraith';
    const isElite=Boolean(elite);
    const key=safeId+'-'+isElite;
    if(!templates.has(key))templates.set(key,build(safeId,isElite));
    const group=new T.Group();
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{
      uHitFlash:{value:0},uPlayer:{value:new T.Vector3()},uOcclusion:{value:0}
    }});
    for(const part of templates.get(key)){
      const mesh=new T.Mesh(part.geo,material);
      mesh.name=part.name;mesh.position.copy(part.pivot);
      group.add(mesh);
    }
    if(safeId==='mini')group.scale.setScalar(.81);
    if(safeId==='boss')group.scale.setScalar(.93);
    const spec=root.InkExpansion?.bosses[safeId];
    let floor=0,top=2.1;
    if(spec){
      if(!oldSpan){
        const old=create('boss');
        oldSpan=dimensions(old.group).span;
        old.material.dispose();
      }
      const dims=dimensions(group),k=spec.scale*oldSpan/dims.span;
      group.scale.setScalar(k);
      floor=-dims.bottom*k;
      group.position.y=floor;
      top=(dims.top-dims.bottom)*k;
    }
    return {group,material,id:safeId,top,floor,ratio:spec?.scale||1};
  }
  function animate(model,m,time,frozen,mobile=false){
    if(frozen)return;
    const g=model.group, t=time+(m.phase||0)*.31, breath=Math.sin(t*3.7);
    const moving=Math.hypot(m.x-model.lastX,m.z-model.lastZ)>.0001;
    model.lastX=m.x;model.lastZ=m.z;
    const charge=m.atkWindup>0?1-m.atkWindup/(mobile?.36:m.isBoss?.56:.38):0;
    const hit=m.atkLunge>0?m.atkLunge/(mobile?.22:m.isBoss?.32:.24):0;
    const recoil=(mobile?m.recoilFrames/14:m.recoilTimer/.24)||0;
    const step=moving&&!charge&&!hit?Math.sin(t*10.8):0;
    const attack=hit*hit, lean=attack-charge*.73-recoil*.4;
    g.position.z=.17*lean;
    g.rotation.x=-.115*recoil;
    for(const p of g.children){
      const n=p.name;
      if(n.startsWith('leg')){
        const side=n[3]==='-'?-1:1,fore=n.endsWith(':-1')?-1:1;
        p.rotation.x=.38*step*side*fore-.43*lean*fore;
      }else if(n.startsWith('arm')){
        const side=n.endsWith('-1')?-1:1;
        p.rotation.x=step*.26*side+.52*charge-1.14*attack;
        p.rotation.z=side*(.08*breath+.27*charge);
      }else if(n.startsWith('crest')){
        const side=Number(n.slice(5));
        p.rotation.z=.085*Math.sin(t*2.2+side*1.42);
        p.rotation.y=.12*Math.sin(t*1.8+side*2.1);
        p.rotation.x=.33*lean-.05*breath;
      }else if(n==='head'){p.rotation.x=.061*breath+.323*charge-.245*attack;p.rotation.y=.122*Math.sin(t*2);}
      else if(n==='tail'){p.rotation.y=.41*Math.sin(t*4.7);p.rotation.x=.11*breath+.25*lean;}
      else if(n==='neck'){p.rotation.z=.155*breath;p.rotation.x=.48*lean;}
      else if(n==='throat')p.scale.setScalar(1+.087*breath+.21*charge-.11*attack);
      else if(n==='wing1'||n==='wing-1'){
        const side=n==='wing1'?1:-1;
        const folded=['reed_heron','moon_owl'].includes(model.id);
        const flap=Math.sin(t*(model.id==='dawn_feng'?4.3:9));
        p.rotation.z=side*((folded?.06:.42)*flap+.32*charge-.28*attack);
        p.rotation.y=side*(.12*breath+.22*charge);
      }
      else if(n==='petal')p.scale.set(1+.065*breath+.25*lean,1-.26*lean,1+.065*breath+.25*lean);
      else if(n==='seal')p.rotation.z=.28*breath;
    }
    model.material.uniforms.uHitFlash.value=m.hitFlash||0;
  }
  root.InkMob3D={create,animate};
})(window);

