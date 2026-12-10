// node tests/verify_hero_rig.js
const assert = require('node:assert/strict');
global.window = global;
global.THREE = require('../frontend/vendor/three.min.js');
require('../frontend/hero-wardrobe.js');
require('../frontend/webgl-ink-stage.js');

const stage = WebGLInkStage;
const joints = ['bodyPivot','torsoGroup','headGroup','leftArm','rightArm','leftLeg','rightLeg',
  'heldSwordAnchor','rideSwordAnchor','cloakGroup','ribbonL','ribbonR','piboTailL','piboTailR','coatSkirtGroup'];
let frames = 0;
for (const realm of [0, 2]) {
  const rigs = HeroWardrobe.skins.map(({id}) => {
    const rig = stage.build3DSwordsman({}, realm, {skinId:id,isYujian:realm>=2});
    assert.equal(rig.userData.skinId,id);
    assert.equal(rig.userData.heldSwordAnchor.parent, rig.userData.rightArm);
    const hat = rig.getObjectByName('swordsman-veiled-hat');
    assert.equal(hat.parent, rig.userData.headGroup);
    const veil = hat.getObjectByName('透明侧纱');
    assert(veil.material.transparent);
    assert(veil.material.uniforms.uOpacity.value < .5);
    const p = veil.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      assert(Math.abs(p.getX(i)) > .17 || p.getZ(i) < 0, 'The front of the hat stays open');
    }
    assert(rig.userData.costumeLayers.includes(veil.material.uniforms));
    const face = rig.getObjectByName('ink-portrait');
    assert.equal(face.parent,rig.userData.headGroup);
    assert.equal(face.geometry,HeroWardrobe.buildFace(id).geometry);
    assert.equal(face.material,HeroWardrobe.buildFace(id).material);
    assert.equal(face.geometry.attributes.uv.count,face.geometry.attributes.position.count);
    rig.traverse(m => {
      if (!m.geometry) return;
      for (const v of m.geometry.attributes.position.array) assert(Number.isFinite(v));
    });
    return rig;
  });
  for (const mode of ['idle','walk','slash1','slash2','slash3','cast','dash','yujian_ride']) {
    for (const p of [0,.23,.47,.71,1]) {
      const isYujian = mode==='yujian_ride' || realm>=2;
      const pose = {mode,time:p*2,speed:1,slashProgress:p,dashProgress:p,castProgress:p,isYujian};
      for (const rig of rigs) {
        stage.animate3DSwordsman(rig,pose);
        rig.updateMatrixWorld(true);
        const u=rig.userData;
        assert.equal(u.heldSwordAnchor.visible,!isYujian);
        assert.equal(u.rideSwordAnchor.visible,isYujian);
        for (const layer of u.costumeLayers) {
          assert.equal(layer.uFabricTime.value, pose.time);
          if (p > 0 && p < 1 && mode === 'slash2') assert(layer.uFabricFlow.value.y < 0);
          if (mode === 'yujian_ride') assert(layer.uFabricFlow.value.x > 1);
        }
        for (const key of joints) {
          const matrix = u[key].matrixWorld.elements;
          assert(matrix.every(Number.isFinite));
          assert.deepEqual(matrix,rigs[0].userData[key].matrixWorld.elements,[realm,mode,p,u.skinId,key].join('/'));
        }
        frames++;
      }
    }
  }
}
assert.equal(HeroWardrobe.resolve('missing').id,'bamboo');
console.log('PASS',frames,'poses,',joints.length,'matching joints and attachments');
