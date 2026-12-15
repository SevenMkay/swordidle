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
    attribute vec3 pigment,brush;
    varying vec3 vBrush;
    uniform vec2 uSwim;
    uniform vec3 uDyeDark,uDyeMiddle,uDyeLight;
    uniform float uDye;
    uniform vec3 uPlayer;
    varying vec3 vPlayer;
    varying vec3 vBase,vNormalInk,vPoint,vView;
    void main(){
      vec3 pos=position;
      vec3 norm=normal;
      if(uSwim.x!=0.){
        float tail=smoothstep(.35,2.53,-position.z);
        float pitch=tail*(uSwim.x+uSwim.y*tail);
        mat2 bend=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch));
        pos.yz=vec2(1.07,-.35)+bend*(pos.yz-vec2(1.07,-.35));
        norm.yz=bend*norm.yz;
      }
      vec4 mv=modelViewMatrix*vec4(pos,1.);
      vPlayer=(viewMatrix*vec4(uPlayer,1.)).xyz;
      vPoint=position;
      vBase=pigment;
      // 在材质实例上分染暗、中、亮三档。保留金瞳、嫩叶、金饰和最高光。
      if(uDye>0.){
        float l=dot(pigment,vec3(.28,.59,.13));
        float gold=smoothstep(.19,.36,pigment.r-pigment.b)*smoothstep(.72,.92,pigment.r);
        float leaf=smoothstep(.04,.15,pigment.g-pigment.r)*smoothstep(.04,.16,pigment.g-pigment.b);
        float mask=smoothstep(.07,.21,l)*(1.-smoothstep(.91,1.,l))*(1.-max(gold,leaf));
        vec3 tone=mix(uDyeDark,uDyeMiddle,min(1.,l*2.));
        tone=mix(tone,uDyeLight,max(0.,l*2.-1.));
        vBase=mix(pigment,tone,mask*uDye);
      }
      vBrush=brush;
      vNormalInk=normalMatrix*norm;
      vView=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }`;
  const fragmentShader=`
    precision highp float;
    varying vec3 vBase,vNormalInk,vPoint,vView;
    varying vec3 vBrush;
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
      // Monsters always solidly occlude the player (no dithered see-through cutout hole).
      vec3 N=normalize(vNormalInk), V=normalize(vView);
      if(!gl_FrontFacing) N=-N;
      // 近处见笔丝，缩到战斗尺寸后只保留大块积墨，避免碎斑闪烁。
      float footprint=length(fwidth(vPoint));
      float pools=noise3(vPoint*5.7)-.5;
      float fine=1.-smoothstep(.007,.052,footprint);
      float fibre=(noise3(vPoint*vec3(29.,66.,8.)+pools*2.)-.5)*fine;
      float dry=(noise3(vPoint*vec3(113.,46.,19.)+pools*5.)-.5)*fine;
      vec3 L=normalize(vec3(-.42,.76,.49));
      float d=dot(N,L)+.14*pools+.068*fibre;
      float light=.36+.36*smoothstep(-.71,.45,d)+.32*smoothstep(.09,.92,d);
      vec3 carbon=vec3(.052,.064,.085);
      float edge=clamp(abs(dot(N,V)),0.,1.);
      vec3 col=vBase*light+vec3(.021,.042,.068)*(1.-light);
      col*=1.+.17*pools+.11*fibre+.062*dry;
      // 鳞纹沿环向错行，绒毛与羽丝沿生长方向收笔。远景淡出，眼睛与金饰留白。
      vec2 uv=vBrush.xy;
      float aa=max(fwidth(uv.x),fwidth(uv.y));
      float coat=abs(vBrush.z)*fine*(1.-smoothstep(.16,.44,aa));
      if(vBrush.z<0.){
        uv.y+=.09*pools;
        float row=floor(uv.y),dx=fract(uv.x+row*.5)-.5;
        float arch=fract(uv.y)+1.54*dx*dx;
        float scale=1.-smoothstep(.023,.078+aa*.5,abs(arch-.824));
        float glint=1.-smoothstep(.012,.095+aa*.5,abs(arch-.705));
        col+=coat*(glint*vec3(.104,.091,.054)-scale*col*.33);
      }else if(coat>0.){
        float flow=uv.x*6.283+.92*sin(uv.y*2.+uv.x*.66)+1.65*pools;
        float strand=.64*sin(flow)+.36*sin(flow*2.+fibre*3.);
        col+=coat*(.087*strand*col+.044*max(0.,strand)*vec3(.91,.84,.73));
      }
      float rim=pow(1.-edge,2.)*smoothstep(-.4,.84,N.y);
      float sheen=pow(max(0.,dot(N,normalize(V+L))),18.);
      col+=vec3(1.,.91,.69)*(.115+.06*fibre)*sheen+vec3(.32,.48,.52)*rim;
      col=mix(col,carbon,.14*smoothstep(.32,.55,dry-fibre*.4));
      col=mix(carbon,col,smoothstep(.018,.19,edge+.034*fibre));
      col=mix(col,vec3(1.,.84,.65),clamp(uHitFlash*.5,0.,.55)*smoothstep(.08,.44,edge));
      gl_FragColor=vec4(col,1.);
    }`;
  function build(id,elite){
    const parts=[];
    const scales=/^(leaf_viper|serpent_demon|black_tortoise|twin_chi|nine_marsh|ink_jiao|storm_long|brocade_koi|ember_newt|jade_qilin|seal_turtle|bell_pangolin)$/.test(id);
    const fur=/fox|tiger|cat|tails|stag|ram|wolf|hare|ape|boar|badger|yak|marten|hound|raven|crow|peafowl|owl|kite|feng|heron|mayura|kui|taotie/.test(id);
    const strength=scales?-1:fur?1:.18;
    let current;
    function bone(name,x=0,y=0,z=0) {
      current={name,pivot:new T.Vector3(x,y,z),points:[],normals:[],pigments:[],brush:[],indices:[]};
      parts.push(current);
    }
    function add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
      const pos=g.attributes.position,norm=g.attributes.normal;
      const rot=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
      const p=new T.Vector3(),n=new T.Vector3(),base=current.pivot;
      // 按关节合批时保留索引，精修曲面共享相邻三角形的顶点。
      const start=current.points.length/3;
      const tint=g.attributes.color,uv=g.attributes.uv;
      const weight=g.userData.weight||0;
      for(let j=0;j<(g.index?.count??pos.count);j++)current.indices.push(start+(g.index?g.index.getX(j):j));
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyQuaternion(rot);
        n.fromBufferAttribute(norm,i).applyQuaternion(rot);
        current.points.push(p.x+x-base.x,p.y+y-base.y,p.z+z-base.z);
        current.normals.push(n.x,n.y,n.z);
        if(weight)current.brush.push(uv.getX(i),uv.getY(i),weight*(uv.itemSize===3?uv.getZ(i):1));
        else current.brush.push(0,0,0);
        if(tint)current.pigments.push(tint.getX(i),tint.getY(i),tint.getZ(i));
        else current.pigments.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255);
      }
      g.dispose();
    }
    function oval(c,x,y,z,u,v,w,rx=0,ry=0,rz=0) {
      const r=Math.max(u,v,w), sides=r>.34?28:r>.165?20:r>.06?14:10;
      const g=new T.SphereGeometry(1,sides,Math.round(sides*.70)).scale(u,v,w);
      if(Math.min(u,v,w)>.105&&r>.17){
        g.userData.weight=strength*(scales&&r<.39?.18:.83);
        const uv=g.attributes.uv,cols=Math.round(Math.max(u,w)*(scales?46:96));
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*cols,uv.getY(i)*v*18);
      }
      add(g,c,x,y,z,rx,ry,rz);
    }
    function crag(c,x,y,z,u,v,w,r=0) {
      add(new T.DodecahedronGeometry(1,0).scale(u,v,w),c,x,y,z,.08,r,r*.36);
    }
    // Variable-width brush volumes along a curved centreline, with transported rings.
    function stroke(c,points,radii,flat=1,segments=0,tipColor){
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const radiusMax=Math.max(...radii);
      const n=Math.max(segments||5,points.length>2?points.length*(radiusMax>.19?9:radiusMax>.1?5:3):2);
      const k=radiusMax>.17?18:radiusMax>.07?12:8;
      const basis=curve.computeFrenetFrames(n,false),pos=[],indices=[],uv=[];
      const colors=[];
      // 毛尖和尾根共用一条中心线，以实际弧长决定渐变起点。
      const colorAt=typeof tipColor==='function'?tipColor:null;
      const lengths=tipColor!=null&&!colorAt?curve.getLengths((points.length-1)*16):null;
      const tipStart=lengths?lengths[(points.length-3)*16]/lengths.at(-1):1;
      const paint=radiusMax>.104&&c!==pale&&c!==gold&&(!scales||radiusMax>.15);
      const stride=paint?k+1:k;
      const cols=Math.round(radiusMax*(scales?48:112)),rows=paint?curve.getLength()*9:0;
      const p=new T.Vector3(),v=new T.Vector3();
      for(let i=0;i<=n;i++){
        const t=i/n, f=t*(radii.length-1),b=Math.floor(f);
        const u=f-b,lo=radii[b],hi=radii[b+1]??lo;
        const m0=(hi-(radii[b-1]??(2*lo-hi)))*.5;
        const m1=((radii[b+2]??(2*hi-lo))-lo)*.5;
        const radius=Math.max(.001,lo+(hi-lo)*u*u*(3-2*u)+u*(1-u)*((1-u)*m0-u*m1));
        curve.getPointAt(t,p);
        for(let j=0;j<stride;j++){
          const theta=2*Math.PI*j/k;
          v.copy(p).addScaledVector(basis.normals[i],Math.cos(theta)*radius)
            .addScaledVector(basis.binormals[i],Math.sin(theta)*radius*flat);
          pos.push(v.x,v.y,v.z);
          if(colorAt)colors.push(...colorAt(t,theta));
          else if(lengths){
            const q=T.MathUtils.clamp((t-tipStart+.115+.048*Math.sin(5*theta))/.216,0,1);
            const blend=q*q*(3-2*q);
            for(const shift of [16,8,0])colors.push((((c>>shift)&255)*(1-blend)+((tipColor>>shift)&255)*blend)/255);
          }
          if(paint)uv.push(j/k*cols,t*rows,Math.min(1,Math.max(0,(radius-.048)*8)));
          if(i&&j<k){
            const a=(i-1)*stride+j,b=(i-1)*stride+(j+1)%stride;
            indices.push(a,b,a+stride,b,b+stride,a+stride);
          }
        }
      }
      for(let i=1;i<k-1;i++)indices.push(0,i+1,i,n*stride,n*stride+i,n*stride+i+1);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();
      if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      if(paint){
        g.userData.weight=strength;
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,3));
        const normals=g.attributes.normal;
        for(let i=0;i<=n;i++){
          const a=i*stride,b=a+k;
          p.fromBufferAttribute(normals,a).add(v.fromBufferAttribute(normals,b)).normalize();
          normals.setXYZ(a,p.x,p.y,p.z);normals.setXYZ(b,p.x,p.y,p.z);
        }
      }
      add(g,c);
    }
    const points=(c,p,q,r=.065,end=.001)=>stroke(c,[p,q],[r,end],1,2);
    const both=fn=>{fn(-1);fn(1)};
    function eye(x,y,z,side,size=.05){
      const yaw=side*.40, tilt=side*.19, dx=side*size;
      oval(0x161720,x,y,z,size*1.37,size*.805,size*.87,0,yaw,tilt);
      oval(0xd48027,x+dx*.233,y,z+size*.41,size*.943,size*.635,size*.611,0,yaw,tilt);
      oval(0xffd679,x+dx*.264,y-size*.102,z+size*.60,size*.72,size*.482,size*.47,0,yaw,tilt);
      oval(0x100e1a,x+dx*.34,y,z+size*.895,size*.315,size*.59,size*.246,0,yaw,tilt);
      oval(0xfffbea,x+dx*.138,y+size*.194,z+size*1.122,size*.152,size*.145,size*.127);
      stroke(ink,[[x-dx*1.06,y-size*.056,z+size*.59],[x,y+size*.63,z+size*.71],
        [x+dx*1.46,y+size*.64,z-size*.12]],[.076*size,.17*size,.001],.83,7);
    }
    bone('core');
    if(root.InkExpansion?.contoured?.has(id)){
      root.InkExpansion.sculpt(id,{T,bone,add,oval,stroke,both,eye});
    }else if(root.InkWilds?.small[id]||root.InkWilds?.bosses[id]){
      root.InkWilds.sculpt(id,{bone,oval,crag,stroke,eye,add,T});
      if(root.InkWilds.bosses[id]){
        bone('awakening',0,1.2,-.61);
        add(new T.TorusGeometry(1.15,.026,6,48),gold,0,1.2,-.61);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          points(i%3?gold:red,[1.15*Math.sin(a),1.2+1.15*Math.cos(a),-.61],
            [1.37*Math.sin(a),1.2+1.37*Math.cos(a),-.61],.065);
        }
      }
    }else if(root.InkExpansion?.names[id]){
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
        if(fox){
          for(let j=-1;j<2;j++)stroke(ink,[[s*.097,.875,1.173],[s*.24,.855+j*.018,1.201],[s*.438,.81+j*.061,1.105]],[.008,.005,.001]);
          stroke(red,[[0,1.16,1.084],[s*.087,1.202,1.047],[s*.145,1.259,.931]],[.006,.026,.001]);
        }else{
          oval(0x120f15,s*.086,.881,1.331,.044,.069,.019,0,s*.21,s*.34);
          for(let j=0;j<4;j++)stroke(j%2?slate:ink,[[s*.19,1.26-j*.073,.82],[s*.399,1.159-j*.072,.716],[s*.53,1.256-j*.14,.498]],[.076,.092,.002]);
        }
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
        eye(.4*s,1.15,.63,s,.119);
        stroke(lucky?gold:0x305347,[[.248*s,1.163,.601],[s*.417,1.295,.59],[s*.602,1.226,.413],[s*.57,1.125,.19]],[.022,.05,.045,.003]);
        stroke(lucky?0x89402b:0x23463f,[[s*.472,1.045,.694],[s*.667,.946,.511],[s*.711,.821,.227],[s*.7,.669,-.407]],[.002,.038,.059,.005]);
        for(let i=0;i<4;i++)oval(lucky?gold:pale,s*(.577+.038*i),.941-.044*i,.627-.117*i,.033,.024,.036);
        for(let i=0;i<6;i++)oval(lucky?gold:moss,s*(.18+.16*(i%3)),1.13-.054*(i%3)-.15*Math.floor(i/3),-.1-.41*Math.floor(i/3),.09,.06,.09);
      });
      if(lucky) {
        add(new T.TorusGeometry(.36,.085,8,30),gold,0,1.37,-.35,-.24);
        both(s=>{points(gold,[s*.15,1.21,-.34],[s*.15,1.55,-.34],.04,.04);points(gold,[-.16,1.38+s*.16,-.34],[.16,1.38+s*.16,-.34],.04,.04)});
      }
      bone('throat',0,.79,.51);
      oval(lucky?gold:pale,0,.54,.54,.55,.413,.412);
      stroke(ink,[[-.59,.78,.53],[0,.88,.94],[.59,.78,.53]],[.007,.027,.007]);
      if(lucky){
        add(new T.CylinderGeometry(.163,.163,.038,32),0xa06729,0,.812,1,.34);
        add(new T.TorusGeometry(.15,.018,6,32),gold,0,.833,1,1.91);
      }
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
      oval(0x294a40,0,1.09,0,.304,.354,.185);
      both(s=>{
        for(let i=0;i<4;i++){
          const x=s*(.04+.076*i);
          stroke(i%2?0x376053:0x243937,[[x*.5,.96,.09],[x,.72,.218-.014*i],[x*1.69,.41+.075*(i%3),.113-.094*i]],[.055,.101,.004],.58);
        }
        stroke(ink,[[s*.347,1.296,0],[s*.187,1.257,.155],[0,1.157,.217]],[.099,.073,.041]);
        stroke(red,[[s*.279,1.309,.097],[s*.147,1.247,.202],[0,1.191,.249]],[.026,.033,.014]);
      });
      stroke(red,[[.191,1.264,0],[.376,1.314,-.222],[.711,1.239,-.431],[.886,1.327,-.636]],[.07,.089,.064,.001],.47);
      add(new T.TorusGeometry(.087,.021,8,24),gold,0,1.057,.236);
      for(let i=0;i<3;i++)stroke(0xb59453,[[-.34+i*.05,1.27-i*.14,0],[0,1.12-i*.12,.19],[.34-i*.05,1.29-i*.14,0]],[.029,.045,.025]);
      add(new T.CylinderGeometry(.172,.266,.251,24),0x192d2a,0,.784,0);
      add(new T.TorusGeometry(.237,.031,8,32).scale(1,.81,1),0x745339,0,.864,0,Math.PI/2);
      oval(gold,0,.854,.227,.067,.052,.029);
      for(let i=-2;i<=2;i++){
        const x=i*.095;
        stroke(i%2?0x1a3933:0x305247,[[x*.81,.827,.191],[x,.675,.262],[x*1.221,.45+Math.abs(i)*.043,.235-i*i*.041]],[.049,.067,.009],.65);
      }
      both(s=>{
        bone('leg'+s+':1',s*.18,.75,0);
        cane([s*.17,.78,0],[s*.29,.43,.12],.087);cane([s*.29,.43,.12],[s*.295,.083,-.05],.066);
        oval(ink,s*.29,.075,.052,.105,.07,.189);
        bone('arm'+s,s*.39,1.32,0);
        const y=s===1?.26:.57;
        cane([s*.38,1.31,0],[s*.623,.878,.096],.092);
        oval(0x423927,s*.623,.878,.096,.096,.101,.094);
        oval(gold,s*.702,.878,.096,.029,.041,.039);
        cane([s*.623,.878,.096],[s*.63,y,.38],.078);
        for(let i=-1;i<=1;i++)points(moss,[s*.63,y,.38],[s*.64+i*.117,y-.193,.49],.041);
      });
      bone('head',0,1.38,0);
      oval(ink,0,1.493,.046,.232,.221,.206);
      both(s=>{
        oval(gold,s*.084,1.475,.237,.052,.016,.022,0,s*.3,s*.24);
        stroke(0x876133,[[s*.493,1.596,0],[s*.503,1.419,.02],[s*.483,1.224,.079]],[.013,.011,.005]);
        oval(gold,s*.483,1.229,.079,.042,.05,.043);
        stroke(red,[[s*.483,1.223,.079],[s*.48,1.137,.079],[s*.528,1.017,.049]],[.026,.044,.003]);
      });
      // 斗笠的竹篾、箍圈与笠檐共用倾角，前檐略向上挑。
      const tilt=new T.Euler(-.116,0,-.073);
      add(new T.ConeGeometry(.658,.35,48),0xb68d4b,0,1.815,0,tilt.x,0,tilt.z);
      for(let i=1;i<=8;i++){
        const r=.082*i,p=new T.Vector3(0,.175-.04375*i,0).applyEuler(tilt);
        add(new T.TorusGeometry(r,i===8?.021:.007,6,48),i===8?ink:0x946232,p.x,p.y+1.815,p.z,Math.PI/2+tilt.x,tilt.z,0);
      }
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16,p=new T.Vector3(Math.sin(a)*.657,-.17,Math.cos(a)*.657).applyEuler(tilt);
        points(i%3?0x805329:0xe8c785,[.013,1.99,-.02],[p.x,p.y+1.815,p.z],.005,.012);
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
        eye(-.223+s*.167,1.68,.696,s,.064);
        stroke(ink,[[-.223,1.554,.848],[-.223+s*.176,1.531,.746],[-.223+s*.224,1.568,.541]],[.008,.013,.001]);
        for(let i=0;i<3;i++)stroke(i===1?gold:jade,[[-.223+s*.147,1.627,.396],[-.223+s*.308,1.689-i*.064,.273],[-.223+s*(.414-i*.038),1.842-i*.157,.054]],[.036,.06,.001],.59);
        points(gold,[-.223+s*.142,1.69,.456],[-.223+s*.24,1.955,.234],.061);
        points(pale,[-.223+s*.124,1.52,.701],[-.223+s*.142,1.372,.744],.041);
      });
      stroke(red,[[-.22,1.51,.82],[-.24,1.435,1.02],[-.18,1.365,1.14]],[.014,.011,.002]);
    }else if(id==='spider_demon'){
      oval(0x383644,0,.794,-.364,.656,.67,.729);
      both(s=>{
        for(let i=0;i<3;i++){
          const z=-.772+.284*i,k=Math.sqrt(1-((z+.364)/.729)**2);
          const pts=Array.from({length:9},(_,j)=>[s*.661*k*Math.sin(j*.21),.794+.679*k*Math.cos(j*.21),z]);
          stroke(i===1?red:slate,pts,[.011,.044,.003]);
          oval(gold,s*.51*k, .794+.449*k,z,.035,.032,.04);
        }
      });
      oval(ink,0,.541,.38,.434,.344,.469);
      stroke(red,[[.021,1.166,-.689],[-.099,1.396,-.421],[.128,1.363,-.363],[-.071,1.228,.009]],[.024,.075,.06,.006]);
      both(s=>{
        eye(s*.116,.644,.793,s,.067);eye(s*.261,.637,.699,s,.046);
        stroke(pale,[[s*.176,.504,.78],[s*.208,.36,.969],[s*.119,.267,1.043]],[.072,.058,.002]);
      });
      both(s=>{
        for(let i=0;i<4;i++){
          const z=(i-1.5)*.498, x=.96-.08*Math.abs(i-1.5);
          bone('leg'+s+':'+(i%2?1:-1),s*.28,.59,z*.32);
          const k=[s*x,1.027-.089*i,z];
          points(slate,[s*.24,.61,z*.35],k,.088,.068);
          stroke(ink,[k,[s*1.047,.577-.068*i,z*1.269],[s*1.17,.036,z*1.45]],[.091,.067,.002]);
          points(rust,[s*.639,.86-.058*i,z*.764],k,.049,.073);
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
      both(s=>{
        stroke(guard?gold:slate,[[0,1.614,.418],[s*.178,1.707,.381],[s*.384,1.762,.093]],[.033,.072,.005]);
        stroke(shell,[[s*.12,1.537,.397],[s*.213,1.459,.353],[s*.26,1.301,.31]],[.059,.083,.002]);
        for(let i=0;i<3;i++)points(accent,[s*(.1+i*.089),1.176-i*.065,.461-i*.028],[s*(.31+i*.075),1.282-i*.072,.371-i*.052],.019,.007);
      });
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
        for(let j=-1;j<=1;j++)crag(guard?slate:shell,s*.856+j*.145,.591,.559,.103,.179,.12,.18*s);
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
      for(let i=0;i<17;i++){
        const a=i*Math.PI*2/17,x=Math.sin(a),z=Math.cos(a),h=1.903+.112*Math.sin(i*4);
        stroke(gold,[[0,1.39,0],[x*.123,1.652,z*.123],[x*.249,h,z*.249]],[.025,.016,.011]);
        oval(pale,x*.249,h,z*.249,.037,.066,.037);
      }
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a),wide=i%2;
        bone('petal',0,1.276,0);
        stroke(wide?0xf99c83:0xad465a,[[x*.27,1.27,z*.27],[x*.601,1.365,z*.601],[x*(wide?.943:.671),wide?1.593:2.018,z*(wide?.943:.671)]],[.003,.021,.001]);
        stroke(wide?0xbd5260:0xf0b89b,[[0,1.28,0],[x*.51,1.44,z*.51],[x*(wide?.943:.671),wide?1.593:2.018,z*(wide?.943:.671)]],[.066,.244,.001],.55);
      }
    }else if(id==='split'||id==='mini'){
      const mini=id==='mini';
      oval(ink,0,1.14,0,.168,.424,.177);
      oval(slate,0,1.387,.08,.21,.209,.212);
      both(s=>{
        eye(s*.089,1.423,.254,s,.049);
        stroke(ink,[[s*.072,1.51,.111],[s*.203,1.75,.092],[s*.314,1.712,.065]],[.031,.022,.002]);
      });
      both(s=>{
        // 子影保留一侧残翅，补齐折断处，避免像缺了一整块模型。
        if(mini&&s<0){
          bone('wing'+s,s*.078,1.208,0);
          for(let i=0;i<3;i++)stroke(slate,[[-.077,1.24,0],[-.242,1.302-i*.124,0],[-.417+i*.046,1.435-i*.272,-.091]],[.044,.096,.004],.48);
          return;
        }
        bone('wing'+s,s*.078,1.208,0);
        for(let i=0;i<5;i++){
          const h=1.84-i*.321,z=-.124*i;
          stroke(i%2?0x2a2d47:0x474562,[[s*.055,1.23,0],[s*.532,1.427-i*.192,z],[s*(1.247-i*.088),h,z-.14]],[.084,.203,.002],.49);
        }
        stroke(pale,[[s*.115,1.194,.08],[s*.624,1.448,.027],[s*.519,1.344,.051],[s*1.075,1.607,-.076]],[.009,.053,.027,.005]);
        oval(gold,s*.565,1.173,-.036,.151,.122,.051);
        oval(red,s*.565,1.173,-.011,.129,.105,.052);
        oval(ink,s*.565,1.173,.023,.049,.076,.029);
        for(let i=0;i<5;i++)stroke(i%2?slate:0x938398,[[s*.142,1.204,.061],[s*.523,1.424-i*.189,.083-.124*i],[s*(1.247-i*.088),1.84-i*.321,-.14-.124*i]],[.004,.016,.001]);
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
      both(s=>{
        for(let i=0;i<3;i++)stroke(i===1?cloth:edge,[[s*.336,1.493-i*.089,.085],[s*.241,1.336-i*.082,.273],[s*.081,1.201-i*.088,.342],[-s*.213,1.012-i*.09,.317]],[.026,.045,.023,.001]);
      });
      add(new T.TorusGeometry(.092,.018,6,24),edge,0,1.141,.389);
      crag(ice?frost:red,0,1.142,.393,.061,.081,.035);
      bone('head',0,1.437,0);
      oval(ice?blue:ink,0,1.656,-.028,.315,.394,.309);
      crag(pale,0,1.619,.204,.207,.265,.162,.01);
      both(s=>{
        stroke(boss?red:blue,[[s*.151,1.623,.308],[s*.093,1.556,.355],[s*.062,1.447,.325]],[.009,.017,.001]);
        stroke(edge,[[0,1.742,.361],[s*.138,1.802,.284],[s*.289,1.896,.096]],[.017,.04,.001]);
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
      if(!ice)bone('sash',0,1,0);
      if(!ice)stroke(red,[[.394,1.012,-.063],[.012,1.001,.442],[-.47,.954,.052],[-.961,1.106,-.294],[-1.179,.929,-.6]],[.071,.092,.07,.082,.001],.48);
    }
    if(elite&&id!=='boss'&&!root.InkExpansion?.bosses[id]){
      bone('seal',0,1,0);
      stroke(red,[[.28,1.04,.291],[.397,.844,.537],[.42,.49,.588]],[.053,.102,.024],.45);
      points(gold,[.385,.909,.599],[.419,.664,.624],.021,.009);
    }
    return parts.filter(p=>p.points.length).map(p=>{
      const geo=new T.BufferGeometry();
      geo.setIndex(p.indices);
      for(const [name,data] of [['position',p.points],['normal',p.normals],['pigment',p.pigments],['brush',p.brush]])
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
  const palettes={
    original:{name:'原色',strength:0},
    jade:{name:'苍玉',strength:.94,colors:[0x08182c,0x206f64,0xd1fad7]},
    ember:{name:'丹砂',strength:.94,colors:[0x260f26,0xad4125,0xffde96]},
    dusk:{name:'暮紫',strength:.94,colors:[0x140f29,0x644383,0xf2cdea]}
  };
  function setPalette(model,key='original'){
    const spec=Object.hasOwn(palettes,key)?palettes[key]:palettes.original;
    const u=model.material.uniforms;
    u.uDye.value=spec.strength;
    spec.colors?.forEach((c,i)=>u[['uDyeDark','uDyeMiddle','uDyeLight'][i]].value.set(
      (c>>16)/255,((c>>8)&255)/255,(c&255)/255));
    model.palette=spec===palettes.original?'original':key;
    return model;
  }
  function create(id,elite=false,palette='original'){
    const safeId=(typeof id==='string'&&id)?id:'wraith';
    const isElite=Boolean(elite);
    const key=safeId+'-'+isElite;
    if(!templates.has(key))templates.set(key,build(safeId,isElite));
    const group=new T.Group();
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,extensions:{derivatives:true},uniforms:{
      uDye:{value:0},uDyeDark:{value:new T.Vector3()},uDyeMiddle:{value:new T.Vector3()},uDyeLight:{value:new T.Vector3()},
      uHitFlash:{value:0},uPlayer:{value:new T.Vector3()},uOcclusion:{value:0},uSwim:{value:new T.Vector2()}
    }});
    for(const part of templates.get(key)){
      const mesh=new T.Mesh(part.geo,material);
      mesh.name=part.name;mesh.position.copy(part.pivot);
      if(part.name==='awakening')mesh.visible=false;
      group.add(mesh);
    }
    // 下颌以头骨为父级，俯首和转头时保持咬合位置。
    const jaw=safeId==='west_tiger'?group.getObjectByName('jaw'):null;
    if(jaw)group.getObjectByName('head').attach(jaw);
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
      const halo=group.getObjectByName('awakening');
      if(halo)group.remove(halo);
      const dims=dimensions(group),k=spec.scale*oldSpan/dims.span;
      if(halo)group.add(halo);
      group.scale.setScalar(k);
      floor=-dims.bottom*k;
      group.position.y=floor;
      top=(dims.top-dims.bottom)*k;
    }
    return setPalette({group,material,jaw,id:safeId,top,floor,ratio:spec?.scale||1},palette);
  }
  function animate(model,m,time,frozen,mobile=false){
    if(frozen)return;
    const g=model.group, t=time+(m.phase||0)*.31;
    // sw203: 自然沉稳的山海异兽节奏（告别 2x 倍速抽搐，按真实移速与状态平滑耦合步频与呼吸）
    const breath=Math.sin(t*2.15);
    const dx=m.x-(model.lastX ?? m.x), dz=m.z-(model.lastZ ?? m.z);
    const frameDist=Math.hypot(dx,dz);
    model.lastX=m.x;model.lastZ=m.z;
    const rawMove=Number.isFinite(m.moveSpeedNow)
      ? Math.max(0,Math.min(1.25,m.moveSpeedNow/2.4))
      : Math.max(0,Math.min(1.2,frameDist/.045));
    const prevMove=Number.isFinite(model.smoothMove)?model.smoothMove:0;
    const moveAmp=prevMove+(rawMove-prevMove)*.18;
    model.smoothMove=moveAmp;
    const isChasing=m.aiState==='chase'||m.aiState==='engage';
    const charge=m.atkWindup>0?1-m.atkWindup/(mobile?.36:m.isBoss?.56:.38):0;
    const hit=m.atkLunge>0?m.atkLunge/(mobile?.22:m.isBoss?.32:.24):0;
    const recoil=(mobile?m.recoilFrames/14:m.recoilTimer/.24)||0;
    const strideFreq=isChasing?6.4:4.6;
    const step=moveAmp>.06&&!charge&&!hit?Math.sin(t*strideFreq)*Math.min(1,moveAmp):0;
    const attack=hit*hit, lean=attack-charge*.73-recoil*.4;
    g.position.z=.17*lean;
    g.rotation.x=-.115*recoil;
    if(model.jaw)model.jaw.rotation.x=.025+.020*breath+.148*charge+.736*attack;
    if(model.id==='sun_coil'){
      g.position.y=.052*breath+.103*charge;
      g.rotation.z=.085*Math.sin(t*1.35)+.157*lean;
      g.rotation.y=.165*Math.sin(t*1.05);
    }else if(model.id==='shade_parasol'){
      g.position.y=.11+.078*Math.sin(1.85*t)+.143*attack;
      g.rotation.x-=.094*lean;
    }else if(model.id==='moon_ribs'){
      g.position.y=.065*Math.sin(1.75*t);
      g.rotation.x+=.065*breath+.19*lean;
    }
    const hare=model.id==='ice_hare',owl=model.id==='moon_owl';
    // 兔的前后足成对收放；起跳、落地沿用自然行走节拍。
    const hop=hare?Math.max(0,step):0;
    if(hare){
      g.position.y=model.floor+.095*hop+.052*attack;
      g.rotation.x+=.060*step-.084*charge;
    }
    if(model.id==='tide_whale'){
      model.material.uniforms.uSwim.value.set(.115*Math.sin(1.65*t)+.16*lean,.105*Math.sin(1.65*t-1.29));
      g.rotation.x+=.038*Math.sin(t*1.65-.87)+lean*.148;
    }
    for(const p of g.children){
      const n=p.name;
      if(n==='awakening'){
        p.visible=Boolean(m.maxHp>0&&m.hp<=m.maxHp*.5);
        p.rotation.z=t*.36;
        p.scale.setScalar(.92+.035*breath+.12*charge);
      }else if(n==='canopy'){
        // 俯视时露出伞下的眼睛，蓄势压檐，出手掀伞。
        p.rotation.x=-.398+.15*charge-.165*attack;
        p.rotation.y=.28*Math.sin(t*1.55)+.62*lean;
        p.rotation.z=.095*breath;
        const open=1-.29*charge+.14*attack;
        p.scale.set(open,1+.22*charge-.19*attack,open);
      }else if(n==='orbit'&&model.id==='sun_coil'){
        p.rotation.z=t*.62+lean*.84;
        p.scale.setScalar(.96+.065*breath-.23*charge+.24*attack);
      }else if(n==='orbit'){
        p.rotation.y=t*1.08+lean*.72;
        p.rotation.z=breath*.16;
      }else if(n==='lid'){
        p.rotation.x=.095*breath-.28*charge+.97*attack;
      }else if(n.startsWith('coil')){
        const side=Number(n.slice(4));
        p.rotation.z=.095*Math.sin(1.9*t+side)+side*.145*charge;
        p.rotation.x=.42*lean+.055*Math.sin(1.3*t+side);
      }else if(n.startsWith('palm')){
        const side=n[4]==='-'?-1:1, tier=Number(n.split(':')[1]);
        p.rotation.z=side*(.15*Math.sin(t*1.9+tier*1.45)+.43*charge-.24*attack);
        p.rotation.y=-side*(.32*attack+.09*breath);
        p.rotation.x=.14*step-.34*lean;
      }else if(n.startsWith('leg')){
        const side=n[3]==='-'?-1:1,fore=n.endsWith(':-1')?-1:1;
        if(hare)p.rotation.x=fore*(.17*step-.316*lean);
        else if(owl)p.rotation.x=.18*step*side-.329*lean;
        else p.rotation.x=.34*step*side*fore-.43*lean*fore;
      }else if(n.startsWith('arm')){
        const side=n.endsWith('-1')?-1:1;
        p.rotation.x=step*.24*side+.52*charge-1.14*attack;
        p.rotation.z=side*(.07*breath+.27*charge);
      }else if(n.startsWith('crest')){
        const side=Number(n.slice(5));
        p.rotation.z=.07*Math.sin(t*1.45+side*1.42)-Math.sign(side)*.17*charge;
        p.rotation.y=.095*Math.sin(t*1.2+side*2.1);
        p.rotation.x=.33*lean-.045*breath;
      }else if(n==='head'){p.rotation.x=.052*breath+.323*charge-.245*attack;p.rotation.y=.095*Math.sin(t*1.25);}
      else if(n==='tail'){
        p.rotation.y=(owl?.085:hare?.14:.32)*Math.sin(t*(isChasing?3.4:2.2));
        p.rotation.x=.09*breath+.25*lean;
      }
      else if(n==='neck'){p.rotation.z=.12*breath;p.rotation.x=.48*lean;}
      else if(n==='throat')p.scale.setScalar(1+.072*breath+.21*charge-.11*attack);
      else if(n==='wing1'||n==='wing-1'){
        const side=n==='wing1'?1:-1;
        if(owl){
          p.rotation.z=side*(.035*breath+.22*charge+.82*attack);
          p.rotation.y=-side*(.022*breath+.17*charge+.49*attack);
          continue;
        }
        const folded=model.id==='reed_heron';
        const wingFreq=model.id==='dawn_feng'?2.8:(isChasing?5.8:4.0);
        const flap=model.id==='tide_whale'||model.id==='moon_ribs'?.48*Math.sin(t*1.65+.53):Math.sin(t*wingFreq);
        p.rotation.z=side*((folded?.05:.36)*flap+.32*charge-.28*attack);
        p.rotation.y=side*(.10*breath+.22*charge);
      }
      else if(n==='petal')p.scale.set(1+.055*breath+.25*lean,1-.26*lean,1+.055*breath+.25*lean);
      else if(n==='seal')p.rotation.z=.22*breath;
    }
    model.material.uniforms.uHitFlash.value=m.hitFlash||0;
  }
  root.InkMob3D={create,animate,palettes,setPalette};
})(window);

