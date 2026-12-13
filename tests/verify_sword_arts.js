// node tests/verify_sword_arts.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
global.THREE = require('../frontend/vendor/three.min.js');
require('../frontend/ink-expansion.js');
require('../frontend/ink-wilds.js');
require('../frontend/ink-king-arts.js');
require('../frontend/ink-flying-swords.js');
require('../frontend/ink-sword-arts.js');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const viewer = read('docs/山海墨境-剑诀演武.html');
const names = JSON.parse(viewer.match(/^const names=(.+);$/m)[1]);
const catalog = read('server/xx_catalog.py').split('\n')
  .filter(line => line.trim().startsWith('_sp("') && !line.includes('passive=True'))
  .map(line => [...line.matchAll(/"([^"]+)"/g)].map(m => m[1]));
assert.deepEqual(names, Object.fromEntries(catalog.map(([id,,name]) => [id, name])));
assert.deepEqual(Object.keys(InkSwordArts.skills).sort(), Object.keys(names).sort());

const scene = new THREE.Scene(), gl = InkSwordArts.create(scene), canvas = InkSwordArts.create(null);
const ribbon = scene.children[0], data = ribbon.geometry.attributes.position.data;
const from = {x: -4, y: .3, z: 1}, to = {x: 2, y: .6, z: -1};
let lines = 0, maxVerts = 0;
const finite = (x, y) => assert(Number.isFinite(x) && Number.isFinite(y));
const ctx = {save(){}, restore(){}, beginPath(){}, stroke(){lines++;}, moveTo:finite, lineTo:finite};
const draws = Object.keys(names).map(id => [id, {}]);
for (const school of Object.keys(InkSwordArts.schools)) {
  draws.push(['ultimate',{school}], ['skill',{school}]);
}
for (const combo of [0,1,2]) draws.push(['attack',{combo}]);
for (const [id, opts] of draws) {
  for (const stage of [gl,canvas]) assert(stage.emit(id,from,to,opts),id);
  lines = 0;
  for (const dt of [.034,.135,.173]) {
    gl.update(dt);
    canvas.update(dt);
    canvas.render2D(ctx,(x,y,z)=>({x:x*20,y:(z-y)*20}));
    const n = ribbon.geometry.drawRange.count;
    assert(ribbon.visible && n > 0 && n < data.count, id);
    assert(data.array.subarray(0, n*data.stride).every(Number.isFinite),id);
    maxVerts = Math.max(n,maxVerts);
  }
  assert(lines>0,id);
  gl.update(2);
  canvas.update(2);
  assert.equal(ribbon.visible,false);
}
assert.equal(scene.children.length,1);
console.log('[PASS]',draws.length,'casts, WebGL and Canvas, peak sampled vertices',maxVerts);

const counts = {
  metal_l1_c:9, metal_l3_c:18, wood_l1_c:6, wood_l3_c:12, water_l1_c:12,
  water_l3_c:16, fire_l1_c:8, fire_l3_c:14, earth_l1_c:8, earth_l3_c:15
};
const blades = ribbon.getObjectByName('飞剑·列阵');
assert(blades?.isInstancedMesh);
assert.equal(new Set(Object.values(InkSwordArts.formations).map(f=>f.shape)).size,10);
for(const [id,count] of Object.entries(counts)){
  const {life}=InkSwordArts.formations[id];
  gl.emit(id,from,to);
  gl.update(life*.37);
  assert.equal(blades.count,count,id);
  const matrices=blades.instanceMatrix.array;
  const positions=()=>Array.from({length:blades.count},(_,i)=>matrices.slice(16*i+12,16*i+15).join());
  const formed=positions();
  assert.equal(new Set(formed).size,count,id+' overlapping tips');
  gl.update(life*.16);
  assert.notDeepEqual(positions(),formed,id+' stationary');
  for(let i=0;i<24;i++){
    assert(matrices.subarray(0,16*blades.count).every(Number.isFinite),id);
    gl.update(life*.02);
  }
  assert(!blades.visible && !ribbon.visible,id+' lingering effect');
}
// Five overlapping heavenly gates share a single mesh. A sixth replaces
// the oldest without growing the pool, including when the target is at zero range.
for(let i=0;i<6;i++)gl.emit('metal_l3_c',from,from);
gl.update(.38);
assert.equal(blades.count,90);
assert(blades.instanceMatrix.array.every(Number.isFinite));
gl.clear();
assert.equal(blades.count,0);
assert(!blades.visible && !ribbon.visible);
console.log('[PASS] Ten formations, distinct moving tips, 90 simultaneous swords and cleanup');

const {kits,plan,hits}=InkKingArts;
assert.deepEqual(Object.keys(kits).sort(),Object.keys(InkExpansion.bosses).sort());
for(const id of Object.keys(kits)){
  const names=new Set();
  for(let index=0;index<3;index++){
    const cast=plan(id,index,from,to);
    names.add(cast.name);
    assert.equal(plan(id,index+3,from,to).name,cast.name);
    assert(plan(id,index,from,to,true).time<cast.time);
    assert(!hits(cast,50,50));
    const enemy={hp:1,kingCast:cast,windupMax:cast.time,windupTimer:cast.time*.28};
    for(const stage of [gl,canvas]){
      stage.update(.01,[enemy]);
      if(stage===gl)assert(ribbon.visible && !blades.visible);
      else stage.render2D(ctx,(x,y,z)=>({x:x*20,y:(z-y)*20}));
      assert.equal(stage.kick.y,0);
      stage.burst(cast);
      stage.update(.015);
      assert(stage.kick.y>0 && stage.kick.y<=1);
      stage.update(.14);
      if(stage===gl){
        const n=ribbon.geometry.drawRange.count;
        assert(n>0&&n<data.count);
        assert(data.array.subarray(0,n*data.stride).every(Number.isFinite));
      }else stage.render2D(ctx,(x,y,z)=>({x:x*20,y:(z-y)*20}));
      stage.update(1);
      assert.equal(stage.kick.y,0);
    }
  }
  assert.equal(names.size,3,id);
}
const boss={x:0,y:0,z:0},hero={x:3.6,y:0,z:0};
const cone=plan('abyss_ray',0,boss,hero),ring=plan('abyss_ray',1,boss,hero);
const wells=plan('abyss_ray',2,boss,hero),lane=plan('funeral_bell',1,boss,hero);
const cross=plan('funeral_bell',2,boss,hero),bloom=plan('ember_queen',0,boss,hero);
hero.z=10;
assert(hits(cone,3,0)&&!hits(cone,-3,0)&&!hits(cone,0,3));
assert(hits(ring,-3,0)&&!hits(ring,1,0)&&!hits(ring,7,0));
assert(hits(wells,3.6,3)&&!hits(wells,3.6,hero.z));
assert(hits(lane,7,0)&&!hits(lane,7,2)&&!hits(lane,-1,0));
assert(hits(cross,0,5)&&hits(cross,-5,0)&&!hits(cross,3,3));
assert(hits(bloom,3.6,0)&&!hits(bloom,0,0));
console.log('[PASS] Boss rotations, telegraphs, six hit shapes, recoil and recovery');
