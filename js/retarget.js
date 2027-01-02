// Copy of src/lib/retarget.ts from the site, types removed.
// Puts one humanoid skeleton's animation on another, matching bones by their usual names.
import * as THREE from 'three';

const NAMES                     = [
  ['hips', /^(hips?|pelvis)$/], ['neck', /^neck0?1?$/], ['head', /^head$/], ['shoulder', /^(shoulder|clavicle|collar)$/],
  ['upperarm', /^(upperarm|uparm|arm)$/], ['forearm', /^(forearm|lowerarm)$/], ['hand', /^(hand|wrist)$/],
  ['thigh', /^(upleg|thigh|upperleg)$/], ['shin', /^(leg|shin|calf|lowerleg)$/], ['foot', /^(foot|ankle)$/], ['toe', /^(toe|toebase|ball)$/],
];
/** Where an arm or leg bone points tells an A pose from a T pose. */
const NEXT                         = { upperarm: 'forearm', forearm: 'hand', thigh: 'shin', shin: 'foot' };

export const boneKey = (name        )                => {
  let raw = name.replace(/^.*mixamorig\d*[:_]?/i, '').replace(/^def[-_]/i, '');
  let side = '';
  const found = /^(left|right)/i.exec(raw) ?? /[._ -]([lr])$/i.exec(raw) ?? /^([lr])[._ -]/i.exec(raw) ?? /(?<=[a-z0-9_])([LR])$/.exec(raw);
  if (found) {
    side = `.${found[1][0].toLowerCase()}`;
    raw = raw.slice(0, found.index) + raw.slice(found.index + found[0].length);
  }
  const core = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/^(spine\d*|chest|upperchest|abdomen|torso)$/.test(core)) return 'spine';
  const finger = /(thumb|index|middle|ring|pinky|little)0?([123])$/.exec(core);
  if (finger && side) return `${finger[1].replace('little', 'pinky')}${finger[2]}${side}`;
  const match = NAMES.find(([, pattern]) => pattern.test(core));
  return match ? match[0] + side : null;
};

const rigOf = (root                ) => {
  const bones = new Map                        ();
  const spine                   = [];
  root.traverse((node) => {
    if ((node              ).isMesh) return;
    const key = boneKey((node.userData.name          ) || node.name);
    if (key === 'spine') spine.push(node);
    else if (key && !bones.has(key)) bones.set(key, node);
  });
  return { bones, spine };
};

const worldPos = (node                ) => node.getWorldPosition(new THREE.Vector3());
const worldQuat = (node                ) => node.getWorldQuaternion(new THREE.Quaternion());

/** Both skeletons must be in their rest pose. Null when either is not a humanoid it can read. */
export function retarget(source                , clip                     , target                )                             {
  source.updateMatrixWorld(true);
  target.updateMatrixWorld(true);
  const from = rigOf(source);
  const to = rigOf(target);
  const needed = ['hips', 'thigh.l', 'thigh.r', 'upperarm.l', 'upperarm.r'];
  if (needed.some((key) => !from.bones.get(key) || !to.bones.get(key))) return null;

  // Turn about the vertical so that both bodies face the same way.
  const left = (rig             ) => worldPos(rig.bones.get('thigh.l') ).sub(worldPos(rig.bones.get('thigh.r') ));
  const a = left(from);
  const b = left(to);
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z));
  const unyaw = yaw.clone().invert();

  const align = new Map                          ();
  for (const [key, node] of to.bones) {
    const [part, side] = key.split('.');
    if (!NEXT[part]) continue;
    const next = `${NEXT[part]}.${side}`;
    const [s, sNext, tNext] = [from.bones.get(key), from.bones.get(next), to.bones.get(next)];
    if (!s || !sNext || !tNext) continue;
    const wanted = worldPos(sNext).sub(worldPos(s)).applyQuaternion(yaw).normalize();
    align.set(key, new THREE.Quaternion().setFromUnitVectors(worldPos(tNext).sub(worldPos(node)).normalize(), wanted));
  }

  const pairs = new Map                                                                                                              ();
  const pair = (s                , t                , key        ) => {
    const [part, side] = key.split('.');
    const turn = align.get(key) ?? (/^(hand|thumb|index|middle|ring|pinky)/.test(part) ? align.get(`forearm.${side}`) : undefined);
    const rest = worldQuat(t);
    if (turn) rest.premultiply(turn);
    pairs.set(t, { from: s, inverse: worldQuat(s).invert(), rest, track: [] });
  };
  for (const [key, node] of to.bones) {
    const s = from.bones.get(key);
    if (s) pair(s, node, key);
  }
  // Rigs differ in how many spine bones they have: spread one over the other.
  to.spine.forEach((node, i) => {
    const s = from.spine[Math.round((i * (from.spine.length - 1)) / Math.max(1, to.spine.length - 1))];
    if (s) pair(s, node, 'spine');
  });

  const sourceHips = from.bones.get('hips') ;
  const hips = to.bones.get('hips') ;
  const sourceRest = worldPos(sourceHips);
  const rest = worldPos(hips);
  const height = (rig             , at               ) => at.y - worldPos(rig.bones.get('foot.l') ?? rig.bones.get('thigh.l') ).y;
  const ratio = height(to, rest) / (height(from, sourceRest) || 1) || 1;

  const nodes                   = [];
  target.traverse((node) => nodes.push(node));
  const locals = new Map(nodes.map((node) => [node, node.quaternion.clone()]));
  const above = target.parent ? worldQuat(target.parent) : new THREE.Quaternion();

  // Some rigs hang the feet off the root, not off the leg: those are carried along.
  const loose = ['l', 'r'].flatMap((side) => {
    const [foot, shin] = [to.bones.get(`foot.${side}`), to.bones.get(`shin.${side}`)];
    if (!foot || !shin) return [];
    for (let up = foot.parent; up; up = up.parent) if (up === shin) return [];
    return [{ foot, shin, offset: shin.worldToLocal(worldPos(foot)), track: []             }];
  });
  const restHips = hips.position.clone();

  const mixer = new THREE.AnimationMixer(source);
  mixer.clipAction(clip).play();
  const count = Math.max(2, Math.round(clip.duration * 30) + 1);
  const times           = [];
  const places           = [];
  for (let i = 0; i < count; i++) {
    const time = (clip.duration * i) / (count - 1);
    times.push(time);
    // Just short of the end, or the mixer starts the clip again.
    mixer.setTime(Math.min(time, clip.duration - 1e-4));
    source.updateMatrixWorld(true);
    const world = new Map                                  ();
    for (const node of nodes) {
      const parent = world.get(node.parent ) ?? above;
      const bone = pairs.get(node);
      let now                  ;
      if (bone) {
        now = yaw.clone().multiply(worldQuat(bone.from)).multiply(bone.inverse).multiply(unyaw).multiply(bone.rest);
        parent.clone().invert().multiply(now).toArray(bone.track, bone.track.length);
      } else now = parent.clone().multiply(locals.get(node) );
      world.set(node, now);
    }
    const moved = worldPos(sourceHips).sub(sourceRest).applyQuaternion(yaw).multiplyScalar(ratio).add(rest);
    hips.parent .worldToLocal(moved).toArray(places, places.length);
    if (!loose.length) continue;
    for (const [node, bone] of pairs) node.quaternion.fromArray(bone.track, bone.track.length - 4);
    hips.position.fromArray(places, places.length - 3);
    target.updateMatrixWorld(true);
    for (const { foot, shin, offset, track } of loose) foot.parent .worldToLocal(shin.localToWorld(offset.clone())).toArray(track, track.length);
  }
  if (loose.length) {
    for (const [node] of pairs) node.quaternion.copy(locals.get(node) );
    hips.position.copy(restHips);
    target.updateMatrixWorld(true);
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(source);

  const tracks                        = [...pairs].map(([node, bone]) => new THREE.QuaternionKeyframeTrack(`${node.uuid}.quaternion`, times, bone.track));
  tracks.push(new THREE.VectorKeyframeTrack(`${hips.uuid}.position`, times, places));
  for (const { foot, track } of loose) tracks.push(new THREE.VectorKeyframeTrack(`${foot.uuid}.position`, times, track));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}
