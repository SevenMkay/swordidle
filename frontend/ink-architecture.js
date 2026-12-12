// 一剑问道 · 青云坊市与墨溪水巷。局部坐标造景，每栋房屋、每座桥各合为一个静态批次。
(function(root){
  'use strict';
  const T=root.THREE;
  if(!T)return;
  const {sin,cos,PI}=Math, sides=[-1,1];
  const ink=0x273238, log=0x523b30, cedar=0x875a3b, gold=0xd5a65f, linen=0xf2dfaf,
    red=0xa33e29, jade=0x608981, white=0xe4e1cc, slate=0x687776, reed=0xc39963;
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  mat.userData._sharedMat=true;
  const tones=new Map();
  function batch(parent,name){
    const xyz=[],rgb=[],idx=[];
    function point(p,c,k){
      if(!tones.has(c))tones.set(c,new T.Color(c).convertSRGBToLinear());
      const col=tones.get(c);
      xyz.push(...p);rgb.push(col.r*k,col.g*k,col.b*k);
    }
    function quad(a,b,c,d,col,v=1,w=v){
      const i=xyz.length/3;
      point(a,col,v);point(b,col,v);point(c,col,w);point(d,col,w);
      idx.push(i,i+1,i+2,i,i+2,i+3);
    }
    function box(x,y,z,w,h,d,col){
      const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,u=y+h/2,t=y-h/2;
      const top=[[l,u,f],[r,u,f],[r,u,b],[l,u,b]];
      const low=[[l,t,f],[r,t,f],[r,t,b],[l,t,b]];
      quad(...top,col,1.18,1);
      quad(...low,col,.43);
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        quad(low[j],low[k],top[k],top[j],col,j%2 ? .56 : .76,j%2 ? .82 : 1);
      }
    }
    // Tapered rods with a stable cross section, including vertical posts.
    function rod(a,b,r,col,end=r,n=5){
      const v=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
      const u=new T.Vector3(0,0,1);
      if(Math.abs(v.z)>.94)u.set(1,0,0);
      u.cross(v).normalize();
      const w=new T.Vector3().crossVectors(u,v);
      const at=(p,s,t)=>[p[0]+s*(u.x*cos(t)+w.x*sin(t)),p[1]+s*(u.y*cos(t)+w.y*sin(t)),p[2]+s*(u.z*cos(t)+w.z*sin(t))];
      let p=at(a,r,0),q=at(b,end,0);
      for(let j=1;j<=n;j++){
        const t=j*2*PI/n,A=at(a,r,t),B=at(b,end,t);
        const shade=.88+.32*(u.y*cos(t-PI/n)+w.y*sin(t-PI/n))+.12*cos(t);
        quad(p,A,B,q,col,shade*.81,shade*1.2);
        p=A;q=B;
      }
    }
    function curve(path,n,r,col,end=r){
      for(let j=0;j<n;j++)rod(path(j/n),path((j+1)/n),r+(end-r)*j/n,col,r+(end-r)*(j+1)/n,4);
    }
    function lamp(x,y,z,s=1,shade=red){
      function part(h,H,r,R,col){rod([x,y+h*s,z],[x,y+H*s,z],r*s,col,R*s,8);}
      part(.29,.58,.023,.023,log);
      part(.22,.31,.195,.11,ink);
      part(0,.235,.239,.16,shade);
      part(-.23,0,.16,.239,shade);
      part(-.28,-.214,.117,.18,gold);
      part(-.32,-.28,.08,.13,ink);
      part(-.57,-.31,.046,.029,red);
    }
    function pot(x,y,z,s,col){
      for(const [a,b,r,R,c] of [[0,.37,.26,.37,col],[.37,.53,.37,.19,col],[.53,.61,.21,.22,reed],[.61,.65,.23,.01,log]]){
        rod([x,y+s*a,z],[x,y+s*b,z],r*s,c,R*s,8);
      }
    }
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.setIndex(idx);
      const mesh=new T.Mesh(geo,mat);mesh.name=name;parent.add(mesh);
    }
    return {quad,box,rod,curve,lamp,pot,finish};
  }

  // Trace the actual five roof courses. The tiles flare and turn up at the hips.
  function roof(b,geo,y,tint,metal,straw=false){
    const pos=geo.attributes.position,rows=5,cols=8;
    function at(face,row,col,h=0){
      const i=(face*(rows+1)+row)*(cols+1)+col;
      return [pos.getX(i),pos.getY(i)+y+h,pos.getZ(i)];
    }
    for(let f=0;f<4;f++){
      for(let i=0;i<rows;i++){
        const a=at(f,i,0,.035),z=at(f,i+1,0,.035);
        b.rod(a,z,.103,tint,.104,6);
        b.rod([a[0],a[1]+.082,a[2]],[z[0],z[1]+.082,z[2]],.034,metal);
        if(i>0&&!straw)b.rod([a[0],a[1]+.094,a[2]],[a[0],a[1]+.165,a[2]],.069,metal,.019);
      }
      for(let c=0;c<cols;c++){
        const a=at(f,rows,c),d=at(f,rows,c+1);
        b.rod(a,d,.073,tint,.073,5);
        const offset=(t,h)=>[a[0]+(d[0]-a[0])*t,a[1]+(d[1]-a[1])*t+h,a[2]+(d[2]-a[2])*t];
        b.rod(offset(0,-.067),offset(1,-.067),.032,metal,.032,4);
        if(straw){
          for(let j=0;j<6;j++){
            const t=j/6,k=Math.sin(j*78+c*3);
            b.quad(offset(t,0),offset(t+.17,0),offset(t+.163,-.17),offset(t+.06,-.22+k*.107),
              j%2?0xa48353:reed,1,.47);
          }
        }else for(const t of [.25,.75]){
          const p=offset(t,-.035);
          b.rod(p,[p[0]*1.024,p[1]-.035,p[2]*1.024],.049,tint,.02,4);
        }
      }
      if(!straw){
        const a=at(f,rows,0);
        b.curve(t=>[a[0]*(1+.085*t),a[1]+.05+.54*t*t,a[2]*(1+.085*t)],4,.106,metal,.012);
        const x=a[0]*.97,z=a[2]*.97;
        b.rod([x,a[1]-.04,z],[x,a[1]-.32,z],.018,gold);
        b.rod([x,a[1]-.31,z],[x,a[1]-.49,z],.043,metal,.117,7);
        b.rod([x,a[1]-.49,z],[x,a[1]-.75,z],.022,red,.036);
      }
    }
    const [x,h]=at(0,0,cols);
    b.rod([-x,h+.05,0],[x,h+.05,0],.128,tint,.128,8);
    for(const s of sides){
      b.curve(t=>[s*x*(1+.52*t),h+.11+.44*t*t,0],4,.12,metal,.015);
    }
  }

  function shopSign(group,x,pv){
    const c=document.createElement('canvas');c.width=128;c.height=256;
    const ctx=c.getContext('2d');
    ctx.fillStyle=pv.accent;ctx.fillRect(0,0,128,256);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 95px "STKaiti","SimSun",serif';
    ctx.fillStyle='#ffedbf';
    const glyphs={'炼剑坊':'剑','丹药阁':'丹','藏宝楼':'宝','青云交易行':'市','青云剑令堂':'令',
      '百艺锻造坊':'锻','剑厨灵膳坊':'膳','灵药百草园':'药','青云灵仓阁':'仓','问道藏经楼':'经'};
    ctx.fillText(glyphs[pv.name]||pv.name[0],64,126);
    ctx.strokeStyle='#ebce84';ctx.lineWidth=4;
    for(const y of [34,222]){
      ctx.beginPath();ctx.moveTo(21,y);ctx.lineTo(107,y);ctx.stroke();
      ctx.beginPath();ctx.arc(64,y,11,0,PI*2);ctx.fill();
    }
    const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;
    const mark=new T.Mesh(new T.PlaneGeometry(.586,1.36),new T.MeshBasicMaterial({map}));
    mark.position.set(x,2.26,1.721);group.add(mark);
  }

  function pavilion(group,pv,lower,upper,lift){
    const b=batch(group,'青云·'+pv.name),{rod,box,lamp,pot}=b;
    const accent=parseInt(pv.accent.slice(1),16);
    const bronze=pv.isWarp?0x9bc8bd:pv.pillar==='#6e2c22'?0xd2a35e:0xbca477;
    const trim=pv.isWarp?0x335865:pv.pillar==='#6e2c22'?0x473938:0x234746;
    roof(b,lower,3.6,trim,bronze);
    roof(b,upper,5.08+lift,trim,bronze);
    if(lift){
      box(0,4.85+lift/2,0,2.89,.39+lift,2.48,trim);
      for(const s of sides){
        for(let j=-3;j<=3;j++){
          box(.397*j,4.865+lift/2,1.258*s,.318,lift+.12,.034,linen);
          box(1.46*s,4.865+lift/2,.332*j,.039,lift+.12,.25,linen);
        }
        box(0,4.89+lift/2,s*1.282,2.97,.066,.043,log);
      }
    }
    for(const s of sides){
      box(0,3.21,s*2.055,5.32,.22,.19,trim);
      box(0,3.11,s*2.07,5.36,.046,.216,bronze);
      for(const x of [-2.35,-.95,.95,2.35]){
        for(let j=0;j<3;j++){
          box(x,2.91+j*.165,s*2.04,.38+j*.22,.14,.38+j*.31,j===1?bronze:trim);
        }
        box(x,1.01,s*2.02,.34,.082,.34,bronze);
      }
      if(!pv.isWarp){
        box(.31*s,1.76,1.721,.605,2.08,.126,log);
        box(.31*s,2.12,1.795,.46,.89,.045,linen);
        for(let j=-1;j<=1;j++)box((.31+j*.11)*s,2.12,1.826,.032,.92,.036,trim);
        box(.106*s,1.57,1.825,.082,.129,.059,bronze);
      }
      for(const x of [-3.38,3.38])rod([x,2.89,s*3.05],[x,2.43,s*3.05],.028,red,.052);
    }
    // Shop curtains, brass-edged fascia and projecting side sign.
    box(0,2.99,2.325,1.82,.53,.137,bronze);
    box(0,2.99,2.407,1.68,.42,.046,trim);
    for(let j=-1;j<=1;j++){
      const x=.38*j;
      for(const s of sides){
        rod([x-.13,2.99,2.45],[x,2.99+s*.113,2.45],.025,bronze);
        rod([x+.13,2.99,2.45],[x,2.99+s*.113,2.45],.025,bronze);
      }
    }
    for(const s of sides){
      const X=s*1.67;
      for(let j=-1;j<=1;j++){
        const x=X+j*.392;
        box(x,2.637,2.206,.36,.663,.068,accent);
        box(x,2.397,2.247,.356,.051,.022,linen);
      }
    }
    const side=pv.x>0?-1:1;
    box(side*3.67,3.21,1.68,2.77,.116,.14,log);
    rod([side*2.42,2.21,1.68],[side*3.98,3.21,1.68],.075,cedar);
    const sx=side*4.61;
    if(pv.isWarp){
      lamp(sx,2.59,1.68,1.21,0x69a99f);
    }else{
      box(sx,2.26,1.68,.76,1.78,.072,accent);
      for(const v of sides){
        box(sx+.319*v,2.26,1.68,.036,1.63,.087,linen);
        box(sx,2.26+v*.727,1.68,.685,.047,.088,linen);
      }
      shopSign(group,sx,pv);
    }
    if(/药|丹|膳|交易/.test(pv.name)){
      box(-1.66,1.22,2.61,1.49,.18,.61,cedar);
      for(let j=-1;j<=1;j++)pot(-1.66+.44*j,1.31,2.61,j===0 ? .77 : .54,j===0?jade:reed);
      for(const s of sides)box(-1.66+s*.57,.944,2.62,.096,.59,.42,trim);
    }
    b.finish();
  }

  function cabin(group,hs,geo){
    const b=batch(group,'墨溪·'+hs.label),{box,rod,lamp,pot,quad}=b;
    const cloth=hs.slate?0x386466:0x3d5671;
    roof(b,geo,3.82,hs.slate?ink:log,hs.slate?0x94afa0:reed,!hs.slate);
    // Wide plank veranda, mortised outriggers and diagonal braces.
    for(let j=0;j<5;j++)box(0,1.479,2.242+j*.278,5.31,.173,.263,j%2?0x946f4b:0x876447);
    for(const s of sides){
      for(const z of [-1.74,1.74,3.32]){
        box(s*2.29,.728,z,.208,1.69,.206,log);
        box(s*2.29,1.22,z,.243,.151,.24,reed);
      }
      box(s*2.29,1.297,1.03,.23,.22,5.34,cedar);
      rod([s*2.29,.33,1.74],[s*2.29,1.39,3.39],.124,log);
      rod([s*2.29,.27,3.36],[s*.86,1.35,3.36],.096,cedar);
      box(2.19*s,2.66,1.7,.175,2.31,.18,log);
      box(2.19*s,2.66,-1.7,.175,2.31,.18,log);
      box(2.225*s,2.63,0,.073,1.09,1.73,log);
      box(2.272*s,2.63,0,.036,.89,1.49,linen);
      for(let k=-3;k<=3;k++)box(2.31*s,2.63,k*.215,.061,.95,.044,log);
      box(2.31*s,2.59,0,.066,.058,1.68,log);
      box(2.18*s,3.63,0,.24,.17,4.49,cedar);
      box(0,3.66,s*1.74,5.53,.216,.152,log);
      box(0,1.76,s*1.718,4.47,.295,.083,cedar);
      box(1.25*s,2.79,1.728,1.33,1.11,.093,log);
      box(1.25*s,2.79,1.786,1.13,.93,.034,0xffd684);
      for(let j=-2;j<=2;j++)box(1.25*s+.215*j,2.79,1.818,.05,.94,.043,log);
      for(const u of sides)box(1.25*s,2.79+u*.228,1.82,1.14,.049,.052,log);
      box(1.25*s,2.23,1.854,1.46,.087,.25,cedar);
      box(2.455*s,2.43,3.415,.129,1.75,.129,log);
      box(2.455*s,2.12,2.61,.122,.12,1.82,cedar);
      box(s*1.94,2.12,3.41,1.09,.113,.13,cedar);
      box(s*1.42,1.879,3.41,.136,.86,.129,log);
      lamp(s*2.265,2.715,3.54,.93,s===1?0xd66735:0xe09a4a);
    }
    box(0,3.29,3.43,5.42,.124,.135,log);
    for(let j=0;j<11;j++){
      const x=-2.695+.49*j,c=j%3===0?0x789092:cloth;
      quad([x,3.68,1.77],[x+.49,3.68,1.77],[x+.49,3.35,3.55],[x,3.35,3.55],c,.57,1.22);
      const h=3.11+cos(j*2)*.029;
      quad([x,3.35,3.55],[x+.49,3.35,3.55],[x+.473,h,3.587],[x+.01,h,3.587],c,1,.71);
      box(x+.246,h+.045,3.596,.45,.028,.023,linen);
    }
    pot(-1.85,1.57,2.84,1.14,jade);pot(-1.314,1.57,2.63,.76,cedar);
    pot(1.84,1.57,2.87,.94,reed);
    if(hs.z<0){
      for(const s of sides){
        for(const j of [0,1,2]){
          const z=3.56+1.05*j;
          box(s*1.042,1.73-.65*j,z,.122,.94,.121,log);
          box(s*1.042,2.18-.65*j,z,.163,.073,.173,reed);
        }
        rod([s*1.042,2.11,3.56],[s*1.042,.81,5.66],.059,log);
      }
      for(let j=0;j<7;j++){
        box(0,1.409-j*.218,3.7+j*.32,2.09,.219,.34,j%2?cedar:0x997353);
      }
      for(const s of sides)rod([s,1.43,3.48],[s,.072,5.77],.121,log);
    }
    b.finish();
  }

  const spans=[];
  function deck(parent,a,b,w,h,stone){
    const len=Math.hypot(b[0]-a[0],b[2]-a[2]),u=(b[0]-a[0])/len,v=(b[2]-a[2])/len;
    const group=new T.Group();
    group.position.set(...a);group.rotation.y=-Math.atan2(v,u);parent.add(group);
    const y=x=>(b[1]-a[1])*x/len+h*sin(PI*x/len);
    spans.push({a,u,v,len,w,y,stone});
    const {quad,box,rod,lamp,curve,finish}=batch(group,stone?'青玉·曲桥':'渔火·栈桥');
    const count=Math.ceil(len/(stone ? .49 : .364));
    for(let j=0;j<count;j++){
      const l=j*len/count,r=(j+1)*len/count-.014;
      const p=(x,s,k=0)=>[x,y(x)+k,w*s];
      quad(p(l,-1),p(l,1),p(r,1),p(r,-1),stone?[0xc7c8b9,0xd4d2be,0xbbbfb4][j%3]:
        [0x83634c,0x836249,0x705441,0x88674d,0x695145][j%5],.81,1.12);
      for(const s of sides){
        quad(p(l,s),p(r,s),p(r,s,-.228),p(l,s,-.228),stone?slate:log,1.12,.4);
        const edge=s<0?l:r;
        quad(p(edge,s,-.23),p(edge,-s,-.23),p(edge,-s),p(edge,s),stone?slate:log);
        if(!stone)box(l+.117,y(l+.117)+.012,s*(w-.25),.049,.018,.049,log);
      }
    }
    for(const s of sides){
      const z=s*(w-.081),n=stone?6:5;
      const pos=(x,dy,dz=0)=>[x,y(x)+dy,z+dz*s];
      curve(t=>pos(t*len,-.25),16,.126,stone?slate:log);
      if(stone){
        curve(t=>pos(t*len,.82),16,.085,white);
        curve(t=>pos(t*len,.296),16,.068,jade);
      }
      for(let j=0;j<=n;j++){
        const x=j*len/n,r=(j+1)*len/n;
        if(stone){
          box(x,y(x)+.466,z,.179,.978,.183,0xd6d4bd);
          box(x,y(x)+.97,z,.268,.109,.269,white);
          rod(pos(x,1),pos(x,1.15),.126,jade,.144,8);
          rod(pos(x,1.15),pos(x,1.36),.144,white,.01,8);
          if(j<n){
            const m=(x+r)/2;
            for(const t of [x,r]){
              rod(pos(t,.536),pos(m,.782),.046,slate);
              rod(pos(t,.536),pos(m,.301),.046,slate);
            }
          }
        }else{
          const H=j===0||j===2?1.98:.93;
          box(x,(H+y(x)-a[1])/2,z,.157,H+y(x)+a[1]+.19,.174,log);
          for(const k of [.628,.756])box(x,y(x)+k,z,.196,.059,.206,reed);
          if(H>1){
            box(x,y(x)+H,z+s*.213,.128,.102,.768,cedar);
            lamp(x,y(x)+H-.49,z+s*.52,.855,j===2?0xe78b38:red);
          }
          if(j<n){
            curve(t=>pos(x+(r-x)*t,.747-.263*sin(t*PI)),7,.031,reed);
            rod(pos(x,-a[1]-y(x)),pos(x+.81,-.196),.091,cedar);
            rod(pos(r,-a[1]-y(r)),pos(r-.81,-.196),.091,log);
          }
        }
      }
    }
    finish();
  }
  const crossings={};
  function walk(x,z,village,terrainY=0){
    if(Math.abs(x)>22||Math.abs(z)>22){
      const p=crossings[village?'wood':'jade'];
      if(!p||Math.abs(x-p.x)>5||Math.abs(z-p.z)>5)return 0;
      const t=(x-p.x)*p.u+(z-p.z)*p.v;
      if(Math.abs(t)>p.len/2||Math.abs((z-p.z)*p.u-(x-p.x)*p.v)>p.w)return 0;
      return Math.max(0,p.base+p.y(t)-terrainY+.025);
    }
    let h=0;
    if(village&&Math.abs(x)<1.76&&z>=.34&&z<17.71)h=.75*Math.min(1,(z-.34)/3.32);
    for(const p of spans){
      if(p.stone===village)continue;
      const dx=x-p.a[0],dz=z-p.a[2],t=p.u*dx+p.v*dz;
      if(Math.abs(p.u*dz-p.v*dx)>p.w+.06||t<0||t>p.len)continue;
      h=Math.max(h,p.a[1]+p.y(t));
    }
    return h;
  }

  function gardens(group,clock){
    spans.length=0;
    const {box,finish}=batch(group,'青云·碧水夹道');
    const water=root.InkLandscape?.gardenWater(clock);
    for(const s of sides)for(const d of sides){
      const x=10.65*s,z=17.58*d;
      box(x,.049,z,11.68,.081,3.89,0x4d8984);
      for(const j of sides){
        for(let k=-6;k<=6;k++)box(x+k*.918,.149,z+1.95*j,.9,.299,.192,k%2?0xadb7a6:0xbcc0ab);
        box(x+5.88*j,.16,z,.21,.32,3.76,0xaab6aa);
        for(const t of sides){
          box(x+5.85*j,.26,z+t*1.94,.406,.52,.422,slate);
          box(x+5.85*j,.55,z+t*1.94,.449,.114,.45,white);
        }
      }
      if(water){
        const pool=new T.Mesh(new T.PlaneGeometry(11.68,3.86),water);
        pool.rotation.order='YXZ';
        pool.rotation.x=-PI/2;
        if(s<0)pool.rotation.y=PI;
        pool.position.set(x,.096,z);group.add(pool);
      }
      deck(group,[11.51*s,.036,z-3.16],[11.51*s,.036,z+3.16],1.186,.844,true);
    }
    finish();
  }
  function wharf(group,houses){
    const {box,rod,curve,lamp,pot,finish}=batch(group,'墨溪·渔灯埠');
    for(let i=0;i<10;i++)box(0,.036+.071*i,.526+i*.332,3.42,.124,.323,i%2?0x715441:0x85674c);
    for(const s of sides){
      const X=s*1.565;
      for(let k=0;k<=17;k++){
        const z=4+k*.78;
        box(X,.536,z,.186,.162,.93,log);
        for(const t of sides)box(X*.869,.755,z+t*.212,.061,.017,.057,ink);
      }
      for(const z of [3.72,6.395,9.12,13.54,15.63,17.25]){
        box(X,.826,z,.203,1.69,.217,log);
        for(const h of [1.28,1.393,1.506])box(X,h,z,.226,.068,.246,reed);
      }
      for(const [a,b] of [[3.72,6.395],[6.395,9.12],[13.54,15.63],[15.63,17.25]]){
        curve(t=>[X,1.443-.278*sin(PI*t),a+(b-a)*t],7,.036,reed);
      }
      box(X+s*.249,2.929,17.3,.978,.12,.147,log);
      lamp(X+s*.637,2.345,17.3,1.036);
      pot(X*.693,.76,14.36,1.16,reed);pot(X*.679,.76,15.19,.789,jade);
      box(X,1.05,3.62,.207,2.1,.202,log);
      box(X+s*.286,2.07,3.62,.858,.102,.127,log);
      lamp(X+s*.548,1.624,3.62,.81,0xe78b38);
    }
    for(const hs of houses){
      if(hs.z>0){
        spans.push({a:[hs.x,1.57,hs.z],u:sin(hs.rotY),v:cos(hs.rotY),len:3.56,w:2.62,stone:false,y:()=>0});
        const x=hs.x+3.32*sin(hs.rotY),z=hs.z+3.32*cos(hs.rotY);
        deck(group,[1.534*Math.sign(x),.756,11.333],[x,1.574,z],.906,.658,false);
      }else{
        // Indoor threshold and seven steps down to the bank.
        const a=[hs.x+5.932*sin(hs.rotY),.04,hs.z+5.932*cos(hs.rotY)];
        spans.push({a,u:-sin(hs.rotY),v:-cos(hs.rotY),len:4.16,w:1.06,stone:false,
          y:t=>Math.min(t/2.31,1)*1.53});
      }
    }
    finish();
  }
  function net(group){
    const {curve,rod,finish}=batch(group,'晒网·浮子');
    for(let j=0;j<=14;j++){
      const p=(t,h)=>[2.89*(t-.5),2.267-h-.29*sin(t*PI),.061+.156*h];
      const t=j/14;
      curve(u=>p(t,u*1.58),2,.011,0xccad79);
      if(j%2===0)rod(p(t,.03),p(t,.246),.062,j%4?reed:0xbd6a37,.075);
      if(j<9)curve(u=>p(u,.197*j),8,.013,0xc6b087);
    }
    finish();
  }

  // Extra stone courses on the mirror lake; oak planks on the upper creek.
  function crossing(group,stone){
    const {quad,rod,box,curve,lamp,finish}=batch(group,stone?'青莲·玉栏':'墨溪·木拱');
    const len=stone?7.6:7.8,w=stone?1.1:1.21,h=stone?1.18:1.32,
      y=x=>h*cos(x*PI/len),n=stone?15:23;
    crossings[stone?'jade':'wood']={x:group.position.x,z:group.position.z,
      base:group.position.y,u:cos(group.rotation.y),v:-sin(group.rotation.y),len,w,y};
    for(let i=0;i<n;i++){
      const a=len*(i/n-.5),b=a+len/n-.019;
      const p=(x,s)=>[x,y(x)+.024,w*s];
      quad(p(a,-1),p(a,1),p(b,1),p(b,-1),stone?(i%2?0xb9cab9:0xa2bdaf):(i%3?0x81593c:0x996d4e),.86,1.14);
    }
    for(const s of sides){
      const z=s*(w-.089);
      curve(t=>[(t-.5)*len,y((t-.5)*len)-.176,z+s*.171],18,.065,stone?white:cedar);
      for(let i=0;i<=6;i++){
        const x=(i/6-.5)*(len-.42);
        if(stone){
          box(x,y(x)+.329,z,.175,.823,.18,white);
          box(x,y(x)+.753,z,.244,.104,.243,jade);
          rod([x,y(x)+.78,z],[x,y(x)+1.077,z],.14,white,.028,7);
        }
        if(i===0||i===6){
          box(x,y(x)+.773,z,.18,1.75,.192,stone?slate:log);
          box(x,y(x)+1.61,z+s*.196,.159,.128,.87,stone?jade:cedar);
          lamp(x,y(x)+1.165,z+s*.493,.803,stone?0xe3ae69:red);
        }
        if(i<6){
          const k=(len-.42)/6;
          for(const d of sides){
            const l=x+.5*k*(1+d);
            rod([l,y(l)+.528,z],[x+k*.5,y(x+k*.5)+.138,z],.041,stone?jade:red);
          }
        }
      }
    }
    finish();
  }
  root.InkArchitecture={pavilion,cabin,wharf,gardens,net,crossing,walk};
})(window);
