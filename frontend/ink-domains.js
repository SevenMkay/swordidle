// 剑冢十境。坐标在阵心局部空间，战斗、山河游览共用同一个场景生成器。
(function(root){
  'use strict';
  const T=root.THREE, {sin,cos,PI}=Math, TAU=2*PI;
  // Distant mist, abyss, stone, raised surfaces, luminous accent, secondary.
  const themes=[
    ['old_huai','槐阴葬谷',0xa7b49b,0x142827,0x394338,0x87866b,0xffbd68,0xb44228],
    ['jade_qilin','翠微云潭',0xf6efcc,0x357878,0x476c60,0xbcd1ad,0xffefab,0xed9e91],
    ['bone_regent','万碑幽狱',0x887d89,0x191725,0x373442,0x79717a,0xff7853,0xc93427],
    ['nine_marsh','九泽沉渊',0x8aafb1,0x111d30,0x243850,0x667987,0x73f8d6,0xf4dcaf],
    ['rime_ape','玄冰裂峡',0xe4f6fa,0x294362,0x47627d,0xa7c8dc,0xd4ffff,0x4d9ac8],
    ['west_tiger','白虎望月台',0xc3cde2,0x1e2946,0x37435e,0xa8b5c7,0xffe7b6,0xc0322a],
    ['cinder_lord','熔心地宫',0xbf6551,0x2c1420,0x412325,0x825346,0xffb041,0xff4018],
    ['dawn_feng','丹凰栖日宫',0xffdeb1,0xa44c43,0x79393a,0xd2a474,0xffed96,0xd33122],
    ['ink_jiao','墨龙吞海窟',0x638994,0x091526,0x203244,0x4b6775,0x57dedd,0xc79858],
    ['storm_long','九霄云顶',0xfff3d1,0x6a8da6,0x475974,0xcfc6a8,0xffde77,0x9d442e]
  ];
  const byId=Object.fromEntries(themes.map(([id,name,...colors],index)=>[id,{id,name,colors,index}]));
  const radius=12.4;
  const noise=`
    float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float fb(vec2 p){return .55*n(p)+.28*n(p*2.14+3.2)+.17*n(p*5.13);}
    uniform float time,kind;
    uniform vec3 air,deep,rock,stone,light,red;
    varying vec3 p;
  `;
  const vert=`
    varying vec3 p;
    void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const abyss=noise+`
    void main(){
      vec2 q=p.xz;
      float d=length(q);
      float drift=time*.22;
      float ink=fb(q*.115+drift*.31);
      float tide=fb(q*vec2(.103,.25)+vec2(-drift,1.3*ink));
      float veil=smoothstep(.29,.82,tide+ink*.31);
      vec3 col=mix(deep,air,veil*.59+smoothstep(22.,74.,d)*.42);
      if(kind==1.||kind==3.||kind==8.){
        float wake=fb(q*vec2(.33,2.6)+vec2(drift,tide*2.));
        col=mix(deep,air,ink*.38+tide*.35);
        col+=light*(.42*smoothstep(.65,.9,wake)+.15*smoothstep(.86,1.,sin(d*3.-time+tide*7.)));
      }else if(kind==6.){
        float hot=1.-smoothstep(.0,.11,abs(fb(q*.38+ink+drift*.4)-.52));
        col=mix(deep,red,.36+.6*hot);
        col+=light*pow(hot,5.)*.88;
      }else if(kind==7.||kind==9.){
        col=mix(deep,air,.24+.76*veil);
        col+=vec3(.14,.104,.058)*(1.-smoothstep(.01,.09,abs(tide-.47)));
      }
      col=mix(deep,col,smoothstep(8.,18.,d));
      gl_FragColor=vec4(mix(col,air,smoothstep(55.,126.,d)),1.);
    }`;
  const surface=noise+`
    float line(float d,float w){return 1.-smoothstep(w,w+.042,abs(d));}
    void main(){
      vec2 q=p.xz;
      float r=length(q),a=atan(q.y,q.x);
      float f=fb(q*.29),wet=n(q*1.38+f*2.),grain=n(q*vec2(5.,13.)+wet*2.);
      float hand=.058*(wet-.5)+.09*(f-.5);
      float ring=r+hand;
      float edge=smoothstep(7.,14.,r);
      float joint=0.;
      float ornament=0.;
      float flow=.34+.23*sin(time*.87+a*3.);
      if(kind==0.||kind==1.){
        // Tree rings become ripples as the guardian awakens.
        float drift=kind==0.?4.*f:sin(time*.65+r)*.31;
        joint=line(sin(r*3.2+drift+wet*.35),.051)*.38;
        ornament=line(ring-6.4-1.3*cos(8.*a),.042)+line(ring-8.25-.67*cos(8.*a),.024);
      }else if(kind==3.||kind==8.){
        joint=line(sin(3.3*r-3.*a+f*4.-time*.49),.05)*.4;
        ornament=line(ring-6.9-1.83*sin(3.*a+r*.39),.06)+line(ring-7.3-1.83*sin(3.*a+r*.39),.025);
      }else{
        float slab=floor((r+.1)/2.66);
        float seam=fract((a+.4*slab)*(.64+floor(slab)*.64));
        joint=max(line(min(seam,1.-seam)*r,.025),line(sin((ring+.1)*1.181),.029))*smoothstep(2.5,3.,r);
        ornament=line(max(abs(q.x),abs(q.y))-5.5,.032)+line((abs(q.x)+abs(q.y))*.707-5.5,.032);
      }
      float fissure=(1.-smoothstep(.005,.034,abs(fb(q*.55+wet*.08)-.51)))*smoothstep(.28,.64,wet);
      vec3 col=mix(rock,stone,.48+.45*f+.16*(wet-.5));
      col=mix(col,deep,.25*joint+edge*.25);
      col+=.056*(grain-.5);
      if(kind==4.||kind==6.)col=mix(col,light,fissure*(.23+.68*edge));
      else col=mix(col,deep,fissure*.21);
      float rim=line(ring-11.48,.053)+line(ring-11.76,.022)+line(ring-9.88,.04);
      float seal=line(ring-10.66-.49*cos(a*24.),.051)+line(ring-10.66+.49*cos(a*24.),.051);
      if(kind==0.){
        rim=line(ring+f*.7-11.8,.13);
        seal=line(sin(1.87*r+sin(a*8.)+f*4.),.069)*edge;
      }else if(kind==2.||kind==5.||kind==9.){
        float oct=max(max(abs(q.x),abs(q.y)),(abs(q.x)+abs(q.y))*.707);
        float d=kind==2.?max(abs(q.x),abs(q.y)):oct;
        rim=line(d-11.43,.071)+line(d-11.72,.023)+line(d-9.83,.05);
        seal=line(d-10.6+.36*sign(sin(a*32.)),.056);
        if(kind==9.)ornament=line(ring-7.8+.85*cos(a*8.),.042)+line(ring-6.9,.11);
      }else if(kind==4.){
        float d=max(abs(q.x),abs(q.y)*.866+abs(q.x)*.5);
        seal=line(d-10.93,.16)+line(d-9.64,.048);
        rim=line(sin(6.*a),.017)*smoothstep(4.,12.,r);
        ornament=line(ring-6.17-1.88*cos(a*6.),.068);
      }else if(kind==6.){
        rim=line(ring-11.43+f*.87,.18);
        seal=line(ring-9.8+wet,.08);
        col=mix(col,red,.86*fissure*edge);
      }else if(kind==7.||kind==1.){
        rim=line(ring-11.43,.07);
        seal=line(ring-10.4+1.22*cos(a*16.),.07)+line(ring-9.7+.98*cos(a*16.),.034);
        ornament=line(ring-6.3+1.88*cos(8.*a),.05);
      }
      float rays=line(sin(a*16.),.045)*smoothstep(8.5,9.,r)*(1.-smoothstep(9.8,10.,r));
      float emblem=ornament*.26+line(ring-4.1,.038)*.34+line(ring-4.32,.016)*.4;
      col=mix(col,light,clamp((emblem+.66*rim+.58*seal+.51*rays)*(.68+flow*.67),0.,1.));
      col*=1.-.32*smoothstep(11.97,15.05,r);
      col+=.043*(wet-.47);
      col*=1.-.24*(1.-smoothstep(.2,3.7,length(q*vec2(1.,1.31))));
      gl_FragColor=vec4(col,1.);
    }`;
  const inkVert=`
    attribute vec3 pigment;
    attribute float motion;
    uniform float time;
    varying vec3 p,dye;
    varying float stroke;
    void main(){
      p=position;dye=pigment;stroke=motion;
      if(motion>0.&&motion<1.5)p.x+=motion*.22*sin(time*1.47+p.z*.61+p.y*.51);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const inkFrag=noise+`
    varying vec3 dye;
    varying float stroke;
    void main(){
      vec2 uv=p.xz+p.y*vec2(.37,-.56);
      float soak=n(uv*.73);
      float dry=n(uv*vec2(6.2,1.95)+soak*3.2);
      vec3 col=dye*(.86+.21*soak+.08*dry);
      col=mix(col,air,.17*smoothstep(.62,.97,dry));
      if(stroke>1.6)col=dye*(1.06+.076*sin(time*1.77+p.y*.38));
      if(stroke>2.6){
        float run=n(vec2((p.x+p.z)*6.,p.y*.59+time*3.));
        col=mix(dye*.71,kind==6.?light:vec3(.92,.98,1.),run);
      }
      float fade=smoothstep(19.,52.,length(p.xz))*.86+.41*(1.-smoothstep(-9.,.1,p.y));
      fade=max(fade,smoothstep(26.,44.,length(p.xz))*(.3+.43*(1.-smoothstep(-6.,6.,p.y))));
      if(stroke>1.6)fade*=.64;
      gl_FragColor=vec4(mix(col,air,clamp(fade,0.,.96)),1.);
    }`;

  function create(id,ascent=null){
    const spec=byId[id], {index:k,colors}=spec;
    const [air,deep,rock,stone,light,red]=colors;
    const group=new T.Group();group.name='剑冢/'+spec.name;
    const rgb=c=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
    const uniforms={time:{value:0},kind:{value:k}};
    ['air','deep','rock','stone','light','red'].forEach((key,i)=>uniforms[key]={value:new T.Vector3(...rgb(colors[i]))});
    function mesh(geometry,fragmentShader,vertexShader=vert,options={}){
      const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,...options});
      const obj=new T.Mesh(geometry,mat);group.add(obj);return obj;
    }
    mesh(new T.PlaneGeometry(540,540).rotateX(-PI/2).translate(0,-8.8,0),abyss);

    let seed=8426+k*751;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const r=(a,b)=>a+rand()*(b-a);
    const pick=list=>list[Math.floor(rand()*list.length)];
    const xyz=[],dyes=[],motion=[];
    const v=(p,c,b,m)=>{xyz.push(...p);dyes.push((c>>16)/255*b,((c>>8)&255)/255*b,(c&255)/255*b);motion.push(m)};
    function tri(a,b,c,color,l=1,u=l,t=l,m=0){
      v(a,color,l,m);v(b,color,u,m);v(c,color,t,m);
    }
    function face(a,b,c,d,color,l=1,t=l,m=0){
      tri(a,b,c,color,l,l,t,m);tri(c,d,a,color,t,t,l,m);
    }
    const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
    function pole(a,b,w,h,col,n=6,m=0){
      const axis=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).normalize();
      const side=new T.Vector3(0,0,1);
      if(Math.abs(axis.z)>.89)side.set(1,0,0);
      side.cross(axis).normalize();
      const up=new T.Vector3().crossVectors(axis,side);
      let prev,top;
      for(let i=0;i<=n;i++){
        const angle=i*TAU/n,x=cos(angle),y=sin(angle);
        const d=[side.x*x+up.x*y,side.y*x+up.y*y,side.z*x+up.z*y];
        const p=a.map((s,j)=>s+d[j]*w),q=b.map((s,j)=>s+d[j]*h);
        if(i){
          const b0=.83+.21*d[1]-.18*d[0]+.08*d[2];
          face(prev,p,q,top,col,b0*.72,b0*1.14,m);
          if(h>.12)tri(top,q,b,col,1.12,1.1,.94,m);
        }
        prev=p;top=q;
      }
    }
    const post=(x,y,z,w,h,c,t=w,n=8,m=0)=>pole([x,y,z],[x,y+h,z],w,t,c,n,m);
    const polar=(a,d,y=0)=>[cos(a)*d,y,sin(a)*d];
    function ring(x,y,z,rad,w,color,vertical=false,start=0,end=TAU,m=2){
      const pos=(a,d)=>[x+cos(a)*d,y+(vertical?sin(a)*d:0),z+(vertical?0:sin(a)*d)];
      for(let i=0;i<96;i++){
        const a=start+(end-start)*i/96,b=a+(end-start)/96;
        face(pos(a,rad),pos(b,rad),pos(b,rad+w),pos(a,rad+w),color,1,.82,m);
      }
    }
    function cliff(x,z,w,h,col=rock,base=-10){
      const n=8,angle=r(0,TAU),lean=w*r(-.46,.46),cuts=[0,.54,.81,1];
      let last;
      for(const f of cuts){
        const rim=[];
        for(let i=0;i<n;i++){
          const a=angle+TAU*i/n,d=w*(1-f*.39)*r(.75,1.28);
          rim.push([x+cos(a)*d+lean*f,base+(h-base)*f+w*r(-.24,.25),z+sin(a)*d*.8]);
        }
        if(last)for(let j=0;j<n;j++){
          const l=(j+1)%n,num=.84+.22*sin(angle+j*TAU/n);
          face(last[j],last[l],rim[l],rim[j],col,num*.67,num*(f===1?1.32:1.06));
          for(let q=0;q<3;q++){
            const a=r(.05,.78),u=mix(rim[j],rim[l],a),b=mix(last[j],last[l],a);
            tri(u,mix(rim[j],rim[l],a+.075),mix(u,b,r(.23,.95)),q?deep:stone,.89,.71,.48);
          }
          if(f===1)tri(rim[j],rim[l],[x+lean,h+w*.16,z],k===4||k===5?air:col,1.07,1.25,1.47);
        }
        last=rim;
      }
    }
    const brass=0xdba760,ivory=0xe4dcc2,night=0x242631;
    function lamp(x,y,z,s,col=light){
      post(x,y,z,.46*s,.25*s,stone,.34*s);
      post(x,y+.25*s,z,.2*s,1.18*s,rock,.14*s);
      post(x,y+1.43*s,z,.33*s,.14*s,brass,.47*s);
      post(x,y+1.57*s,z,.33*s,.64*s,col,.35*s,6,2);
      post(x,y+2.21*s,z,.71*s,.22*s,night,.27*s,6);
      post(x,y+2.43*s,z,.25*s,.42*s,brass,.015*s);
    }
    function canopy(x,y,z,s,col){
      for(let i=0;i<54;i++){
        const a=i*2.4,d=Math.sqrt(rand()),l=r(.11,.34)*s;
        const X=x+cos(a)*s*d,Y=y+s*(.16-d*.31+r(-.1,.1)),Z=z+sin(a)*s*d*.76;
        const tone=1.25-.56*d+r(-.13,.15);
        for(let j=0;j<6;j++){
          const a=j*TAU/6,b=(j+1)*TAU/6;
          tri([X,Y+l*.29,Z],[X+cos(a)*l,Y,Z+sin(a)*l*.77],
            [X+cos(b)*l,Y,Z+sin(b)*l*.77],col,tone*1.12,tone,tone*.93,.37);
        }
        for(let j=0;j<4;j++){
          const t=r(0,TAU);
          tri([X,Y,Z],[X+.15*l,Y+.27*l,Z-.27*l],[X+cos(t)*l*1.55,Y+r(-.27,.31),Z+sin(t)*l*1.55],
            j?col:stone,.72,1,1.26,.62);
        }
      }
    }
    function tree(x,y,z,s,col,bare=false){
      const lean=r(-1.2,1.2);
      let base=[x,y-.26,z];
      for(let i=0;i<6;i++){
        const tip=[x+s*(sin(i*2.6)*.29+lean*i*.27),y+s*(i+1)*.93,z+s*cos(i*2.7)*.39];
        pole(base,tip,s*(.49-.076*i),s*(.42-.075*i),0x3e312c,7);
        if(i>0)for(let side of [-1,1]){
          const a=side*1.57+i*2.25,d=r(1.38,3.1)*s*(1-i*.086);
          const joint=[tip[0]+cos(a)*d,tip[1]+s*.42,tip[2]+sin(a)*d];
          const end=[joint[0]+cos(a+.52)*s,joint[1]+r(.42,1.32)*s,joint[2]+sin(a+.52)*s];
          pole(tip,joint,.17*s,.093*s,night,5);pole(joint,end,.11*s,.018*s,night,5);
          if(!bare)canopy(...end,r(1.08,1.82)*s,col);
          else for(let q=0;q<3;q++)pole(joint,[joint[0]+r(-1.24,1.24)*s,joint[1]+r(.6,1.67)*s,joint[2]+r(-.67,.67)*s],.07*s,.006,night,4);
        }
        base=tip;
      }
    }
    function pagoda(x,y,z,s,tiers){
      post(x,y,z,2.34*s,.62*s,stone,2.26*s);
      for(let i=0;i<tiers;i++){
        const w=s*(1-i*.085),h=y+s*.54+i*s*2.37;
        post(x,h,z,1.83*w,1.86*s,0x602f27,1.78*w);
        for(let j=0;j<8;j++){
          const a=j*TAU/8;
          post(x+1.79*w*cos(a),h+.16*s,z+1.79*w*sin(a),.21*w,1.36*s,light,.16*w,5,2);
        }
        for(let j=0;j<32;j++){
          const p=(t,f)=>[x+cos(t*TAU/32)*w*(3.13-2.48*f),
            h+s*(1.71+1.16*f*f+.41*(1-f)*Math.pow(cos(t*PI/4),4)),z+sin(t*TAU/32)*w*(3.13-2.48*f)];
          for(let b=0;b<3;b++)face(p(j,b/3),p(j+1,b/3),p(j+1,(b+1)/3),p(j,(b+1)/3),j%2?night:rock,.98,1.37);
          pole(p(j,0),p(j+1,0),.062*s,.061*s,brass,4);
          if(j%4===0)pole(p(j,0),p(j,1),.067*s,.029*s,brass,4);
        }
      }
      post(x,y+tiers*s*2.37,z,.24*s,2.72*s,brass,.013*s);
    }
    function stream(x,y,z,w,col=air){
      for(let j=0;j<18;j++){
        const X=x+r(-w,w),h=r(.12,.48),end=[X+.32,-8.7,z+r(.53,1.94)];
        face([X,y,z],[X+h,y,z],[end[0]+h*1.3,end[1],end[2]],end,col,.91,.62,3);
      }
    }
    function chain(a,b,sag){
      let prev=a;
      for(let j=1;j<=26;j++){
        const p=mix(a,b,j/26);p[1]-=sag*sin(j*PI/26);
        pole(prev,p,.087,.087,night,5);
        if(j%2===0)pole(prev,p,.108,.108,brass,4);
        prev=p;
      }
    }
    // A common inscribed walkable radius; beyond it each realm has its own
    // silhouette. Fit the masonry strips to the same vertices as the floor.
    const outline=a=>{
      const polygon=n=>12.92/cos((a+TAU+PI/n)%(TAU/n)-PI/n);
      switch(k){
        case 0:return 13.7+.63*sin(7*a)+.28*cos(15*a);
        case 1:return 13.1+1.37*(.5+.5*cos(12*a));
        case 2:return Math.min(15.8,polygon(4));
        case 3:return 13.56+.64*sin(3*a)+.24*cos(12*a);
        case 4:return polygon(6);
        case 5:return polygon(8);
        case 6:return 13.61+.55*cos(10*a)+.31*sin(20*a);
        case 7:return 13.18+1.86*(.5+.5*cos(16*a));
        case 8:return 13.62+.48*cos(5*a)+.34*sin(10*a);
        default:return polygon(8)+.52*cos(8*a);
      }
    };
    const count=192;
    const ground=new T.CircleGeometry(1,count).rotateX(-PI/2);
    for(let i=0;i<=count;i++){
      const a=-TAU*i/count;
      ground.attributes.position.setXYZ(i+1,...polar(a,outline(a)));
    }
    mesh(ground,surface);
    const built=[2,5,6,9].includes(k);
    for(let i=0;i<count;i++){
      const a=TAU*i/count,b=a+TAU/count,da=outline(a),db=outline(b);
      const ha=built?.07:.21*cos(a*16),hb=built?.07:.21*cos(b*16);
      const u=polar(a,da),v=polar(b,db);
      const outA=polar(a,da+.76,ha),outB=polar(b,db+.76,hb);
      const baseA=polar(a,da-1.7,-7.9),baseB=polar(b,db-1.7,-7.9);
      face(baseA,baseB,outB,outA,rock,.32,.91);
      face(u,v,outB,outA,i%6===0?rock:stone,.78,1.15);
      for(const t of [.04,.23]){
        face(mix(outA,baseA,t),mix(outB,baseB,t),mix(outB,baseB,t+.017),mix(outA,baseA,t+.017),
          built?brass:light,1,.85,2);
      }
      if(ascent&&sin(a)>.56)continue;
      if(i%16===0 && ![0,3,4].includes(k)){
        const [x,,z]=polar(a,da+.39);
        lamp(x,ha,z,sin(a)>.42?.55:.93);
      }
      if(k===0&&i%5===0){
        const root=polar(a,da+.45,.24),tip=polar(a+.14,da-1.26,-5.3);
        pole(root,tip,.56,.12,0x52392b);
        canopy(...root,.71,0x789043);
      }
      if(k===4&&i%4===0){
        pole(polar(a,da+.21,-3.1),polar(a,da+1.49,r(.31,2.35)),.66,.01,air,5);
      }
      if((k===1||k===7)&&i%6===0){
        const s=k===1?2.64:3.62;
        const petal=(t,v)=>polar(a+.082*sin(t*PI)*v,da-.85+(s+.85)*t,
          -1.27+.49*t+1.49*t*t*t+.37*v*v*sin(t*PI));
        for(const side of [-1,1])for(let j=0;j<8;j++){
          const t=j/8,u=t+.125;
          face(petal(t,0),petal(t,side),petal(u,side),petal(u,0),k===1?0x95baa4:red,.61+t*.74,.61+u*.74);
          pole(petal(t,side),petal(u,side),.046,.043,k===1?ivory:brass,4);
        }
      }
    }
    for(let i=0;i<72;i++){
      const a=i*2.4,d=r(31,68),w=r(2.3,6.7);
      const [x,,z]=polar(a,d);
      cliff(x,z,w,sin(a)>.31?r(-7,-2):r(.6,14),i%2?rock:deep);
    }
    for(let i=0;i<32;i++){
      const a=i*2.4,d=r(18.7,25.9),[x,,z]=polar(a,d);
      if(sin(a)<-.72||sin(a)>.39)continue;
      const h=r(-3.7,k===9||k===7?1.8:6.3);
      cliff(x,z,r(1.74,3.65),h);
      if(i%3===0&&[0,1,5,7,9].includes(k))tree(x,h,z,r(.54,1.11),[0x587254,0xde9190,0,0,0,0xcddbe1,0,0xcc4a23,0,0x395955][k]);
    }
    function disk(x,y,z,s,col){
      pole([x,y,z-.11],[x,y,z],s,s,col,96,2);
      ring(x,y,z,s*1.08,.052,light,true);
      ring(x,y,z,s*1.17,.023,light,true);
    }
    function arc(x,y,z,rx,ry,w,c){
      const p=a=>[x+rx*cos(a),y+ry*sin(a),z];
      for(let i=0;i<31;i++)pole(p(i*PI/31),p((i+1)*PI/31),w,w*.98,c,7);
    }
    if(k===0){
      // Buried banyan: twisting buttress roots with tied cinnabar prayer strips.
      cliff(0,-19,7.1,1.1);
      tree(-.4,0,-18,2.35,0x566637);
      for(let i=0;i<22;i++){
        const side=i%2?1:-1,L=r(7,18);
        let prev=[r(-1.1,1.1),r(6,12),-18];
        for(let j=1;j<=9;j++){
          const t=j/9;
          const p=[side*(L*t+.7*sin(t*10+i)),(1-t)**3*8+sin(t*7+i*.63)*1.15-.51,-17+1.47*cos(t*8+i)+5*t*t];
          pole(prev,p,1.04-.094*j,.99-.095*j,0x514130,6);
          prev=p;
        }
      }
      for(let i=0;i<25;i++){
        const x=r(-10,10),y=r(1,6.4),z=r(-17,-15);
        pole([x,y,z],[x,y+6,z],.026,.026,deep,3);
        face([x,y,z],[x+.23,y,z],[x+.42,y+1.4,z],[x+.15,y+1.4,z],red,1,1.4,.86);
      }
    }else if(k===1){
      for(let i=-2;i<=2;i++){
        const x=i*6.2,y=4.8-1.48*Math.abs(i);
        cliff(x,-19,4.62,y,rock);
        stream(x,y,-16.75,1.82);
        if(i)tree(x,y,-19,1.06,Math.abs(i)===1?0xeaac99:0x508466);
      }
      pagoda(0,4.9,-19,1.13,3);
      for(let i=0;i<32;i++){
        const a=i*2.4,[x,,z]=polar(a,r(15.5,18.4));
        post(x,-2.8,z,.047,1.4,rock);
        post(x,-1.4,z,.81,.064,0x729374);
        for(let j=0;j<8;j++)pole([x,-1.3,z],[x+.53*cos(j*.785),-.8,z+.53*sin(j*.785)],.19,.01,0xf6c7b9,5);
      }
    }else if(k===2){
      // Procession of inscribed stone stelae.
      for(let j=0;j<19;j++){
        const a=PI*(.87+j*.07),d=16.3+(j%2)*3.2,[x,,z]=polar(a,d),h=j===9?12:r(3,9);
        cliff(x,z,2.1,.12,deep);
        post(x,0,z,1.43,.84,stone,1.18,4);
        post(x,.62,z,1.05,h,rock,.78,4);
        post(x,h+.61,z,1.14,.67,stone,.56,4);
        for(let m=0;m<6;m++){
          const y=h-.62*m;
          if(y<1)break;
          pole([x-.26,y,z+.89],[x+.24,y+.1,z+.89],.043,.024,light,4,2);
          pole([x-.13,y+.21,z+.88],[x+.13,y-.25,z+.88],.038,.04,red,4,2);
        }
      }
      chain([-14,6,-9],[0,9,-16],4.1);chain([0,9,-16],[14,6,-9],4.1);
    }else if(k===3){
      // Vertebrae and inward-curving fossil ribs over a tidal sinkhole.
      for(let j=0;j<16;j++){
        const a=PI*(.88+j*.082),[x,,z]=polar(a,18.1);
        const h=6.7+3.2*cos(j*.87);
        let prev=[x,-6,z];
        for(let i=1;i<=9;i++){
          const t=i/9,d=18.1+2.8*sin(t*PI)-3.5*t*t;
          const p=polar(a-.094*t,d,-6+(h+6)*sin(t*1.53));
          pole(prev,p,1.01-.097*i,.946-.097*i,ivory);
          prev=p;
        }
        if(j%3===1)ring(x,1,z,1.95,.084,light);
      }
      for(let i=0;i<4;i++)ring(0,3,-19,2.5+i*.82,.16,light,true,i*.87,PI*1.6+i*.87);
    }else if(k===4){
      for(let j=0;j<65;j++){
        const a=PI*(.91+rand()*1.18),d=r(15.8,23.7),[x,,z]=polar(a,d),h=r(2,11.5);
        pole([x,-6,z],[x,h*.64,z],1.76,.95,pick([stone,rock,air]),5);
        pole([x,h*.64,z],[x+r(-2,2),h,z-.72],1.12,.001,air,5);
      }
      arc(0,-1,-18,8.4,10.5,1.36,stone);
      stream(0,8,-17,2.05,air);
    }else if(k===5){
      disk(0,5,-20,5.7,0xfff3d7);
      for(const side of [-1,1]){
        cliff(side*9,-16,4.8,1.3);
        tree(side*10,1,-16,1.49,0xc9d9e3);
        post(side*5.9,-7,-15,.55,13,red,.47);
      }
      for(let j=-8;j<8;j++){
        const p=i=>[i,6.44+.76*(i/8)**4,-15];
        pole(p(j),p(j+1),.39,.39,night,6);
        pole([j,5.1,-15],[j+1,5.1,-15],.19,.19,red);
      }
      chain([-6,5.17,-15],[6,5.17,-15],1.92);
    }else if(k===6){
      for(let j=0;j<9;j++){
        const a=PI*(1+j/8),[x,,z]=polar(a,19),h=r(4,9);
        cliff(x,z,3.1,h,deep);stream(x*.89,h*.94,z*.89,.68,red);
      }
      for(const side of [-1,1]){
        post(side*10,-7,-12,1.34,15,night,1.07,6);
        for(let j=0;j<5;j++)post(side*10,1+j*1.49,-12,1.37,.18,brass);
        chain([side*10,7,-12],[side*3,5,-16],3);
      }
      post(0,-4,-17,1.67,7,night,3.51);
      post(0,3,-17,3.69,.64,brass);
      post(0,3.64,-17,3.24,.15,light,3.24,32,2);
      for(let i=0;i<37;i++)pole([r(-2.5,2.5),3.7,-17],[r(-2,2),r(4.6,8.7),-17],.36,.015,pick([red,light]),5,1);
    }else if(k===7){
      disk(0,5,-20,4.74,0xffcc61);
      for(const side of [-1,1]){
        for(let j=0;j<19;j++){
          const f=j/18;
          const tip=[side*(5+12*sin(f*1.45)),1+8.78*f,-14-3.6*f];
          const joint=[side*(3+8*f),1.2+3*f,-17];
          pole([side*1.47,.1,-16],joint,.52,.71,red,5);
          pole(joint,tip,.72,.02,j%2?0xe65b28:brass,5);
          pole([joint[0],joint[1],joint[2]+.58],tip,.075,.017,light,4,2);
        }
        cliff(side*16,-7,3.72,1.2);pagoda(side*16,1,-7,.93,3);
      }
    }else if(k===8){
      // Cavity framed by the jaw, paired swept horns and teeth of a stone dragon.
      for(let i=0;i<45;i++){
        const a=PI*(.89+rand()*1.22);
        const [x,,z]=polar(a,r(19,25));
        if(Math.abs(x)>5.4)cliff(x,z,r(2.5,5),r(5,10),deep);
      }
      arc(0,-1,-17,7.2,8.6,2.03,rock);
      arc(0,-1,-17,5.7,7.3,.24,brass);
      for(const side of [-1,1]){
        const X=side*5;
        pole([X,4,-16],[X*1.64,9,-17],1.56,.88,stone);
        pole([X*1.64,9,-17],[X*2.35,12,-19],.91,.021,ivory);
        pole([X*.45,6,-14.75],[X*1.45,8.28,-15],.8,.21,stone);
        pole([X*.67,5.43,-14.38],[X*1.13,6.48,-14.33],.28,.096,light,7,2);
        for(let j=0;j<4;j++){
          const x=side*(.89+j*1.34),y=6.9-j*.43;
          pole([x,y,-16],[x*.89,y-(j===3?4.36:1.72),-15],.69,.03,ivory,6);
        }
        stream(side*10.49,6,-11.12,1.12);
        chain([side*17,7,-6],[side*6,4,-15],4.27);
      }
    }else{
      for(let i=-2;i<=2;i++){
        const x=i*8.7,z=-22+Math.abs(i)*5.64,y=i===0?3.6:i%2?1.2:-1;
        cliff(x,z,4.2,y,rock);
        pagoda(x,y,z,1.08,i===0?4:2);
        if(i)stream(x,y,z+2.21,.83,0xa0c9e4);
      }
      for(let j=0;j<18;j++){
        const y=j*.2,z=-13-j*.43;
        face([-2.7,y,z],[2.7,y,z],[2.7,y,z-.53],[-2.7,y,z-.53],ivory,.72,1);
        face([-2.7,y,z],[2.7,y,z],[2.7,y-.22,z],[-2.7,y-.22,z],rock);
        if(j%4===0)for(const sign of [-1,1])lamp(2.82*sign,y,z,.7);
      }
      arc(0,0,-19,8.27,10.66,.18,brass);
    }
    // Outer colonnades, floating prayer slips and bridges have small surface
    // details at the scale of the player. Keep the middle free for telegraphs.
    if(k===2||k===5||k===9){
      for(let j=0;j<40;j++){
        const a=TAU*j/40,b=a+TAU/40;
        if(sin(a)<-.958||sin(b)<-.958||sin(a)>.38||sin(b)>.38)continue;
        const p=(t,h)=>polar(t,outline(t)+.53,h);
        pole(p(a,0),p(a,1.02),.133,.12,stone,5);
        pole(p(a,.34),p(b,.34),.072,.082,rock,5);
        pole(p(a,.86),p(b,.86),.082,.096,stone,5);
        pole(p(a,1.03),p(a,1.38),.163,.01,brass);
      }
    }
    if(k===8){
      // A dark throat closes the view through to the cloud layer behind it.
      for(let i=0;i<32;i++){
        const a=PI*i/32,b=a+PI/32;
        tri([0,-4.8,-17],[7.3*cos(a),8.4*sin(a),-17.2],[7.3*cos(b),8.4*sin(b),-17.2],0x050b13);
      }
      for(const side of [-1,1]){
        for(let j=0;j<12;j++){
          const x=side*(5.7+j*.57),y=4.71+sin(j*.74)*.5;
          pole([x,y-2,-13.8],[x+side*.31,y+.76,-14.6],1.13,.23,rock,5);
        }
        pole([side*3,6.6,-13.68],[side*6.4,8.34,-14.12],.45,.17,brass);
        pole([side*2.8,5.51,-13.62],[side*5.8,6.88,-13.77],.32,.092,light,6,2);
        for(let j=0;j<3;j++){
          const x=side*(5.6+j*1.47);
          pole([x,6.93+j*.78,-14.55],[x+1.77*side,9.5+j*1.15,-15.23],.52,.022,ivory,7);
        }
        for(let j=0;j<32;j++){
          const p=t=>[side*(3.42+12.8*t),4+1.52*sin(t*TAU*1.17)-t,-14+8*t];
          pole(p(j/32),p((j+1)/32),.12-j*.003,.12-j*.003,brass,4);
        }
      }
    }
    if(ascent){
      // The two side islands and the southern gate are connected by five
      // suspension bridges. Keep their routes open across the old rim.
      const glow=parseInt(ascent.color.slice(1),16);
      const points=ascent.nodes;
      const platform=(x,z,rad,gate)=>{
        post(x,-9,z,rad*.53,8.38,rock,rad*.94,9);
        post(x,-.65,z,rad,.62,stone,rad,12);
        post(x,-.5,z,rad+.04,.081,brass,rad+.04,12);
        ring(x,.014,z,rad*.77,.047,brass);
        ring(x,.022,z,rad*.72,.081,glow);
        for(let i=0;i<12;i++){
          const a=TAU*i/12;
          ring(x,.03,z,rad*.56,.13,light,false,a,a+.33);
        }
        for(const s of [-1,1])lamp(x+s*rad*.58,0,z+rad*.56,.84,glow);
        if(gate){
          for(const s of [-1,1]){
            post(x+s*2.8,0,z+.9,.24,4.99,night,.2);
            post(x+s*2.8,4.31,z+.9,.32,.39,brass);
            post(x+s*2.1,2.4,z+.9,.18,.68,glow,.21,8,2);
          }
          for(let j=-10;j<10;j++){
            const ridge=i=>[x+i*.47,4.99+.72*(i/10)**4,z+.89];
            pole(ridge(j),ridge(j+1),.31,.33,night);
            const lip=i=>[x+i*.47,5.23+.72*(i/10)**4,z+.75];
            pole(lip(j),lip(j+1),.059,.062,brass);
          }
        }else{
          cliff(x*1.39,z+1.6,4.03,.91);
          tree(x*1.39,.8,z+1.6,1.09,k===6||k===7?red:k===4?air:0x498176);
          pagoda(x*1.71,1.75,z-4,.98,2);
          cliff(x*1.71,z-4,4.7,1.83);
          stream(x*1.08,-.28,z+2.72,.84,k===6?red:light);
        }
      };
      platform(...points[0],4.9,true);
      for(const pt of points.slice(1,3))platform(...pt,3.9,false);
      for(const [from,to] of [[0,1],[0,2],[1,2],[1,3],[2,3]]){
        const [x,z]=points[from],[u,v]=points[to],len=Math.hypot(u-x,v-z);
        const width=from===1&&to===2?.94:1.33;
        const f0=(from===0?4.1:3.22)/len,f1=1-(to===3?11.67:3.22)/len;
        const at=(f,off,h=0)=>{
          const t=f0+(f1-f0)*f;
          return [x+(u-x)*t+(z-v)*off/len,.085+h+.29*sin(f*PI),z+(v-z)*t+(u-x)*off/len];
        };
        const n=2*Math.ceil((f1-f0)*len*.86);
        for(let i=0;i<n;i++){
          const a=i/n,b=(i+.973)/n;
          face(at(a,-width),at(a,width),at(b,width),at(b,-width),i%3?stone:rock,.89,1.05);
          for(const s of [-1,1]){
            const w=s*width;
            pole(at(a,w,-.07),at((i+1)/n,w,-.07),.17,.17,night,5);
            pole(at(a,w*.88,.04),at((i+1)/n,w*.88,.04),.036,.036,glow,4,2);
            if(!(i%2)){
              pole(at(a,w),at(a,w,.76),.088,.07,rock);
              pole(at(a,w,.72),at(a,w,.88),.135,.026,brass);
              pole(at(a,w,.63),at((i+2)/n,w,.63),.044,.044,brass,4);
            }
          }
        }
      }
      // Eight bronze lightning rods, separated from the walking lanes.
      for(let i=0;i<8;i++){
        const a=(i+.5)*PI/4;
        const [x,,z]=polar(a,9.75);
        const h=z>0?1.58:3.3;
        post(x,.02,z,.58,.32,rock,.48);
        post(x,.3,z,.29,h,night,.16,6);
        post(x,h+.12,z,.36,.18,brass);
        post(x,h+.3,z,.16,.56,glow,.005,5,2);
        ring(x,.027,z,.79,.063,glow);
      }
      for(let j=0;j<4;j++)ring(0,.04,0,3.27+j*.18,.049,j%2?brass:glow);
    }
    const solid=new T.BufferGeometry();
    solid.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    solid.setAttribute('pigment',new T.Float32BufferAttribute(dyes,3));
    solid.setAttribute('motion',new T.Float32BufferAttribute(motion,1));
    mesh(solid,inkFrag,inkVert);
    // A paper wash expands from the centre during the change of form.
    const arrival=mesh(new T.PlaneGeometry(2,2),noise+`
      uniform float opened;
      void main(){
        float roll=length(p.xy)+.36*fb(p.xy*4.);
        float fade=smoothstep(opened*1.96,opened*1.96+.5,roll);
        gl_FragColor=vec4(air,fade*.68);
      }`,`varying vec3 p;void main(){p=position;gl_Position=vec4(position.xy,0.,1.);}`,
      {transparent:true,depthTest:false,depthWrite:false});
    arrival.frustumCulled=false;
    arrival.renderOrder=30;
    uniforms.opened={value:0};
    let start=null;
    // Layered banks of cloud drift below and behind the player's sight line.
    const mist=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,side:T.DoubleSide,
      vertexShader:`varying vec3 p;void main(){p=vec3(uv,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:noise+`
        void main(){
          vec2 q=p.xy*2.-1.;
          float a=fb(q*vec2(3.,2.)+vec2(time*.067,0.));
          float b=fb(q*vec2(5.,3.)+vec2(-time*.045,a*2.));
          float alpha=1.-smoothstep(.03,.83,abs(q.y+.28*sin(q.x*4.+time*.33)+b*.52-.25));
          gl_FragColor=vec4(air,alpha*(.18+.59*a)*(1.-smoothstep(.35,1.,abs(q.x))));
        }`});
    const sheet=new T.PlaneGeometry(1,1);
    for(let i=0;i<20;i++){
      const a=i*2.4,p=polar(a,r(16.7,34.5),sin(a)>.1?r(-5,-2):r(-1.2,4.6));
      const obj=new T.Mesh(sheet,mist);
      obj.position.set(...p);obj.scale.set(r(17,38),r(4,12),1);
      obj.rotation.set(-.78,0,r(-.19,.19));group.add(obj);
    }
    const dots=new T.BufferGeometry(),positions=[];
    for(let i=0;i<420;i++)positions.push(...polar(i*2.4,r(8,29),r(0,13)));
    dots.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    const sparks=new T.Points(dots,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`uniform float time,kind;varying float fade;
        void main(){
          vec3 v=position;
          float t=time*(.43+.31*fract(v.z));
          v.y=mod(v.y+((kind==4.||kind==5.)?-t:t),13.);
          v.x+=1.2*sin(t+v.z);v.z+=cos(t+v.x);
          fade=sin(v.y*.241)*smoothstep(6.,14.,length(v.xz));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
          gl_PointSize=(1.6+4.*fract(v.z))*.85;
        }`,
      fragmentShader:`varying float fade;uniform vec3 light;
        void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(light,fade*(1.-smoothstep(.04,.5,d)));}`}));
    group.add(sparks);
    return {group,spec,update(t,immediate=false){
      if(start===null)start=t;
      uniforms.time.value=t;
      uniforms.opened.value=(t-start)*1.44;
      arrival.visible=!immediate&&uniforms.opened.value<1;
    },dispose(){
      group.removeFromParent();
      sheet.dispose();mist.dispose();dots.dispose();sparks.material.dispose();
      for(const child of group.children)if(child.material!==mist&&child!==sparks){
        child.geometry.dispose();child.material.dispose();
      }
    }};
  }
  root.InkDomains={byId,create,radius};
})(window);
