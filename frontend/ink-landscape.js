// 一剑问道 · 山色。按区域合批的山石、草木与水岸，所有坐标均来自大世界。
(function(root){
  'use strict';
  const T=root.THREE;
  if(!T)return;
  const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const vertex=`
    attribute vec3 dye;
    attribute float bend;
    uniform float time;
    varying vec3 wash,world;
    void main(){
      vec3 p=position;
      float gust=sin(p.x*.61+p.z*.33+time*1.41)+.41*sin(p.x*1.4+time*2.08);
      p.x+=bend*gust;p.z+=bend*.32*sin(time*1.43+p.z*.5);
      world=p;wash=dye;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  const fragment=`
    varying vec3 wash,world;
    uniform vec3 hero,mood,fogColor;
    uniform bool protectActor;
    float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float grain(vec2 p){
      vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
      return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
    }
    void main(){
      vec3 ray=normalize(cameraPosition-hero);
      vec3 delta=world-hero;
      float along=dot(ray,delta);
      float sight=length(delta-ray*along);
      float occlAlpha=(protectActor && along>.45) ? mix(.26, 1., smoothstep(.55, 2.85, sight)) : 1.;
      vec2 uv=world.xz+world.y*vec2(.42,-1.13);
      float soak=grain(uv*2.1);
      float grainLine=grain(vec2(uv.x*12.,uv.y*3.4)+soak*2.);
      float dry=grain(vec2(uv.x*32.,uv.y*7.3)+soak*5.);
      vec3 col=wash*(.91+.17*soak+.14*(grainLine-.5));
      col=mix(col,vec3(.99,.956,.86),smoothstep(.68,.97,dry)*(.08+.13*soak));
      col=mix(col,vec3(.15,.23,.23),smoothstep(.68,.92,grainLine)*.19);
      float haze=smoothstep(10.,42.,length(delta.xz));
      vec3 hazeCol=mix(vec3(.89,.90,.83),fogColor,.52);
      col=mix(col,hazeCol,haze*.63);
      col=mix(col,vec3(.8,.79,.75),mood.y*.45);
      gl_FragColor=vec4(col*(1.-.28*mood.z),occlAlpha);
    }`;
  const shadowFrag=`
    varying vec2 local;
    varying float weight;
    void main(){
      float v=dot(local,local)+.058*sin(local.x*12.+local.y*6.)*sin(local.y*8.);
      gl_FragColor=vec4(.104,.178,.17,(1.-smoothstep(.02,1.,v))*weight);
    }`;
  function waterMaterial(clock,body){
    return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{time:clock},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float time;
        float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        void main(){${body}}`});
  }
  function cascade(clock){
    return waterMaterial(clock,`
      float y=v.y+time*.84,x=v.x+.038*sin(9.*v.y+time)+.031*n(vec2(v.x*4.,y*6.));
      float veil=n(vec2(x*11.,y*3.)), silk=n(vec2(x*61.,y*6.));
      float a=1.-smoothstep(.19,.49,abs(x-.5)+.16*(veil-.5));
      a*=smoothstep(0.,.1,v.y)*(1.-smoothstep(.88,1.,v.y));
      gl_FragColor=vec4(mix(vec3(.47,.72,.73),vec3(.99,1.,.94),veil*.92+silk*.37),a*(.36+silk*.5+veil*.27));`);
  }
  function spray(clock){
    return waterMaterial(clock,`
      vec2 p=v-.5;float r=length(p);float f=n(v*8.+vec2(-.31*time,.21*time));
      float edge=1.-smoothstep(.12,.48,r+.15*(f-.5));
      float rings=sin(72.*r-4.*time+3.*f);
      gl_FragColor=vec4(.93,.98,.94,edge*(.26+.47*f+.18*rings));`);
  }
  // Single drifting banks of mist sit below the crowns. Their centres dissolve near the player.
  function veilMaterial(clock,hero){
    const m=waterMaterial(clock,`
      vec2 p=v*2.-1.;
      float a=n(vec2(p.x*2.7-time*.062,p.y*1.94+time*.031));
      float b=n(p*vec2(6.6,3.4)+a*1.18-vec2(time*.097,0.));
      float center=p.y+.29*sin(p.x*3.1+time*.185)+.42*(a-.5);
      float line=1.-smoothstep(.04,.74,abs(center)+.31*(b-.5));
      float fade=1.-smoothstep(.38,.99,abs(p.x));
      float air=smoothstep(3.6,8.9,length(location.xz-hero.xz));
      gl_FragColor=vec4(.964,.969,.912,line*fade*(.11+.32*a+.12*b)*air);`);
    m.uniforms.hero={value:hero};
    m.vertexShader=`varying vec2 v;varying vec3 location;
      void main(){v=uv;location=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(location,1.);}`;
    m.fragmentShader='varying vec3 location;uniform vec3 hero;'+m.fragmentShader;
    return m;
  }
  function create({scene,landmarks,roads,terrain,hero,mood,clock,pois,groundSize,segments,sceneryOnly,fogColor}){
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,
      uniforms:{time:clock,hero:{value:hero},mood:{value:mood},fogColor:{value:fogColor||new T.Color(0xe3e6d4)},protectActor:{value:!sceneryOnly}}});
    const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide,
      vertexShader:`attribute float alpha;varying float weight;varying vec2 local;
        void main(){local=uv;weight=alpha;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:shadowFrag});
    // Sample the two actual triangles of the displaced ground, including slopes.
    const unit=groundSize/segments;
    function floor(x,z){
      const x0=Math.floor(x/unit)*unit,z0=Math.floor(z/unit)*unit;
      const u=(x-x0)/unit,v=(z-z0)/unit;
      const h1=terrain(x0+unit,z0),h2=terrain(x0,z0+unit);
      return u+v<=1?terrain(x0,z0)*(1-u-v)+h1*u+h2*v:
        terrain(x0+unit,z0+unit)*(u+v-1)+h1*(1-v)+h2*(1-u);
    }
    let seed=317;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    const r=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)];
    let xyz=[],rgb=[],wind=[],shadow=[],st=[],alpha=[];
    const green=[0x285449,0x417361,0x77946d,0x9da779],rock=[0x405556,0x697d73,0x95a094,0xb8b9a2];
    const bark=0x493c32, bone=0xeee6c9,black=0x233531;
    const pink=[0x984e45,0xbf786c,0xe0a49a,0xf7dfcd];
    const ochre=[0x88392b,0xae5235,0xcf7340,0xe6a156];
    const frost=[0x435965,0x708d98,0xc0d1d0,0xf5f3e8];
    const pine=[0x1e3a38,0x2c5149,0x466e5d,0x789178];
    function pt(p,c,k,b){
      xyz.push(...p);rgb.push((c>>16)*k/255,((c>>8)&255)*k/255,(c&255)*k/255);wind.push(b);
    }
    function tri(a,b,c,color,f=1,g=f,h=f,w=0){
      pt(a,color,f,0);pt(b,color,g,w*.48);pt(c,color,h,w);
    }
    function flush(name){
      if(xyz.length){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        geo.setAttribute('dye',new T.Float32BufferAttribute(rgb,3));
        geo.setAttribute('bend',new T.Float32BufferAttribute(wind,1));
        const mesh=new T.Mesh(geo,mat);mesh.name='山色/'+name;scene.add(mesh);
      }
      if(shadow.length){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(shadow,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
        geo.setAttribute('alpha',new T.Float32BufferAttribute(alpha,1));
        const mesh=new T.Mesh(geo,shade);mesh.name='墨脚/'+name;mesh.renderOrder=1;scene.add(mesh);
      }
      xyz=[];rgb=[];wind=[];shadow=[];st=[];alpha=[];
    }
    function pool(x,z,rx,rz,a=.26){
      function v(u,t){
        const X=x+rx*u+.32*t,Z=z+rz*t;
        shadow.push(X,floor(X,Z)+.038,Z);st.push(u,t);alpha.push(a);
      }
      for(let i=0;i<10;i++){v(0,0);v(cos(i*TAU/10),sin(i*TAU/10));v(cos((i+1)*TAU/10),sin((i+1)*TAU/10));}
    }
    function twig(a,b,u,v,color=bark,n=5){
      const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const side=new T.Vector3(0,0,1);if(Math.abs(axis.z)>.92)side.set(1,0,0);
      side.cross(axis).normalize();
      const up=new T.Vector3().crossVectors(axis,side);
      let p,q;
      for(let i=0;i<=n;i++){
        const t=TAU*i/n,dx=cos(t)*side.x+sin(t)*up.x,dy=cos(t)*side.y+sin(t)*up.y,dz=cos(t)*side.z+sin(t)*up.z;
        const l=[a[0]+dx*u,a[1]+dy*u,a[2]+dz*u],k=[b[0]+dx*v,b[1]+dy*v,b[2]+dz*v];
        const lum=.86+.27*dy-.18*dx+.14*dz;
        if(i){tri(p,l,k,color,lum*.81,lum*.81,lum);tri(p,k,q,color,lum*.81,lum,lum);}
        p=l;q=k;
      }
    }
    // Tapered, bent brush shape with a lit ridge and a darker underside.
    function leaf(x,y,z,angle,len,rise,width,c,bend=.042){
      const dx=cos(angle),dz=sin(angle),k=len*.46;
      const a=[x,y,z],b=[x+dx*len,y+rise,z+dz*len];
      const mx=x+k*dx,mz=z+k*dz,my=y+rise*.64+Math.abs(len)*.12;
      const l=[mx-dz*width,my,mz+dx*width],h=[mx+dz*width,my-.03,mz-dx*width];
      tri(a,l,b,c,.65,.99,1.17,bend);tri(a,h,b,c,.78,.87,1.1,bend);
    }
    function grass(x,z,sz,pal=green,flowers=false,y=floor(x,z)){
      const a=r(0,TAU);
      for(let i=0;i<8;i++){
        const h=sz*r(.39,1.05),t=a+i*2.4;
        leaf(x,y-.025,z,t,h*r(.24,1.02),h*r(.41,1.21),h*.083,pick(pal),h*.09);
      }
      if(flowers){
        const c=pick([0xffebbb,0xd29c56,0xf2c3a7]),h=sz*1.12;
        twig([x,y,z],[x+.1,y+h,z],.019,.01,pal[0],3);
        for(let j=0;j<5;j++)leaf(x+.1,y+h,z,j*1.257,.132,.054,.068,c);
      }
    }
    function crag(x,z,w,h,pal=rock){
      const y=floor(x,z)-.14,angle=r(0,TAU),n=7,lean=r(-.26,.26)*w;
      const rings=[[],[],[]];
      for(let j=0;j<n;j++){
        const a=angle+j*TAU/n,d=w*r(.82,1.26),dx=cos(a)*d,dz=sin(a)*d*.73;
        rings[0].push([x+dx,y-.23,z+dz]);
        rings[1].push([x+dx*.83+lean*.6,y+h*r(.42,.75),z+dz*.88]);
        rings[2].push([x+dx*.53+lean,y+h*r(.83,1.07),z+dz*.52]);
      }
      for(let j=0;j<n;j++){
        const k=(j+1)%n,f=.78+sin(angle+j*TAU/n)*.16-cos(angle+j*TAU/n)*.13;
        for(let m=0;m<2;m++){
          const a=rings[m][j],b=rings[m][k],c=rings[m+1][j],d=rings[m+1][k];
          tri(a,b,c,pal[m+1],f*.67,f*.76,f*1.1);tri(b,c,d,pal[m+1],f*.75,f*1.1,f*.94);
          if(h>1.25){
            for(let l=0;l<3;l++){
              const t=r(.03,.93),p=a.map((v,i)=>v+(b[i]-v)*t),q=c.map((v,i)=>v+(d[i]-v)*t);
              const edge=[q[0]+(q[0]-x)*.02,q[1],q[2]+(q[2]-z)*.02];
              tri(edge,[edge[0]+w*.047,edge[1]-.13,edge[2]+w*.036],p,l===1?pal[3]:pal[0],.93,.88,.68);
            }
          }
        }
        tri(rings[2][j],rings[2][k],[x+lean,y+h*1.08,z],pal[3],f,.9,1);
      }
      if(w>.55)pool(x+.26*w,z-.2*w,w*1.76,w*1.28,.34);
    }
    function bank(x,z,sz,pal=rock,plants=green){
      crag(x,z,sz,sz*r(.67,1.38),pal);
      for(let i=0;i<7;i++){
        const t=r(0,TAU),d=sz*r(.8,1.61),X=x+d*cos(t),Z=z+d*sin(t)*.8;
        if(i<3)crag(X,Z,sz*r(.2,.55),sz*r(.25,.7)+.16,pal);
        else grass(X,Z,r(.46,.96),plants,rand()<.17);
      }
    }
    function crown(x,y,z,s,pal,bloom){
      // Overlapping brush dabs form a broken contour and leave holes between boughs.
      for(let i=0;i<26;i++){
        const a=i*2.4,d=Math.sqrt(rand()),u=x+cos(a)*s*d,v=z+sin(a)*s*d*.77;
        const k=y+s*(.35-d*.44+r(-.14,.12)),w=s*r(.17,.418);
        const c=pal[Math.min(3,Math.floor((1-d)*2+rand()*2.07))];
        const mid=[u,k+w*.24,v];
        let prev;
        for(let j=0;j<=7;j++){
          const t=TAU*j/7,p=[u+w*cos(t)*r(.89,1.18),k+w*r(-.18,.15),v+w*sin(t)*.85];
          if(j)tri(mid,prev,p,c,1.04,.95,r(.86,1.01),.032);
          prev=p;
        }
        for(let j=0;j<4;j++)leaf(u,k+w*.17,v,a+j*1.97,w*r(.98,1.39),r(-.07,.1),w*.113,pick(pal),.057);
        if(bloom&&i%2===0){
          for(let j=0;j<4;j++)leaf(u,k+w*.49,v,j*1.57,.109,.042,.064,j%2?bone:pal[3],.048);
        }
      }
    }
    function tree(x,z,s,pal=pine,type='pine',lean=1){
      const y=floor(x,z),blossom=type==='plum',bare=type==='bare';
      const p=(u,v,w)=>[x+u*s*lean,y+v*s,z+w*s];
      const spine=[p(0,-.16,0),p(-.24,1.08,.03),p(.27,2.04,-.19),p(.43,3.11,-.08),p(1.25,3.85,-.29),p(1.58,4.42,.05)];
      pool(x+.54*s,z-.46*s,2.97*s,1.84*s,.31);
      pool(x,z,.89*s,.79*s,.45);
      for(let i=0;i<5;i++){
        twig(spine[i],spine[i+1],s*(.31-i*.054),s*(.27-i*.054),i%2?0x413d33:0x544636,7);
        const a=i*2.43;
        twig(spine[1],p(cos(a)*.83,-.025,sin(a)*.58),.126*s,.037*s);
      }
      for(let i=0;i<7;i++){
        const base=spine[1+Math.floor(i*.6)],a=i*2.38+.61,d=s*(i===0?2.91:r(1.48,2.67));
        const bend=[base[0]+cos(a)*d*.48,base[1]+s*r(.38,.83),base[2]+sin(a)*d*.48];
        const end=[base[0]+cos(a)*d,bend[1]+s*r(.19,.64),base[2]+sin(a)*d*.87];
        twig(base,bend,.135*s,.082*s);twig(bend,end,.092*s,.036*s);
        if(!bare)pool(end[0]+s,end[2]-.65*s,1.84*s,1.18*s,.146);
        for(let j=0;j<3;j++){
          const ang=a+(j-1)*1.36,l=s*r(.44,1.19);
          const tip=[end[0]+l*cos(ang),end[1]+r(.23,.9)*s,end[2]+l*sin(ang)];
          twig(end,tip,.051*s,.012*s,black,4);
          if(bare){
            twig(tip,[tip[0]+.31*s,tip[1]+.54*s,tip[2]-.27*s],.023*s,.001,black,3);
            continue;
          }
          if(!j)crown(...tip,s*r(.84,1.46),pal,blossom);
          else if(j===1)crown(...end,s*.82,pal,blossom);
          if(type==='willow')for(let n=0;n<5;n++){
            const X=tip[0]+r(-.29,.29),Z=tip[2]+r(-.3,.3),len=r(1.14,2.89)*s;
            for(let k=0;k<7;k++)leaf(X+.09*k,tip[1]-len*k/7,Z,1.5*k,.19,-len*.25,.071,pick(pal),.09);
          }
        }
      }
      if(!bare)crown(...spine[5],s*1.45,pal,blossom);
      for(let i=0;i<31;i++){
        const X=x+r(-2.8,3.2)*s,Z=z+r(-1.8,2.1)*s;
        leaf(X,floor(X,Z)+.054,Z,r(0,TAU),r(.1,.32),.004,.062,pick(pal),0);
      }
    }
    function bamboo(x,z,h,n){
      pool(x+.43,z-.55,2.38,1.44,.34);
      for(let i=0;i<n;i++){
        const X=x+r(-1.07,1.07),Z=z+r(-.72,.72),y=floor(X,Z)-.09;
        const lean=r(-1.36,1.31),height=h*r(.64,1.22),w=r(.055,.117);
        const point=t=>[X+lean*t*t,y+height*t,Z+.28*t];
        const col=pick([0x274742,0x405d4c,0x5c7853]);
        for(let j=0;j<6;j++){
          const a=point(j/6),b=point((j+1)/6);
          twig(a,b,w*(1-.08*j),w*(.9-.08*j),col,4);
          twig(b,point((j+1)/6+.009),w*1.06,w*.94,0x92a47a,4);
          if(j<2)continue;
          const angle=2.43*(j+i),end=[b[0]+cos(angle)*1.34,b[1]+.63,b[2]+sin(angle)*1.21];
          twig(b,end,.033,.008,black,3);
          for(let k=0;k<11;k++){
            const t=r(.14,1.15);
            leaf(b[0]+(end[0]-b[0])*t,b[1]+.63*t,b[2]+(end[2]-b[2])*t,angle+r(-1.33,1.33),
              r(.43,1.14),r(-.75,.43),r(.042,.119),pick(green),.117);
          }
        }
      }
    }
    function reed(x,z,n,s){
      for(let i=0;i<n;i++){
        const X=x+r(-.83,.83),Z=z+r(-.49,.49),y=floor(X,Z),h=r(.53,1.62)*s;
        grass(X,Z,h*.67,[0x466b59,0x648763,0x899969,0x9a9f69]);
        const end=[X+h*.18,y+h,Z];
        twig([X,y,Z],end,.018,.009,0x816f45,3);
        leaf(...end,.05,.334,.209,.083,rand()<.38?0xb99054:bone,.119);
      }
      pool(x,z,1.42,.641,.23);
    }
    function lily(x,z,s,flower){
      const y=floor(x,z)+.145;
      const c=pick([0x265c4c,0x44816a,0x5e9276]);
      for(let i=0;i<14;i++){
        const a=i*.41,b=a+.414;
        tri([x,y,z],[x+cos(a)*s,y+.064,z+sin(a)*s],[x+cos(b)*s,y+.078,z+sin(b)*s],c,.88,1.21,.97,.021);
      }
      if(flower){
        twig([x,y,z],[x,y+.47*s,z],.027,.019,jadeColor,4);
        for(let j=0;j<15;j++){
          const tip=j<8?.68:.39;
          leaf(x,y+.43*s,z,j*2.4,s*tip,s*(1-tip+.08),s*.18,j<8?0xd57477:0xf1b9ad,.044);
        }
        for(let j=0;j<5;j++)leaf(x,y+.79*s,z,j*1.26,s*.23,.08,s*.11,0xffdb8b);
      }
    }
    const jadeColor=0x438571;
    function lantern(x,z){
      const y=floor(x,z);
      twig([x,y,z],[x,y+2.84,z],.075,.059,0x62372a);
      twig([x-.12,y+2.76,z],[x+.76,y+2.76,z],.064,.047);
      const point=t=>[x+.48,y+t,z];
      twig(point(2.78),point(2.44),.018,.018);
      twig(point(2.46),point(2.33),.19,.292,0xa23922,9);
      twig(point(2.33),point(1.96),.292,.27,0xd84c2b,9);
      twig(point(1.96),point(1.84),.27,.158,0xed9950,9);
      twig(point(1.84),point(1.49),.047,.033,0xa12f1c);
      pool(x,z,.74,.54);
    }
    function roadDistance(x,z,rd){
      const [ax,az]=rd.from,[bx,bz]=rd.to,dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      const t=((x-ax)*dx+(z-az)*dz)/(len*len);
      if(t<-.035||t>1.035)return 999;
      return Math.abs(((z-az)*dx-(x-ax)*dz)/len-sin(t*rd.freq+rd.phase)*rd.amp*sin(t*Math.PI));
    }
    const open=(x,z,pad)=>roads.every(rd=>roadDistance(x,z,rd)>rd.halfW+pad)&&
      pois.every(p=>Math.hypot(p.x-x,p.z-z)>pad+1.55);
    const reef={id:'east_reef',x:146,z:134};
    const areas=[...landmarks,reef];
    const veil=veilMaterial(clock,hero);
    const veilGeometry=new T.PlaneGeometry(1,1);
    function cloud(x,z,w,h,angle,lift){
      const mesh=new T.Mesh(veilGeometry,veil);
      mesh.name='山岚';mesh.position.set(x,floor(x,z)+lift,z);
      mesh.rotation.set(-1.03,0,angle);mesh.scale.set(w,h,1);mesh.renderOrder=4;
      scene.add(mesh);
    }
    const autumn=[0x735032,0x9b733e,0xc29750,0xe4be74];
    const ash=[0x443539,0x74514b,0xad6b50,0xda9968];
    const violet=[0x39384a,0x5c5d71,0x84829a,0xb7b2bf];
    const tide=[0x253d47,0x3a5962,0x61878a,0x9bb4ac];
    for(const {id,x,z} of areas){
      const cliff=id==='crimson'?ash:id==='frost'?frost:id==='pillars'?violet:['stream','east_reef'].includes(id)?tide:rock;
      const leaves=id==='crimson'?ochre:id==='frost'?frost:id==='tomb'?autumn:green;
      const wood=(a,b,s,pal=pine,type='pine',side=1)=>tree(x+a,z+b,s,pal,type,side);
      const outcrop=(a,b,s)=>bank(x+a,z+b,s,cliff,leaves);
      if(id==='sanctum'){
        // 3x expanded imperial town: inner plaza lanterns/trees + outer commercial avenue gardens, keeping all 12 buildings & 4 axial gates (±33) open.
        for(const side of [-1,1]){
          for(const dz of [-1,1]){
            pool(11.5*side,10.5*dz,5.9,4.94,.32);
            pool(24*side,12*dz,5.6,4.8,.30);
            pool(13*side,24*dz,5.4,4.6,.30);
            pool(6.2*side,6.2*dz,1.36,.96,.24);
            lantern(8.6*side,10.5*dz+3.6);
            lantern(19.2*side,12*dz+3.6);
            lantern(13*side,19.4*dz);
            lantern(29.2*side,5.2*dz);
            outcrop(29.8*side,21.5*dz,1.18);
            outcrop(21.5*side,29.6*dz,1.08);
          }
          wood(side*29.8,-6.2,1.22,side===1?pine:pink,side===1?'pine':'plum',-side);
          wood(side*29.4,6.4,1.08,side===1?pink:pine,side===1?'plum':'pine',-side);
          wood(side*6.2,-29.2,.96,side===1?pink:green,side===1?'plum':'willow',side);
          wood(side*6.4,29.4,.96,side===1?green:pink,side===1?'willow':'plum',side);
          wood(side*19.2,-19.8,.88,side===1?pink:pine,side===1?'plum':'pine',-side);
          wood(side*19.2,19.8,.88,side===1?green:pink,side===1?'willow':'plum',-side);
          for(let j=0;j<24;j++){
            const X=side*r(28.5,31.8),Z=(j%2?1:-1)*r(5.2,27.5);
            grass(X,Z,r(.42,.88),green,j%4===0);
          }
        }
      }else{
        const wet=['brook','lotus','stream','east_reef'].includes(id);
        cloud(x-7,z-7,wet?24:18,wet?5.1:3.6,.185,1.57);
        cloud(x+11,z+5,16,3.42,-.26,1.06);
        if(wet || id==='frost')cloud(x+6,z-10,21,4.61,-.16,2.9);
        // A broken landscape frame, not a closed arena. Road ends and interactive points stay clear.
        for(let j=0;j<15;j++){
          const a=j*2.4+r(-.29,.29),d=r(13.5,22.7),X=x+cos(a)*d,Z=z+sin(a)*d*.79;
          if(!open(X,Z,2.24))continue;
          const scale=r(.82,1.76);
          bank(X,Z,scale,cliff,leaves);
          if(j%3===0 && id!=='bamboo' && id!=='east_reef')
            tree(X+1.1,Z-.48,r(.66,1.13),id==='frost'?frost:id==='crimson'?ochre:pine,id==='tomb'?'bare':'pine',cos(a)>0?-1:1);
        }
        for(let i=0;i<46;i++){
          const a=i*2.4,d=r(8.7,23),X=x+cos(a)*d,Z=z+sin(a)*d;
          if(!open(X,Z,.14))continue;
          for(let k=0;k<4;k++)grass(X+r(-.98,.98),Z+r(-.52,.52),r(.26,.91),leaves,k===0&&i%3===0);
        }
      }
      if(id==='bamboo'){
        for(const [a,b,h,n] of [[-12,-5,7,7],[-7,-8,8,6],[5,-8,8.7,8],[12,-3,8,7],[13,5,6,5],[-11,8,6,6],[8,12,5.6,4],[-17,2,7,7]]){
          bamboo(x+a,z+b,h,n);outcrop(a+.94,b+.27,1.22);
        }
        for(let i=0;i<71;i++){
          const X=x+r(-9,10),Z=z+r(-5,11);
          leaf(X,floor(X,Z)+.045,Z,r(-.91,.14),r(.23,.68),.002,.056,pick(green),0);
        }
      }else if(id==='brook'||id==='stream'||id==='lotus'||id==='east_reef'){
        const sea=id==='east_reef',pond=id==='stream',lotus=id==='lotus',radius=pond?8.62:sea?9.6:lotus?9.4:6.44;
        const X=x+(sea?4:0),Z=z+(sea?4:0);
        for(let j=0;j<29;j++){
          const a=j*2.4,d=radius*r(.87,1.18),u=X+d*cos(a),v=Z+d*sin(a);
          if(!open(u,v,.62)||Math.abs(sin(a))>.88&&pond)continue;
          if(j%2===0)crag(u,v,r(.35,1.37),r(.41,1.07),cliff);
          if(j%3===0)reed(u,v,6,sea?.74:1.13);
          if(!sea&&j%3===1)lily(X+d*cos(a)*.77,Z+d*sin(a)*.77,r(.31,.91),j%2===0);
        }
        if(lotus){
          for(let i=0;i<42;i++){
            const a=i*2.4,d=r(5.3,11.4);
            lily(x+cos(a)*d,z+sin(a)*d,r(.47,1.39),i%3===0);
          }
          wood(-10.3,-5,1.35,pink,'plum');wood(11,4.3,1.3,green,'willow',-1);
        }else if(sea){
          for(let i=0;i<17;i++)crag(x+r(9,19),z+r(-5,10),r(.62,2.54),r(.9,4.4),tide);
          wood(-13,-2.2,1.24);wood(-9,8,1.1,pine,'pine',-1);
        }else{
          wood(-9.8,-1.53,1.31,pond?pine:green,pond?'pine':'willow');
          wood(9.6,3.17,1.11,green,'willow',-1);
          wood(6.4,-8.78,.96,pond?pine:pink,pond?'pine':'plum');
          if(pond){
            for(let i=0;i<11;i++)crag(x+(i%2?1:-1)*r(4.25,10.21),z+r(-12,-7),r(1,2.77),r(2.3,6.65),tide);
            cloud(x-1.5,z-6.7,10.6,4.14,.04,1.18);
            for(const [u,v] of [[-4.65,2.5],[5.0,-5.6]]){
              const Y=terrain(x+u,z+v)+3.53;
              crown(x+u,Y,z+v,1.43,green,false);
              for(let j=0;j<23;j++){
                const a=j*2.4,dx=cos(a),dz=sin(a),L=r(.88,2.95);
                twig([x+u,Y-.19,z+v],[x+u+dx,Y+.06,z+v+dz],.064,.022,bark,4);
                for(let n=0;n<8;n++)leaf(x+u+dx+n*.046,Y-L*n/8,z+v+dz,a,.22,-L*.24,.072,pick(green),.103);
              }
            }
          }
        }
      }else if(id==='grove'){
        wood(-10,-1,1.16,pink,'plum');wood(11,1.6,1.17,green,'willow',-1);
        for(const [dz,radius,height] of [[2.2,7.4,.42],[4.6,5.8,.86],[6.8,4.1,1.28]]){
          for(let i=0;i<39;i++){
            const a=r(-1.15,1.15),d=radius*r(.66,.92),X=x+sin(a)*d,Z=z+dz+cos(a)*d;
            grass(X,Z,r(.32,.64),green,i%3===0,terrain(x,z+dz)+height*.88+.065);
          }
        }
        for(let i=0;i<8;i++)reed(x+(i%2?1:-1)*r(7,11),z+r(5,9),5,.67);
      }else if(id==='foothill'){
        wood(-7,-3,1.52);wood(10,-5,1.2,autumn);wood(8,7,1.16,pine,'pine',-1);
        for(let i=0;i<9;i++)outcrop((i%2?1:-1)*r(6,11),r(-7,8),r(.65,1.44));
      }else if(id==='tomb'){
        wood(-10,-2.5,1.63,autumn,'bare');wood(10,3,1.29,ochre,'plum',-1);
        wood(-7,8.04,1.22,autumn,'bare',-1);
        for(let i=0;i<18;i++){
          const u=x+r(-10.23,10.8),v=z+r(-9.4,-6.44);
          crag(u,v,r(.46,1.43),r(.89,3.3),rock);
        }
      }else if(id==='pillars'){
        wood(-11,-4,1.33);wood(10.9,3,1.2,pink,'plum');
        for(let i=0;i<13;i++){
          const X=x+(i%2?1:-1)*r(8.9,12.86),Z=z+r(-7.94,4.08);
          crag(X,Z,r(.55,1.72),r(.72,4.57),violet);
        }
      }else if(id==='crimson'||id==='frost'){
        const snow=id==='frost';
        for(let i=0;i<25;i++){
          const a=TAU*i/25,d=r(11.4,16.79),u=x+cos(a)*d,v=z+sin(a)*d*.89;
          if(!open(u,v,2)||sin(a)>.44)continue;
          crag(u,v,r(1.27,3.24),r(2.1,6.9),cliff);
        }
        wood(-9.74,.52,1.22,snow?frost:ochre,snow?'pine':'bare');
        wood(10.82,6.52,1.21,snow?pink:ochre,'plum',-1);
      }
      flush(id);
    }
    // Staggered roadside clearings and foliage, with a break at every junction.
    for(const rd of roads){
      const [x,z]=rd.from,dx=rd.to[0]-x,dz=rd.to[1]-z,len=Math.hypot(dx,dz);
      for(let k=3;k<len-3;k+=r(2.2,4.8)){
        const t=k/len,wave=sin(t*rd.freq+rd.phase)*rd.amp*sin(t*Math.PI),side=rand()<.5?-1:1;
        const offset=wave+side*(rd.halfW+r(1.22,3.52)),X=x+t*dx-dz*offset/len,Z=z+t*dz+dx*offset/len;
        if(!open(X,Z,1)||areas.some(p=>Math.hypot(X-p.x,Z-p.z)<15))continue;
        const cold=rd.biome==='frost'&&t>.42,red=rd.biome==='crimson'&&t>.36;
        bank(X,Z,r(.48,1.13),cold?frost:red?ash:rock,cold?frost:red?ochre:green);
        if(rand()<.24)tree(X,Z,r(.67,1.16),cold?frost:red?ochre:pine,'pine',side);
        if(Math.floor(k/32)!==Math.floor((k-3.5)/32))flush(rd.biome+'-path');
      }
      flush(rd.biome+'-path');
    }
  }
  root.InkLandscape={create,cascade,spray};
})(window);

