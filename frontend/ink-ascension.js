// 十境升仙台。以当前大境界索引，最后一境只有演练，没有下一次破境。
(function(root){
  'use strict';
  const T=root.THREE, {sin,cos,PI}=Math, TAU=PI*2;
  const realms=['炼体','炼气','筑基','金丹','元婴','化神','炼虚','合体','大乘','渡劫'];
  // 入口、世界图签位、借景、雷色、伴生异象共用一张表。
  const sites=[
    ['竹海启灵台','幽篁竹海','bamboo',81,5,557,175,'old_huai','青木春雷','#6bf1ac',3,'引气入剑劫',3],
    ['寒潭洗髓台','墨溪寒潭','stream',-106,2,110,204,'jade_qilin','碧水玄雷','#54e8ff',1,'筑基化剑劫',5],
    ['剑冢问心台','古剑冢','tomb',19,-109,364,95,'bone_regent','白金剑雷','#ffdf85',4,'九转剑丹劫',6],
    ['太虚星枢台','太虚石阵','pillars',46,122,460,421,'nine_marsh','丹霞赤雷','#ff8266',1,'剑婴出窍劫',7],
    ['赤谷焚身台','落霞赤谷','crimson',135,-112,573,102,'cinder_lord','南明离火','#ff6133',4,'太虚化神劫',8],
    ['雪峰凝魄台','玄霜雪峰','frost',-139,-145,77,62,'rime_ape','玄冰霜雷','#b1e6ff',2,'太虚破界劫',9],
    ['东海分潮台','东海古剑礁','east_reef',127,121,577,354,'ink_jiao','苍龙裂空','#798bff',1,'剑体合一劫',9],
    ['青莲合道台','青莲秘境','lotus',-112,127,190,350,'west_tiger','太阴紫电','#b378ff',5,'大乘问鼎劫',9],
    ['落霞天阙台','落霞赤谷·天阙','crimson',178,-121,688,56,'dawn_feng','九曜紫金','#ec85ff',6,'万劫成仙劫',9],
    ['云顶飞仙台','东海古剑礁·云顶','east_reef',168,130,697,351,'storm_long','鸿蒙五色','#ffe289',6,'鸿蒙问道劫',9],
  ].map(([name,region,biomeId,x,z,sx,sy,domain,omen,color,drift,tribName,bolts],stage)=>({
    id:'ascend_t'+(stage+1),stage,tier:stage+1,name,region,biomeId,x,z,sx,sy,domain,omen,color,drift,tribName,bolts,
    realm:realms[stage],sub:realms[stage]+(stage===9?' · 终境试炼':' → '+realms[stage+1]),
    minStage:stage,maxStage:stage,worldMap:stage<2?'fishing_village':'qingyun_world',
    pillars:stage<2?4:stage<6?6:8,accent:stage<4?'#266052':'#674665',flameA:color,flameB:'#ffedba'
  }));
  const resolve=key=>sites.find(t=>t.id===key||t.biomeId===key)||sites[Math.min(9,Math.max(0,Math.floor(Number(key)||0)))];
  const clamp=x=>Math.max(0,Math.min(x,1));
  const ease=x=>x*x*(3-2*x);
  const nodes=[[0,27],[-14,18],[14,18],[0,0]];
  // Keep a single context for repeat visits. The environment owns its geometry,
  // the rig shares its base geometry with the game character.
  let display,session;
  function canvas(){
    if(display)return display;
    let el=document.createElement('canvas'),renderer;
    if(T)try{
      const config={antialias:true,alpha:true};
      const context=el.getContext('webgl2',config)||el.getContext('webgl',config);
      if(context){
        renderer=new T.WebGLRenderer({canvas:el,context,...config});
        renderer.outputEncoding=T.sRGBEncoding;
        renderer.setClearColor(0x17272b,1);
      }
    }catch(_){el=document.createElement('canvas');}
    display={el,renderer,ctx:renderer?null:el.getContext('2d')};
    return display;
  }
  function scene3D(view,site,opts){
    const {renderer}=view,scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.12,450);
    const domain=root.InkDomains.create(site.domain,{color:site.color,nodes});
    scene.add(domain.group);
    const rig=root.WebGLInkStage.build3DSwordsman(opts.palette||{
      blade:'#e6f2ec',edge:'#306861',guard:'#caa454',vfx:site.color},site.stage,{swordShape:opts.swordShape||'classic'});
    scene.add(rig);
    const owned=[];
    function prop(geo,col,alpha=1){
      const mat=new T.MeshBasicMaterial({color:col,transparent:true,depthWrite:false,
        opacity:alpha,side:T.DoubleSide,blending:T.AdditiveBlending});
      const obj=new T.Mesh(geo,mat);scene.add(obj);owned.push(obj);return obj;
    }
    const gems=nodes.map(([x,z],i)=>{
      const gem=prop(new T.OctahedronGeometry(.64),site.color);
      const halo=prop(new T.RingGeometry(1.29,1.42,48),site.color);
      const shaft=prop(new T.CylinderGeometry(.06,.59,5,8,1,true),site.color,.43);
      gem.position.set(x,2.1,z);halo.position.set(x,.11,z);halo.rotation.x=-PI/2;
      shaft.position.set(x,2.52,z);
      return {gem,halo,shaft};
    });
    const guard=prop(new T.SphereGeometry(1,32,20,0,TAU,0,PI/2),'#fff6bc');
    const shock=prop(new T.RingGeometry(.93,1,64),site.color);shock.rotation.x=-PI/2;
    const spire=prop(new T.CylinderGeometry(2.3,.91,31,24,1,true),'#ffedb1');
    spire.position.y=15.5;
    const orb=prop(new T.TorusGeometry(1,.024,6,72),site.color);
    // Blade points rise from the altar as the player wins the final clash.
    const blades=Array.from({length:12},(_,i)=>{
      const blade=prop(new T.OctahedronGeometry(1),i%2?site.color:'#ffedb1');
      blade.scale.set(.105,1.55,.105);
      return blade;
    });
    const projection=new T.Vector3();
    return {
      resize(w,h){
        camera.aspect=w/h;camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(1.4,root.devicePixelRatio||1));
        renderer.setSize(w,h,false);
      },
      project(x,z){
        projection.set(x,3.65,z).project(camera);
        return [(projection.x+1)*.5,(1-projection.y)*.5];
      },
      draw(s,sky){
        const {t,focus,flight,lit,hero}=s;
        const wide=Math.min(1,camera.aspect/1.05);
        const distance=Math.max(85,66/camera.aspect)*(1-focus)+(49+(1-wide)*20)*focus;
        const angle=(.65+(1-wide)*.36)*(1-focus)+.55*focus;
        const z=12.3*(1-focus),height=1.08+.67*focus;
        camera.position.set(0,height+distance*sin(angle),z+distance*cos(angle));
        camera.lookAt(0,height,z);
        domain.update(t,true);
        const pulse=sky.age<0?0:Math.exp(-sky.age*3.2);
        const rise=s.victory?ease(clamp(s.endTime/1.74)):0;
        rig.position.set(hero.x,hero.y+rise*4.2,hero.z);
        rig.rotation.y=flight?flight.yaw:.26;
        rig.scale.setScalar(1.62+.22*(1-focus)+(1-wide)*.5);
        root.WebGLInkStage.animate3DSwordsman(rig,{time:t,mode:flight?'walk':s.phase?'cast':'idle',
          isYujian:!!flight||rise>.1,speed:flight?1:0,castProgress:.44+sin(t*3)*.13,slashProgress:0});
        for(let i=0;i<gems.length;i++){
          const {gem,halo,shaft}=gems[i],ready=lit.has(i),core=i===3;
          gem.visible=i!==0&&!core;
          gem.rotation.y=t*1.67;gem.position.y=1.92+sin(i+t*2.4)*.27;
          gem.scale.set(1,1.73,1);gem.material.opacity=ready?1:.5;
          halo.scale.setScalar(core?2.07+sky.charge*.45:1.2+.15*sin(t*2));
          halo.material.opacity=ready||core?.8:.24;
          shaft.visible=ready&&!core;shaft.scale.y=.9+sin(t*3)*.14;
        }
        guard.visible=s.guard&&pulse>.018;
        guard.position.set(0,.14,0);guard.scale.setScalar(2.8+1.55*(1-pulse));
        guard.material.opacity=.35*pulse;
        shock.visible=pulse>.017;shock.position.set(0,.24,0);
        shock.scale.setScalar(1+12*(1-pulse));shock.material.opacity=pulse*.95;
        spire.visible=!!rise;spire.material.opacity=rise*.46;
        orb.visible=s.phase===3||!!rise;orb.position.set(0,2.15+rise*3.25,0);
        orb.rotation.set(.31+sin(t)*.2,t*1.6,.7);
        orb.scale.setScalar(2.7+s.clash*1.8);
        for(const [i,blade] of blades.entries()){
          blade.visible=s.phase===3||!!rise;
          if(!blade.visible)continue;
          const a=t*(.45+s.clash)+i*TAU/12,r=3.45+1.25*sin(s.clash*PI)-rise*2;
          blade.position.set(cos(a)*r,1.62+2*s.clash+rise*7+.46*sin(t*4+i),sin(a)*r);
          blade.rotation.set(-.38*sin(a),0,.38*cos(a));
          blade.material.opacity=.37+.53*s.clash;
        }
        root.InkWeather.render(renderer,scene,camera,t,{x:0,y:.19,z:0},true,sky);
      },
      dispose(){
        domain.dispose();
        for(const obj of owned){obj.geometry.dispose();obj.material.dispose();}
        rig.traverse(o=>{
          if(!o.isMesh)return;
          if(!o.geometry.userData?._sharedGeo)o.geometry.dispose();
          for(const m of [o.material].flat())if(!m.userData?._sharedMat)m.dispose();
        });
        renderer.renderLists.dispose();
      }
    };
  }
  // Cache the distant ink washes separately so the fallback only animates
  // the near plane, the cultivator and the weather.
  function mountainScroll(w,h,site,air,deep,rock,light){
    const paper=document.createElement('canvas');
    paper.width=w;paper.height=h;
    const c=paper.getContext('2d');
    const wash=c.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,rock);wash.addColorStop(.29,air);wash.addColorStop(.77,air);wash.addColorStop(1,deep);
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    let seed=(site.stage+3)*943;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    function spire(x,top,r,base,alpha){
      const color=c.createLinearGradient(x-r,top,x+r,top);
      color.addColorStop(0,deep);color.addColorStop(.61,rock);color.addColorStop(.62,deep);
      color.addColorStop(1,rock);
      c.save();c.globalAlpha=alpha;
      c.beginPath();c.moveTo(x-r,base);
      for(let j=-17;j<=17;j++){
        const k=j/17;
        c.lineTo(x+r*(k+(rand()-.5)*.15),top+(base-top)*(Math.abs(k)**1.72+rand()*.075));
      }
      c.lineTo(x+r,base);c.closePath();c.fillStyle=color;c.fill();c.clip();
      for(let j=0;j<37;j++){
        const a=x+r*(rand()-.5)*1.87;
        c.strokeStyle=rand()<.5?air:deep;c.lineWidth=.4+rand()*2.3;
        c.globalAlpha=alpha*(.03+rand()*.15);
        c.beginPath();c.moveTo(a,top+h*rand()*.18);c.lineTo(a-r*.19,base);c.stroke();
      }
      c.globalAlpha=alpha;
      const mist=c.createLinearGradient(x,top,x,base);
      mist.addColorStop(0,'transparent');mist.addColorStop(1,air);
      c.fillStyle=mist;c.fillRect(x-2*r,top,4*r,base-top);c.restore();
    }
    const unit=Math.min(w/600,h/650);
    function pagoda(x,y,s,count){
      c.save();c.translate(x,y);c.scale(s,s);
      for(let i=0;i<count;i++){
        const Y=-i*18,b=36-3*i;
        c.fillStyle=rock;c.fillRect(-b*.6,Y-12,b*1.2,14);
        c.fillStyle=light;c.fillRect(-b*.38,Y-11,2,8);c.fillRect(b*.32,Y-11,2,8);
        c.fillStyle=deep;c.strokeStyle=light;c.lineWidth=.72;
        c.beginPath();c.moveTo(-b,Y-17);c.quadraticCurveTo(-b*.72,Y-9,0,Y-25);
        c.quadraticCurveTo(b*.75,Y-9,b,Y-17);c.lineTo(b*.82,Y-11);
        c.lineTo(-b*.82,Y-11);c.closePath();c.fill();c.stroke();
      }
      c.fillRect(-1,-count*18-22,2,18);c.restore();
    }
    for(let layer=0;layer<3;layer++){
      for(let i=-1;i<=9;i++){
        const x=w*(i+.45*rand())/8;
        spire(x,h*(.054+layer*.133+rand()*.135),w*(.1+rand()*.13),h*(.4+layer*.185),.35+layer*.19);
      }
      const mist=c.createLinearGradient(0,h*(.23+.184*layer),0,h*(.42+.184*layer));
      mist.addColorStop(0,'transparent');mist.addColorStop(.84,air);mist.addColorStop(1,'transparent');
      c.globalAlpha=.47;c.fillStyle=mist;c.fillRect(0,0,w,h);c.globalAlpha=1;
    }
    for(const side of [-1,1]){
      const x=w*(.5+side*.33),y=h*(side<0?.295:.246);
      spire(x,y,unit*121,h*.69,.93);
      pagoda(x,y+unit*8,unit*(side<0?.7:1),2+(site.stage+(side>0?1:0))%4);
      for(let i=0;i<28;i++){
        const a=x+(rand()-.5)*unit*118,b=y+unit*(8+rand()*27);
        c.fillStyle=i%6?deep:light;c.globalAlpha=.35+rand()*.55;
        c.beginPath();c.ellipse(a,b,unit*(4+rand()*22),unit*rand()*6,0,0,TAU);c.fill();
      }
      c.globalAlpha=1;
    }
    const bank=c.createLinearGradient(0,h*.44,0,h*.89);
    bank.addColorStop(0,'transparent');bank.addColorStop(.56,air);bank.addColorStop(.77,air);
    bank.addColorStop(1,'transparent');
    c.fillStyle=bank;c.fillRect(0,0,w,h);
    for(let i=0;i<90;i++){
      c.globalAlpha=.02+.05*rand();c.fillStyle=i%2?light:deep;
      c.beginPath();c.ellipse(w*rand(),h*(.62+.24*rand()),w*.27*rand(),h*.012*rand(),-.035,0,TAU);c.fill();
    }
    return paper;
  }
  function scene2D(view,site){
    const {ctx:c,el}=view;
    let w,h,scale,y0,scroll;
    const [air,deep,rock,stone,light]=root.InkDomains.byId[site.domain].colors.map(n=>'#'+n.toString(16).padStart(6,'0'));
    const at=(x,z)=>[w/2+x*scale,y0+z*scale*.64];
    function disc(x,y,r,col){
      c.fillStyle=col;c.beginPath();c.ellipse(x,y,r,r*.64,0,0,TAU);c.fill();
    }
    return {
      resize(W,H){
        w=el.width=W;h=el.height=H;
        scroll=mountainScroll(w,h,site,air,deep,rock,light);
      },
      project(x,z){const [a,b]=at(x,z);return [a/w,(b-39)/h];},
      draw(s,sky){
        scale=Math.min(w/46,h/54)*(1+s.focus*.83);y0=h*(.37+.15*s.focus);
        c.drawImage(scroll,0,0);
        nodes.forEach(([x,z],i)=>{
          const [a,b]=at(x,z),r=scale*(i===3?13:4);
          const foot=b+r*.72+scale*6;
          const shade=c.createLinearGradient(a,b,a,foot);
          shade.addColorStop(0,deep);shade.addColorStop(.55,rock);shade.addColorStop(1,'transparent');
          c.fillStyle=shade;c.beginPath();c.moveTo(a-r,b);
          for(let j=0;j<17;j++)c.lineTo(a+r*(j/8-1)*.84,foot-scale*(1.55+1.48*sin(j*8+i)));
          c.lineTo(a+r,b);c.closePath();c.fill();
          disc(a,b+scale, r*.98,deep);disc(a,b+scale*.72,r*.98,stone);
        });
        for(const [a,b] of [[0,1],[0,2],[1,2],[1,3],[2,3]]){
          c.beginPath();c.moveTo(...at(...nodes[a]));c.lineTo(...at(...nodes[b]));
          c.lineWidth=scale*2.6;c.strokeStyle=rock;c.stroke();
          c.lineWidth=scale*1.8;c.strokeStyle=stone;c.setLineDash([scale*.62,2]);c.stroke();c.setLineDash([]);
        }
        nodes.forEach(([x,z],i)=>{
          const [a,b]=at(x,z),r=scale*(i===3?13:4);
          for(const [u,v,col] of [[1,.52,deep],[1,0,rock],[.92,0,stone],[.83,0,site.color],[.81,0,rock],[.71,0,stone]])
            disc(a,b+scale*v,r*u,col);
          if(i===1||i===2)disc(a,b,scale*1.45,s.lit.has(i)?light:deep);
          if(i===3){
            c.lineWidth=scale*.055;c.strokeStyle=rock;c.beginPath();
            for(let j=0;j<=16;j++){
              const angle=j*PI/4,t=j%2?.54:.41;
              c.lineTo(a+cos(angle*1.5)*r*t,b+sin(angle*1.5)*r*t*.64);
            }
            c.closePath();c.stroke();
            for(const k of [.22,.27,.60,.64]){
              c.beginPath();c.ellipse(a,b,r*k,r*k*.64,0,0,TAU);c.stroke();
            }
            for(let j=0;j<8;j++){
              const angle=(j+.5)*TAU/8,X=a+cos(angle)*r*.78,Y=b+sin(angle)*r*.49;
              disc(X,Y,scale*.75,deep);
              c.fillStyle=deep;c.fillRect(X-.27*scale,Y-2.6*scale,scale*.54,scale*2.6);
              disc(X,Y-2.6*scale,scale*.52,light);
              disc(X,Y-3*scale,scale*.25,site.color);
            }
          }
        });
        const [x,y]=at(s.hero.x,s.hero.z),size=Math.max(scale,15);
        c.save();c.translate(x,y-size*s.hero.y-(s.victory?size*ease(clamp(s.endTime))*2:0));c.scale(size,size);
        c.lineWidth=.065;c.lineCap='round';
        c.strokeStyle=light;c.fillStyle=deep;
        c.beginPath();c.moveTo(-.36,-2.23);c.lineTo(-1.16,-.89);c.lineTo(-.59,-1.12);
        c.lineTo(-.8,-.14);c.quadraticCurveTo(0,.14,.78,-.21);c.lineTo(.5,-1.21);
        c.lineTo(1.27,-1);c.lineTo(.32,-2.23);c.closePath();c.fill();c.stroke();
        c.fillStyle=air;c.beginPath();c.moveTo(-.4,-2.19);c.lineTo(.32,-2.24);c.lineTo(.12,-1.32);
        c.lineTo(.46,-.28);c.lineTo(-.58,-.56);c.lineTo(-.16,-1.28);c.fill();
        disc(0,-2.49,.46,'#ffe1b7');disc(-.05,-2.72,.51,deep);disc(0,-3.06,.27,deep);
        c.strokeStyle=light;c.beginPath();c.moveTo(-.5,-2.99);c.lineTo(.53,-3.08);c.stroke();
        c.fillStyle=deep;c.fillRect(-.38,-1.48,.81,.16);
        c.strokeStyle=site.color;c.lineWidth=.115;
        c.beginPath();c.moveTo(.51,-.83);c.lineTo(1.8,-3.46);c.stroke();c.restore();
        const pulse=sky.age<0?0:Math.exp(-sky.age*3);
        if(pulse>.01){
          c.save();c.globalAlpha=pulse;c.lineWidth=3;c.strokeStyle=site.color;
          const r=(2+10*(1-pulse))*scale;
          c.beginPath();c.ellipse(w/2,y0,r,r*.64,0,0,TAU);c.stroke();c.restore();
        }
        root.InkWeather.paint(c,w,h,s.t,{x:w/2,y:y0},sky);
      },dispose(){}
    };
  }


  function requirements(n){
    const missing=[];
    if(n.lv_ok===false)missing.push('本境第'+n.req_sub_layer+'层');
    if(n.exp_ok===false)missing.push('修为圆满');
    if(n.trib_pill_ok===false)missing.push(n.trib_pill_name||'破境丹');
    if(n.tomb_ok===false)missing.push('剑冢第'+n.req_tomb+'重');
    if(n.sense_ok===false)missing.push('剑识 '+n.req_sense);
    if(n.power_ok===false&&n.req_power)missing.push('战力 '+Math.floor(n.req_power*.7)+' 以上');
    return missing.length?'尚需 '+missing.join(' · '):'';
  }
  function enter(opts){
    if(session||root.TribulationTrial.isActive())return Promise.resolve(null);
    const {site,asc={},preview=false}=opts;
    const current=site.stage===asc.stage, n=current&&asc.next||{};
    const eligible=!!(current&&site.stage<9&&asc.can_attempt&&asc.next&&opts.submit&&!preview);
    const view=canvas();
    const scene=view.renderer?scene3D(view,site,opts):scene2D(view,site);
    const box=document.createElement('section');
    box.id='ascension-field';
    box.style.setProperty('--omen',site.color);
    box.dataset.stage=site.stage;
    box.dataset.engine=view.renderer?'webgl':'canvas';
    box.innerHTML=`
      <div class="af-pre">
        <div class="af-heading"><small>${site.region}　·　${site.sub}</small>
          <h1>${site.name}</h1><span>${site.omen}　/　${site.bolts} 道天雷</span></div>
        <div class="af-tools">
          ${preview?'<select aria-label="切换境界">'+sites.map(t=>'<option value="'+t.stage+'">'+t.realm+' · '+t.omen+'</option>').join('')+'</select><button data-peak>落雷定格</button>':''}
          <button data-exit>${preview?'山河游览':'离开升仙台'}</button>
        </div>
        <button class="af-eye" data-node="1">太阴阵眼</button>
        <button class="af-eye" data-node="2">太阳阵眼</button>
        <div class="af-path"><strong></strong><p></p><div class="af-actions">
          <button data-next></button><button data-begin hidden>正式渡劫</button>
        </div></div>
      </div>`;
    box.prepend(view.el);
    const q=sel=>box.querySelector(sel);
    const next=q('[data-next]'),begin=q('[data-begin]'),exit=q('[data-exit]');
    const eyes=Array.from(box.querySelectorAll('[data-node]'));
    const s={t:0,hero:{x:0,y:.15,z:27},focus:0,flight:null,lit:new Set(),
      phase:0,guard:false,clash:0,victory:false,endTime:0};
    const sky={stage:site.stage,color:site.color,tint:site.color.slice(1).match(/../g).map(v=>parseInt(v,16)/255),
      drift:site.drift,age:-1,k:.28,kind:0,cycle:0,charge:0};
    let center=false,active=false,practice=false,peak=false,closed=false;
    let last=0,raf,resolveVisit,rejectVisit;
    const result=new Promise((resolve,reject)=>{resolveVisit=resolve;rejectVisit=reject;});
    function resize(){scene.resize(box.clientWidth,box.clientHeight);}
    function leave(value,err){
      if(closed)return;
      closed=true;
      cancelAnimationFrame(raf);
      root.removeEventListener('resize',resize);
      root.removeEventListener('keydown',key,true);
      if(active&&root.TribulationTrial.isActive())root.TribulationTrial.abort();
      box.remove();session=null;
      scene.dispose();
      if(err)rejectVisit(err);else resolveVisit(value);
    }
    function cancel(){
      if(active&&!practice)return;
      leave(null);
      if(preview)opts.onExit?.();
    }
    function key(e){
      if(e.key==='Escape'){
        e.preventDefault();e.stopImmediatePropagation();
        if(active&&practice)root.TribulationTrial.abort();
        else if(!active)cancel();
      }else if(active){
        // Keep movement, map and auto-roam shortcuts out of the underlying world.
        if(!['Space','KeyQ','KeyE','Enter','Tab'].includes(e.code))e.stopPropagation();
      }else if(e.target.tagName!=='SELECT'){
        e.stopPropagation();
        if(e.code==='Space'){e.preventDefault();if(!e.repeat&&(!center||!eligible))next.click();}
      }
    }
    function refresh(){
      const ready=s.lit.size===2,busy=!!s.flight;
      const label=q('.af-path strong'),info=q('.af-path p');
      eyes.forEach((b,i)=>{
        b.hidden=peak||ready;
        b.disabled=busy||s.lit.has(i+1);
        b.classList.toggle('af-lit',s.lit.has(i+1));
      });
      begin.hidden=!center||!eligible;
      next.disabled=busy;
      if(peak){
        label.textContent=site.tribName+' · '+site.omen;
        info.textContent='天象预览　/　切换境界可对照十种雷相';
        next.textContent='返回布阵';
      }else if(center){
        label.textContent=(n.trib_name||site.tribName)+'　·　'+(eligible?'可破境':site.stage===9?'终境试炼':'试演');
        const pillEff=Math.max(1,Math.min(3,Number(opts.pillEffTarget||1)));
        const pillExtraBonus=Math.min(24,Math.round(Math.max(0,pillEff-1)*12));
        const guardBonus=opts.guardianId?Math.max(0,Number(opts.guardianBonus||0)):0;
        const estRate=opts.useJindan?100:Math.min(opts.useElixir?100:98,(opts.useElixir?asc.elixir_rate:asc.base_rate)+pillExtraBonus+guardBonus);
        const cost=(n.trib_pill_name||'破境丹')+' × '+pillEff+' 效力'+(pillExtraBonus>0?' (+'+pillExtraBonus+'%)':'')
          +(opts.guardianName?' · 护道「'+opts.guardianName+'」 (+'+guardBonus+'%)':'')
          +(opts.useJindan?' · 消耗护体金丹':opts.useElixir?' · 灵元护体 '+asc.elixir_cost:'');
        info.textContent=(eligible?'正式方案：'+cost+'　|　真元溃散将直接失败，':requirements(n)+'　')+'试演无消耗、无奖励';
        next.textContent=site.stage===9?'挑战终雷':'试演雷劫';
        begin.textContent='正式渡劫 · '+estRate+'%';
      }else{
        label.textContent=ready?'双仪已合　·　归阵引雷':'点亮两仪阵眼　'+s.lit.size+' / 2';
        info.textContent=ready?'入主坛后，可试演聚灵、抗雷与破劫三关':'点选阵眼御剑前往，两处皆明方可引动劫云';
        next.textContent=busy?'御剑中…':ready?'前往主坛':s.lit.has(1)?'点亮太阳':'点亮太阴';
      }
    }
    function travel(i){
      if(peak||active||center||s.flight||s.lit.has(i))return;
      const {x,z}=s.hero,[tx,tz]=nodes[i];
      s.flight={i,x,z,tx,tz,progress:0,yaw:Math.atan2(tx-x,tz-z)};
      refresh();
    }
    function advance(dt){
      const f=s.flight;
      if(f){
        f.progress=clamp(f.progress+dt*.84);
        const p=ease(f.progress);
        s.hero={x:f.x+(f.tx-f.x)*p,y:.15+sin(p*PI)*2,z:f.z+(f.tz-f.z)*p};
        if(f.progress>=1){
          if(f.i===3)center=true;else s.lit.add(f.i);
          s.flight=null;
          opts.sound?.('normal');refresh();
        }
      }
      s.focus=peak?1:clamp(s.focus+(center?1:-1)*dt*1.24);
      if(sky.age>=0&&!peak)sky.age+=dt;
      if(s.victory)s.endTime+=dt;
      if(!peak){
        sky.k=s.victory?.33:active?.87+sky.charge*.13:.22+.13*s.lit.size+.13*s.focus;
        sky.kind=s.victory?0:s.phase>=2?3:s.phase||center?2:0;
      }
    }
    function frame(now){
      try{
        const dt=last?Math.max(0,Math.min(.08,(now-last)*.001)):0;
        last=now;s.t+=dt;advance(dt);
        scene.draw(s,sky);
        eyes.forEach((b,i)=>{
          if(b.hidden)return;
          const [x,y]=scene.project(...nodes[i+1]);
          b.style.left='clamp(49px,'+100*clamp(x)+'%,calc(100% - 49px))';
          b.style.top=100*y+'%';
        });
        raf=requestAnimationFrame(frame);
      }catch(e){leave(null,e);}
    }
    const field={
      update(trial){
        s.phase=trial.phase;
        s.clash=trial.clashPct/100;
        sky.charge=trial.phase===3?.57+.43*s.clash:
          trial.waveActive?clamp(trial.waveElapsed/trial.waveDur):0;
      },
      strike(good){s.guard=good;sky.age=0;sky.cycle++;},
      finish(ok){s.phase=4;s.victory=ok;sky.charge=0;}
    };
    async function start(rehearse){
      if(!center||active||(!rehearse&&!eligible))return;
      active=true;practice=rehearse;s.phase=1;
      q('.af-pre').hidden=true;
      try{
        const pillEff=Math.max(1,Math.min(3,Number(opts.pillEffTarget||1)));
        const pillExtraBonus=Math.min(24,Math.round(Math.max(0,pillEff-1)*12));
        const guardBonus=opts.guardianId?Math.max(0,Number(opts.guardianBonus||0)):0;
        const estBaseRate=opts.useJindan?100:Math.min(opts.useElixir?100:98,(opts.useElixir?asc.elixir_rate:asc.base_rate)+pillExtraBonus+guardBonus);
        const res=await root.TribulationTrial.runInteractive({
          field,practice,fromRealm:site.realm,toRealm:realms[site.stage+1]||'终境试炼',
          tribName:n.trib_name||site.tribName,bolts:n.bolts||site.bolts,
          baseRate:estBaseRate,
          useElixir:!practice&&opts.useElixir,useJindan:!practice&&opts.useJindan,isIncarnate:n.is_sword_incarnation,
          onThunderSound:()=>opts.sound?.('crit'),onParrySound:()=>opts.sound?.('normal'),
          onVictorySound:()=>opts.sound?.('victory'),
          onSubmitResult:async stats=>practice?{success:stats.trial_survived,...stats}:
            opts.submit({...stats,use_body_elixir:!!opts.useElixir,pill_eff_target:pillEff,guardian_id:String(opts.guardianId||'')})
        });
        leave(practice?null:res);
        if(preview)opts.onReplay?.(site.stage);
      }catch(e){leave(null,e);}
    }
    function togglePeak(){
      if(s.flight)return;
      peak=!peak;
      q('[data-peak]').textContent=peak?'返回布阵':'落雷定格';
      sky.age=peak?.13:-1;sky.charge=peak?1:0;
      if(peak){
        sky.kind=3;sky.k=1;sky.cycle++;
        s.hero={x:0,y:.15,z:0};s.focus=1;
      }else{
        center=false;s.lit.clear();s.hero={x:0,y:.15,z:27};s.focus=0;
      }
      refresh();
    }
    next.onclick=()=>peak?togglePeak():center?start(true):travel(s.lit.size===2?3:s.lit.has(1)?2:1);
    begin.onclick=()=>start(false);
    eyes.forEach((b,i)=>b.onclick=()=>travel(i+1));
    exit.onclick=cancel;
    if(preview){
      q('select').value=site.stage;
      q('select').onchange=e=>{leave(null);opts.onReplay?.(Number(e.target.value),peak);};
      q('[data-peak]').onclick=togglePeak;
      if(opts.peak)togglePeak();
    }
    session=box;
    document.body.append(box);
    root.addEventListener('resize',resize);
    root.addEventListener('keydown',key,true);
    try{refresh();resize();frame(performance.now());}catch(e){leave(null,e);}
    return result;
  }
  root.InkAscension={sites,resolve,enter};
})(window);
