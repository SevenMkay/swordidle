// node tests/verify_ink_wilds.js
const assert = require('node:assert/strict');
global.window = global;
global.THREE = require('../frontend/vendor/three.min.js');
require('../frontend/ink-expansion.js');
const oldIds = new Set(Object.keys(InkExpansion.names));
require('../frontend/ink-wilds.js');
require('../frontend/ink-bestiary.js');
require('../frontend/ink-mob-3d.js');
const {small,bosses,habitats,patrols,field,gait} = InkWilds;
assert.equal(Object.keys(small).length,20);
assert.equal(Object.keys(bosses).length,13);
assert.equal(Object.keys(InkBestiary.names).length,81);
for (const [id,zone,part] of [['sun_coil','crimson','orbit'],['shade_parasol','tomb','canopy'],['moon_ribs','stream','throat']]) {
  assert.equal(InkExpansion.phantoms[id],InkBestiary.names[id]);
  assert.equal(gait[id],'glide');
  const pool=InkExpansion.pools[zone];
  assert.equal(InkExpansion.pick(zone,(pool.indexOf(id)+.5)/pool.length),id);
  const model=InkMob3D.create(id),joint=model.group.getObjectByName(part);
  const scaleAt=pose=>{
    InkMob3D.animate(model,{x:0,z:0,...pose},.45,false);
    return joint.scale.x;
  };
  assert.notEqual(scaleAt({atkWindup:.05}),scaleAt({atkLunge:.24}),id+' static attack');
  model.material.dispose();
}
for (const [zone,ids] of Object.entries(habitats)) {
  for (const id in ids) assert(InkExpansion.pools[zone].includes(id));
}
for (const [zone,pair] of Object.entries(patrols)) {
  assert.notEqual(field(zone),field(zone,1));
  for(let i=0;i<6;i++)assert.equal(field(zone,i),pair[i%pair.length][0]);
}
function span(group) {
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  group.traverseVisible(mesh => {
    if (!mesh.geometry) return;
    mesh.geometry.computeBoundingBox();
    bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
  });
  return Math.max(...bounds.getSize(new THREE.Vector3()).toArray());
}
const reference = span(InkMob3D.create('boss').group);
const poses = new Set();
for (const id of [...Object.keys(small), ...Object.keys(bosses)]) {
  assert(!oldIds.has(id) && gait[id]);
  const model=InkMob3D.create(id), boss=!!bosses[id];
  const m={x:0,z:0,hp:100,maxHp:100,isBoss:boss,atkWindup:0,atkLunge:0,phase:0};
  const stamp=()=>JSON.stringify(model.group.children.map(p=>p.quaternion.toArray()));
  if (boss) {
    assert(model.ratio>=2 && model.ratio<=3);
    assert(Math.abs(span(model.group)/reference-model.ratio)<.0001,id);
  }
  for (const part of model.group.children) {
    for (const attr of Object.values(part.geometry.attributes)) assert(attr.array.every(Number.isFinite),id);
  }
  InkMob3D.animate(model,m,.35,false);
  const initial=stamp();
  m.atkWindup=.18;
  InkMob3D.animate(model,m,.72,true);
  assert.equal(stamp(),initial);
  InkMob3D.animate(model,m,.72,false);
  assert.notEqual(stamp(),initial,id);
  const ready=stamp();
  m.atkWindup=0;
  m.atkLunge=boss?.32:.24;
  m.hp=50;
  InkMob3D.animate(model,m,.72,false);
  assert.notEqual(stamp(),ready,id);
  if (boss) assert(model.group.getObjectByName('awakening').visible);
  const svg=InkBestiary.svg(id).replaceAll('ink-'+id,'ink');
  assert(!poses.has(svg),id);
  poses.add(svg);
  model.material.dispose();
}
console.log('PASS 33 articulated species, 7 habitats, 5 rotating patrols, size and awakening');

// The renderer batches by bone. Check the entire catalogue, including the two older volumes.
for(const id of Object.keys(InkBestiary.names)){
  const model=InkMob3D.create(id);
  const m={x:0,z:0,hp:100,maxHp:100,isBoss:id==='boss'||!!InkExpansion.bosses[id]};
  for(const mesh of model.group.children){
    const {attributes,index}=mesh.geometry;
    const count=attributes.position.count;
    assert(count>0 && index.count%3===0 && index.count>0,id);
    assert(index.array.every(i=>i<count),id+' invalid index');
    for(const key of ['normal','position','brush','pigment']){
      assert.equal(attributes[key].count,count,id+' '+key);
      assert(attributes[key].array.every(Number.isFinite),id+' '+key);
    }
    // The pupil highlight is specific to the eye. A stray one on a wing or leg
    // indicates that a facial detail was appended after the active bone changed.
    if(/^(wing|leg)/.test(mesh.name)){
      const p=attributes.pigment;
      for(let i=0;i<p.count;i++){
        if(p.getX(i)===1 && Math.round(p.getY(i)*255)===251 && Math.round(p.getZ(i)*255)===234)
          assert.fail(id+' eye attached to '+mesh.name);
      }
    }
  }
  for(const [time,x,atkWindup,atkLunge,recoilTimer] of [[0,0,0,0,0],[.2,1,0,0,0],[.45,1,.15,0,0],[.73,1,0,.21,0],[.95,1,0,0,.2]]){
    InkMob3D.animate(model,{...m,x,atkWindup,atkLunge,recoilTimer},time,false);
    model.group.updateMatrixWorld(true);
    for(const mesh of model.group.children)assert(mesh.matrixWorld.elements.every(Number.isFinite),id);
    if(id==='tide_whale'&&time>.1)assert(model.material.uniforms.uSwim.value.length()>0);
  }
  model.material.dispose();
}
console.log('PASS 81 indexed models, pigments, eye anchors and 5 combat poses');

// A detail drawn before the next bone() inside both() can end up on the opposite leg.
for (const id of InkExpansion.contoured) {
  const model=InkMob3D.create(id);
  const part=name=>model.group.getObjectByName(name);
  for (const name of ['core','head','tail']) assert(part(name),id+' '+name);
  const pairs=id==='moon_owl'?['leg@:1','wing@']:['leg@:1','leg@:-1'];
  for (const pattern of pairs) {
    const count=side=>part(pattern.replace('@',side)).geometry.attributes.position.count;
    assert.equal(count(-1),count(1),id+' '+pattern+' asymmetric geometry');
  }
  model.material.dispose();
}
const jade=InkMob3D.create('west_tiger',false,'jade');
const ember=InkMob3D.create('west_tiger',false,'ember');
assert.equal(jade.jaw.parent,jade.group.getObjectByName('head'));
InkMob3D.animate(jade,{x:0,z:0,isBoss:true,atkWindup:.03},.42,false);
const closed=jade.jaw.rotation.x;
InkMob3D.animate(jade,{x:0,z:0,isBoss:true,atkLunge:.32},.42,false);
assert(jade.jaw.rotation.x>closed+.4);
jade.group.updateMatrixWorld(true);
assert(jade.jaw.matrixWorld.elements.every(Number.isFinite));
for (const mesh of jade.group.children) {
  assert.equal(mesh.geometry,ember.group.getObjectByName(mesh.name).geometry);
}
const middle=model=>model.material.uniforms.uDyeMiddle.value.toArray();
const originalEmber=middle(ember);
assert.notDeepEqual(middle(jade),originalEmber);
InkMob3D.setPalette(jade,'dusk');
assert.deepEqual(middle(ember),originalEmber);
assert.equal(ember.palette,'ember');
InkMob3D.setPalette(jade,'missing');
assert.equal(jade.palette,'original');
assert.equal(jade.material.uniforms.uDye.value,0);
assert(ember.material.uniforms.uDye.value>0);
jade.material.dispose();
ember.material.dispose();
console.log('PASS paired limb geometry and independent palette instances on shared meshes');
