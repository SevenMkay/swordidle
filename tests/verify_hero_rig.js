// node tests/verify_hero_rig.js
const assert = require('node:assert/strict');
global.window = global;
global.THREE = require('../frontend/vendor/three.min.js');
require('../frontend/assets/hero-heads/mh08-data.js');
require('../frontend/assets/hero-heads/qing-head-data.js');
require('../frontend/assets/hero-heads/lotus-head-data.js');
require('../frontend/hero-heads.js');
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
    const {anatomy, handSword, leftLeg, rightLeg} = rig.userData;
    assert.equal(anatomy.rightGrip.parent, handSword.parent);
    assert.equal(rig.userData.fingerSpark.parent, anatomy.leftSeal);
    for (const seal of [anatomy.leftSeal, anatomy.rightSeal]) {
      const [index,middle,ring,little] = seal.userData.digits;
      for (const {joints} of [index,middle]) {
        for (let i=1; i<joints.length; i++) {
          const [x,y,z] = joints[i].map((value,a) => value-joints[i-1][a]);
          assert(y < 0 && Math.abs(z/y) < .24 && Math.abs(x/y) < .10,
            'Extended fingers have shallow, forward flexion through each joint');
        }
      }
      for (const {joints} of [ring,little]) {
        assert(joints[3][1] > joints[1][1] && joints[3][2] > .027,
          'The folded fingers turn back toward the palm');
      }
      const spacing = Math.abs(index.joints[3][0]-middle.joints[3][0]);
      assert(spacing > .015 && spacing < .024);
    }
    assert.equal(handSword.userData.gripParts.length,3);
    for (const {joints} of anatomy.rightGrip.userData.digits.slice(0,4)) {
      assert(joints[0][0] > 0 && joints[3][0] < 0 && joints.at(-1)[0] < -.027,
        'Each gripping finger wraps past the side of the hilt');
    }
    assert.equal(anatomy.boots[0].parent, leftLeg);
    assert.equal(anatomy.boots[1].parent, rightLeg);
    assert(Math.abs(handSword.position.y + handSword.userData.gripY * handSword.scale.y) < 1e-7);
    const face = rig.getObjectByName('ink-portrait');
    for (const visible of [true,false,true]) {
      hat.visible = visible;
      face.onBeforeRender();
      assert.equal(face.material.uniforms.brimShade.value,Number(visible));
    }
    const brim = hat.getObjectByName('斗笠曲面').geometry.attributes.position;
    let front=0, rear=0;
    for (let i=1; i<brim.count; i++) {
      if (brim.getZ(i)>brim.getZ(front)) front=i;
      if (brim.getZ(i)<brim.getZ(rear)) rear=i;
    }
    assert(brim.getY(front)+hat.position.y < .21 && brim.getY(rear)>brim.getY(front)+.12);
    assert.equal(rig.getObjectByName('云肩披领').parent,rig.userData.torsoGroup);
    assert.equal(rig.getObjectByName('褶裥里裙').parent,rig.userData.coatSkirtGroup);
    assert.equal(face.parent,rig.userData.headGroup);
    assert.equal(face.geometry,HeroWardrobe.buildFace(id).geometry);
    assert.equal(face.material,HeroWardrobe.buildFace(id).material);
    assert.equal(face.geometry.attributes.uv.count,face.geometry.attributes.position.count);
    const woman = id === 'lotus';
    assert.equal(face.userData.asset,woman ? 'Mint East Asian Woman Head' : 'Mint East Asian Man Head');
    assert.equal(face.geometry,HeroWardrobe.buildFace(woman ? 'lotus' : 'bamboo').geometry);
    assert(face.geometry.attributes.position.count > 3000);
    const scalp = rig.getObjectByName('swordsman-scalp');
    assert.equal(scalp.parent,rig.userData.headGroup);
    const [x,y,z] = HeroHeads.scalp(id,0,0,.008);
    assert(Number.isFinite(x) && y > .34 && y < .40 && Number.isFinite(z));
    assert(scalp.geometry.attributes.position.count > 2000);
    assert(rig.userData.headGroup.getObjectByName('swordsman-temple-lock'));
    const hairWind = woman ? rig.getObjectByName('松垂长发').material.uniforms : scalp.material.uniforms;
    assert(rig.userData.costumeLayers.includes(hairWind));
    assert.equal(rig.getObjectByName('交领衣身').parent,rig.userData.torsoGroup);
    if (!woman) {
      assert(hairWind.uFabricPin.value > .5 && hairWind.uFabricPin.value < 1);
      assert.equal(rig.getObjectByName('马尾散发').parent,rig.userData.headGroup);
    } else {
      assert.equal(rig.getObjectByName('芙蕖披发').parent,rig.userData.headGroup);
    }
    if (id === 'bamboo') {
      assert.equal(rig.getObjectByName('青玉束扣').parent,rig.userData.headGroup);
      assert.equal(rig.getObjectByName('束发长束'),undefined);
      assert.equal(rig.userData.leftArm.getObjectByName('青袍卷袖').parent,rig.userData.leftArm);
      assert.equal(rig.userData.rightArm.getObjectByName('青袍卷袖').parent,rig.userData.rightArm);
      assert.equal(rig.getObjectByName('青袍侧衽').parent,rig.userData.coatSkirtGroup);
    }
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
        const lining=rig.getObjectByName('褶裥里裙');
        lining.onBeforeRender();
        const swing=lining.material.uniforms.uLegSwing.value;
        assert.equal(swing.x,u.torsoGroup.rotation.x-u.leftLeg.rotation.x);
        assert.equal(swing.y,u.torsoGroup.rotation.x-u.rightLeg.rotation.x);
        assert.equal(u.heldSwordAnchor.visible,!isYujian);
        assert.equal(u.rideSwordAnchor.visible,isYujian);
        assert.equal(u.anatomy.rightGrip.visible, !isYujian);
        assert.equal(u.anatomy.rightSeal.visible, isYujian);
        assert.equal(u.anatomy.leftSeal.visible, mode === 'cast' || mode === 'yujian_ride' || (isYujian && (mode === 'walk' || mode.startsWith('slash'))));
        const grip = u.handSword.localToWorld(new THREE.Vector3(0, u.handSword.userData.gripY, 0));
        const palm = u.anatomy.rightGrip.getWorldPosition(new THREE.Vector3());
        assert(grip.distanceTo(palm) < 1e-7);
        for (const boot of u.anatomy.boots) {
          if (mode === 'walk' && !isYujian) {
            assert(Math.abs(boot.rotation.x + boot.parent.rotation.x) <= Math.abs(boot.parent.rotation.x));
          }
        }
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
