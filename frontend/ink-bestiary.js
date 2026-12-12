// 一剑问道 · 山海墨境。SVG path 与关节树同时驱动可编辑 SVG 和 WebGL 纹理。
(function (root) {
  'use strict';
  const names = {
    bamboo_puppet:'竹傀', flame_fox:'赤狐', boar_demon:'妖彘', ink_toad:'墨蟾',
    serpent_demon:'潭蛇', spider_demon:'岩蛛', sword_ghost:'残剑魂', golem:'石傀',
    frost_wraith:'霜灵', lotus_demon:'莲妖', shield:'玄甲魔将', treasure:'聚宝蟾',
    split:'裂魂墨影', mini:'子影', boss:'剑冢妖王'
  };
  Object.assign(names,root.InkExpansion?.names);
  const K='#191d23', D='#343a40', W='#fff2d1', G='#d9ab58', R='#b33e28', J='#427869', B='#557388';
  const mirror = 'translate(200 0) scale(-1 1)';
  // All paths use local 200-unit coordinates. Pivots are in parent space.
  function figure(id, pose, elite) {
    const layers = [];
    let group = layers;
    function joint(name, x, y, angle, draw, sx=1, sy=1, dx=0, dy=0) {
      const parent=group;
      group=[];
      parent.push({name,x,y,angle,sx,sy,dx,dy,children:group});
      draw();
      group=parent;
    }
    const path=(d,fill,stroke=K,width=1.7)=>group.push({d,fill,stroke,width});
    const ink=(d,color=K)=>path(d,color,null);
    const line=(d,color=W,width=1.6)=>path(d,null,color,width);
    function oval(x,y,a,b,fill,stroke=K,width=1.6) {
      path(`M${x-a} ${y}a${a} ${b} 0 1 0 ${2*a} 0a${a} ${b} 0 1 0 ${-2*a} 0`,fill,stroke,width);
    }
    function pair(name,draw) {
      for(const side of [1,-1]) joint(name+(side===1?'-L':'-R'),100,100,0,()=>draw(side),side);
    }
    function eye(x,y) {
      oval(x,y,5,3.3,G,K,2); oval(x-1,y,1.4,2.7,K,null);
    }
    const {wave:w, step:s, charge:c, strike:a, hurt:h}=pose;
    const reach=a-c*.65-h*.55;
    const breath=w*2+c*5-a*4;
    function beast(fox) {
      const fur=fox?'#ab4025':'#52433c', light=fox?'#e77c3b':'#90705a';
      joint('tail',139,114,fox?8*w+10*c-8*a:12*w,()=>{
        if(!fox) { line('M139 114Q181 83 174 110Q166 121 166 106Q180 94 184 123',K,4);return; }
        path('M129 120C178 105 121 72 85 79Q96 70 105 69Q83 66 66 81C78 50 105 28 143 35L128 27Q183 33 183 82Q190 70 189 64C196 109 173 139 134 134Z',fur);
        ink('M67 80Q86 33 139 36L122 41L148 43L125 48L139 50L108 57L119 58L94 69L107 69Z',W);
        ink('M102 59Q171 22 178 82Q161 43 102 59M155 115Q180 95 166 67Q190 98 155 115',light);
        ink('M162 122Q173 117 182 93L178 112L186 99Q179 124 162 122');
      });
      for(const near of [false,true]) {
        for(const fore of [true,false]) {
          const x=fore?73:139;
          joint((fore?'fore':'hind')+(near?'Near':'Far'),x,125,
            (near?1:-1)*(fore?1:-1)*(s*22+8)+(fore?1:-1)*reach*19,()=>{
            path(fore?'M62 114Q80 111 83 126L70 151L57 168L60 175L37 175Q37 167 49 165L59 146Z':
              'M124 108Q149 96 157 116L151 138L168 153L163 174H143L149 167L156 164L137 147L127 142Q115 133 124 108Z',near?fur:D);
            ink(fore?'M59 146L70 144L58 168L60 175H37Q38 168 50 165Z':'M137 147L148 145L168 153L163 174H143L156 164Z');
            if(near) line(fore?'M66 131L64 146L54 162':'M137 136L160 154L159 162',light,2);
          });
        }
        if(!near) {
          path(fox?'M39 128Q54 98 83 99C116 100 133 73 155 106L161 127Q145 116 131 134L113 132L83 145L62 151Z':
            'M29 125L43 91L36 84L57 86L43 69L75 77L60 59L97 69L89 57L120 74Q166 80 163 121L155 142Q115 153 60 144Z',fur);
          ink(fox?'M59 122Q84 134 124 117L115 131L81 146L63 144Z':'M39 91L67 95L52 79L87 88L73 72L113 86L108 76L146 90L126 75L89 57L97 69L60 59L75 77L43 69L57 86L36 84Z');
          ink('M67 109Q93 108 118 99L104 108L135 101Q99 116 67 109',light);
        }
      }
      joint('head',65,119,5*w-13*reach,()=>{
        if(fox) {
          path('M20 135L30 110L25 83L45 99L54 95L76 75L73 107L88 124L75 123L89 137L70 134L75 146L51 138L29 149L12 146Z',fur);
          ink('M30 108L28 90L41 104ZM58 99L73 82L68 103Z');
          ink('M13 145L36 127L60 115L51 126L75 120L64 129L80 134L61 133L66 143L49 136L29 148Z',W);
          ink('M11 143L23 142L18 149L12 148ZM29 116L48 112L36 121Z');
          line('M32 117L39 115',G,2.5);
        } else {
          path('M16 126L34 96L61 87L78 103L72 135L51 150L22 147Z',fur);
          path('M49 102L72 82L67 110Z',light);
          path('M14 127L30 124L34 144L17 147Z','#866054');
          ink('M18 132L23 130L23 140L18 141ZM29 111L55 101L41 116Z');
          eye(38,112);
          path('M34 138Q53 140 58 119Q62 149 34 148Z',W);
          line('M40 96L53 92M44 99L60 94',light,2);
        }
      },1,1,-6*reach,breath);
    }
    function toad(gold) {
      const skin=gold?'#b67b2d':'#3b655b', lit=gold?'#f2c765':'#96ab79';
      if(gold) joint('coin',111,84,9*w+16*h,()=>{
        oval(112,62,37,37,G);oval(112,62,31,31,'#8e5322');oval(112,62,26,26,G);
        path('M99 49H125V75H99Z',K);line('M85 59Q87 39 110 35',W,3);
        path('M136 76Q166 66 173 48Q178 75 143 85L170 96L149 97Z',R);
      });
      pair('haunch',side=>joint('knee',63,127,8*s*side-12*reach,()=>{
        path('M68 101Q22 82 18 126Q15 154 49 158L17 174L44 171L37 178L79 163Z',skin);
        ink('M25 130Q24 106 49 107L33 114L47 113Z',lit);
      }));
      joint('back',100,156,3*w,()=>{
        path('M37 121Q31 89 60 88Q83 65 115 81Q165 74 176 126Q178 156 113 167L65 165Z',skin);
        for(const [x,y,r] of [[121,91,8],[142,99,6],[155,114,7],[118,109,4],[161,125,3]]) {
          oval(x,y,r,r*.8,D,null);line(`M${x-r} ${y}q4 -8 ${r*1.6} -2`,lit,2);
        }
        joint('throat',78,121,0,()=>{
          oval(78,136,42,32,gold?G:'#e3d5ad');
          ink('M40 135Q58 176 111 150Q77 185 40 135',gold?'#935324':'#92a595');
          line('M55 139Q64 125 80 135T96 134Q83 152 72 142T55 139',skin,2);
        },1+.07*w+.12*c,1+.1*w+.2*c-.18*a);
        path('M23 115Q25 98 41 95Q42 68 65 82L78 87Q98 59 115 91L127 111L111 126Q72 116 35 123Z',skin);
        ink('M24 114Q47 91 84 103L63 104L107 116Q58 108 24 118',lit);
        line('M27 120Q57 110 112 123',K,3);
        for(const x of [53,97]) {oval(x,93,10,8,G);oval(x,93,2.8,7,K,null);line(`M${x-12} 91q8 -14 23 -6`,lit,4);}
      },1,1,-5*a,breath-9*a);
      pair('hand',side=>joint('palm',58,135,s*side*10+reach*16,()=>{
        path('M49 129Q64 126 67 141L62 158L76 170L60 167L52 177L49 168L33 174L46 158Z',skin);
        line('M54 137L53 157L46 166',lit,3);
      }));
    }
    function bamboo() {
      function cane(x,y,len,width,deg,name) {
        joint(name,x,y,deg,()=>{
          path(`M${x-width} ${y}h${width*2}l-2 ${len}h${4-width*2}Z`,'#727545');
          line(`M${x-width+3} ${y+3}l1 ${len-7}`,'#cdc386',2);
          oval(x,y+len*.5,width+1,3,K); line(`M${x-width} ${y+len*.5-2}l${width*2} 1`,G);
          oval(x,y,width+1,4,'#9b7645');
        });
      }
      pair('leg',side=>joint('hip',83,118,side*15*s,()=>{
        cane(83,116,32,8,21,'thigh');cane(72,145,31,6,-6,'shin');
        path('M70 170L82 171L83 179H52L59 174Z',D);
      }));
      joint('ribs',99,119,5*w-9*reach,()=>{
        cane(102,63,60,6,4,'spine');
        path('M66 74L127 61L141 71L70 84Z','#798050');
        for(let i=0;i<3;i++)line(`M${75+i*5} ${80+i*10}q24 23 ${50-i*7} -4`,'#b29a62',4);
        path('M78 112L118 110L138 143L110 131L109 143L89 127L71 138Z','#53483a');
        line('M79 116L120 110M81 111L117 117',G,3);
        joint('longArm',70,77,s*12-c*24-a*49,()=>{
          cane(70,77,43,8,21,'upper');
          joint('elbow',55,117,8*w+48*c-16*a,()=>{
            cane(55,117,39,7,10,'forearm');
            path('M43 150L55 151L61 173L50 161L45 180L42 162L29 174Z','#9c955b');
          });
        });
        joint('shortArm',128,70,-s*20-12*c,()=>{
          cane(128,70,39,7,-37,'upper');cane(151,101,36,6,-8,'forearm');
          path('M151 133L163 133L172 150L158 142L150 156Z',D);
        });
        joint('hat',91,63,4*w-12*reach,()=>{
          path('M66 51L109 44L101 80L81 86L73 74L49 99Z',K);
          line('M71 66L82 65',G,3);
          path('M29 71L76 29L81 20L96 21L100 29L152 45L133 51L140 54L62 72L57 65Z','#b39055');
          ink('M34 68L83 29L63 58L91 31L82 53L99 35L124 50Z','#806038');
          line('M45 61Q89 48 138 45M60 48L114 38M73 34L101 29','#efd497',2);
          ink('M113 45Q150 10 172 35Q147 27 138 40L149 39Q133 46 113 45',J);
        });
      },1,1,0,breath);
    }
    function serpent() {
      path('M35 159C-1 128 62 117 111 128Q172 142 171 103Q197 132 151 151Q187 179 87 178Q23 178 35 159Z','#285052');
      line('M40 152Q62 130 133 148Q156 151 163 139M54 166Q88 154 141 162','#8fb498',4);
      joint('neck',114,145,9*w+15*c-22*a,()=>{
        path('M66 64C151 19 181 98 127 132Q114 143 148 149C112 168 57 142 96 109Q144 71 73 78Z',J);
        ink('M84 71Q153 55 108 113Q85 139 126 151Q64 143 101 107Q136 77 84 71',W);
        line('M107 93L121 97M97 108L110 113M88 123L106 126M91 136L105 133',D,2);
        line('M106 56Q162 53 139 103','#9ac6a4',3);
        joint('jaw',78,64,-7*w+15*a,()=>{
          path('M24 75L45 53L68 47L95 58L79 77L49 85L26 82Z','#295557');
          path('M62 51L86 26L82 43L102 34L81 57Z',G);
          ink('M25 78L73 69L47 80L40 92L38 81Z',W);eye(53,63);
          line('M27 81Q17 92 28 104L22 109M28 104L32 111',R,2);
        });
      });
    }
    function spider() {
      pair('legs',side=>{
        for(let i=0;i<4;i++)joint('leg'+i,95,112,side*s*(i%2?6:-6)+(i===3?reach*9:0),()=>{
          const y=52+i*27, x=45-i*7;
          path(`M98 108L${x} ${y}L${x-17} ${y+12}L${x-10} ${y+7}L${x-17} ${y+43}L${x+4} ${y+13}L93 126Z`,D);
          line(`M${x} ${y+5}L79 108`,'#877069',2);
        });
      });
      joint('abdomen',100,109,5*w,()=>{
        path('M64 81L68 52L89 34L115 38L139 59L136 90L119 116L80 112Z',D);
        ink('M68 62L93 42L119 43L100 54L103 72L83 58L71 88Z','#6c7376');
        ink('M106 40L85 75L102 72L93 106L119 62L103 66Z',R);
        line('M102 52L92 71L106 68L99 87',G);
      },1,1+.06*w);
      joint('fangs',100,120,0,()=>{
        oval(100,123,30,24,K);
        pair('tusk',()=>{path('M77 132L81 158L96 164L89 151L93 138Z','#a28b71');eye(90,125);oval(80,119,3,3,R);});
      },1,1,0,reach*14);
    }
    function stone(guard) {
      const rock=guard?'#273642':'#536058', edge=guard?G:'#9da88b';
      pair('leg',side=>joint('thigh',76,126,side*s*14,()=>{
        path('M57 123L92 126L88 155L82 176L41 176L45 162L55 155Z',D);
        path('M57 137L89 141L82 159L49 157Z',rock);
        line('M57 142L79 146L72 154M46 165L70 164',edge,3);
      }));
      joint('torso',100,135,w*3-7*reach,()=>{
        path('M49 81L80 53L142 62L151 106L117 142L74 137Z',rock);
        ink('M54 86L102 100L139 81L124 120L110 114L91 136L81 115Z');
        path('M74 76L69 51L82 35L116 33L130 53L119 78L97 88Z',D);
        ink('M72 55L121 49L117 66L81 68Z');
        line('M80 60L96 61M104 60L116 57',guard?R:'#9bedd2',4);
        line('M79 46L87 39L111 38M59 88L96 102L132 87',edge,4);
        if(guard) path('M94 37Q84 13 131 18L163 11Q143 38 109 28L105 39Z',R);
        else ink('M99 93L85 114L100 110L95 131L117 102L103 105L113 89Z','#82c8af');
        pair('arm',side=>joint('shoulder',57,83,side*s*8+(side===1?24*c-32*a:5*w),()=>{
          path('M25 73L45 49L71 59L78 93L49 113L24 99Z',rock);
          ink('M26 74L46 50L68 60L49 65L39 85Z',edge);
          path('M28 98L55 108L60 138L47 153L20 144L15 119Z',D);
          line('M23 116L47 122L49 142M30 132L30 145M39 135L39 149',edge,3);
        },1,side===1?1:.83));
        if(guard) joint('shield',64,113,-5*w+13*reach,()=>{
          path('M19 83L54 62L90 81L88 135L55 163L20 137Z',K,G,4);
          path('M29 89L54 74L80 88L76 131L55 149L31 131Z',J,G,2);
          ink('M58 77L40 115L55 112L51 144L69 103L56 105Z',W);
        });
      },1,1,0,breath);
    }
    function spirit(boss,ice) {
      const silk=ice?B:boss?'#51292b':'#5d6868', trim=ice?'#a6e1e6':boss?G:'#cfbda1';
      if(boss) pair('stele',()=>joint('fracture',76,130,-6*w-14*c+11*a,()=>{
        path('M42 131L26 37L39 23L51 36L55 26L69 44L83 133Z',D);
        line('M37 43L48 86L59 94L56 124M57 47L61 73',G,3);
        ink('M33 39L44 31L49 41L43 68Z','#848179');
      }));
      joint('train',100,98,6*w+11*reach,()=>{
        path('M69 83L125 78Q133 144 175 160L143 158L158 170L118 164L124 181L93 166L64 183L69 167L30 173Q74 147 69 83Z',silk);
        ink('M79 105Q81 154 51 166L79 156L70 174L101 152L119 175L112 152L154 163Q127 147 117 104Z');
        ink('M92 110Q85 152 70 161L94 145L97 162L105 135L126 159L112 111Z',trim);
      });
      pair('sleeves',side=>joint('shoulder',76,83,side*6*w+23*c-25*a,()=>{
        path('M88 78Q54 56 44 97L17 144L44 134L33 155L78 132Z',silk);
        ink('M76 81Q56 80 51 109L28 134L54 127L43 144L70 126Z');
        line('M77 74Q57 69 44 107L32 123M72 103L62 125L49 135',trim,3);
        if(ice) path('M52 99L27 69L34 104L20 100L39 121Z','#b8d9df');
        if(boss) {path('M80 66L40 56L49 80L70 96Z',G);ink('M52 67L72 72L65 85Z',R);}
      }));
      joint('mask',97,79,5*w-12*reach,()=>{
        path('M66 72L76 42L99 31L119 43L134 83L109 103L83 89Z',K);
        path('M80 54L106 49L115 65L95 87L81 73Z',W);
        ink('M80 60L93 66L83 67ZM97 65L111 57L106 66ZM91 77L99 73L95 79Z');
        if(boss) {
          path('M74 53L58 20L83 34L94 10L105 33L130 17L117 52Z','#9b6532',G,2);
          path('M82 46L94 25L105 45L94 57Z',R,G,2);
          line('M79 78L66 105L87 126M114 78L125 105L105 126',G,3);
        } else if(ice) {
          path('M94 95L49 60L69 69L62 43L93 84L142 48L130 74L154 68L105 109Z','#d2eef0',B);
          ink('M74 76L99 94L132 69L102 106Z',B);
        } else {
          ink('M65 69Q66 20 114 34L139 55L116 47L143 83L109 59L99 49L69 65Z');
          line('M79 46Q95 32 116 44',trim,3);
        }
      },1,1,0,breath);
      if(!ice) joint('sash',97,106,w*9+10*reach,()=>{
        path('M73 99L125 104Q151 82 186 95L167 98L181 105Q143 98 129 115L76 110Z',R);
        line('M77 104L122 109',G,2);
      });
      if(!boss&&!ice) joint('relic',85,117,12*c-32*a+4*w,()=>{
        path('M44 165L69 132L56 119L63 115L78 123L126 58L129 72L146 62L89 132L101 151L93 154L79 141L54 171Z',D);
        ink('M79 123L125 62L119 83L83 131Z',W);
        line('M62 118L97 150M71 114L101 140',G,4);
      });
    }
    function lotus() {
      for(let i=-2;i<=2;i++)joint('root'+i,100,108,w*(i+3)*3+reach*i*8,()=>{
        path(`M${93+i*6} 103q${-40+i*10} 27 ${i*12} 46q19 9 ${i*7} 31q13 -14 -9 -22q-34 -19 3 -55Z`,J);
      });
      for(const row of [0,1]) for(let i=-2;i<=2;i++) {
        joint('petal'+row+'-'+i,100,103,i*(row?35:26)+i*(4*w-9*c+8*a),()=>{
          path('M100 108C62 86 97 52 100 22Q144 79 100 108Z',row?'#a44446':'#e8ac93');
          ink('M100 102Q94 80 100 38L109 76L103 63L107 83Z',row?'#f19579':W);
        },row?.8:1,row?.8:1);
      }
      joint('seedpod',100,98,6*w,()=>{
        path('M66 100Q103 74 134 99L122 127Q99 142 76 126Z',J);
        oval(100,114,27,15,'#243f38',G,2);
        for(const x of [85,100,115])eye(x,112+Math.abs(x-100)*.2);
      },1,1,0,breath);
    }
    function moth(mini) {
      function wing() {
        joint('wing',99,104,w*14-19*c+22*a,()=>{
          path('M102 106Q61 45 12 62L30 77L17 75L44 104L27 100L66 128L56 144L89 131Z','#343450');
          ink('M99 108L28 68L56 89L41 87L80 114L50 104L72 124L64 137L91 128Z');
          ink('M22 63Q66 57 96 106L56 74L64 84Z','#85849f');
          ink('M34 76L72 90L65 94L92 110L55 95L60 91Z',W);
          oval(63,109,6,4,R,G,1);
        });
      }
      if(mini)wing();else pair('pair',wing);
      path('M87 101L100 84L114 101L109 129L100 155L91 129Z',K);
      line('M93 94Q91 69 73 72M106 94Q116 64 124 72',K,3);
      eye(93,104);eye(107,104);
      ink('M100 108L94 124L101 122L99 144L106 118L100 120Z',mini?R:W);
    }
    joint('body',100,120,h*10,()=>{
      switch(id) {
        case 'flame_fox': case 'boar_demon': beast(id==='flame_fox'); break;
        case 'ink_toad': case 'treasure': toad(id==='treasure'); break;
        case 'bamboo_puppet': bamboo();break;
        case 'serpent_demon': serpent();break;
        case 'spider_demon': spider();break;
        case 'shield': case 'golem': stone(id==='shield');break;
        case 'lotus_demon':lotus();break;
        case 'mini':case 'split':moth(id==='mini');break;
        case 'boss':case 'sword_ghost':case 'frost_wraith':spirit(id==='boss',id==='frost_wraith');break;
        default:
          if(!root.InkExpansion?.names[id])throw new Error('Unknown ink species '+id);
          if(!root.InkExpansion.contoured?.has(id)&&(root.InkWilds?.small[id]||root.InkWilds?.bosses[id])){
            if(elite&&root.InkWilds.bosses[id])oval(100,94,81,81,null,G,3);
            root.InkWilds.vector(id,{joint,path,w,s,c,a,h});
            break;
          }
          root.InkExpansion.vector(id,{joint,path,ink,line,oval,eye,pair,w,s,c,a,h});
      }
      if(elite && id!=='boss' && !root.InkExpansion?.bosses[id]) {
        joint('elite-seal',136,87,w*9,()=>{
          path('M134 80L150 76L159 112L149 106L143 117Z',R,G,2);
          line('M141 85L148 89L143 95L151 98',W,2);
        },1,1,id==='mini'?-51:0,0);
      }
    },id==='mini'?1.28:1,id==='mini'?1.28:1,id==='mini'?42:h*4,0);
    return layers;
  }
  const modes={idle:6,walk:8,windup:4,attack:4,hurt:3};
  function poseFor(mode,index) {
    const n=modes[mode], t=index/(n-1), v=Math.sin(index*Math.PI*2/n);
    return {wave:mode==='idle'?v:mode==='walk'?v*.8:0,step:mode==='walk'?v:0,
      charge:mode==='windup'?.25+.75*t:0,strike:mode==='attack'?1-t*t:0,hurt:mode==='hurt'?1-t:0};
  }
  function rig(id,mode,index,elite) {
    return figure(id,poseFor(mode,index),elite);
  }
  // Fixed dry-brush marks. The grain stays attached to each moving limb.
  function brushTile(seed) {
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>16)/65536;
    let d='';
    for(let i=0;i<105;i++) {
      const x=Math.floor(rand()*64),y=Math.floor(rand()*64),l=1+Math.floor(rand()**4*19);
      d+='M'+x+' '+y+'l'+l+' '+(-l*.5)+' -'+(l*.66)+' '+(l*.33+.3+rand())+'Z';
    }
    return d;
  }
  const grain=[brushTile(23),brushTile(71)];
  const washStops=[[0,'#ffefba69'],[.37,'#f9e4b114'],[.59,'#182f3410'],[1,'#0d16248f']];
  let grainTile;
  function brush(ctx) {
    if(!grainTile) {
      grainTile=document.createElement('canvas');grainTile.width=grainTile.height=64;
      const g=grainTile.getContext('2d');
      g.fillStyle='#fff5d942';g.fill(new Path2D(grain[0]));
      g.fillStyle='#12152245';g.fill(new Path2D(grain[1]));
    }
    const wash=ctx.createLinearGradient(140,20,68,180);
    for(const [t,color] of washStops)wash.addColorStop(t,color);
    return [wash,ctx.createPattern(grainTile,'repeat')];
  }
  function svg(id,mode='idle',index=0,elite=false) {
    const prefix='ink-'+id+'-'+mode+index+(elite?'e':'');
    const defs=`<defs><pattern id="${prefix}g" patternUnits="userSpaceOnUse" width="64" height="64"><path fill="#fff5d942" d="${grain[0]}"/><path fill="#12152245" d="${grain[1]}"/></pattern><linearGradient id="${prefix}w" gradientUnits="userSpaceOnUse" x1="140" y1="20" x2="68" y2="180">${washStops.map(([t,color])=>`<stop offset="${t}" stop-color="${color}"/>`).join('')}</linearGradient></defs>`;
    function emit(p) {
      if(!p.children) {
        const base=`<path d="${p.d}" fill="${p.fill||'none'}" stroke="${p.stroke||'none'}" stroke-width="${p.width}"/>`;
        return p.fill&&p.stroke ? base+`<path d="${p.d}" fill="url(#${prefix}w)"/><path d="${p.d}" fill="url(#${prefix}g)"/>` : base;
      }
      const {x,y,angle,sx,sy,dx,dy}=p;
      return `<g data-joint="${p.name}" transform="translate(${x+dx} ${y+dy}) rotate(${angle}) scale(${sx} ${sy}) translate(${-x} ${-y})">${p.children.map(emit).join('')}</g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 220 220" stroke-linejoin="round" stroke-linecap="round">${defs}<g transform="${mirror}">${rig(id,mode,index,elite).map(emit).join('')}</g></svg>`;
  }
  // A frame is shared only by identical poses. Different monsters choose independently.
  const frames=new Map();
  function frame(id,mode='idle',index=0,elite=false) {
    const key=id+'|'+mode+'|'+index+'|'+Number(elite);
    if(frames.has(key)) return frames.get(key);
    const canvas=document.createElement('canvas');
    const size=canvas.width=canvas.height=id==='boss'||root.InkExpansion?.bosses[id]?320:mode==='idle'&&index===0?256:128;
    const ctx=canvas.getContext('2d');
    const washes=brush(ctx);
    ctx.scale(size/220,size/220);ctx.translate(210,10);ctx.scale(-1,1);
    ctx.lineJoin=ctx.lineCap='round';
    function draw(p) {
      if(p.children) {
        ctx.save();ctx.translate(p.x+p.dx,p.y+p.dy);ctx.rotate(p.angle*Math.PI/180);
        ctx.scale(p.sx,p.sy);ctx.translate(-p.x,-p.y);p.children.forEach(draw);ctx.restore();
      } else {
        const shape=new Path2D(p.d);
        if(p.fill){ctx.fillStyle=p.fill;ctx.fill(shape);}
        if(p.stroke){ctx.strokeStyle=p.stroke;ctx.lineWidth=p.width;ctx.stroke(shape);}
        if(p.fill&&p.stroke)for(const wash of washes){ctx.fillStyle=wash;ctx.fill(shape);}
      }
    }
    rig(id,mode,index,elite).forEach(draw);
    const f={canvas,texture:null};
    frames.set(key,f);
    return f;
  }
  function texture(f) {
    if(!f.texture) {
      const tex=new root.THREE.CanvasTexture(f.canvas);
      tex.minFilter=tex.magFilter=root.THREE.LinearFilter;
      tex.generateMipmaps=false;
      f.texture=tex;
    }
    return f.texture;
  }
  function sample(m,id,time,frozen,mobile=false) {
    if(frozen && m._inkPose) return m._inkPose;
    let mode='idle', progress=0;
    const hit=mobile?m.recoilFrames/14:m.recoilTimer/.24;
    if(hit>0) {mode='hurt'; progress=1-hit;}
    else if(m.atkLunge>0) {mode='attack';progress=1-m.atkLunge/(mobile?.22:m.isBoss?.32:.24);}
    else if(m.atkWindup>0) {mode='windup';progress=1-m.atkWindup/(mobile?.36:m.isBoss?.56:.38);}
    else {
      if(Math.hypot(m.x-m._inkX,m.z-m._inkZ)>.0001) mode='walk';
      progress=(time*(mode==='walk'?1.65:.82)+(m.phase||0)/6.283)%1;
    }
    m._inkX=m.x; m._inkZ=m.z;
    const index=Math.min(modes[mode]-1,Math.max(0,Math.floor(progress*modes[mode])));
    const awake=root.InkWilds?.bosses[id]&&m.maxHp>0&&m.hp<=m.maxHp*.5;
    return m._inkPose=frame(m.isBoss&&!root.InkExpansion?.bosses[id]?'boss':id,mode,index,Boolean(awake||(m.elite&&!m.isBoss)));
  }
  root.InkBestiary={names,modes,svg,frame,texture,sample};
})(window);

