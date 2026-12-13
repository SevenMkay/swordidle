// 巡山妖王、剑冢真身共用招式。起手时锁定世界坐标，预警与命中读取同一组边界。
(function(root){
  'use strict';
  const {PI,sin,cos,hypot}=Math,TAU=2*PI;
  const kits={
    abyss_ray:['water',['裂潮双翼','fan'],['烛海回澜','ring'],['九渊坠星','wells']],
    funeral_bell:['violet',['丧魂钟鸣','ring'],['引灯索命','lane'],['黄泉十字咒','cross']],
    ember_queen:['fire',['焚心莲台','bloom'],['六臂焰扇','fan'],['业火三生','wells']]
  };
  function assign(ids,el,...moves){
    for(const id of ids.split(' '))kits[id]=[el,...moves];
  }
  assign('old_huai jade_qilin lotus_mayura twin_chi','wood',['荆棘破土','wells'],['翠林回风','fan'],['灵木葬花','bloom']);
  assign('bone_regent nine_marsh hundred_eyes nine_tails','violet',['冥爪横扫','fan'],['幽火索魂','lane'],['九幽禁印','cross']);
  assign('rime_ape west_tiger tide_whale black_tortoise','water',['冰河奔袭','lane'],['寒潮叠浪','ring'],['玄冰裂地','wells']);
  assign('cinder_lord dawn_feng sun_crow taotie','fire',['赤羽卷风','fan'],['熔岩飞星','wells'],['大日焚轮','ring']);
  assign('ink_jiao storm_long six_arms thunder_kui','metal',['雷霆破阵','cross'],['金鳞贯日','lane'],['九霄雷池','bloom']);
  const durations={fan:.83,ring:1.04,wells:1.12,lane:.87,bloom:1.06,cross:1.15};
  function plan(id,index,source,target,awake=false){
    const kit=kits[id];
    if(!kit)return null;
    const [name,shape]=kit[1+index%3],aim=Math.atan2(target.z-source.z,target.x-source.x);
    const radius=awake?1.09:1;
    const d=cos(aim),z=sin(aim);
    const a=[source.x,source.y,source.z],b=[target.x,target.y,target.z];
    const pads=[];
    if(shape==='wells'||shape==='bloom'){
      const n=shape==='wells'?3:1;
      for(let j=0;j<n;j++){
        const k=(j===2?-1:j)*3.05;
        pads.push({center:[b[0]-z*k,b[1],b[2]+d*k],r:(n===1?3.04:1.73)*radius});
      }
    }
    const ring=shape==='ring',cross=shape==='cross';
    return {id,name,shape,el:kit[0],aim,a,b,awake,pads,
      time:durations[shape]*(awake?.91:1),reach:(ring?6.63:cross?6.88:shape==='fan'?6.28:8.7)*radius,
      inner:2.18,half:.89*radius,width:(cross?1.24:1.48)*radius};
  }
  function hits(p,x,z){
    const dx=x-p.a[0],dz=z-p.a[2],r=hypot(dx,dz);
    if(p.pads.length)return p.pads.some(o=>hypot(x-o.center[0],z-o.center[2])<=o.r);
    const u=dx*cos(p.aim)+dz*sin(p.aim),v=Math.abs(dz*cos(p.aim)-dx*sin(p.aim));
    switch(p.shape){
      case 'ring':return r>=p.inner&&r<=p.reach;
      case 'fan':return r<=p.reach&&u>=r*cos(p.half);
      case 'cross':return Math.max(Math.abs(u),v)<=p.reach&&Math.min(Math.abs(u),v)<=p.width;
      case 'lane':return u>=0&&u<=p.reach&&v<=p.width;
    }
    return false;
  }
  function paint(p,t,tell,{loc,polar,stroke,main,light,dark}){
    const {a,shape,pads,inner,half,width:w,reach:r}=p;
    const fade=tell?1:(1-t)**1.36,burst=1-(1-t)**4;
    const pulse=tell?(.63+.33*t+.12*sin(17*t)):fade;
    const col=tell?0xd52617:main,rim=tell?0xffcc71:light,ground=.17;
    const edge=(fn,n=22,k=1)=>{
      stroke(fn,n,.204*k,tell?0x64142a:dark,.84*pulse,0,false);
      stroke(fn,n,.12*k,col,pulse,0);
    };
    const track=(fn,n=22)=>stroke(fn,n,.081,rim,pulse,.52);
    const hatch=(fn,n=16)=>stroke(fn,n,.145,col,pulse*.46,.22,false);
    function disk(c,R){
      const circle=(s,h=ground)=>u=>polar(c,s,h,u*TAU);
      edge(circle(R),40);
      if(tell){
        for(let j=1;j<=5;j++)hatch(circle(R*j/6),30);
        track(circle(R*(1-t)),32);
        for(let j=0;j<4;j++)track(s=>polar(c,R+.16,ground+.024,j*PI/2+s*1.39*t),11);
      }else{
        const rise=sin(PI*t)**.65;
        for(let j=0;j<8;j++){
          const q=j*PI/4;
          if(shape==='bloom'){
            for(const side of [-1,1]){
              const petal=s=>polar(c,(.12+burst*(.95*s+.18*sin(PI*s)))*R,
                .16+rise*(2.7*s*s+.43*sin(PI*s)),q+side*.36*sin(s*PI)+t*.47);
              stroke(petal,13,.29,main,fade,.68);
              track(petal,11);
            }
          }else{
            const spike=s=>polar(c,burst*R*(.58+.34*s),.21+s*rise*(1.56+.78*cos(3*j)),q+sin(PI*s)*.22);
            stroke(spike,7,.274,main,fade,.68);
          }
        }
        const strike=s=>polar(c,(.11+.81*s)*(1-burst),.12+s*6.74,8*s+t*6);
        stroke(strike,21,.53*fade,main,fade,.57);track(strike);
      }
    }
    if(pads.length)for(const pad of pads)disk(pad.center,pad.r);
    else if(shape==='fan'||shape==='ring'){
      const ring=shape==='ring',lo=ring?inner:.04;
      const curve=(rad,y=ground)=>u=>polar(a,rad,y,ring?TAU*u:(2*u-1)*half);
      edge(curve(r),46);
      if(ring)edge(curve(lo),32);
      else for(const side of [-1,1])edge(s=>polar(a,s*r,ground,side*half),10);
      if(tell){
        for(let j=1;j<9;j++)hatch(curve(lo+(r-lo)*j/9),34);
        track(curve(lo+(1-t)*(r-lo)),36);
      }else{
        for(let j=0;j<4;j++){
          const R=lo+(r-lo)*burst*(1-j*.084);
          const slash=u=>polar(a,R,.27+.38*j+sin(PI*u)*.62,ring?u*TAU:(2*u-1)*half);
          stroke(slash,42,j===0?.49:.195,j%2?rim:main,fade,ring?0:.64);
        }
        const count=ring?18:9;
        for(let j=0;j<count;j++){
          const q=ring?TAU*j/count:half*(2*j/(count-1)-1);
          stroke(s=>polar(a,lo+burst*(r-lo)*(.75+.25*s),ground+s*s*(1.2+cos(j*3)*.58),q+.18*(s-1)),9,
            .171,j%2?rim:main,fade,.81);
        }
      }
    }else{
      const cross=shape==='cross',x0=cross?-r:0;
      for(let j=0;j<(cross?2:1);j++){
        const at=(x,v,y=ground)=>j?loc(a,-v,y,x):loc(a,x,y,v);
        for(const side of [-1,1]){
          edge(s=>at(x0+s*(r-x0),side*w),12);
          edge(s=>at(side<0?x0:r,(2*s-1)*w),5);
        }
        if(tell){
          for(let k=-3;k<=3;k++)hatch(s=>at(x0+s*(r-x0),k*w/4),8);
          track(s=>at(x0+t*(r-x0),(2*s-1)*w),6);
        }else{
          for(let k=-2;k<=2;k++){
            stroke(s=>at(x0+s*(r-x0),k*w*.397+sin(17*s+k)*.13,.36+sin(s*PI)*(.94+.52*cos(k*3))),
              23,k===0?.62:.23,k===0?rim:main,fade,.62);
          }
          for(let k=0;k<11;k++)stroke(s=>at(x0+(r-x0)*(k+.39*s)/11,(k%2?1:-1)*w*.93,
            .17+s*(.48+burst*2.18)*(.69+.31*sin(k*4))),5,.18,rim,fade,.72);
        }
      }
    }
    // Species-specific follow-through. Silhouettes stay inside the danger outline.
    if(!tell){
      if(p.id==='abyss_ray'){
        const waveHeight=sin(PI*t);
        if(shape==='wells'){
          for(const {center:c,r:R} of pads)for(let j=0;j<3;j++){
            const foam=s=>polar(c,R*(.79-.41*s),.18+s*waveHeight*4.8,j*TAU/3+s*4.2-t*4);
            stroke(foam,15,.22,main,fade,.76);
            track(foam,15);
          }
        }else{
          for(let j=0;j<18;j++){
            const q=shape==='ring'?j*TAU/18:half*(j/8.5-1);
            const plume=s=>polar(a,r*burst*(.87+.08*sin(PI*s)),
              .21+waveHeight*s*(1.52+.83*cos(j*4.23)),q+s*.19*(j%2?-1:1));
            stroke(plume,8,.24,main,fade,.59);track(plume,8);
          }
        }
      }else if(p.id==='funeral_bell'){
        // The clapper drops as the bronze seal below it opens.
        const center=shape==='ring'?a:p.b;
        for(let j=0;j<3;j++){
          const R=(.87+.38*j)*burst,y=.29+(2.67-.73*j)*(1-burst);
          stroke(u=>polar(center,R,y+sin(TAU*u)*.24,u*TAU),24,.135,0xffb849,fade,0);
        }
        for(let i=0;i<8;i++){
          const q=i*PI/4+t*1.78;
          const charm=s=>polar(center,(1.27+.29*sin(PI*s))*burst,.22+s*2.71*sin(PI*t),q+.15*s);
          stroke(charm,6,.218,0xe7a849,fade,.46);
          track(charm,6);
        }
      }else if(p.id==='ember_queen'){
        for(let j=0;j<18;j++){
          const c=pads.length?pads[j%pads.length].center:a;
          const q=pads.length?j*2.4:half*(j/8.5-1);
          const flame=s=>polar(c,(pads.length?pads[j%pads.length].r*.7:r*.86)*burst*(.81+.18*sin(s*PI)),
            .16+sin(PI*t)*s*(2.81+1.47*sin(j*2.09)),q+.13*sin(s*7+j+t*5));
          stroke(flame,10,.36,0xc51e19,fade,.65);
          stroke(flame,10,.135,0xffb01c,fade,.91);
        }
      }
    }
    // Separate the warning outline from the floating strokes around the body.
    for(let j=0;j<6;j++){
      const q=j*PI/3+t*1.5;
      const wisp=s=>polar(a,(tell?2.43-t:2.06+burst)+.16*sin(PI*s),1.12+1.64*s+.74*t,q+s*.83);
      stroke(wisp,12,.129,main,pulse,.66);
    }
  }
  root.InkKingArts={kits,plan,hits,paint};
})(window);
