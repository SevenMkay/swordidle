// 云气与天象。运行时和山河游览共用一套时序，水面、山石和屋顶读同一组参数。
(function(root){
  'use strict';
  const T=root.THREE, TAU=Math.PI*2, {sin,cos,abs,max,min}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)), fract=x=>x-Math.floor(x);
  const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const skies={
    clear:{name:'风和日暖'},
    rain:{name:'江南烟雨',cloud:.38,fog:.35,rain:.58,wind:.27},
    downpour:{name:'风急骤雨',cloud:.81,fog:.32,rain:1,wind:1},
    snow:{name:'寒江飞雪',cloud:.26,fog:.45,snow:.78,wind:.32},
    blizzard:{name:'朔风吹雪',cloud:.55,fog:.82,snow:1,wind:1.45},
    overcast:{name:'黑云压城',cloud:.97,fog:.16,wind:.66},
    mist:{name:'云海漫山',fog:1,wind:.23},
    storm:{name:'惊雷夜雨',cloud:.94,rain:.81,wind:.85,bolt:1,period:4.9},
    array:{name:'八方雷阵',cloud:.82,bolt:2,period:2.65,wind:.68},
    tribulation:{name:'九霄雷劫',cloud:1,rain:.43,bolt:3,period:5.8,wind:1},
    petals:{name:'落英花潮',fog:.18,wind:.64,drift:3},
    embers:{name:'赤烬焚风',cloud:.56,wind:.69,drift:4},
    meteor:{name:'星陨如雨',cloud:.52,wind:.23,drift:5},
    aurora:{name:'天河流光',cloud:.34,wind:.21,drift:6}
  };
  const styles={natural:'本色',ink:'松烟留白',jade:'石青石绿',amber:'金笺暮照',moon:'月下灯火'};
  const storage='swordidle.weather.v1';
  const defaults={weather:'clear',style:'natural',intensity:1,wind:1,
    soft:!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
  let config={...defaults},override=false,serial=0,startAt=0;
  function restart(offset=0){startAt=offset;serial++;}
  const snapshot=()=>({...config});
  function set(next={},persist=false){
    if(!next||typeof next!=='object')return snapshot();
    const prev=config.weather;
    if(Object.hasOwn(skies,next.weather))config.weather=next.weather;
    if(Object.hasOwn(styles,next.style))config.style=next.style;
    if(Number.isFinite(next.intensity))config.intensity=clamp(next.intensity);
    if(Number.isFinite(next.wind))config.wind=clamp(next.wind,-1.5,1.5);
    if(typeof next.soft==='boolean')config.soft=next.soft;
    if(prev!==config.weather)restart();
    if(persist)try{root.localStorage.setItem(storage,JSON.stringify(config));}catch(_){}
    return snapshot();
  }
  function trial(active){if(override!==!!active){override=!!active;restart();}}
  const delay=[0,.8,1.09,2.32];
  function strike(peak=false){
    const kind=override?3:skies[config.weather].bolt;
    if(kind)restart(peak?delay[kind]+(kind===2?.31:.045):0);
  }
  function options(key){
    const obj=key==='weather'?skies:styles;
    return Object.entries(obj).map(([id,v])=>'<option value="'+id+'"'+
      (config[key]===id?' selected':'')+'>'+(v.name||v)+'</option>').join('');
  }
  function settings(){
    const row=(name,key,content)=>'<label class="v2-zen-row">'+name+
      '<select class="settings-input" style="width:56%;max-width:166px" data-sky="'+key+'">'+content+'</select></label>';
    const choices=(key,list)=>list.map(([v,l])=>'<option value="'+v+'"'+(config[key]===v?' selected':'')+'>'+l+'</option>').join('');
    return '<div class="v2-zen-sec-title">山河天象</div><div class="v2-zen-rows">'+
      row('天气','weather',options('weather'))+row('画风','style',options('style'))+
      row('浓淡','intensity',choices('intensity',[[.38,'轻'],[.68,'中'],[1,'浓']]))+
      row('风向','wind',choices('wind',[[-1,'向左'],[0,'无风'],[1,'向右']]))+
      '<label class="v2-zen-row">减弱雷光与动效<input type="checkbox" data-sky="soft" '+(config.soft?'checked':'')+'></label></div>';
  }
  if(root.document){
    if(!document.querySelector('[data-sky-preview]')){
      try{set(JSON.parse(root.localStorage.getItem(storage)));}catch(_){}
    }
    document.addEventListener('change',e=>{
      const k=e.target.dataset?.sky;
      if(!k||!Object.hasOwn(defaults,k))return;
      set({[k]:k==='soft'?e.target.checked:typeof defaults[k]==='number'?+e.target.value:e.target.value},true);
    });
  }
  const snow={value:0},rain={value:0};
  function roof(mat){
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{uSnow:snow,uRain:rain});
      s.fragmentShader='uniform float uSnow,uRain;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float wet=diffuseColor.g;
        diffuseColor.rgb*=1.-.27*uRain;
        diffuseColor.rgb+=uRain*vec3(.04,.085,.12)*smoothstep(.09,.26,wet);
        float ridge=.52+.28*sin(22.*vUv.x+4.*sin(7.*vUv.y))+.2*sin(55.*vUv.x-21.*vUv.y);
        float cover=smoothstep(.005,.15,wet+ridge*.066)*uSnow;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.87,.94)*(.64+wet+ridge*.21),cover*.94);
      `);
    };
    mat.customProgramCacheKey=()=>'ink-roof-weather';
  }
  // The preview can scrub the exact same charge, discharge and afterglow used in play.
  function sample(clock,t){
    const sky=override?skies.tribulation:config.intensity?skies[config.weather]:skies.clear;
    const k=override?1:config.intensity;
    if(clock.serial!==serial||t<clock.start){clock.start=t-startAt;clock.serial=serial;}
    const time=t-clock.start, period=sky.period||6,cycle=Math.floor(time/period);
    const phase=time-cycle*period,kind=sky.bolt||0;
    const age=phase-delay[kind];
    const charge=kind?clamp(phase/delay[kind])*(1-clamp(age/1.16)):0;
    const pulse=kind&&age>=0?Math.exp(-age*(kind===3?2.3:3.8)):0;
    const flash=pulse*(config.soft?.09:1);
    const cloud=(sky.cloud||0)*k*(kind===3?.65+.35*charge:1);
    snow.value=(sky.snow||0)*k;
    rain.value=(sky.rain||0)*k;
    return {sky,k,time,cycle,kind,age,charge,pulse,flash,cloud,fog:(sky.fog||0)*k,
      wind:config.wind*(sky.wind||0)*(config.soft?.51:1),drift:sky.drift||(sky.rain?1:sky.snow?2:0)};
  }

  // Brushes are generated lazily. Each fork tapers independently of its parent.
  function paper(w,h=w){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
  }
  function lightning(seed){
    const c=paper(768),rnd=random(seed);
    const segments=[];
    function fork(x,y,X,Y,width,depth){
      const span=Math.hypot(X-x,Y-y),n=Math.ceil(span/11);
      let a=x,b=y,displacement=0;
      for(let i=1;i<=n;i++){
        const f=i/n;
        displacement=displacement*.78+(rnd()-.5)*min(64,span*.21);
        const xx=x+(X-x)*f+displacement*sin(Math.PI*f)**.43;
        const yy=y+(Y-y)*f+sin(Math.PI*f)*(rnd()-.5)*14;
        segments.push([a,b,xx,yy,width*(1-f*.51)*(.7+rnd()*.67)]);
        if(depth&&i>1&&f<.9&&rnd()<.22){
          const dx=(rnd()<.5?1:-1)*min(180,span*.46)*(.28+.72*rnd());
          fork(xx,yy,clamp(xx+dx,28,740),min(746,yy+abs(dx)*(.46+1.07*rnd())),width*.41,depth-1);
        }
        a=xx;b=yy;
      }
    }
    fork(384,4,384,762,5.4,2);
    c.lineCap='round';
    for(const [scale,color] of [[8,'rgba(73,95,255,.095)'],[3,'rgba(142,163,255,.4)'],[1,'#f8fdff']]){
      c.strokeStyle=color;
      for(const [x,y,X,Y,w] of segments){
        c.lineWidth=w*scale;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
      }
    }
    return c.canvas;
  }
  function seal(){
    const c=paper(1024);
    c.translate(512,512);c.strokeStyle=c.fillStyle='#fff';
    c.shadowColor='#b7cbff';c.shadowBlur=6;
    function ring(r,w,a=0,b=TAU){
      c.lineWidth=w;c.beginPath();c.arc(0,0,r,a,b);c.stroke();
    }
    for(const r of [132,143,214,303,317,407,413,462,466])ring(r,r===407?4:1.65);
    for(let i=0;i<96;i++){
      c.rotate(TAU/96);c.fillRect(-1,419,i%3?2:4,i%3?14:33);
    }
    for(let j=0;j<8;j++){
      c.rotate(TAU/8);
      // Eight trigrams, framed by the interlocking eight-point star.
      const bits=[7,3,5,1,0,4,2,6][j];
      for(let i=0;i<3;i++){
        const y=336+i*21;
        if(bits&(1<<i))c.fillRect(-46,y,92,10);
        else {c.fillRect(-46,y,39,10);c.fillRect(7,y,39,10);}
      }
      c.beginPath();c.moveTo(0,299);c.lineTo(-211,-211);c.lineWidth=2;c.stroke();
      c.beginPath();c.moveTo(0,299);c.lineTo(211,-211);c.stroke();
      ring(450,5,.02,.30);ring(493,1.8,.15,.42);
      c.save();c.translate(0,264);ring(9,3);ring(3,4);c.restore();
      c.rotate(TAU/16);c.fillRect(-1,317,2,161);
      for(let i=0;i<5;i++)c.fillRect(-10+i*1.6,360+i*7,20-i*3.2,2);
      c.rotate(-TAU/16);
    }
    return c.canvas;
  }
  // Periodic value noise with precomputed octaves. One sample provides an entire cloud bank.
  function clouds(){
    const n=512,c=paper(n),img=c.createImageData(n,n),rnd=random(7129);
    const weights=new Float32Array(n*n);
    for(let m=8,amp=.46;m<=n;m*=2,amp*=.56){
      const lattice=Float32Array.from({length:m*m},rnd);
      for(let y=0,k=0;y<n;y++){
        const v=y*m/n,j=Math.floor(v),a=m*j,b=m*((j+1)%m),g=fract(v)**2*(3-2*fract(v));
        for(let x=0;x<n;x++,k++){
          const u=x*m/n,i=Math.floor(u),l=(i+1)%m,f=fract(u)**2*(3-2*fract(u));
          weights[k]+=amp*((1-g)*((1-f)*lattice[a+i]+f*lattice[a+l])+g*((1-f)*lattice[b+i]+f*lattice[b+l]));
        }
      }
    }
    for(let i=0;i<n*n;i++){
      const v=clamp((weights[i]-.5)*1.38+.5);
      img.data[4*i]=img.data[4*i+1]=img.data[4*i+2]=255*v;img.data[4*i+3]=255;
    }
    c.putImageData(img,0,0);
    return c.canvas;
  }

  const wash=`
    varying vec2 uv0;
    uniform sampler2D sceneTex,noiseTex,boltTex;
    uniform vec2 size,hit,seat[8];
    uniform float time,k,wind,cloud,fog,snow,rain,charge,flash,pulse,age;
    uniform int style,kind,drift;
    uniform bool playing;
    uniform vec3 tribColor;
    uniform int realm;
    const vec3 lum=vec3(.299,.587,.114);
    float fb(vec2 p){return texture2D(noiseTex,p).r;}
    float paper(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float line(float d,float w){return 1.-smoothstep(0.,w,abs(d));}
    vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
    vec3 branch(vec2 pos,vec2 foot,vec2 head,float spread,float id){
      float y=(pos.y-foot.y)/max(.08,head.y-foot.y);
      float x=(pos.x-mix(foot.x,head.x,y))/spread;
      if(y<0.||y>1.||abs(x)>.56)return vec3(0.);
      float fade=smoothstep(0.,.04,y)*(1.-smoothstep(.83,1.,y));
      float seed=id*3.14+floor(time/(kind==3?5.8:kind==2?2.65:4.9));
      x+=sin(3.14159*y)*(.056*sin(seed*4.4+y*9.)+.019*sin(44.*y+seed*5.)+.006*sin(132.*y+seed));
      y+=sin(3.14159*y)*.23*cos(seed);
      vec4 bolt=texture2D(boltTex,vec2(x+.5,y));
      return bolt.rgb*bolt.a*fade*line(max(abs(x)-.42,0.),.074);
    }
    void main(){
      vec2 u=uv0,px=1./size,ratio=vec2(size.x/size.y,1.);
      vec2 p=(u-.5)*ratio;
      vec4 scene=texture2D(sceneTex,u);
      vec3 c=scene.rgb;
      float l=dot(c,lum),grain=paper(gl_FragCoord.xy)-.5;
      float red=smoothstep(.06,.39,c.r-c.g)*smoothstep(.06,.25,c.r-c.b);
      float lantern=smoothstep(.42,.81,c.r)*smoothstep(.08,.38,c.r-c.b);
      float rim=clamp(dot(u-.5,u-.5)*2.25,0.,1.);
      if(style==1||style==2||style==3){
        vec3 n=texture2D(sceneTex,u+px*vec2(1.32,.64)).rgb;
        vec3 m=texture2D(sceneTex,u-px*vec2(.64,1.32)).rgb;
        float ink=clamp(max(l-dot(n,lum),l-dot(m,lum))*1.4,0.,.68);
        float y=clamp((l-.51)*1.16+.51-ink*.48,0.,1.);
        if(style==1){
          vec3 soot=mix(vec3(.069,.093,.093),vec3(.992,.973,.904),smoothstep(-.13,1.,y));
          c=mix(soot,c,red*.86+.056);
        }else if(style==2){
          vec3 stone=mix(vec3(.055,.133,.204),vec3(.115,.532,.49),smoothstep(.06,.62,y));
          stone=mix(stone,vec3(.998,.965,.773),smoothstep(.48,.96,y));
          c=mix(c,stone,.67-.55*red)+vec3(.32,.16,.032)*lantern;
        }else{
          vec3 gold=mix(vec3(.158,.105,.095),vec3(.93,.57,.29),smoothstep(.04,.81,y));
          gold=mix(gold,vec3(1.,.957,.741),smoothstep(.64,.99,y));
          c=mix(c,gold,.57)+vec3(.11,.055,.02)*smoothstep(.21,1.32,u.y+u.x*.8);
        }
        c+=grain*.047-ink*.083;
      }
      if(style==4||drift>=5){
        float power=style==4?1.:k;
        vec3 dusk=c*vec3(.33,.52,.73)+vec3(.008,.034,.098)*l;
        c=mix(c,dusk+vec3(.72,.317,.062)*lantern+vec3(.26,.081,.04)*red,power);
      }
      vec2 q=p*vec2(.57,1.03)-vec2(wind*time*.031,time*.006);
      float shadow=fb(q*.47+2.3),f=fb(q+shadow*.15);
      float w=fb(q*vec2(.74,1.53)+f*.19+time*.011);
      vec2 center=hit*ratio;
      // Preserve the focal character and avoid losing scene labels inside the darkest cloud.
      float protect=playing ? 1.-smoothstep(.03,.165,length((p-center-vec2(0.,.08))*vec2(1.45,.82))) : 0.;
      vec2 eye=vec2(center.x,.349);
      vec2 d=(p-eye)*vec2(1.,2.77);
      float r=length(d);
      if(kind>=2){
        vec2 spiral=turn(d,r*2.85-time*.59);
        float curl=fb(spiral*.61+f*.112+1.1);
        w=mix(w,curl,1.-smoothstep(.38,.94,r));
      }
      float top=smoothstep(.47,1.08,u.y+.32*(w-.49)+.23*(f-.48)+rim*.07);
      float low=smoothstep(.18,.88,rim)*smoothstep(.27,.75,w);
      float mist=clamp(top*1.16+low*.44+.26*(1.-smoothstep(.12,.22,abs(p.y-.18+(w-.5)*.17))),0.,1.);
      vec3 dark=vec3(.039,.069,.115),lit=vec3(.62,.74,.82);
      if(kind==3){dark=vec3(.069,.048,.136);lit=vec3(.71,.65,1.);}
      if(realm>=0){
        lit=mix(tribColor,vec3(1.),.18);
        dark=vec3(.021,.027,.066)+tribColor*.081;
      }
      if(drift==4){dark=vec3(.23,.037,.03);lit=vec3(1.,.47,.14);}
      if(cloud>0.){
        float weight=cloud*(.65+.46*shadow+.18*rim);
        vec3 shade=c*vec3(.29,.42,.57)+dark*.53;
        if(drift==4)shade=c*vec3(.79,.39,.24)+dark*.38;
        c=mix(c,shade,weight);
        c+=cloud*(vec3(.37,.13,.02)*lantern+.075*l*(1.-shadow));
        vec3 bank=mix(dark,lit,.021+.44*pow(1.-w,2.)+.16*(1.-f));
        if(kind>=2){
          float swirl=fb(turn(d,r*5.-time*.46)*.75+f*.29);
          bank+=lit*(.18-.33*swirl)*line(r-.31,.42);
        }
        bank+=lit*line(w-.4,.045)*.039;
        c=mix(c,bank,clamp(top*1.64+low*.42,0.,1.)*min(playing?.78:1.,cloud*1.31));
      }
      if(rain>0.)c+=vec3(.29,.47,.54)*rain*max(0.,w-.6)*(1.-top)*.37;
      if(fog>0.||snow>0.){
        vec3 air=mix(vec3(.975,.981,.933),vec3(.797,.882,.968),min(1.,rain+snow*1.45));
        c=mix(c,air,clamp((.06+.83*mist+.12*f)*fog+snow*(.08+.128*w),0.,.94));
      }
      if(drift>=5){
        if(drift==5){
          // Shear into coordinates along the comet tails. One sample per lane.
          float shear=wind*5.7;
          vec2 lane=vec2(p.x+shear*p.y,p.y);
          for(int i=0;i<2;i++){
            float width=i==0?.22:.13;
            float col=floor(lane.x/width);
            float phase=time*(.53+.21*paper(vec2(col,6.)))+paper(vec2(col,3.+width))*4.;
            float id=paper(vec2(col+width,floor(phase)));
            float head=.67-fract(phase)*1.32;
            vec2 pos=vec2(lane.x-(col+.1+.8*id)*width-shear*(p.y-head),p.y-head);
            vec2 axis=normalize(vec2(-shear,1.));
            float along=dot(axis,pos),side=abs(dot(vec2(-axis.y,axis.x),pos));
            float fade=smoothstep(-.3,.2,head)*smoothstep(.0,.28,id);
            float tail=(line(side,.0029)+.18*line(side,.013))*line(along-.006,.14+.29*id)*step(-.001,along);
            float core=line(length(pos),.009)+.6*line(length(pos),.024);
            vec3 tint=mix(vec3(.45,.81,1.),vec3(1.,.73,.37),id*id);
            c+=k*fade*tint*(.95*tail+core);
          }
        }else for(int i=0;i<3;i++){
          float a=float(i);
          float band=.87-.078*a+.104*sin(3.8*p.x+.56*a+time*.28)+.05*sin(7.4*p.x-a);
          float v=band-u.y;
          float curtain=fb(vec2(p.x*2.07-time*.052,a*.73+v*.1));
          float rays=fb(vec2(p.x*13.+time*.2,v*.43+a));
          float aurora=line(v,.181)*(.36+.73*curtain+.37*rays)*smoothstep(-.18,.021,v);
          vec3 tint=mix(vec3(.14,.88,.69),vec3(.55,.34,.87),a*.46);
          c+=tint*k*(realm>=8?.245:.476)*aurora;
        }
        for(int j=0;j<2;j++){
          vec2 cell=p*(j==0?32.:65.);
          float h=paper(floor(cell));
          float star=line(length(fract(cell)-.5),.083);
          c+=vec3(.8,.97,1.)*step(.89,h)*star*k*(.65+.35*sin(h*123.+time*2.))*u.y;
        }
      }
      if(kind>0){
        vec3 light=kind==3?vec3(.69,.53,1.):vec3(.36,.74,1.);
        if(realm>=0)light=tribColor;
        if(realm>=8){
          vec3 prism=.56+.44*cos(vec3(0.,2.,4.)+time*1.35+5.*p.x+2.*w);
          light=mix(light,prism,realm==9?.81:.29);
          c+=k*charge*prism*line(r+.044*w-.35,.043)*.38;
        }
        if(kind>=2){
          float core=length(d)+.032*(f-.5);
          float vortex=exp(-core*6.)*(.12+.57*charge+.44*flash);
          if(realm>=0)vortex*=.48;
          c+=light*k*(vortex*(.31+1.25*w)+line(core-.19,.022)*.25*charge+
            line(core-.238,.009)*.27*charge+line(core-.305,.058)*.18);
          c+=light*charge*k*(.036+.075*shadow)*top;
        }
        if(pulse>.003){
          vec2 point=center;
          vec2 source=eye;
          if(kind==1){point.x+=.26*sin(floor(time/4.9)*4.71+1.);source.x=point.x+.14;source.y=.56;}
          float amp=sqrt(pulse)*k;
          vec3 arc=vec3(0.);
          if(kind==2){
            for(int j=0;j<8;j++){
              float a=float(j);
              float delay=age-mod(a,4.)*.089;
              if(delay<0.)continue;
              vec2 edge=seat[j]*ratio;
              vec2 start=eye+vec2((edge.x-center.x)*.49,.031*sin(a*3.6));
              arc+=light*exp(-length((p-start)*vec2(1.,1.6))*35.)*.25;
              float peak=exp(-delay*3.2)*min(1.,sqrt(pulse)*exp(age*1.9));
              arc+=branch(p,edge,start,mod(a,2.)==0.?.35:-.32,a)*peak;
              arc+=light*exp(-length((p-edge)*vec2(1.,2.))*33.)*.97*peak;
            }
            amp=k;
          }else{
            arc=branch(p,point,source,.64,.38);
            if(kind==3){
              for(int j=0;j<4;j++){
                float a=float(j);
                if(realm>=0 && (realm<2 || (realm<5&&j>1)))continue;
                float side=(realm>=0&&realm<5)?a*2.-1.:a-1.5;
                vec2 edge=center+vec2(side*.063,-.006+.016*sin(a*4.1));
                vec2 start=eye+vec2(side*.158,.027*cos(a*4.5));
                arc+=light*exp(-length((p-start)*vec2(1.,1.9))*27.)*.56;
                arc+=branch(p,edge,start,sign(side)*.43,a+.14)*(.48+.23*sin(6.*age+a));
              }
            }
          }
          float dist=length(p-point);
          float bloom=exp(-dist*14.)+exp(-length((p-point)*vec2(3.,37.))*2.5);
          float ring=line(length((p-point)*vec2(1.,2.4))-.41*min(age,1.),.013);
          c+=light*(bloom*(kind==2?.13:.58)*amp+.097*flash+.34*ring*pulse)*k;
          if(realm>=0){
            float energy=max(arc.r,max(arc.g,arc.b));
            arc=energy*mix(light,vec3(1.),smoothstep(.38,1.7,energy)*.58);
            c+=arc*amp*1.47*(1.-.61*protect);
          }else c+=arc*amp*vec3(1.09,1.16,1.39)*(1.-.63*protect);
        }
      }
      if(realm>=0){
        // Roll off the cloud highlights without turning the lightning cores gray.
        vec3 high=max(c-.69,vec3(0.));
        c=min(c,vec3(.69))+.35*high/(.35+high);
      }
      if(playing)c=mix(c,scene.rgb,protect*k*.22);
      gl_FragColor=vec4(c*(1.-.13*rim)+grain*.009,scene.a);
    }`;

  // A single batch of depth-tested quads occupies a volume between camera and ground.
  // Recycle each particle at the far edge so it does not follow camera movement.
  function precipitation(uniforms){
    const geo=new T.BufferGeometry(),positions=[],seeds=[],idx=[],rnd=random(3112);
    for(let i=0;i<6500;i++){
      const seed=[rnd(),rnd(),rnd(),rnd()],a=i*4;
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        positions.push(x,y,0);seeds.push(...seed);
      }
      idx.push(a,a+1,a+2,a+2,a+3,a);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));geo.setIndex(idx);
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`
      uniform vec2 size;
      uniform float time,wind,span,k;
      uniform int drift;
      uniform vec3 anchor;
      attribute vec4 seed;
      varying vec2 uv0;
      varying float alpha,hue;
      void main(){
        float h=seed.w;
        float speed=drift==1?.88:drift==4?-.135:drift==5?.51:drift==6?-.036:.126;
        float a=time*(.66+h*.42);
        float x=seed.x+wind*a*(drift==1?.28:drift==5?1.2:.119);
        float z=seed.z;
        if(drift!=1&&drift!=5){
          x+=sin(a*1.84+z*79.)*.017;
          z+=cos(a*1.24+h*62.)*.018;
        }
        vec3 field=vec3(span*1.48,span*.72,span*1.48);
        vec3 rel=fract(vec3(x,seed.y-speed*a,z)-anchor/field)-vec3(.5,.14,.5);
        vec3 origin=anchor+field*rel;
        vec4 mv=viewMatrix*vec4(origin,1.);
        vec4 clip=projectionMatrix*mv;
        float nearFade=smoothstep(.2,.38,-mv.z/span);
        float scale=clamp(span/max(.1,-mv.z),.64,2.4);
        vec2 rad=vec2(.0012,.0015)*(.6+h*1.61);
        float spin=a*2.3+h*56.;
        if(drift==1){rad=vec2(.00121,.039*(.36+h));spin=wind*.37;}
        if(drift==2)rad=vec2(.0036,.0034)*(.61+h*h*1.74);
        if(drift==3)rad=vec2(.0052+.004*abs(cos(spin)),.0046)*(.62+h);
        if(drift==4)rad=vec2(.0046,.0084)*(.5+h);
        if(drift==5){rad=vec2(.0023,.066)*(.4+h);spin=1.01*wind/.23;}
        if(drift==6)rad=vec2(.0032)*(.56+h);
        vec2 s=position.xy*rad;
        s.x=position.x*max(rad.x,.76/size.y);
        s=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*s;
        clip.xy+=s*clip.w*vec2(size.y/size.x,1.)*scale;
        gl_Position=clip;
        uv0=position.xy;hue=h;
        alpha=(.43+.57*h)*nearFade*smoothstep(-.15,.04,rel.y)*(1.-smoothstep(.63,.85,rel.y));
        if(drift==6||drift==4)alpha*=.61+.39*sin(a*5.+h*87.);
      }`,
      fragmentShader:`
      uniform int drift;
      varying vec2 uv0;
      varying float alpha,hue;
      void main(){
        vec2 p=uv0;
        float r=length(p);
        float a=alpha*(1.-smoothstep(.2,1.,r));
        vec3 col=vec3(.99,1.,1.);
        if(drift==1){
          a=alpha*(1.-abs(p.x))*(1.-p.y)*.46;
          col=vec3(.82,.93,1.);
        }
        if(drift==3){
          a=alpha*1.45*(1.-smoothstep(.62,.91,r+abs(p.x)*.14));
          col=mix(vec3(1.,.79,.74),vec3(.77,.12,.22),hue)+.16*p.y;
        }
        if(drift==4||drift==6){
          float fire=1.-smoothstep(.04,.56,r);
          col=drift==4?vec3(1.,.33+fire*.54,.11):vec3(.48+.48*fire,1.,.89);
          a*=1.+fire;
        }
        if(drift==5){
          float head=length((p-vec2(0.,-.88))*vec2(1.,22.));
          a=alpha*(.72*(1.-abs(p.x))*pow(.5-.5*p.y,2.)+1.-smoothstep(.0,1.,head));
          col=mix(vec3(.38,.86,1.),vec3(1.,.96,.68),hue);
        }
        gl_FragColor=vec4(col,a);
      }`});
    const out=new T.Mesh(geo,mat);out.frustumCulled=false;out.renderOrder=2;return out;
  }
  const passes=new WeakMap(),clocks=new WeakMap();
  function makePass(){
    const screen=new T.Scene(),effects=new T.Scene(),zero=new T.Vector2(),point=new T.Vector3();
    const noiseTex=new T.CanvasTexture(clouds());
    noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping;
    const fields={realm:-1,tribColor:new T.Vector3(),playing:true,size:new T.Vector2(),anchor:new T.Vector3(),hit:new T.Vector2(),seat:Array.from({length:8},()=>new T.Vector2()),noiseTex,boltTex:noiseTex,sceneTex:null};
    for(const key of 'style time wind cloud k snow rain fog charge flash pulse age kind drift span'.split(' '))fields[key]=0;
    const uniforms=Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,{value}]));
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:wash}));
    quad.frustumCulled=false;screen.add(quad);
    let drops;
    const bolts=[],circles=[];
    let frame;
    function ring(){
      const mat=new T.MeshBasicMaterial({map:circles[0]?.material.map||new T.CanvasTexture(seal()),
        transparent:true,blending:T.AdditiveBlending,depthWrite:false});
      const m=new T.Mesh(quad.geometry,mat);
      m.rotation.order='YXZ';m.rotation.x=-Math.PI/2;
      effects.add(m);circles.push(m);
    }
    return (renderer,camera,s,anchor,playing)=>{
      const size=renderer.getDrawingBufferSize(uniforms.size.value);
      const glCtx=renderer.getContext?.();
      const hasAlpha=glCtx?.getContextAttributes?.()?.alpha!==false;
      const texFmt=hasAlpha?T.RGBAFormat:T.RGBFormat;
      if(!frame||frame.image.width!==size.x||frame.image.height!==size.y||frame.format!==texFmt){
        frame?.dispose();
        frame=new T.FramebufferTexture(size.x,size.y,texFmt);
        uniforms.sceneTex.value=frame;
      }
      renderer.copyFramebufferToTexture(zero,frame);
      const origin=uniforms.anchor.value.copy(anchor),span=camera.position.distanceTo(origin);
      const {drift,kind,k,time,charge,pulse,cycle}=s;
      for(const key of ['k','wind','cloud','fog','charge','flash','age','kind','drift'])uniforms[key].value=s[key];
      uniforms.pulse.value=pulse*(config.soft?.12:1);
      uniforms.realm.value=s.rite?.stage??-1;
      if(s.rite)uniforms.tribColor.value.fromArray(s.rite.tint);
      uniforms.time.value=time;uniforms.rain.value=s.wet;uniforms.snow.value=s.frost;
      uniforms.style.value=s.rite?0:Object.keys(styles).indexOf(config.style);
      uniforms.span.value=span;
      uniforms.playing.value=playing;
      point.copy(origin).project(camera);uniforms.hit.value.set(point.x*.5,point.y*.5);
      if(kind){
        const j=cycle%5;
        uniforms.boltTex.value=bolts[j]||(bolts[j]=new T.CanvasTexture(lightning(1381+j*1117)));
        if(kind>=2&&!circles.length){ring();ring();}
      }
      for(let i=0;i<circles.length;i++){
        const m=circles[i];
        m.visible=kind>=2;
        if(!m.visible)continue;
        m.position.copy(origin);m.position.y+=span*(i?.014:.005);
        m.rotation.y=(i?1:-1)*time*(config.soft?.08:.26);
        m.scale.setScalar(span*(i?.071:.151)*(.84+.16*charge)*(1+pulse*.07));
        m.material.color.set(i?0xffda81:s.rite?.color||(kind===3?0xb6a2ff:0x67defb));
        m.material.opacity=(.29+charge*.29)*k*(playing?.78:1);
        if(!i&&kind===2){
          m.updateMatrixWorld();
          for(let j=0;j<8;j++){
            const a=TAU*j/8;
            point.set(sin(a)*.74,cos(a)*.74,0).applyMatrix4(m.matrixWorld).project(camera);
            uniforms.seat.value[j].set(point.x*.5,point.y*.5);
          }
        }
      }
      if(!drops&&drift){
        drops=precipitation(uniforms);
        effects.add(drops);
      }
      if(drops)drops.visible=!!drift;
      if(drift){
        const count=[0,6500*s.wet,5360*s.frost,1580*k,2360*k,120*k,750*k][drift];
        drops.geometry.setDrawRange(0,6*Math.round(count*(config.soft?.52:1)));
      }
      // Keep the original depth buffer: flakes disappear behind tiles, seals behind the hero.
      const clear=renderer.autoClear;
      renderer.autoClear=false;
      try{
        renderer.render(screen,camera);
        if(drift||kind>=2)renderer.render(effects,camera);
      }finally{renderer.autoClear=clear;}
    };
  }
  const active=()=>override||config.style!=='natural'||(config.weather!=='clear'&&config.intensity>0);
  // A terrace owns its clock. Only the trial judge can discharge a bolt here.
  function sampleFrame(target,t,rite){
    if(!rite){
      if(!clocks.has(target))clocks.set(target,{});
      const s=sample(clocks.get(target),t);
      s.wet=rain.value;s.frost=snow.value;
      return s;
    }
    const {stage,charge,age,cycle,drift,k,kind}=rite;
    const pulse=age>=0?Math.exp(-age*3.4):0;
    return {rite,time:t,cycle,kind,k,charge,pulse,age,drift,wind:(config.soft?.11:.27),
      flash:pulse*(config.soft?.055:.69),cloud:(.58+.21*charge)*k,fog:.11*k,wet:drift===1?.63*k:0,frost:drift===2?.64*k:0};
  }
  function render(renderer,scene,camera,t,anchor,playing=true,rite=null){
    if(!rite&&!active()){
      rain.value=snow.value=0;
      renderer.render(scene,camera);
      return;
    }
    const s=sampleFrame(renderer,t,rite);
    renderer.render(scene,camera);
    if(!passes.has(renderer))passes.set(renderer,makePass());
    passes.get(renderer)(renderer,camera,s,anchor,playing);
  }

  // Canvas fallback uses the same seeds and clock, with fewer particles.
  let stamp,cloudStamp;
  const forks=[];
  let coloredFork;
  function tintBolt(source,rite){
    if(!rite)return source;
    if(coloredFork?.source===source&&coloredFork.color===rite.color)return coloredFork.canvas;
    const c=paper(source.width);
    c.drawImage(source,0,0);c.globalCompositeOperation='source-atop';
    const ink=c.createLinearGradient(0,0,0,source.height);
    if(rite.stage===9){
      ['#ed95fe','#a491ff','#67faff','#79ffb3','#ffdf68'].forEach((v,i)=>ink.addColorStop(i/4,v));
    }else{ink.addColorStop(0,rite.color);ink.addColorStop(1,'#fff8df');}
    c.fillStyle=ink;c.fillRect(0,0,source.width,source.height);
    coloredFork={source,color:rite.color,canvas:c.canvas};
    return c.canvas;
  }
  function paint(ctx,w,h,t,point,rite=null){
    if(!rite&&!active()){snow.value=rain.value=0;return;}
    const s=sampleFrame(ctx,t,rite),{k,cloud,fog,drift,time,kind,cycle,pulse,charge,wind}=s;
    const {x,y}=point;
    ctx.save();
    const filters={ink:'grayscale(.96) contrast(1.18) sepia(.14)',jade:'hue-rotate(31deg) saturate(1.4)',amber:'sepia(.7) saturate(1.43)',moon:'brightness(.67) saturate(.86)'};
    if(!rite&&filters[config.style]&&'filter' in ctx){
      ctx.filter=filters[config.style];ctx.drawImage(ctx.canvas,0,0,w,h);ctx.filter='none';
    }
    function fill(color,alpha){
      ctx.fillStyle=color;ctx.globalAlpha=clamp(alpha);ctx.fillRect(0,0,w,h);
    }
    if(!rite&&config.style==='moon')fill('#123969',.4);
    fill(drift===4?'#681e10':'#081938',cloud*.73);
    fill('#e2eff9',fog*.29);
    if(cloud||fog){
      const g=ctx.createLinearGradient(0,0,0,h*.58);
      g.addColorStop(0,cloud>fog?'#111831':'#e6f3f8');g.addColorStop(1,'transparent');
      fill(g,max(cloud,fog));
      cloudStamp||=clouds();
      ctx.globalAlpha=.33*max(cloud,fog);ctx.globalCompositeOperation='soft-light';
      const y0=-.34*h;
      for(let i=-1;i<=0;i++)ctx.drawImage(cloudStamp,w*(i+fract(time*.041*wind)),y0,w,.72*h);
      ctx.globalCompositeOperation='source-over';
    }
    if(drift===6){
      ctx.globalCompositeOperation='lighter';
      for(let i=0;i<132;i++){
        const X=w*i/131, Y=h*(.16+.116*sin(i*.053+t*.31)+.036*sin(i*.14));
        const g=ctx.createLinearGradient(0,Y-h*.16,0,Y+h*.13);
        g.addColorStop(0,'transparent');g.addColorStop(.52,'#6dfcd4');g.addColorStop(.8,'#a276ff');g.addColorStop(1,'transparent');
        ctx.globalAlpha=(.37+.14*cos(i*5))*k;ctx.fillStyle=g;ctx.fillRect(X,Y-h*.16,w/130,h*.29);
      }
      ctx.globalCompositeOperation='source-over';
    }
    if(kind>=2){
      stamp||=seal();ctx.save();ctx.translate(x,y);ctx.scale(1,.59);ctx.rotate(time*.26);
      ctx.globalAlpha=k*(.51+.42*charge);ctx.drawImage(stamp,-h*.29,-h*.29,h*.58,h*.58);ctx.restore();
    }
    if(pulse>.003){
      fill(rite?.color||'#ccddff',.17*s.flash*k);
      ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.sqrt(pulse)*k*(config.soft?.32:1);
      const j=cycle%5,b=tintBolt(forks[j]||(forks[j]=lightning(1381+j*1117)),rite);
      const legs=kind===1?1:kind===2?8:rite?.stage<2?1:rite?.stage>=5?5:3;
      for(let i=0;i<legs;i++){
        const q=i*TAU/legs+time*.26;
        const X=x+(kind===2?cos(q)*.21:kind===1?.21*sin(cycle+1):.074*(i-(legs-1)/2))*h;
        const Y=y+(kind===2?sin(q)*.127*h:0);
        if(kind===2&&s.age<(i%4)*.089)continue;
        ctx.drawImage(b,X-h*.255,0,h*.51,Y);
      }
      ctx.globalCompositeOperation='source-over';
    }
    if(drift){
      const rnd=random(55),n=[0,670*s.wet,520*s.frost,128*k,280*k,23*k,136*k][drift];
      const fast=drift===1||drift===5;
      for(let i=0;i<n;i++){
        const a=rnd(),v=time*(.43+.55*a),u=fract(rnd()+wind*v*(fast?.36:.088)+.016*sin(v*2+i));
        const X=w*u,Y=h*fract(rnd()+v*(fast?1.15:drift===4||drift===6?-.16:.17));
        ctx.globalAlpha=(.35+.59*a)*(fast?.56:1);
        ctx.strokeStyle=ctx.fillStyle=['','#dff7ff','#fff','#ffb7b5','#ffae50','#e4fafa','#9affe6'][drift];
        ctx.beginPath();
        if(fast){
          ctx.lineWidth=.64+a;ctx.moveTo(X,Y);
          ctx.lineTo(X-h*(drift===5?.57:.015)*wind,Y-h*(drift===5?.086:.044)*a);ctx.stroke();
        }else{
          ctx.ellipse(X,Y,drift===3?5:1+a*2,1+a,v+i,0,TAU);ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  root.InkWeather={skies,styles,set,get:snapshot,trial,strike,render,paint,settings,options,snow,rain,roof};
})(window);
