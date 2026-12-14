// 一剑问道 · 山色。按区域合批的山石、草木与水岸，所有坐标均来自大世界。
(function(root){
  'use strict';
  const T=root.THREE;
  if(!T)return;
  const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
  // Eight monochrome brush tips, generated once. They carry no baked perspective:
  // each spray sits on a separate branch in world space and bends in the wind.
  function brushAtlas(){
    const page=document.createElement('canvas');
    page.width=1024;page.height=512;
    const ctx=page.getContext('2d');
    let state=627;
    const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    function dab(x,y,w,h,a,tone,alpha=1){
      ctx.fillStyle='rgba('+[tone,tone,tone,alpha].join(',')+')';
      ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,TAU);ctx.fill();
    }
    for(let tile=0;tile<8;tile++){
      ctx.save();ctx.translate((tile%4)*256+128,Math.floor(tile/4)*256+128);
      ctx.beginPath();ctx.rect(-122,-122,244,244);ctx.clip();
      if(tile<6){
        // Pine needles, plum petals and broadleaf clusters. Keep holes between fans.
        const needles=tile<2,petals=tile===2||tile===3;
        for(let i=0;i<27;i++){
          const a=i*2.4+tile,d=92*Math.sqrt(rnd()),x=cos(a)*d,y=sin(a)*d*(needles?.54:.78);
          const s=1.16-rnd()*.47;
          dab(x,y,23*s,14*s,a,146,.29);
          for(let j=0;j<(needles?32:19);j++){
            const t=a+rnd()*3.8-1.9,l=rnd()*27*s;
            const X=x+l*cos(t),Y=y+l*sin(t),lum=Math.floor(120+rnd()*103+l*.85);
            dab(X,Y,needles?15*s:9*s,needles?1.65:petals?6:3.8,t,lum,.94);
            if(petals&&j%4===0){
              for(let k=0;k<5;k++)dab(X+4*cos(k*1.257),Y+4*sin(k*1.257),4,3,k*1.257,249);
              dab(X,Y,2,2,0,113);
            }
          }
        }
      }else{
        // Curving, fine-tipped grasses and flowering stems.
        for(let j=0;j<135;j++){
          const x=(rnd()-.5)*154,y=108-rnd()*47,dx=x*.38+54*(rnd()-.5);
          const h=(64+rnd()*131)*(1-Math.abs(x)*.004);
          const v=Math.floor(118+rnd()*136);
          ctx.fillStyle='rgb('+[v,v,v].join(',')+')';
          ctx.beginPath();ctx.moveTo(x,y);
          ctx.quadraticCurveTo(x+dx*.19,y-h*.76,x+dx,y-h);
          ctx.quadraticCurveTo(x+dx*.36+9,y-h*.79,x+4,y);ctx.fill();
          if(tile===7&&j%7===0)dab(x+dx,y-h,5,4,.4,255);
        }
      }
      ctx.restore();
    }
    const tex=new T.CanvasTexture(page);
    tex.flipY=false;
    return tex;
  }

  const vertex=`
    #ifdef BRUSH
    attribute vec4 tint;
    varying vec2 tip;
    #else
    attribute vec3 dye;
    attribute float bend;
    #endif
    uniform float time;
    varying vec3 wash,world;
    void main(){
      #ifdef BRUSH
      vec3 dye=tint.rgb;
      float bend=tint.a;
      tip=uv;
      #endif
      vec3 p=position;
      if(bend>.001){
        float gust=sin(p.x*.61+p.z*.33+time*1.41)+.41*sin(p.x*1.4+time*2.08);
        p.x+=bend*gust;p.z+=bend*.32*sin(time*1.43+p.z*.5);
      }
      world=p;wash=dye;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  const fragment=`
    varying vec3 wash,world;
    #ifdef BRUSH
    uniform sampler2D atlas;
    varying vec2 tip;
    #endif
    uniform vec3 hero,mood,fogColor;
    uniform bool protectActor;
    uniform float uSnow,uRain;
    float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float grain(vec2 p){
      vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
      return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
    }
    void main(){
      #ifdef BRUSH
      vec4 ink=texture2D(atlas,tip);
      if(ink.a<.45)discard;
      #endif
      vec3 delta=world-hero;
      float occlAlpha=1.;
      if(protectActor && dot(delta.xz,delta.xz)<64.){
        vec3 ray=normalize(cameraPosition-hero);
        float along=dot(ray,delta);
        if(along>.45){
          float sight=length(delta-ray*along);
          occlAlpha=mix(.26,1.,smoothstep(.55,2.85,sight));
        }
      }
      #ifdef BRUSH
      vec3 col=wash*(.34+ink.r*.85);
      occlAlpha*=smoothstep(.18,.49,ink.a);
      #else
      vec2 uv=world.xz+world.y*vec2(.42,-1.13);
      float soak=grain(uv*2.1);
      float grainLine=grain(vec2(uv.x*12.,uv.y*3.4)+soak*2.);
      float dry=grain(vec2(uv.x*32.,uv.y*7.3)+soak*5.);
      vec3 col=wash*(.91+.17*soak+.14*(grainLine-.5));
      col=mix(col,vec3(.99,.956,.86),smoothstep(.68,.97,dry)*(.08+.13*soak));
      col=mix(col,vec3(.15,.23,.23),smoothstep(.68,.92,grainLine)*.19);
      #endif
      if(uSnow+uRain>.001){
        float textureWash=grain(world.xz*2.8+world.y);
        float frost=smoothstep(.25,.91,textureWash+.24*col.g);
        #ifdef BRUSH
        frost*=smoothstep(.28,.85,ink.r);
        #else
        frost*=.69;
        #endif
        col=mix(col,vec3(.94,.97,1.),uSnow*frost);
        col*=1.-.24*uRain;
      }
      float haze=smoothstep(10.,42.,length(delta.xz));
      vec3 hazeCol=mix(vec3(.89,.90,.83),fogColor,.52);
      col=mix(col,hazeCol,haze*.63);
      col=mix(col,vec3(.8,.79,.75),mood.y*.45);
      gl_FragColor=vec4(col*(1.-.28*mood.z),occlAlpha);
    }`;
  const shadowFrag=`
    varying vec2 local;
    varying float weight;varying vec3 colorWash;
    void main(){
      float edge=sin(local.x*12.+local.y*6.)*sin(local.y*8.);
      float v=dot(local,local)*(1.+.24*edge+.11*sin(local.y*37.+local.x*7.)+.07*cos(local.x*42.));
      v+=.055*edge;
      float bleed=(1.-smoothstep(.025,1.,v))+.069*(1.-smoothstep(.0,.088,abs(v-.56)));
      gl_FragColor=vec4(colorWash,bleed*weight);
    }`;
  function waterMaterial(clock,body){
    return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{time:clock,uRain:root.InkWeather?.rain||{value:0}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float time,uRain;
        float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        float rings(vec2 xy){
          vec2 cell=floor(xy);
          float t=fract(time*1.46+h(cell+3.));
          vec2 p=fract(xy)-.5+.26*(vec2(h(cell),h(cell-1.))-.5);
          float r=length(p);
          return (1.-smoothstep(.008,.044,abs(r-.36*t)))*(1.-t)*step(h(cell+1.),uRain);
        }
        void main(){${body}}`});
  }
  function cove(clock){
    return waterMaterial(clock,`
      vec2 p=(v-.5)*2.;
      float bank=n(p*6.)*.08+n(p*21.)*.045;
      float d=length(p)+bank;
      float rip=n(p*vec2(13.,106.)+vec2(time*.33,sin(p.x*21.)+.25*time));
      float broken=n(p*vec2(32.,246.)+vec2(-time*.57,rip*3.));
      float body=n(p*9.+rip*.3);
      vec3 col=mix(vec3(.145,.327,.36),vec3(.412,.667,.626),body*.64+smoothstep(.57,1.,d)*.57);
      float glint=smoothstep(.66,.92,rip*.7+broken*.3);
      col=mix(col,vec3(.95,.951,.844),.79*glint+smoothstep(.85,1.03,d)*.56);
      // Broken ink reflections of the Y-shaped boardwalk and the two verandas.
      vec2 q=vec2(abs(p.x)*27.45,15.5-p.y*17.55);
      q+=vec2(.26*broken,.46*rip)-.19;
      if(uRain>0.){
        vec2 impact=p*vec2(27.45,17.55);
        col+=uRain*.46*(rings(impact*1.08)+.64*rings(impact*.76));
      }
      float dock=length(vec2(q.x,max(q.y-17.47,0.)));
      float arm=length(q-vec2(1.52,11.33)-vec2(10.63,-3.53)*clamp(dot(q-vec2(1.52,11.33),vec2(10.63,-3.53))/125.45,0.,1.));
      float cabin=length((q-vec2(14.3,5.67))*vec2(.8,1.));
      float shadow=min(dock-1.57,min(arm-.89,cabin-2.94));
      col*=1.-(.53+.16*broken)*(1.-smoothstep(-.14,1.26,shadow));
      col+=vec3(.38,.23,.07)*smoothstep(.61,.92,broken)*(1.-smoothstep(.06,.86,abs(shadow)));
      gl_FragColor=vec4(col,(.95-.28*smoothstep(.72,1.,d))*(1.-smoothstep(.94,1.035,d)));`);
  }
  function gardenWater(clock){
    return waterMaterial(clock,`
      vec2 q=v*vec2(11.68,3.86);
      float wave=n(q*vec2(1.33,9.7)+vec2(time*.38,.64*sin(2.*q.x-time*.68)));
      float ink=n(q*vec2(.58,1.09)+.18*wave);
      vec3 c=mix(vec3(.14,.345,.34),vec3(.54,.74,.63),.21*wave+.87*ink);
      float bridge=abs(q.x-6.7+.21*wave);
      float edge=min(min(q.x,11.68-q.x),min(q.y,3.86-q.y));
      c*=.68+.32*smoothstep(.0,.46,edge);
      c*=.52+.48*smoothstep(.91,1.95,bridge);
      c+=vec3(.24,.22,.18)*smoothstep(.77,.94,wave);
      if(uRain>0.)c+=uRain*.68*(rings(q*1.24)+.55*rings(q*2.07+2.6));
      gl_FragColor=vec4(c,.96);`);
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
  function create({
    scene,town,village,river,terraces,worldRadius,landmarks,roads,bambooRoots,
    terrain,hero,mood,clock,pois,groundSize,segments,groundPositions,sceneryOnly,fogColor
  }){
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,
      uniforms:{uSnow:root.InkWeather?.snow||{value:0},uRain:root.InkWeather?.rain||{value:0},time:clock,hero:{value:hero},mood:{value:mood},fogColor:{value:fogColor||new T.Color(0xe3e6d4)},protectActor:{value:!sceneryOnly}}});
    const foliage=new T.ShaderMaterial({
      defines:{BRUSH:1},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      transparent:true,uniforms:{...mat.uniforms,atlas:{value:brushAtlas()}}
    });
    const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide,
      vertexShader:`attribute float alpha;attribute vec3 inkColor;varying vec3 colorWash;varying float weight;varying vec2 local;
        void main(){local=uv;weight=alpha;colorWash=inkColor;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:shadowFrag});
    // Sample the two actual triangles of the displaced ground, including slopes.
    const unit=groundSize/segments;
    const heights=new Float32Array(groundPositions.count);
    for(let i=0;i<groundPositions.count;i++)heights[i]=groundPositions.getY(i);
    function floor(x,z){
      const x0=Math.floor(x/unit)*unit,z0=Math.floor(z/unit)*unit;
      const u=(x-x0)/unit,v=(z-z0)/unit;
      const k=(z0/unit+segments/2)*(segments+1)+x0/unit+segments/2;
      const h1=heights[k+1],h2=heights[k+segments+1];
      return u+v<=1?heights[k]*(1-u-v)+h1*u+h2*v:
        heights[k+segments+2]*(u+v-1)+h1*(1-v)+h2*(1-u);
    }
    let seed=317;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    const r=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)];
    let xyz=[],rgb=[],wind=[],shadow=[],st=[],alpha=[],pigment=[];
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
    let stamps=[],tones=[],coords=[],indices=[];
    // Elliptical spray, inclined independently around each bough.
    function brush(x,y,z,w,d,a,tilt,col,tile,bend=.06){
      const start=stamps.length/3,dx=cos(a),dz=sin(a),flat=cos(tilt),lift=sin(tilt);
      for(let i=0;i<4;i++){
        const u=i&1,v=i>>1,l=(u-.5)*w,k=(.5-v)*d;
        stamps.push(x+l*dx-dz*k*flat,y+k*lift,z+l*dz+dx*k*flat);
        const tone=v?.89:1.16;
        tones.push((col>>16)*tone/255,((col>>8)&255)*tone/255,(col&255)*tone/255,bend*(1-v*.9));
        coords.push((tile%4+u)/4,(Math.floor(tile/4)+v)/2);
      }
      indices.push(start,start+1,start+2,start+2,start+1,start+3);
    }
    function fronds(x,z,s,pal=green,flowers=false,y=floor(x,z)){
      const a=r(0,TAU);
      for(let j=0;j<3;j++){
        brush(x,y+s*.38,z,s*r(1.5,2.1),s*1.34,a+1.05*j,1.22,pal[j],flowers?7:6,.136*s);
      }
      if(flowers)grass(x,z,s,pal,true,y);
    }
    const worldChunks=[];
    function registerChunk(mesh,parent){
      mesh.matrixAutoUpdate=false;
      mesh.updateMatrix();
      if(parent===scene && mesh.geometry){
        mesh.geometry.computeBoundingSphere();
        const bs=mesh.geometry.boundingSphere;
        if(bs){
          const cx=bs.center.x+mesh.position.x, cz=bs.center.z+mesh.position.z;
          const sr=Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z);
          worldChunks.push({mesh,cx,cz,cr:bs.radius*sr});
        }
      }
    }
    function flush(name,parent=scene){
      if(indices.length){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(stamps,3));
        geo.setAttribute('tint',new T.Float32BufferAttribute(tones,4));
        geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
        geo.setIndex(indices);
        const mesh=new T.Mesh(geo,foliage);mesh.name='点叶/'+name;parent.add(mesh);registerChunk(mesh,parent);
        stamps=[];tones=[];coords=[];indices=[];
      }
      if(xyz.length){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        geo.setAttribute('dye',new T.Float32BufferAttribute(rgb,3));
        geo.setAttribute('bend',new T.Float32BufferAttribute(wind,1));
        const mesh=new T.Mesh(geo,mat);mesh.name='山色/'+name;parent.add(mesh);registerChunk(mesh,parent);
      }
      if(shadow.length){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(shadow,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
        geo.setAttribute('alpha',new T.Float32BufferAttribute(alpha,1));
        geo.setAttribute('inkColor',new T.Float32BufferAttribute(pigment,3));
        const mesh=new T.Mesh(geo,shade);mesh.name='墨脚/'+name;mesh.renderOrder=1;parent.add(mesh);registerChunk(mesh,parent);
      }
      xyz=[];rgb=[];wind=[];shadow=[];st=[];alpha=[];pigment=[];
    }
    function pool(x,z,rx,rz,a=.26,ink=0x1a2e2c){
      function v(u,t){
        const X=x+rx*u+.32*t,Z=z+rz*t;
        shadow.push(X,floor(X,Z)+.038,Z);st.push(u,t);alpha.push(a);
        pigment.push((ink>>16)/255,((ink>>8)&255)/255,(ink&255)/255);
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
      const rings=[[],[],[]],cap=r(.29,.72),shear=r(-.46,.46);
      const ledge=r(.68,1.13),slope=r(-.17,.17);
      for(let j=0;j<n;j++){
        const a=angle+j*TAU/n,d=w*r(.81,1.23),dz=sin(a)*d*.73,dx=cos(a)*d+shear*dz;
        rings[0].push([x+dx,y-.23,z+dz]);
        rings[1].push([x+dx*ledge+lean*.6,y+h*r(.42,.75),z+dz*.88]);
        rings[2].push([x+dx*cap+lean,y+h*(r(.77,1.05)+slope*dx/w),z+dz*cap]);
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
        const peak=[x+lean,y+h*1.03,z],a=rings[2][j],b=rings[2][k];
        tri(a,b,peak,pal[3],f,.9,1);
        // Stipple moss and broken light along the ledge, on the actual cap plane.
        if(h>1.35){
          const p=(t,d)=>a.map((v,i)=>v+(b[i]-v)*t+(peak[i]-v)*d+(i===1?.016:0));
          tri(p(.03,.04),p(.72,.04),p(.22,.135),pal[0],.78,1.12,1.2);
          if(j%2===0){
            const c=pal===frost?0xf9fcfd:pal===ash?0xe69559:0x87935c;
            for(let m=0;m<5;m++){
              const t=r(.02,.61),d=r(.07,.22);
              tri(p(t,d),p(t+.11,d-.02),p(t,d+r(.04,.16)),c,.63,1.22,.93);
            }
          }
        }
      }
      if(w>.55)pool(x+.26*w,z-.2*w,w*1.76,w*1.28,.34);
    }
    function bank(x,z,sz,pal=rock,plants=green){
      pool(x,z,sz*2.7,sz*1.76,.26);
      crag(x,z,sz,sz*r(.67,1.38),pal);
      fronds(x-.68*sz,z+.42*sz,Math.min(1.12,sz*.73),plants);
      fronds(x+.78*sz,z-.21*sz,Math.min(.83,sz*.51),plants,true);
      for(let i=0;i<7;i++){
        const t=r(0,TAU),d=sz*r(.8,1.61),X=x+d*cos(t),Z=z+d*sin(t)*.8;
        if(i<3)crag(X,Z,sz*r(.2,.55),sz*r(.25,.7)+.16,pal);
        else grass(X,Z,r(.46,.96),plants,rand()<.17);
      }
    }
    function crown(x,y,z,s,pal,bloom,light=false){
      const tile=bloom?2:pal===green?4:0;
      const count=light?7:15;
      for(let i=0;i<count;i++){
        const a=i*2.4+r(-.45,.45),d=Math.sqrt((i+.1)/count)*r(.78,1.23);
        const u=x+cos(a)*s*d,v=z+sin(a)*s*d*.77;
        const k=y+s*(.49-d*.66+r(-.19,.17)),w=s*r(.78,1.48)*(light?1.38:1);
        const c=pal[Math.max(0,Math.min(3,Math.floor((1-d)*2.75+rand()*1.95)))];
        if(!light&&i%3===0){
          const fork=[x+(u-x)*.59,y-.046*s,z+(v-z)*.6];
          twig([x,y-.06*s,z],fork,s*.036,s*.021,black,3);
          twig(fork,[u,k,v],s*.022,.004,black,3);
        }
        brush(u,k,v,w,w*r(.66,1.04),a+.94,r(-.78,.78),c,tile+(i%2));
        if(!light&&bloom&&i%3===0){
          for(let j=0;j<5;j++)leaf(u,k+.17*s,v,j*1.257,.114*s,.052*s,.068*s,j%2?bone:pal[3],.048);
        }
      }
    }
    function tree(x,z,s,pal=pine,type='pine',lean=1){
      const y=floor(x,z),blossom=type==='plum',bare=type==='bare';
      const rotation=r(-.94,.94);
      const p=(u,v,w)=>[x+u*s*lean,y+v*s,z+w*s];
      const spine=[p(0,-.16,0),p(-.24,1.08,.03),p(.27,2.04,-.19),p(.43,3.11,-.08),p(1.25,3.85,-.29),p(1.58,4.42,.05)];
      pool(x+.54*s,z-.46*s,3.93*s,2.46*s,.34,pal[0]);
      pool(x,z,.89*s,.79*s,.45);
      for(let i=0;i<5;i++){
        twig(spine[i],spine[i+1],s*(.31-i*.054),s*(.27-i*.054),i%2?0x413d33:0x544636,7);
        const a=i*2.43;
        twig(spine[1],p(cos(a)*.83,-.025,sin(a)*.58),.126*s,.037*s);
      }
      for(let i=0;i<7;i++){
        const base=spine[1+Math.floor(i*.6)],a=i*2.38+.61+rotation,d=s*(i===0?2.91:r(1.48,2.67));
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
      pool(x+.43,z-.55,3.58,2.36,.39);
      for(let i=0;i<6;i++)fronds(x+r(-1.8,1.8),z+r(-.92,.92),r(.52,1.12));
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
          brush(...end,2.41,1.13,angle,r(-.72,.86),pick(green),i%2,.14);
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
      for(const h of [1.86,2.44])twig(point(h-.03),point(h+.03),.204,.212,0xf0b85f,10);
      for(let j=0;j<7;j++){
        const a=j*TAU/7;
        twig(point(1.82),[x+.48+.094*cos(a),y+1.31+r(-.09,.12),z+.093*sin(a)],.022,.008,0xcd502d,3);
      }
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
      registerChunk(mesh,scene);
    }
    const autumn=[0x735032,0x9b733e,0xc29750,0xe4be74];
    const ash=[0x443539,0x74514b,0xad6b50,0xda9968];
    const violet=[0x39384a,0x5c5d71,0x84829a,0xb7b2bf];
    const tide=[0x253d47,0x3a5962,0x61878a,0x9bb4ac];
    for(const {id,x,z} of areas){
      seed=73517+x*217+z;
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
            lantern(14.8*side,20.21*dz);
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
          if(!open(X,Z,2.24)||id==='grove'&&Math.abs(X-x)<7&&Z>z&&Z-z<14)continue;
          const scale=r(.82,1.76);
          bank(X,Z,scale,cliff,leaves);
          if(j%3===0 && id!=='bamboo' && id!=='east_reef')
            tree(X+1.1,Z-.48,r(.66,1.13),id==='frost'?frost:id==='crimson'?ochre:pine,id==='tomb'?'bare':'pine',cos(a)>0?-1:1);
        }
        for(let i=0;i<46;i++){
          const a=i*2.4,d=r(8.7,23),X=x+cos(a)*d,Z=z+sin(a)*d;
          if(!open(X,Z,.14))continue;
          if(i%2===0){
            pool(X,Z,2.16,1.3,.19);
            fronds(X,Z,r(.55,1.12),leaves,i%4===0);
          }
          for(let k=0;k<4;k++)grass(X+r(-.98,.98),Z+r(-.52,.52),r(.26,.91),leaves,k===0&&i%3===0);
        }
      }
      if(id==='bamboo'){
        // Leaf litter, ferns and stippled roots at the foot of the tall stalks.
        for(const {x:u,z:v} of bambooRoots){
          if(!open(u,v,.42))continue;
          pool(u,v,2.88,1.85,.39,green[0]);
          for(let k=0;k<4;k++)fronds(u+r(-.68,.68),v+r(-.52,.52),r(.54,.94),green);
        }
        for(const [a,b,h,n] of [[-12,-5,7,7],[-7,-8,8,6],[3,-11,8.7,8],[12,-3,8,7],[13,5,6,5],[-11,8,6,6],[8,12,5.6,4],[-17,2,7,7]]){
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
          fronds(u,v,r(.48,1.16),green,j%6===1);
          pool(u,v,2.1,1.67,.24,tide[0]);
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
          const Y=terrain(x,z+dz)+height*.92+.05;
          for(let i=0;i<76;i++){
            const a=r(-1.19,1.19),d=radius*r(.39,.94),X=x+sin(a)*d,Z=z+dz+cos(a)*d;
            fronds(X,Z,r(.41,.81),green,i%3===0,Y);
          }
        }
        for(let i=0;i<8;i++)reed(x+(i%2?1:-1)*r(7,11),z+r(5,9),5,.67);
      }else if(id==='foothill'){
        wood(-8,-3,1.4);wood(12,-7,1.2,autumn);wood(8,7,1.16,pine,'pine',-1);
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
      flush(id,id==='sanctum'?town:scene);
    }
    // Paired courtyards on the flanks of the avenue. Slabs have bevels, seams
    // and slightly varied faces, leaving the central seal and stairs open.
    function curb(x,z,w,d,h){
      const y=floor(x,z);
      const rim=(dx,dz,k)=>[x+dx*w*k,y+h*(k===1?.79:1),z+dz*d*k];
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
      for(let j=0;j<4;j++){
        const a=corners[j],b=corners[(j+1)%4],u=rim(...a,1),v=rim(...b,1);
        const p=rim(...a,.87),q=rim(...b,.87),t=r(.87,1.04);
        const l=[u[0],y-.05,u[2]],m=[v[0],y-.05,v[2]];
        tri(u,v,l,rock[1],.91,.83,.56);tri(m,v,l,rock[1],.57,.83,.56);
        tri(u,v,p,rock[2],t,t,1.14);tri(v,p,q,rock[2],t,1.14,1.1);
        tri(p,q,[x,y+h,z],0xd1cdbb,1,t,1.04);
      }
    }
    function garden(x,z,sx,sz){
      pool(x,z,6.8,2.25,.46);
      for(let j=-4;j<=4;j++){
        for(const side of [-1,1])curb(x+j*.98,z+side*1.12,.483,.15,.32);
      }
      for(const side of [-1,1]){
        curb(x+side*4.28,z,.14,.99,.33);
        for(const dz of [-1,1])curb(x+side*4.27,z+dz*1.1,.22,.22,.59);
      }
      for(let j=-4;j<=4;j++){
        const X=x+j*.91,Z=z+r(-.42,.42);
        pool(X,Z,1.64,1.5,.58);
        crag(X,Z,r(.43,.82),r(.44,.85),rock);
        fronds(X,Z+.28,r(.63,1.05),green,true);
        crown(X,floor(X,Z)+.64,Z,.73,j%3===1?green:pine,false,true);
      }
      const plum=sx===sz;
      tree(x+sx*1.36,z,plum?1.03:.94,plum?pink:pine,plum?'plum':'pine',-sx);
      crag(x-sx*1.89,z,.85,1.68);crag(x-sx*2.6,z,.58,1.07);
      if(plum){
        for(let j=0;j<96;j++){
          const t=r(0,TAU),k=r(.85,4.6);
          leaf(x+cos(t)*k*1.37,.064,z+sin(t)*k*.84,t,r(.065,.205),0,.044,pick(pink),0);
        }
      }
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      garden(12.51*sx,4.74*sz,sx,sz);
      // The second, narrower pair of gardens leads from the gates to the shops.
      bamboo(sx*4.9,sz*10.4,4.36,4);
      bank(sx*4.79,sz*9.52,1.07);
      pool(sx*4.95,sz*10.41,1.67,3.24,.36);
      for(let j=0;j<5;j++)curb(sx*3.73,sz*(8.68+j*.93),.14,.451,.28);
      garden(24*sx,5.85*sz,-sx,sz);
      for(const base of [11.5,24]){
        for(const side of [-1,1]){
          const a=base*sx+side*2.25,b=sz*(base<20?10.5:12)+2.11;
          curb(a,b,.46,.46,.49);fronds(a,b,1.18,green,true,.42);
          pool(a,b,1.1,.82);
        }
      }
    }
    // Isolate the seed so adding waterside details cannot move distant foliage.
    const beforeCourts=seed;
    for(const s of [-1,1])for(const d of [-1,1]){
      const z=17.58*d;
      pool(10.65*s,z,7.4,3.02,.37);
      for(const side of [-1,1]){
        const x=side===1?16.54:4.75;
        bank(s*(x+.57*side),z+.69*d,side===1?1.16:.77);
        for(let j=0;j<5;j++){
          fronds(s*(x+side*r(.08,.75)),z+r(-1.55,1.55),r(.48,1.09),green,j%3===0);
        }
        for(let j=0;j<7;j++){
          const X=side===1?r(13.66,15.77):r(5.43,9.27);
          lily(s*X,z+r(-1.18,1.18),r(.28,.61),j%3===0);
        }
        reed(s*(x-.46*side),z+.61,5,1.02);
      }
      for(let j=0;j<5;j++){
        fronds(s*(6.2+.815*j),d*19.74,r(.52,.86),green,j%2===0);
        fronds(s*(13.6+.64*j),d*15.22,r(.48,.79),pine);
      }
    }
    seed=beforeCourts;
    flush('青云庭院',town);

    // Riparian village: wet rocks, rushes, willow trails and lotus shallows.
    for(const side of [-1,1]){
      tree(6.79*side,-3.24,.84,green,'willow',side);
      tree(20.4*side,.38,1.14,side<0?pink:pine,side<0?'plum':'pine',-side);
      tree(6.6*side,-12.2,1.05,side<0?pine:pink,side<0?'pine':'plum',side);
      tree(20.91*side,11.2,1.22,green,'willow',-side);
      for(let i=0;i<14;i++){
        const X=side*(4.75+i*1.27),Z=-1.4+X*X*.014+r(-.68,.7);
        if(i%3===1)bank(X,Z,r(.84,1.49));
        else reed(X,Z,5,r(.64,1.36));
        if(i%2===0)lily(X,Z+r(1,3),r(.42,.94),i%4===0);
      }
      for(let i=0;i<19;i++){
        const X=side*r(9,22),Z=r(8,21);
        if(i<5)reed(X,Z,7,1.43);
        else lily(X,Z,r(.39,1.12),i%3===0);
      }
      for(let j=0;j<10;j++){
        const x=side*r(14,28),z=r(-22,-12);
        if(j%4===0)bamboo(x,z,5.6,4);
        else bank(x,z,r(.67,1.62));
      }
      lantern(side*2.89,4.55);lantern(side*6.4,-6.1);
    }
    const beforeQuay=seed;
    for(const s of [-1,1]){
      pool(12.5*s,-8.13,5.53,4.62,.49);
      pool(11.02*s,-4.51,2.37,2.53,.37);
      bank(s*14.25,-4.18,1.24);
      bank(s*8.64,-7.13,.89);
      for(let j=0;j<6;j++){
        fronds(s*r(13.51,15.32),r(-6.2,-2.86),r(.72,1.25),green,j%2===0);
      }
      for(let j=0;j<3;j++){
        lily(s*r(7,9.65),r(12.1,13.3),r(.31,.69),j===0);
      }
    }
    seed=beforeQuay;
    flush('渔村汀洲',village);
    // Staggered roadside clearings and foliage, with a break at every junction.
    for(const rd of roads){
      const [x,z]=rd.from,dx=rd.to[0]-x,dz=rd.to[1]-z,len=Math.hypot(dx,dz);
      seed=43521+rd.to[0]*71+rd.to[1];
      for(let k=3;k<len-3;k+=r(2.2,4.8)){
        const t=k/len,wave=sin(t*rd.freq+rd.phase)*rd.amp*sin(t*Math.PI),side=rand()<.5?-1:1;
        const offset=wave+side*(rd.halfW+r(1.22,3.52)),X=x+t*dx-dz*offset/len,Z=z+t*dz+dx*offset/len;
        if(!open(X,Z,1)||Math.abs(X-river(Z))<4.2||
           terraces.some(p=>Math.hypot(X-p.x,Z-p.z)<6.5)||areas.some(p=>Math.hypot(X-p.x,Z-p.z)<15))continue;
        const cold=rd.biome==='frost'&&t>.42,red=rd.biome==='crimson'&&t>.36;
        bank(X,Z,r(.48,1.13),cold?frost:red?ash:rock,cold?frost:red?ochre:green);
        if(rand()<.24&&open(X,Z,2.25))tree(X,Z,r(.67,1.16),cold?frost:red?ochre:pine,'pine',side);
        if(Math.floor(k/32)!==Math.floor((k-3.5)/32))flush(rd.biome+'-path');
      }
      flush(rd.biome+'-path');
    }
    // Preserve sight lines across roads, junctions, river and all quest/ascension anchors.
    // Populate in small batches so the renderer can discard whole hills outside the camera.
    const freeLand=(x,z,pad)=>Math.max(Math.abs(x),Math.abs(z))>37+pad &&
      Math.hypot(x,z)<worldRadius+3 && Math.abs(x-river(z))>4.1+pad &&
      areas.every(p=>Math.hypot(x-p.x,z-p.z)>18+pad) &&
      terraces.every(p=>Math.hypot(x-p.x,z-p.z)>5.5+pad) && open(x,z,pad);
    function uplandTree(x,z,s,pal){
      const y=floor(x,z),a=r(0,TAU),lean=r(.19,1.48);
      const base=[x,y-.13,z],fork=[x+cos(a)*lean*s*.37,y+1.87*s,z+sin(a)*lean*s*.37];
      const top=[x+cos(a)*lean*s,y+4.55*s,z+sin(a)*lean*s];
      twig(base,fork,.23*s,.148*s,bark,5);twig(fork,top,.159*s,.036*s,black,5);
      pool(x+.4*s,z-.21*s,2.8*s,1.67*s,.41);
      for(let j=0;j<5;j++){
        const t=a+2.4*j,f=j*.237,k=s*(1-f)*r(1.64,2.33);
        const joint=fork.map((v,i)=>v+(top[i]-v)*f);
        const end=[joint[0]+cos(t)*k,joint[1]+r(.36,.86)*s,joint[2]+sin(t)*k];
        twig(joint,end,.09*s,.019*s,black,4);
        crown(...end,s*r(.93,1.32),pal,pal===pink,true);
      }
    }
    function ridge(x,z,angle,scale,id){
      const snow=id==='frost',red=id==='crimson',reedland=id==='brook'||id==='lotus'||id==='stream';
      const rocks=snow?frost:red?ash:id==='pillars'?violet:id==='east_reef'?tide:rock;
      const wood=snow?frost:red?ochre:id==='tomb'?autumn:reedland&&rand()<.46?pink:pine;
      const field=snow?frost:red||id==='tomb'?autumn:green;
      const h=(snow||red||id==='pillars'||id==='east_reef')?r(2.1,4.08):r(.7,2.32);
      const dx=cos(angle),dz=sin(angle);
      pool(x,z,6.8*scale,4.99*scale,.49,rocks[1]);
      pool(x,z,4.4*scale,2.7*scale,.34);
      for(let j=-2;j<=2;j++){
        const u=x+(dx*j*1.82+r(-.59,.59))*scale,v=z+(dz*j*1.82+r(-.62,.62))*scale;
        const w=scale*(1.91-.61*Math.abs(j))*r(.72,1.2);
        if(!freeLand(u,v,w+.28))continue;
        if(j<2)crag(u,v,w,h*w*r(.66,1.17),rocks);
        if((j===-1||j===2)&&freeLand(u,v,2.25)){
          if(id==='bamboo')bamboo(u,v,r(5,8),3);
          else uplandTree(u,v,r(.73,1.11)*scale,wood);
        }
        fronds(u-dz*w,v+dx*w,r(.58,1.19),field,j===2);
      }
      for(let j=0;j<8;j++){
        const t=r(-5.2,5.2)*scale,k=r(.6,2.5)*scale;
        const X=x+t*dx-k*dz,Z=z+t*dz+k*dx;
        if(!freeLand(X,Z,.45))continue;
        fronds(X,Z,r(.42,1.19),field,j%4===0);
        if(j%3===0)crag(X,Z,r(.3,.69),r(.34,.78),rocks);
      }
    }
    // Offset groves beyond the old 23-unit landmark edge. A separate seed for
    // each region keeps a change to one vista from moving every subsequent one.
    for(const area of areas){
      if(area.isTown)continue;
      const {x,z,id}=area;
      seed=73627+x*217+z;
      const limit=area.territoryR||42;
      for(let i=0;i<12;i++){
        const a=i*2.4+r(-.17,.17),d=r(23.5,limit+2);
        const u=x+cos(a)*d,v=z+sin(a)*d;
        if(!freeLand(u,v,3.8))continue;
        ridge(u,v,a+1.57,r(.93,1.72),id);
        if(i%4===0)cloud(u,v,24,5.8,r(-.32,.32),2.73);
        if(i%3===2)flush(id+'-岭'+i);
      }
      flush(id+'-余脉');
    }
    // Narrow changes of palette, long views, then another group of trees on
    // the outside of a bend. Actual centerline matches roadSample() in GLSL.
    for(const rd of roads){
      const [x,z]=rd.from,dx=rd.to[0]-x,dz=rd.to[1]-z,len=Math.hypot(dx,dz);
      seed=39291+rd.to[0]*71+rd.to[1];
      const angle=Math.atan2(dz,dx);
      for(let k=7;k<len-5;k+=r(8,14)){
        const t=k/len,wave=sin(t*rd.freq+rd.phase)*rd.amp*sin(t*Math.PI);
        const id=rd.isBranch&&t<.33?(x>0?'bamboo':'foothill'):rd.biome;
        for(const side of [-1,1]){
          const offset=wave+side*r(9.5,17);
          const u=x+t*dx-dz*offset/len,v=z+t*dz+dx*offset/len;
          if(freeLand(u,v,3.5)&&rand()<.79)ridge(u,v,angle+r(-.76,.76),r(.91,1.53),id);
          const near=wave+side*(rd.halfW+1.08);
          const X=x+t*dx-dz*near/len,Z=z+t*dz+dx*near/len;
          if(!freeLand(X,Z,.35))continue;
          const pal=id==='crimson'?ochre:id==='frost'?frost:green;
          for(let j=0;j<5;j++)fronds(X+dx*j*.36/len,Z+dz*j*.36/len,r(.4,.86),pal,j===2);
          pool(X,Z,3.98,2.31,.38,pal[1]);
          for(let j=0;j<26;j++){
            const u=X+r(-2.18,2.18),v=Z+r(-1.64,1.64);
            leaf(u,floor(u,v)+.042,v,angle+r(-.81,.73),r(.093,.39),.012,.07,pick(pal),0);
          }
        }
        if(Math.floor(k/32)!==Math.floor((k-11)/32))flush(rd.biome+'-山径'+Math.round(k));
      }
      flush(rd.biome+'-山径');
    }
    // Both banks follow the same meander as the shader. Leave gaps where
    // roads cross the water and at the bridge and waterfall of the main pond.
    seed=7426;
    for(let z=-186;z<192;z+=24){
      for(let j=0;j<12;j++){
        const v=z+r(0,24),side=j%2?1:-1,u=river(v)+side*r(3.21,5.02);
        if(Math.hypot(u,v)>worldRadius||!open(u,v,1.36)||
           areas.some(p=>Math.hypot(p.x-u,p.z-v)<14)||
           terraces.some(p=>Math.hypot(p.x-u,p.z-v)<6.5))continue;
        if(j%3===0)bank(u,v,r(.75,1.64),tide);
        else reed(u,v,4,r(.68,1.31));
        if(j===3||j===6){
          if(freeLand(u+side*3,v,2))uplandTree(u+side*3,v,r(.89,1.4),v<-81?frost:v>96?pink:pine);
        }
        if(j%4===2&&v>-81)lily(u-side*1.67,v,r(.44,.83),j===6);
      }
      flush('墨溪岸'+z);
    }
    // A shallow ford where the mountain path meets the river. Use the same
    // bending centreline for the wet stones and rails as for the painted road.
    for(const rd of roads){
      const [x,z]=rd.from,dx=rd.to[0]-x,dz=rd.to[1]-z,len=Math.hypot(dx,dz);
      const point=(k,l,h)=>{
        const t=k/len,offset=sin(t*rd.freq+rd.phase)*rd.amp*sin(t*Math.PI)+l;
        const X=x+t*dx-dz*offset/len,Z=z+t*dz+dx*offset/len;
        return [X,floor(X,Z)+h,Z];
      };
      const inFord=(u,v)=>Math.abs(u-river(v))<=5.15 &&
        areas.every(p=>Math.hypot(u-p.x,v-p.z)>16) &&
        terraces.every(p=>Math.hypot(u-p.x,v-p.z)>6.5);
      for(let k=.5;k<len;k+=.8){
        const [X,,Z]=point(k,0,0);
        if(!inFord(X,Z))continue;
        for(let j=-1;j<=1;j++){
          const h=r(.092,.158),l=j*.89;
          const a=point(k-.37,l-.421,h),b=point(k+.37,l-.421,h);
          const c=point(k+.37,l+.421,h),d=point(k-.37,l+.421,h);
          const base=p=>[p[0],p[1]-.25,p[2]];
          tri(a,b,c,0xbcbba5,.86,1.08,1);tri(c,d,a,0xc9c9b7,.92,.97,.82);
          for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]]){
            tri(p,q,base(q),tide[1]);tri(p,base(q),base(p),tide[0]);
          }
        }
        if(Math.floor(k/.8)%3)continue;
        for(const side of [-1,1]){
          const l=side*1.61;
          twig(point(k,l,-.18),point(k,l,.94),.119,.082,bark);
          twig(point(k,l,.81),point(k,l,.94),.107,.109,0xb0945d);
          const [u,,v]=point(k+2.4,0,0);
          if(k+2.4<len && inFord(u,v)){
            twig(point(k,l,.73),point(k+1.2,l,.55),.037,.031,0x815c3e);
            twig(point(k+1.2,l,.55),point(k+2.4,l,.73),.031,.037,0x815c3e);
          }
        }
      }
      flush(rd.biome+'-汀步');
    }
    // Distant copses in the otherwise empty wedges between the long roads.
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      seed=51207+(i+5)*1637+(j+5)*859;
      for(let n=0;n<3;n++){
        const x=(i+r(-.45,.45))*43,z=(j+r(-.45,.45))*43;
        if(!freeLand(x,z,5)||areas.some(p=>Math.hypot(x-p.x,z-p.z)<40)||
           roads.some(rd=>roadDistance(x,z,rd)<17))continue;
        const id=x<-72&&z<-60?'frost':x>75&&z<-54?'crimson':x<-85?'lotus':
          x>70&&z>55?'east_reef':z<-83?'tomb':z>88?'pillars':'foothill';
        ridge(x,z,r(0,TAU),r(1.06,1.95),id);
      }
      flush('远岫'+i+','+j);
    }
    return { chunks: worldChunks };
  }
  root.InkLandscape={create,cascade,spray,cove,gardenWater};
})(window);

