// 一剑问道 · 剑诀笔势。每笔由世界坐标中的曲线描述，WebGL 与 Canvas 共用时序。
(function(root){
  'use strict';
  const {sin,cos,PI,pow}=Math,TAU=2*PI;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const rise=t=>1-pow(1-clamp(t),3);
  const elements={
    metal:[0xf1ab30,0xffef9b,0x653410],
    wood:[0x15b886,0xc5ff93,0x083f39],
    water:[0x329bd8,0x9ffaff,0x132f67],
    fire:[0xf4431d,0xffca43,0x761129],
    earth:[0xc47739,0xffda83,0x48241d],
    violet:[0x9258ef,0xe0baff,0x32175e],
    ink:[0x338980,0xfbe5a6,0x101927]
  };
  const suffixes=['basic','l1_a','l1_b','l2_a','l2_b','l2_c','l3_a','l3_b','l5_a','l5_b','divine'];
  // Ordered as in the meridian catalogue. Passive bonuses do not trigger their own cast.
  const patterns={
    metal:['dart','cut','fan3','split','guard','cross3','fan7','chain','nova','stars','rain'],
    wood:['dart','vine','bud','leaves','bloom','return','grove','thorns','tree','garden','lotus'],
    water:['wave','spike','stream','frost','mirror','moon','ice','tide','falls','aurora','glacier'],
    fire:['dart','double','wheel','flare','feather','wings','blaze','lava','sun','phoenix','inferno'],
    earth:['cut','break','wall','summit','quake','meteor','peak','guard','crusher','ridge','mountain']
  };
  const skills={};
  for(const [el,patternsForEl] of Object.entries(patterns)){
    suffixes.forEach((suffix,i)=>{
      const rank=i===0?0:i<3?1:i<6?2:i<8?3:i<10?5:6;
      skills[el+'_'+suffix]={el,kind:patternsForEl[i],rank};
    });
  }
  const formations=root.InkFlyingSwords?.formations || {};
  for(const [id,formation] of Object.entries(formations)){
    const [el,layer]=id.split('_');
    skills[id]={el,kind:formation.shape,rank:Number(layer.slice(1)),formation};
  }
  const schools={
    ink_steel:['ink','split','rain'],heavy_crimson:['fire','crusher','inferno'],
    shield_gold:['metal','guard','wall'],thunder_violet:['violet','bolt','storm'],
    star_indigo:['water','stars','nova'],talisman_flame:['fire','wheel','phoenix'],
    lotus_jade:['wood','bloom','lotus']
  };
  const copy=p=>[p.x,p.y,p.z];
  function create(scene,terrainFn){
    const T=root.THREE,events=[],warnings=[];
    const liftTerrain=typeof terrainFn==='function'?terrainFn:null;
    const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');
    const kick={x:0,y:0};
    let mesh,geo,buffer,cursor=0,ctx=null,project=null,canvasScale=1;
    // One streaming strip batch regardless of the number of simultaneous sword trails.
    const limit=24576,stride=12;
    if(scene){
      geo=new T.BufferGeometry();
      buffer=new T.InterleavedBuffer(new Float32Array(limit*stride),stride).setUsage(T.DynamicDrawUsage);
      for(const [key,n,i] of [['position',3,0],['along',3,3],['ink',3,6],['brush',3,9]]){
        geo.setAttribute(key,new T.InterleavedBufferAttribute(buffer,n,i));
      }
      const mat=new T.ShaderMaterial({
        transparent:true,side:T.DoubleSide,depthWrite:false,
        polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
        vertexShader:`
          attribute vec3 along,ink,brush;
          varying vec3 hue;varying vec4 f;
          void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            vec2 dir=(modelViewMatrix*vec4(along,0.)).xy;
            vec2 norm=vec2(-dir.y,dir.x)/max(.00001,length(dir));
            p.xy+=norm*brush.x;
            hue=ink; f=vec4(brush,abs(brush.x));
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`
          varying vec3 hue;varying vec4 f;
          void main(){
            float d=abs(f.x)/max(.00001,f.w), core=smoothstep(.05,.27,d);
            float fringe=1.-smoothstep(.25,1.,d);
            float hair=sin(41.*d+2.*sin(8.*d))*0.5+.5;
            vec3 col=mix(vec3(1.,.994,.882),hue,core);
            col=mix(col,hue*.49,smoothstep(.30,.63,d));
            float a=fringe*(1.-smoothstep(.42,.72,d)*(.57-.21*hair));
            if(f.z<.5){col=hue;a=1.-smoothstep(.58,1.,d);}
            gl_FragColor=vec4(col,f.y*a);
          }`
      });
      mesh=new T.Mesh(geo,mat);mesh.name='剑气·飞白';mesh.frustumCulled=false;
      mesh.renderOrder=15;mesh.visible=false;scene.add(mesh);
    }
    const flying=root.InkFlyingSwords?.create(mesh);
    function stroke(fn,n,width,color,alpha,taper=1,glow=true){
      if(alpha<.015||width<=0)return;
      const w=t=>width*(taper?(.014+.986*pow(Math.max(0,sin(PI*t)),taper)):1);
      if(ctx){
        const path=[];
        for(let i=0;i<=n;i++)path.push(project(...fn(i/n)));
        const scale=canvasScale;
        for(let pass=0;pass<=(glow?1:0);pass++){
          ctx.strokeStyle=pass?'#fffbe6':'#'+color.toString(16).padStart(6,'0');
          ctx.globalAlpha=clamp(alpha*(pass?1:.82));
          const step=taper?Math.ceil(n/5):n;
          for(let i=0;i<n;i+=step){
            const end=Math.min(n,i+step);
            ctx.beginPath();ctx.moveTo(path[i].x,path[i].y);
            for(let j=i+1;j<=end;j++)ctx.lineTo(path[j].x,path[j].y);
            ctx.lineWidth=Math.max(.53,scale*w((i+end)/(2*n))*(pass ? .26:1.06));
            ctx.stroke();
          }
        }
        return;
      }
      if(!mesh||cursor+6*n>limit)return;
      const r=(color>>16)/255,g=((color>>8)&255)/255,b=(color&255)/255;
      const data=buffer.array;
      function vertex(p,u,v,k){
        let py=p[1];
        if(liftTerrain){
          const gy=liftTerrain(p[0],p[2])+0.18;
          if(py<gy)py=gy;
        }
        let i=cursor++*stride;
        data[i++]=p[0];data[i++]=py;data[i++]=p[2];
        data[i++]=v[0]-u[0];data[i++]=v[1]-u[1];data[i++]=v[2]-u[2];
        data[i++]=r;data[i++]=g;data[i++]=b;data[i++]=k;
        data[i++]=alpha;data[i]=glow?1:0;
      }
      let a=fn(0),prev=a,z=fn(1/n),u=w(0);
      for(let i=1;i<=n;i++){
        const next=i===n?z:fn((i+1)/n),v=w(i/n);
        vertex(a,prev,z,u);vertex(a,prev,z,-u);vertex(z,a,next,v);
        vertex(a,prev,z,-u);vertex(z,a,next,-v);vertex(z,a,next,v);
        prev=a;a=z;z=next;u=v;
      }
    }
    function draw(e){
      const {a,b,kind,rank,el,aim,crit,react}=e,t=e.time/e.life;
      const [main,light,dark]=elements[el];
      const big=rank>=5,scale=(.81+.148*rank)*(crit?1.13:1);
      const power=rise(t*8)*(1-clamp((t-.56)/.44));
      const dx=cos(aim),dz=sin(aim);
      const loc=(p,x=0,y=0,z=0)=>[p[0]+dx*x-dz*z,p[1]+y,p[2]+dz*x+dx*z];
      const polar=(p,r,h,q)=>loc(p,r*cos(q),h,r*sin(q));
      const mix=(p,q,s)=>[p[0]+s*(q[0]-p[0]),p[1]+s*(q[1]-p[1]),p[2]+s*(q[2]-p[2])];
      const line=(p,q,w,c,opacity=1,glow=true)=>stroke(s=>mix(p,q,s),4,w,c,power*opacity,.63,glow);
      const arc=(p,r,h,from,len,tilt,w,c,opacity=1)=>stroke(s=>{
        const u=from+s*len;
        return polar(p,r,h+tilt*sin(u),u);
      },Math.ceil(10+Math.abs(len)*5),w,c,power*opacity,.74);
      const circle=(p,r,h,c,w,alpha)=>stroke(s=>polar(p,r,h,s*TAU),44,w,c,alpha*power,0);
      function sword(tip,tail,size,c){
        const grip=mix(tip,tail,.78);
        const q=loc(grip,.26*size,.05,.32*size),l=loc(grip,-.26*size,-.05,-.32*size);
        line(tip,grip,.179*size,dark,.88,false);
        line(tip,grip,.194*size,c);
        line(q,l,.109*size,light);
        line(grip,tail,.081*size,dark,.97,false);
      }
      if(e.king){
        root.InkKingArts.paint(e.king,t,e.tell,{loc,polar,stroke,main,light,dark});
        return;
      }
      if(e.formation){
        flying.draw(e,{stroke,loc,polar,line,circle,arc,main,light,dark,power,ctx,sword});
        return;
      }
      // Brush follows the actual strike plane. Third beat closes the circle.
      if(kind==='slash'||kind==='reverse'||kind==='spin'){
        const dir=kind==='reverse'?-1:1,spin=kind==='spin';
        const reach=spin?3.55:2.89,angle=dir*(rise(t*1.62)*3.59-1.29);
        for(let i=0;i<3;i++){
          const spread=spin?5.95:2.64;
          arc(a,(reach-i*.184)*(.7+.3*rise(t*4)),1.29,angle-dir*(spread+.28*i),dir*spread,
            spin ? .31:dir*.89,i===0 ? .42:.105,i===0?main:i===1?dark:light,i===0?1:.74);
        }
        if(!e.hit)return;
      }else{
        const shield=['guard','wall','mirror','aurora'].includes(kind);
        // A moving crescent with a short, distance-limited tail. No persistent
        // caster-to-target strand, even when a spell is cast across the map.
        const distance=Math.hypot(b[0]-a[0],b[2]-a[2]);
        const head=clamp(t*3.64),span=Math.min(.24,1.76/Math.max(1,distance));
        const travel=s=>loc(mix(a,b,s),0,1.06+sin(PI*s)*.64,sin(PI*s)*.47);
        if(t<.355&&!shield&&distance>.15){
          const opacity=power*clamp((.355-t)*12.4);
          const tail=Math.max(0,head-span);
          const point=travel(head);
          stroke(s=>travel(tail+s*(head-tail)),9,.233,main,opacity,.68);
          stroke(s=>loc(point,-.42*(2*s-1)**2,.54*(s-.5),1.21*(s-.5)),9,.142,light,opacity,.6);
        }
        if(rank>=1){
          const q=t*4;
          for(let j=0;j<3;j++)arc(a,1.4*scale,.18+j*.11,q+j*TAU/3,1.68,.08,.089,light,.86);
        }
        if(react||big){
          // Rotating broken seal with a second, counter-rotating set of marks.
          const r=(react?2.49:2.16)*scale*rise(t*3.91);
          circle(b,r,.163,dark,.106,.68);circle(b,r,.19,light,.064,.94);
          for(let i=0;i<8;i++){
            const u=i*PI/4+t*.63;
            line(polar(b,r*.91,.175,u),polar(b,r*.91,.175,u+PI*.75),.052,light,.73);
            arc(b,r*1.08,.21,i*PI/4-t,.57,0,.096,main);
          }
        }
        if(shield||['bud','bloom','garden','return','stream','tide','grove','vine'].includes(kind)){
          for(let j=0;j<3;j++){
            const u=clamp((t-.13-j*.051)*1.9);
            if(u===0||u===1)continue;
            const center=mix(b,a,u);
            const puff=s=>polar(center,(.14+.52*s)*sin(u*PI),
              .79+sin(u*PI)*(1.31+.54*cos(j*2))+.72*s,u*7+j*TAU/3+1.37*s);
            stroke(puff,9,.152,light,power*sin(u*PI),.74);
          }
          for(let j=0;j<5;j++){
            const q=j*TAU/5+t*3;
            arc(a,2,.78+.3*j,q,1.19,.27,.149,main);
            if(shield)sword(polar(a,2.04,.14,q),polar(a,1.53,2.51,q),.92,light);
          }
        }
        const v=rise((t-.085)*4),R=scale*v;
        if(['cut','double','split','moon','wave','wheel','tide','stream','break','nova'].includes(kind)){
          const n=({cut:1,double:2,wheel:4,tide:3,moon:1,nova:5,wave:1,break:1})[kind]||2;
          for(let j=0;j<n;j++){
            const q=j*TAU/n+(kind==='wheel'?t*8:t*2.5);
            const r=R*(kind==='moon'?2.94:2.17)+j*.1;
            arc(b,r,1.08,q-2.3,4.69,kind==='moon'?1.99:j%2?-1:1,.49,main);
            arc(b,r+.124,1.13,q-2,4.21,kind==='moon'?1.99:j%2?-1:1,.106,light);
          }
        }
        if(['fan3','fan7','cross3','feather','leaves','stars','rain','lava','falls','meteor','inferno','chain'].includes(kind)){
          const count=({fan3:3,fan7:7,cross3:3,feather:6,leaves:9,stars:7,rain:15,falls:11,lava:8,meteor:4,inferno:10,chain:4})[kind];
          const rain=['rain','falls','lava','meteor','inferno'].includes(kind);
          for(let j=0;j<count;j++){
            const q=j*TAU/count+t*.67,h=clamp((t-.033*(j%6))*2.09);
            const start=rain?polar(b,2.14*scale,6.38+sin(q),q):polar(a,2.48,2.49+1.76*sin(q),q);
            const end=polar(b,rain?1.79:.41,.48,q+PI);
            const arcAt=s=>loc(mix(start,end,s),0,sin(s*PI)*(rain ? .4:2+cos(q)),
              sin(s*PI)*sin(q)*(kind==='cross3'?-4.6:2.85));
            if(h<=0||h>=1)continue;
            const length=Math.min(.205,1.87/Math.max(1,distance));
            const back=Math.max(0,h-length*1.57);
            stroke(s=>arcAt(back+(h-back)*s),12,.152,j%2?light:main,power*.82,.62);
            const head=arcAt(h),tail=arcAt(Math.max(0,h-length));
            sword(head,tail,rain?1.26:.93,main);
          }
        }

        if(['vine','bud','bloom','lotus','grove','tree','thorns','garden','return'].includes(kind)){
          const heal=['bud','garden','bloom','return'].includes(kind),center=heal?a:b;
          const n=kind==='lotus'?14:kind==='garden'?12:kind==='bud'?5:8;
          for(let j=0;j<n;j++){
            const q=TAU*j/n+t*.78,outer=j%2===0;
            const h=R*(outer?1.45:2.31),radius=R*(outer?2.47:1.54);
            for(const sign of [-1,1]){
              const petal=s=>polar(center,radius*pow(s,.74),.19+h*s*s+.36*R*sin(PI*s),
                q+sign*.39*sin(s*PI)+.64*(s-1));
              stroke(petal,14,.38*R,outer?main:0xff90ad,power*.77,.75);
              stroke(petal,14,.088,outer?light:0xffdec5,power,.39);
            }
          }
          if(!heal){
            const n=kind==='thorns'?7:3;
            for(let j=0;j<n;j++)stroke(s=>polar(b,(1.34-.64*s)*R,.17+s*R*(kind==='tree'?5:2.9),
              s*5.3+j*TAU/n-t*4),22,.18,main,power,.53);
          }
        }
        if(['wings','phoenix','flare','sun','blaze','inferno'].includes(kind)){
          const m=kind==='phoenix'?10:kind==='wings'?6:4;
          const height=kind==='phoenix'?2.06:1.29;
          const center=kind==='phoenix'||kind==='wings'?mix(a,b,.25+.65*rise((t-.29)*1.8)):b;
          for(const dir of [-1,1])for(let j=0;j<m;j++){
            const f=j/m;
            const curve=s=>loc(center,s*R*(.41-1.12*f+dir*1.61*(1-f*.45)),
              1+R*(height*sin(1.31*s)+s*(.73-2.34*f)+.49*s*sin(t*8+.2*j)),
              dir*R*s*(2.74-1.62*f+.45*sin(PI*s)));
            stroke(curve,15,.41*R,main,power*.88,.86);
            stroke(curve,15,.097,light,power,.38);
          }
          if(kind==='phoenix'){
            // A rising neck and three crest feathers lead the wings. Tail streamers
            // curl back towards the caster, then retract on contact.
            const neck=s=>loc(center,R*(s*.88-.15*sin(s*TAU)),.81+R*(1.64*s+.36*sin(PI*s)),0);
            stroke(neck,18,R*.33,main,power,.47);
            stroke(neck,18,R*.106,light,power,.34);
            const head=neck(1);
            line(loc(head,-.29,-.05),loc(head,.48,-.11),.265,main);
            line(head,loc(head,.72,-.26),.109,light);
            for(let j=-1;j<=1;j++){
              stroke(s=>loc(head,-s*R*.66,R*(s*(.53+j*.19)+.16*sin(PI*s)),j*.24*s),9,.103,light,power,.73);
              stroke(s=>loc(center,-s*R*2.28,.95+R*(.39*sin(6*s+t*6)-.44*s),
                j*s*R*1.31+.47*sin(5*s)*s),22,.25,main,power,.81);
            }
          }
          if(kind==='sun'){
            for(let i=0;i<3;i++)stroke(s=>loc(center,R*.68*cos(s*TAU),2.82+R*(1.28-i*.15)*sin(s*TAU),R*(1.28-i*.15)*cos(s*TAU)),
              44,i ? .113:.27,i?light:main,power,0);
          }
        }
        if(['spike','frost','ice','glacier','mirror','aurora','summit','quake','peak','crusher','mountain','ridge','wall','break','meteor'].includes(kind)){
          const rift=kind==='ridge'||kind==='quake',rock=el==='earth';
          const n=kind==='spike'?3:kind==='glacier'?15:big?11:7;
          for(let j=0;j<n;j++){
            const q=TAU*j/n+.6,offset=rift?j/n:(j%4)/4;
            const h=rise((t-offset*.29)*4.5)*scale*.86*(1.36+.75*sin(j*4.85)+.91*(j%2));
            const p=rift?loc(mix(a,b,j/n),0,0,sin(4*j)*.66):polar(b,1.49*scale,.08,q);
            const tip=polar(p,.28*h,h,q);
            if(rock){
              const crack=s=>polar(p,scale*(s*1.64),.144,q+.11*sin(22*s+j));
              stroke(crack,11,.156,dark,power,.68,false);
              stroke(crack,11,.063,light,power,.97);
            }else{
              const base=polar(p,.514*h,.1,q);
              line(base,tip,.135,light);
            }
            if(h<.015)continue;
            for(const side of [-1,1]){
              const foot=polar(p,.37*scale,0,q+side*1.57);
              const corner=polar(foot,h*.19,h*.79,q);
              stroke(s=>s<.75?mix(foot,corner,s/.75):mix(corner,tip,(s-.75)*4),8,
                .42*scale,side===1?dark:main,power*.76,.5,false);
              line(foot,tip,.134,rock?light:0xb2ffff);
            }
          }
          if(big&&!rift)sword(loc(b,0,.08),loc(b,.67,4.25*R),2.42,light);
          if(kind==='glacier'||kind==='frost'||kind==='ice'){
            for(let j=0;j<3;j++){
              const wave=s=>polar(b,R*(1.01+s*1.33),.21+R*(1-s)*1.46,j*TAU/3+s*4.87-t*5);
              stroke(wave,27,.168,0x9cf6ff,power,.72);
            }
          }
        }
        if(kind==='bolt'||kind==='storm'){
          for(let i=0;i<(big?6:3);i++){
            const q=i*2.4;
            stroke(s=>polar(b,1.88*s+sin(s*52+i+Math.floor(17*t))*.43,s*8,q+sin(s*35)),21,.23,
              i%2===0?main:light,power,.38);
          }
        }
        if(kind==='dart'||kind==='chain'||kind==='nova'||kind==='stars'||kind==='rain'||kind==='sun'||kind==='tree'){
          sword(loc(b,0,.49),loc(b,-.47,1.19+R*3.54,.32),1.57*scale,main);
        }
      }
      // Contact marks and scattering ink flecks. Never drive damage from rendering.
      const age=clamp((t-e.contact)*1.92);
      if(age<=0)return;
      // Broken arcs and an off-axis brush cut expand only around the impact.
      if(age<.77){
        const u=age/.77,r=(.38+rise(u)*(big?3.47:2.18))*scale;
        for(let i=0;i<(big?5:3);i++){
          const q=2.37*i+u*.69;
          arc(b,r,.17+i*.033,q,1.59-.41*u,.092,.19*(1-u),i%2?light:main,1-u);
          const cut=s=>loc(b,(s-.5)*r*.53,.95+(s-.5)*r*sin(q),r*(s-.5)*cos(q));
          stroke(cut,9,.217*(1-u),i%2?main:light,power*(1-u),.59);
        }
      }
      const count=rank===0?6:big?23:13;
      for(let i=0;i<count;i++){
        const q=i*2.4,l=(.58+.42*cos(i*6.71))*rise(age)*scale;
        const point=s=>polar(b,3.44*s*l,.97+2.74*l*sin(2.31*s+i*.22)-age*age,q);
        line(point(.75),point(1),.045+.041*(i%3),i%4===0?dark:i%3===0?light:main,1-age,i%4!==0);
      }
      if(big&&age>0){
        for(let i=0;i<15;i++){
          const q=i*2.4+t*.35,d=scale*(1.25+.9*sin(3*i));
          const u=(t+i*.327)%1,k=sin(PI*u);
          const p=polar(b,d,.39+u*4.49,q);
          const v=.081*k*scale;
          line(loc(p,0,-v*2),loc(p,0,v*2),v*.61,light,k);
          line(loc(p,-v,0,-v),loc(p,v,0,v),v*.56,light,k);
        }
      }
      if(rank>0||crit){
        for(let i=0;i<3;i++){
          const q=i*PI/3+.34;
          const ray=s=>loc(b,0,1.21+sin(q)*s,cos(q)*s);
          const len=1.83*scale*clamp(1-age*3.18);
          if(len>.02)line(ray(-len),ray(len),.146,light);
        }
      }
    }
    function emit(id,from,to,opts={}){
      let art=skills[id];
      if(!art){
        const school=schools[opts.school]||schools.ink_steel;
        if(id==='attack')art={el:school[0],kind:['slash','reverse','spin'][opts.combo||0]||'slash',rank:0};
        else if(id==='skill'||id==='ultimate'){
          const ult=id==='ultimate';
          art={el:school[0],kind:school[ult?2:1],rank:ult?6:3};
        }else return false;
      }
      const a=copy(from),b=copy(to);
      const aim=opts.aim??Math.atan2(b[2]-a[2],b[0]-a[0]);
      if(events.length===(mesh?5:3))events.shift();
      const contact=art.formation?({gate:.47,wedge:.55,swallows:.45,petals:.67,current:.48,helix:.51,
        comets:.52,wings:.57,compass:.63,rampart:.54})[art.kind]:id==='attack'?.175:.272;
      events.push({...art,a,b,aim,time:0,contact,life:art.formation?.life ?? (id==='attack' ? .39:.55+art.rank*.119),
        crit:!!opts.crit,react:!!opts.reaction,hit:opts.hit!==false});
      return true;
    }
    function royal(king,time,tell){
      return {king,tell,time,life:tell?1:.76,el:king.el,aim:king.aim,a:king.a,b:king.b,rank:4,contact:0,hit:true};
    }
    function burst(king){
      if(events.length===(mesh?5:3))events.shift();
      events.push(royal(king,0,false));
    }
    function shake(e){
      if(!e.hit||reduced?.matches)return;
      let age=e.time-e.contact*e.life;
      if(age<0)return;
      const gate=e.formation?.shape==='gate';
      if(gate)age-=Math.min(2,Math.floor(age/(.118*e.life)))*.118*e.life;
      const strength=(e.king?.awake?1.3:e.king?1.08:.16+.147*e.rank+(e.formation?.count||0)*.023)
        +(e.crit?.21:0)+(e.react?.14:0);
      const u=age/(.104+.128*strength);
      if(u>=1)return;
      const weight=(1-u)**2*strength;
      kick.x+=weight*(.63*sin(14*u)+.37*cos(e.aim)*cos(9*u));
      kick.y+=weight*(gate?1.19:.81)*cos(12*u);
    }
    function update(dt,casters=[]){
      kick.x=0;kick.y=0;
      warnings.length=0;
      for(const m of casters){
        if(m.kingCast&&m.hp>0&&m.windupTimer>0){
          warnings.push(royal(m.kingCast,clamp(1-m.windupTimer/m.windupMax),true));
        }
      }
      for(let i=events.length-1;i>=0;i--){
        const e=events[i];e.time+=dt;
        if(e.time>=e.life)events.splice(i,1);
        else shake(e);
      }
      kick.x=Math.max(-1,Math.min(1,kick.x));
      kick.y=Math.max(-1,Math.min(1,kick.y));
      if(!mesh)return;
      cursor=0;
      flying?.begin();
      for(const e of warnings)draw(e);
      for(let i=events.length-1;i>=0;i--)draw(events[i]);
      flying?.finish();
      mesh.visible=cursor>0;
      if(cursor){
        geo.setDrawRange(0,cursor);
        buffer.updateRange.count=cursor*stride;
        buffer.needsUpdate=true;
      }
    }
    function render2D(context,projection){
      if(!events.length&&!warnings.length)return;
      ctx=context;project=projection;
      const p=(events[0]||warnings[0]).a,o=project(...p),px=project(p[0]+1,p[1],p[2]);
      canvasScale=Math.hypot(px.x-o.x,px.y-o.y);
      ctx.save();ctx.lineCap='round';
      for(const e of warnings)draw(e);
      for(const e of events)draw(e);
      ctx.restore();ctx=null;project=null;
    }
    function clear(){events.length=warnings.length=0;kick.x=kick.y=0;flying?.begin();if(mesh)mesh.visible=false;}
    return {emit,update,render2D,clear,kick,burst};
  }
  root.InkSwordArts={create,skills,schools,formations};
})(window);
