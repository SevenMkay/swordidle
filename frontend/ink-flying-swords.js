// 飞剑十式。位置与运动以施法者、目标连线为基准，三维模型和 Canvas 共用轨迹。
(function(root){
  'use strict';
  const formations={
    metal_l1_c: { count:9, shape:'wedge', life:1.16, size:1.06 },
    metal_l3_c: { count:18, shape:'gate', life:1.46, size:1.11 },
    wood_l1_c: { count:6, shape:'swallows', life:1.26, size:0.97 },
    wood_l3_c: { count:12, shape:'petals', life:1.43, size:1.16 },
    water_l1_c: { count:12, shape:'current', life:1.25, size:0.73 },
    water_l3_c: { count:16, shape:'helix', life:1.36, size:0.69 },
    fire_l1_c: { count:8, shape:'comets', life:1.22, size:1 },
    fire_l3_c: { count:14, shape:'wings', life:1.41, size:1.07 },
    earth_l1_c: { count:8, shape:'compass', life:1.23, size:1.17 },
    earth_l3_c: { count:15, shape:'rampart', life:1.44, size:1.08 },
  };
  const {sin,cos,PI}=Math,TAU=PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(x){
    x=clamp(x);
    return x*x*(3-2*x);
  }
  const ramp=(x,a,b)=>smooth((x-a)/(b-a));
  const lerp=(x,y,t)=>x+(y-x)*t;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const step=(p,v,d)=>[p[0]+d*v[0],p[1]+d*v[1],p[2]+d*v[2]];
  function unit(v){
    const n=Math.hypot(...v);
    return n>.00001 ? [v[0]/n,v[1]/n,v[2]/n] : [0,-1,0];
  }

  // Shape a single faceted jian. Local +Y is the flight direction, the tip is
  // the origin. Parts share one material; each instance supplies its own ink.
  function blades(parent){
    const T=root.THREE,xyz=[],tone=[];
    function tri(a,b,c,k){
      xyz.push(...a,...b,...c);
      tone.push(k,k,k);
    }
    function quad(a,b,c,d,k){
      tri(a,b,c,k);tri(a,c,d,k);
    }
    function band(y,h,r,R,k,n=8){
      const point=(j,u,t)=>[cos(j*TAU/n)*u,t,sin(j*TAU/n)*u];
      for(let j=0;j<n;j++)quad(point(j,r,y),point(j+1,r,y),point(j+1,R,y+h),point(j,R,y+h),k);
    }
    for(const s of [-1,1])for(const f of [-1,1]){
      const tip=[0,0,0],crest=[0,-.31,f*.059],root=[0,-1.49,f*.071];
      const edge=[s*.093,-.31,0],base=[s*.136,-1.49,0];
      const face=[s*.073,-.31,f*.021],shoulder=[s*.107,-1.49,f*.018];
      tri(tip,crest,face,s*f===1?2:1);
      quad(crest,face,shoulder,root,s*f===1?2:1);
      tri(tip,face,edge,3);
      quad(face,edge,base,shoulder,3);
      // Gold swallow-tail guard and the small inlaid rune down the spine.
      const hook=[.337*s,-1.315,0],elbow=[.235*s,-1.538,.05*f];
      tri(hook,elbow,[0,-1.48,.09*f],4);
      tri([0,-1.48,.09*f],elbow,[0,-1.63,.065*f],5);
      tri(hook,elbow,[.235*s,-1.538,0],5);
      tri([0,-.82,.072*f],[s*.031,-1.21,.067*f],[0,-1.425,.078*f],3);
    }
    band(-1.59,.15,.09,.145,4);
    band(-1.94,.37,.05,.053,0);
    for(let j=0;j<3;j++)band(-1.89+j*.111,.035,.056,.058,5);
    band(-2.11,.105,.01,.109,4);band(-2.005,.084,.109,.046,5);
    band(-1.605,.097,.02,.139,1,4);band(-1.508,.115,.139,.008,2,4);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('pigment',new T.Float32BufferAttribute(tone,1));
    geo.computeVertexNormals();
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,
      vertexShader:`
        attribute float pigment;
        varying vec3 ink;
        void main(){
          vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
          float shade=.77+.23*abs(dot(n,normalize(vec3(-.38,.64,.81))));
          vec3 c=instanceColor;
          if(pigment<.5)c=vec3(.085,.089,.12);
          else if(pigment<1.5)c=c*.57;
          else if(pigment<2.5)c=mix(c,vec3(1.),.69);
          else if(pigment<3.5)c=vec3(1.24,1.19,1.06);
          else if(pigment<4.5)c=vec3(1.13,.84,.37);
          else c=vec3(.59,.29,.13);
          ink=c*shade;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}`
    });
    // Five concurrent casts, sharing one upload and one draw call.
    const capacity=5*Math.max(...Object.values(formations).map(f=>f.count));
    const mesh=new T.InstancedMesh(geo,mat,capacity);
    mesh.name='飞剑·列阵';
    mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(mesh);
    const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),side=new T.Vector3();
    const mat4=new T.Matrix4(),tint=new T.Color();
    function place(tip,v,size,c,angle){
      if(mesh.count>=capacity)return;
      y.fromArray(v);
      // Choose a roll reference that preserves the blade silhouette for steep dives.
      side.set(cos(angle),0,sin(angle));
      if(Math.abs(side.dot(y))>.92)side.set(0,1,0);
      z.crossVectors(side,y).normalize();
      x.crossVectors(y,z);
      x.multiplyScalar(1.09*size);y.multiplyScalar(size);z.multiplyScalar(size);
      mat4.makeBasis(x,y,z).setPosition(...tip);
      mesh.setMatrixAt(mesh.count,mat4);
      mesh.setColorAt(mesh.count++,tint.setHex(c));
    }
    return {
      begin(){mesh.count=0;mesh.visible=false;},
      place,
      finish(){
        if(!mesh.count)return;
        mesh.visible=true;
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    };
  }

  // Forward, height, lateral offset in the casting frame. The index determines
  // formation spacing, stagger, arc and the moment each individual sword lands.
  function flight(shape,i,n,d){
    const side=i%2?1:-1,pair=Math.floor(i/2),q=i*TAU/n;
    const lane=pair/(n/2-1),k=(i-(n-1)/2);
    switch(shape){
      case 'wedge': {
        const lag=Math.abs(k)*.041;
        return {
          hit:.548+lag,
          path(t){
            const s=ramp(t,.22+lag,.672+lag);
            const spread=ramp(t,0,.19)*(1-ramp(s,.14,.84));
            return [lerp(2.31-.65*Math.abs(k),d+1.43,s),
              1.03+(1.36+.084*Math.abs(k))*spread+sin(s*PI)*.6,
              k*(.94*spread+.078)];
          },
          aim(t){return [1,-.16*ramp(t,.27+lag,.57+lag),-k*(.026+.13*sin(PI*ramp(t,.19+lag,.69+lag)))];}
        };
      }
      case 'gate': {
        const row=i%3,turn=Math.floor(i/3)*PI/3+row*.349,lag=row*.118;
        return {
          hit:.47+lag,
          path(t){
            const s=ramp(t,.293+lag,.498+lag),a=turn+.83*ramp(t,0,.36+lag);
            const r=lerp(3.9-row*.812,2.51-row*.851,s);
            return [d+r*cos(a),lerp(3.89+.63*row+.24*cos(t*7+a),.10,s),r*sin(a)];
          },
          aim(t){return [-.092*cos(turn+.83),-1,-.092*sin(turn+.83)];}
        };
      }
      case 'swallows': {
        const lag=pair*.064;
        return {
          hit:.449+lag,
          path(t){
            const s=clamp((t-lag)/.85),loop=TAU*s;
            return [(d+1.02)*(.5-.5*cos(loop)),1.19+.46*pair+1.13*sin(loop)**2,
              side*(3.48-.444*pair)*sin(loop)];
          }
        };
      }
      case 'petals':
        return {
          hit:.67+i%2*.08,
          path(t){
            const a=q+.94*ramp(t,0,.72);
            const close=ramp(t,.446+i%2*.079,.705+i%2*.079);
            const radius=(1-close)*ramp(t,0,.28)*(i%2?2.19:3.39)+.21;
            return [d+cos(a)*radius,.58+(.57+(i%2)*.96)*sin(t*PI),radius*sin(a)];
          },
          aim(t){
            const a=q+.94*ramp(t,0,.72);
            return [-cos(a),-.43-.39*(i%2),-sin(a)];
          }
        };
      case 'current':
        return {
          hit:.48+i*.034,
          path(t){
            const s=clamp((t+.065-i*.034)/.619);
            return [-.99+(d+2.2)*s,1.45+.84*sin(PI*3*s+.4),3.37*sin(TAU*s)*sin(PI*s)**.48];
          }
        };
      case 'helix':
        return {
          hit:.514+pair*.041,
          path(t){
            const s=clamp((t+.077-pair*.041)/.648);
            const a=s*TAU*1.32+side*PI/2;
            const r=(.39+1.55*sin(PI*s))*(1-ramp(s,.8,1));
            return [lerp(-1.41,d+.88,s),1.69+.78*r*sin(a),1.42*r*cos(a)];
          }
        };
      case 'comets':
        return {
          hit:.49+pair*.087,
          path(t){
            const u=clamp((t+.064-pair*.087)/.603);
            return [d*u,1.08+sin(PI*u)*(5.5-2.9*lane),
              side*(.24+sin(PI*u)*(1.47+lane*2.17))];
          }
        };
      case 'wings':
        return {
          hit:.566+pair*.034,
          path(t){
            const flap=ramp(t,0,.257),s=ramp(t,.325+pair*.034,.604+pair*.034);
            const h=flap*(1-s),r=1.11+lane*4.38;
            return [lerp(.36-1.68*lane,d+.28,s),1.1+h*(1.94+2.18*lane**1.74)+1.31*sin(PI*s),
              side*(r*h+.27+sin(s*PI)*1.79)];
          },
          aim(t){
            const s=ramp(t,.294+pair*.033,.481+pair*.033);
            return [lerp(-.16-.24*lane,1,s),lerp(1,-.33-lane*.38,s),side*lerp(.08+.53*lane,-.41,s)];
          }
        };
      case 'compass':
        return {
          hit:.63+i%2*.076,
          path(t){
            const s=ramp(t,.418+i%2*.076,.651+i%2*.076);
            const radius=lerp(i%2?3.21:3.74,.19,s);
            return [d+cos(q)*radius,lerp(.13,2.84,ramp(t,i%2*.054,.305))*(1-s*.74),radius*sin(q)];
          },
          aim(t){
            const s=ramp(t,.2,.455);
            return [-cos(q)*s,1-1.68*s,-sin(q)*s];
          }
        };
      case 'rampart': {
        const j=i%5-2,row=Math.floor(i/5),lag=row*.091;
        return {
          hit:.536+lag,
          path(t){
            const s=ramp(t,.313+lag,.586+lag);
            const h=ramp(t,0,.175+lag);
            return [lerp(2.01-.98*row-.24*j*j,d+.92,s),
              lerp(.16,h*(2.12+1.56*row+.48*cos(j)),1-.74*s),j*lerp(1.33,.25,s)];
          },
          aim(t){
            const s=ramp(t,.244+lag,.429+lag);
            return [s,1-s*(1.18+.216*row),-.23*j*s];
          }
        };
      }
    }
  }

  function create(parent){
    const models=parent?blades(parent):null;
    const zero=[0,0,0];
    function draw(e,{stroke,loc,polar,line,circle,arc,main,light,dark,power,ctx,sword}){
      const {a,b,formation:{count,shape, size}}=e,t=e.time/e.life;
      const d=Math.max(.1,Math.hypot(b[0]-a[0],b[2]-a[2]));
      const world=([x,y,z])=>loc(a,x,y+(b[1]-a[1])*clamp(x/d),z);
      const start=ramp(t,0,.22),release=ramp(t,.46,.91);
      const seal=1-ramp(t,.53,.95);
      // A three-stroke brush mark at the caster, then the formation's own seal.
      for(let j=0;j<3;j++){
        arc(a,1.72*start,.18+j*.04,t*4+j*TAU/3,1.83,.075,j===0?.108:.065,j===1?light:main,seal);
      }
      if(shape==='gate'){
        const h=4.66-.7*release;
        for(let j=0;j<3;j++){
          const r=(3.97-.81*j)*start;
          circle(b,r,h+.22*j,main,.072,.81*seal);
          for(let k=0;k<3;k++)arc(b,r+.14,h+.22*j,k*TAU/3+t*(j===1?-2:2),1.49,0,.055,light,seal);
        }
      }else if(shape==='petals'){
        for(let j=0;j<6;j++){
          const q=j*PI/3+.94*ramp(t,0,.72);
          stroke(s=>polar(b,start*(.53+4.22*sin(PI*s)),.21+.59*sin(PI*s)**3,
            q+.45*cos(PI*s)),22,.108,main,power*seal);
        }
        circle(b,1.64*start,.18,light,.069,seal);
      }else if(shape==='compass'){
        for(let j=0;j<8;j++){
          const q=j*PI/4,r=3.9*start;
          line(polar(b,r,.16,q),polar(b,r,.16,q+PI/4),.084,light,seal);
          line(polar(b,r,.16,q),polar(b,r*.71,.16,q),.14,main,seal);
          arc(b,r*.76,.18,q+.04,.7,0,.092,main,seal);
        }
      }else if(shape==='wings'||shape==='rampart'){
        for(const side of [-1,1]){
          for(let j=0;j<3;j++){
            stroke(s=>shape==='wings'
              ? loc(a,-s*s*1.3,1.06+start*(2.97*s*s-.54*j*s),side*start*(5.48*s-.32*j*s))
              : loc(a,2.03-.98*j-1.23*s*s,1.11+j*1.56+.47*start-.61*s*s,side*3.26*s*start),
              15,.115,j===1?light:main,power*seal);
          }
        }
      }

      for(let i=0;i<count;i++){
        const {path,aim,hit}=flight(shape,i,count,d);
        const pair=Math.floor(i/2);
        const appear=shape==='current'?i*.034-.065:shape==='helix'?pair*.041-.077:
          shape==='comets'?pair*.087-.064:shape==='swallows'?pair*.064:0;
        const end=shape==='swallows'?.85+pair*.064:shape==='gate'?.88:hit+.04;
        const scale=size*ramp(t,appear,appear+.101)*(1-ramp(t,end-.018,end+.095));
        if(scale>.003){
          const tip=world(path(t));
          let v=aim?loc(zero,...aim(t)):sub(world(path(t+.006)),world(path(t-.006)));
          if(Math.hypot(...v)<.0001)v=sub(loc(b,0,1,0),tip);
          v=unit(v);
          const tail=step(tip,v,-2.11*scale);
          if(ctx)sword(tip,tail,scale,main);
          else models.place(tip,v,scale,main,e.aim+1.3+i*.098);
          // Follow the curve back in time. The narrow thread continues past
          // the hilt even when the blade is hovering before launch.
          const trail=shape==='swallows'||shape==='comets'?.207:shape==='current'||shape==='helix'?.083:.131;
          const ribbon=s=>step(world(path(Math.max(0,t-trail*(1-s)))),v,-scale*(2.82-2.61*s));
          stroke(ribbon,10,.184*scale,main,power*.94,.75);
          stroke(s=>loc(ribbon(s),0,.105*scale,.129*scale*sin(PI*s+i)),7,.046*scale,light,power*.94);
          if(!ctx)line(tip,step(tip,v,-1.46*scale),.192*scale,main,.57);
          // Flecks of dry ink and sparks shed by the hilt. Keep their phase
          // deterministic so the preview can be scrubbed in either direction.
          for(let j=0;j<3;j++){
            const u=(t*2.61+i*.618+j/3)%1,q=i*2.4+j*3.67+t;
            const p=polar(tail,(.11+.54*u)*scale,scale*u*(.63+sin(q)),q);
            const len=(.13+.43*(1-u))*scale;
            stroke(s=>step(p,v,-len*(s+u*2)),2,.063*scale,j===2?dark:light,
              power*sin(PI*u),.66,j!==2);
          }
          const glint=Math.max(0,cos(t*18-i*1.63))**6*scale;
          if(glint>.05){
            const p=step(tip,v,-.28*scale);
            line(loc(p,0,-.54*glint),loc(p,0,.54*glint),.064,light,.93);
            line(loc(p,-.31*glint,0,-.31*glint),loc(p,.31*glint,0,.31*glint),.071,light,.91);
          }
        }
        const impact=(t-hit)/.17;
        if(impact>0&&impact<1){
          const p=world(path(hit));
          for(let j=0;j<3;j++){
            const turn=i*2.4+j*TAU/3;
            const spark=s=>polar(p,s*(1.59+.34*sin(i)),s*(1.32+.59*cos(j+i))-s*s*.9,turn);
            line(spark(impact*.84),spark(.39+.61*impact),.122,j===1?main:light,1-impact);
          }
        }
      }
      // The expanding wake continues after the last sword has vanished.
      if(release>0){
        const r=.55+release*(e.crit||e.react?4.46:3.17);
        for(let j=0;j<3;j++){
          const q=j*TAU/3+t*2;
          arc(b,r,.23,q,1.69,.11,.166,main);
          arc(b,r+.21,.24,q-.09,1.37,.1,.074,light);
        }
      }
    }
    return {draw,begin:()=>models?.begin(),finish:()=>models?.finish()};
  }
  root.InkFlyingSwords={formations,create};
})(window);
