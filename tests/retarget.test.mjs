import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { boneKey, retarget } from '../src/lib/retarget.ts';

test('bone names from common rigs match', () => {
  for (const name of ['LeftArm', 'mixamorigLeftArm', 'DEF-upper_arm.L', 'upperarm_l', 'DEF-upper_armL']) assert.equal(boneKey(name), 'upperarm.l', name);
  assert.equal(boneKey('DEF-f_index.01.R'), 'index1.r');
  assert.equal(boneKey('spine_02'), 'spine');
});

const body = (names, scale, armDown) => {
  const root = new THREE.Group();
  const add = (parent, name, x, y) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, 0).multiplyScalar(scale);
    parent.add(bone);
    return bone;
  };
  const hips = add(root, names.hips, 0, 1);
  for (const [side, sign] of [['l', 1], ['r', -1]]) {
    const arm = add(hips, names.arm[side], 0.2 * sign, 0.5);
    add(arm, names.fore[side], armDown ? 0.2 * sign : 0.3 * sign, armDown ? -0.2 : 0);
    const thigh = add(hips, names.thigh[side], 0.1 * sign, 0);
    add(add(thigh, names.shin[side], 0, -0.5), names.foot[side], 0, -0.5);
  }
  return root;
};
const sides = (name) => ({ l: `Left${name}`, r: `Right${name}` });

test('a raised arm ends up raised on a body with another rest pose and size', () => {
  const source = body({ hips: 'Hips', arm: sides('Arm'), fore: sides('ForeArm'), thigh: sides('UpLeg'), shin: sides('Leg'), foot: sides('Foot') }, 1, false);
  const names = { hips: 'pelvis', arm: { l: 'upperarm_l', r: 'upperarm_r' }, fore: { l: 'lowerarm_l', r: 'lowerarm_r' }, thigh: { l: 'thigh_l', r: 'thigh_r' }, shin: { l: 'calf_l', r: 'calf_r' }, foot: { l: 'foot_l', r: 'foot_r' } };
  const target = body(names, 2, true);
  const up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2).toArray();
  const arm = source.getObjectByName('LeftArm');
  const clip = new THREE.AnimationClip('up', 1, [new THREE.QuaternionKeyframeTrack(`${arm.uuid}.quaternion`, [0, 1], [...up, ...up])]);
  const made = retarget(source, clip, target);
  const mixer = new THREE.AnimationMixer(target);
  mixer.clipAction(made).play();
  mixer.setTime(0.5);
  target.updateMatrixWorld(true);
  const at = (name) => target.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const direction = at('lowerarm_l').sub(at('upperarm_l')).normalize();
  assert.ok(direction.y > 0.99, direction.toArray().join());
  assert.ok(Math.abs(at('pelvis').y - 2) < 1e-6);
});
