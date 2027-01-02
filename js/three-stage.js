// All 3D pictures. One renderer draws each view and copies it into an ordinary canvas, so a screenshot always has it.
// Every draw sets the whole pose from the time it is given; nothing runs by itself.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { retarget } from './retarget.js';

const C = window.CONFIG;
const MODELS = ['dan-the-robot', 'dog', 'blue-butterfly', 'city-taxi', 'commuter-train-car', 'grocery-store', 'corner-bakery', 'cherry-blossom-tree', 'postbox', 'vending-machine', 'shopping-street-lamp', 'park-bench', 'ramen-chef', C.VEHICLE_SLOT];
const FILES = {
  ...Object.fromEntries(MODELS.map((id) => [id, `assets/site/models/${id}.glb`])),
  mannequin: 'assets/site/animations/mannequin/mannequin.glb',
  motion7: 'assets/site/animations/motion/m7.glb',
  mini: 'assets/site/animations/kenney-mini/character-female-a.glb',
  horse: 'assets/site/animations/horses/horse.glb',
  fox: 'assets/site/animations/dogs/fox.glb',
  woman: 'assets/site/animations/women/woman-casual.glb',
  koi: 'assets/site/animations/fish/koi.glb',
};
const ANIM = new Set(['mannequin', 'motion7', 'mini', 'horse', 'fox', 'woman', 'koi']);
const FOV = 26;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (p) => { const x = clamp(p); return x * x * (3 - 2 * x); };

let renderer, size = [1920, 1200], environment, blob;
const files = {};
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);

const meshes = (root) => { const out = []; root.traverse((n) => { if (n.isMesh) out.push(n); }); return out; };

/** A copy of a model in its own group, standing on y = 0 around the middle of its own floor space. */
const make = (id) => {
  const file = files[id];
  if (!file) throw new Error(`No model ${id}`);
  const root = cloneSkinned(file.scene);
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(root);
  group.add(inner);
  const ent = { id, root, group, inner, clips: [...file.clips], mixer: null, boxes: new Map() };
  for (const m of meshes(root)) m.frustumCulled = false;
  group.updateMatrixWorld(true);
  return ent;
};

const clipOf = (ent, name) => {
  const clip = ent.clips.find((c) => c.name === name) ?? ent.clips.find((c) => c.name.endsWith(`|${name}`) || c.name.endsWith(`_${name}`));
  if (!clip) throw new Error(`${ent.id} has no clip ${name}; it has ${ent.clips.map((c) => c.name).join(', ')}`);
  return clip;
};

/** layers: [{ clip, time, weight, once }] */
const pose = (ent, layers) => {
  ent.mixer ??= new THREE.AnimationMixer(ent.root);
  ent.mixer.stopAllAction();
  for (const { clip: name, time, weight = 1, once } of layers) {
    if (weight <= 0) continue;
    const clip = clipOf(ent, name);
    const action = ent.mixer.clipAction(clip);
    action.reset();
    action.setEffectiveTimeScale(1);
    action.setEffectiveWeight(weight);
    action.play();
    const d = clip.duration;
    action.time = once ? clamp(time, 0, d - 1e-4) : ((time % d) + d) % d;
  }
  ent.mixer.update(0);
  ent.group.updateMatrixWorld(true);
};

/** The room a model needs, over a whole clip when it has one. */
const boxOf = (ent, clip) => {
  const key = clip ?? '';
  let box = ent.boxes.get(key);
  if (box) return box;
  box = new THREE.Box3();
  const keep = [ent.group.position.clone(), ent.group.rotation.clone(), ent.group.scale.clone()];
  ent.group.position.set(0, 0, 0); ent.group.rotation.set(0, 0, 0); ent.group.scale.setScalar(1);
  const count = clip ? 6 : 1;
  // without a clip: the pose the file was saved in, whatever was shown before
  if (!clip) ent.mixer?.stopAllAction();
  for (let i = 0; i < count; i++) {
    if (clip) pose(ent, [{ clip, time: (clipOf(ent, clip).duration * i) / count }]);
    ent.group.updateMatrixWorld(true);
    for (const m of meshes(ent.root)) if (m.isSkinnedMesh) m.boundingBox = null;
    box.union(new THREE.Box3().setFromObject(ent.inner));
  }
  ent.group.position.copy(keep[0]); ent.group.rotation.copy(keep[1]); ent.group.scale.copy(keep[2]);
  ent.group.updateMatrixWorld(true);
  ent.boxes.set(key, box);
  return box;
};
/** Puts a model's floor at y = 0 and its middle over the origin. */
const settle = (ent, clip) => {
  const box = boxOf(ent, clip);
  const c = box.getCenter(new THREE.Vector3());
  ent.inner.position.set(-c.x, -box.min.y, -c.z);
  ent.boxes.clear();
  ent.size = box.getSize(new THREE.Vector3());
  ent.group.updateMatrixWorld(true);
  return ent;
};

const directionOf = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
const UP = new THREE.Vector3(0, 1, 0);
const distanceFor = (box, direction, aspect) => {
  const right = new THREE.Vector3().crossVectors(UP, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const centre = box.getCenter(new THREE.Vector3()), corner = new THREE.Vector3();
  const tangent = Math.tan((FOV * Math.PI) / 360);
  let d = 0;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(centre);
    d = Math.max(d, corner.dot(direction) + Math.max(Math.abs(corner.dot(right)) / (tangent * aspect), Math.abs(corner.dot(up)) / tangent));
  }
  return d * 1.08 || 1;
};

/** Points the camera at a box. zoom 2 is twice as large; pan moves the picture, as parts of its height. */
const aim = (box, { az = 0.6, el = 0.3, zoom = 1, pan = [0, 0], aspect }) => {
  const direction = directionOf(az, el);
  const centre = box.getCenter(new THREE.Vector3());
  const d = distanceFor(box, direction, aspect) / zoom;
  camera.fov = FOV; camera.aspect = aspect; camera.near = d / 60; camera.far = d * 12;
  const right = new THREE.Vector3().crossVectors(UP, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const h = 2 * d * Math.tan((FOV * Math.PI) / 360);
  centre.addScaledVector(right, -pan[0] * h).addScaledVector(up, -pan[1] * h);
  camera.position.copy(centre).addScaledVector(direction, d);
  camera.up.copy(UP);
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return { centre, d };
};

const draw = (canvas, scene, { tone = true, alpha = 1, clear = true } = {}) => {
  const w = canvas.width, h = canvas.height;
  if (w > size[0] || h > size[1]) { size = [Math.max(w, size[0]), Math.max(h, size[1])]; renderer.setSize(size[0], size[1], false); }
  renderer.setViewport(0, 0, w, h);
  renderer.setScissor(0, 0, w, h);
  renderer.setScissorTest(true);
  renderer.toneMapping = tone ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.render(scene, camera);
  const ctx = canvas.getContext('2d');
  if (clear) ctx.clearRect(0, 0, w, h);
  ctx.globalAlpha = alpha;
  ctx.drawImage(renderer.domElement, 0, size[1] - h, w, h, 0, 0, w, h);
  ctx.globalAlpha = 1;
};

const SUN = new THREE.Vector3(-0.7, 1.1, 1);
const studio = (anim) => {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, anim ? 1.8 : 2.2);
  scene.add(sun, sun.target);
  if (anim) scene.add(new THREE.HemisphereLight(0xffffff, 0x777d88, 2));
  else { scene.environment = environment; scene.environmentIntensity = 0.75; }
  const light = (centre, d) => {
    sun.target.position.copy(centre);
    sun.position.copy(SUN).applyQuaternion(camera.quaternion).multiplyScalar(d).add(centre);
  };
  return { scene, light };
};
const shadow = (w, d) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w, d, 1);
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
};

// ------------------------------------------------------------------ one model on its stage
const singles = new Map();
const single = (id) => {
  let s = singles.get(id);
  if (!s) {
    const ent = make(id);
    const anim = ANIM.has(id);
    if (id === 'mannequin') {
      const source = files.motion7;
      const moved = retarget(source.scene, source.clips.find((c) => c.name === 'human_000067'), ent.root);
      if (moved) { moved.name = 'two-cycle-sprint'; ent.clips.push(moved); }
    }
    // always settled the same way, so that a picture does not depend on which one was drawn first
    settle(ent, !anim && ent.clips.some((c) => c.name === 'Idle') ? 'Idle' : undefined);
    const { scene, light } = studio(anim);
    scene.add(ent.group);
    const floor = shadow(Math.max(ent.size.x * 1.5, 0.3), Math.max(ent.size.z * 1.35, 0.3));
    if (!anim) scene.add(floor);
    s = { ent, scene, light, anim, floor };
    singles.set(id, s);
  }
  return s;
};

/** Small balls on the joints and lines between them. */
const bonesOf = (s) => {
  if (s.bones) return s.bones;
  const list = [];
  s.ent.root.traverse((n) => { if (n.isBone) list.push(n); });
  const scene = new THREE.Scene();
  const unit = s.ent.size.y;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), list.length);
  const pairs = list.filter((b) => b.parent?.isBone && !/root/i.test(b.parent.name));
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 1, 1, 8), new THREE.MeshBasicMaterial({ color: 0x5ccbf5 }), pairs.length);
  balls.frustumCulled = sticks.frustumCulled = false;
  scene.add(sticks, balls);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), dir = new THREE.Vector3(), scale = new THREE.Vector3();
  const update = () => {
    list.forEach((bone, i) => {
      bone.getWorldPosition(a);
      const small = /finger|thumb|index|middle|ring|pinky|toe|eye|jaw|^f\d/i.test(bone.name) ? 0.45 : 1;
      const r = /root/i.test(bone.name) ? 0 : 0.011 * unit * small;
      balls.setMatrixAt(i, m.compose(a, q.identity(), scale.setScalar(r)));
    });
    pairs.forEach((bone, i) => {
      bone.parent.getWorldPosition(a); bone.getWorldPosition(b);
      dir.subVectors(b, a);
      const length = dir.length() || 1e-6;
      q.setFromUnitVectors(UP, dir.divideScalar(length));
      const r = (/thumb|index|middle|ring|pinky|^f\d/i.test(bone.name) ? 0.004 : 0.0095) * unit;
      sticks.setMatrixAt(i, m.compose(a.add(b).multiplyScalar(0.5), q, scale.set(r, length, r)));
    });
    balls.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = true;
  };
  return (s.bones = { scene, update });
};

/**
 * One model. layers as in pose(); fit: the clip whose room is framed; turn turns the model itself;
 * wire 0..1 shows its triangles; bones 0..1 its skeleton; body 0..1 how solid it is.
 */
const one = (canvas, o) => {
  const s = single(o.model);
  const { ent } = s;
  ent.group.rotation.y = 0;
  if (o.layers) pose(ent, o.layers);
  const box = (o.box ? new THREE.Box3(new THREE.Vector3(...o.box[0]), new THREE.Vector3(...o.box[1])) : boxOf(ent, o.fit)).clone();
  if (o.layers) pose(ent, o.layers);
  ent.group.rotation.y = o.turn ?? 0;
  ent.group.updateMatrixWorld(true);
  const { centre, d } = aim(box, { ...o, aspect: canvas.width / canvas.height });
  s.light(centre, d);
  s.floor.rotation.z = o.turn ?? 0;
  const body = o.body ?? 1, wire = o.wire ?? 0;
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  if (body * (1 - wire) > 0.001) draw(canvas, s.scene, { tone: !s.anim, alpha: body * (1 - wire), clear: false });
  if (wire > 0.001) {
    s.scene.overrideMaterial = s.wire ??= new THREE.MeshBasicMaterial({ color: 0x6fd3fa, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false });
    s.floor.visible = false;
    draw(canvas, s.scene, { tone: false, alpha: wire, clear: false });
    s.floor.visible = true;
    s.scene.overrideMaterial = null;
  }
  if ((o.bones ?? 0) > 0.001) { const b = bonesOf(s); b.update(); draw(canvas, b.scene, { tone: false, alpha: o.bones, clear: false }); }
};
/** Where a point of the model is in the picture, 0..1 across and down. Call right after one(). */
const project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; };

// ------------------------------------------------------------------ the first scene of a project: the code in the film makes this picture
let knot;
const first = (canvas, t) => {
  if (!knot) { knot = { scene: new THREE.Scene(), mesh: new THREE.Mesh(new THREE.TorusKnotGeometry(), new THREE.MeshNormalMaterial()) }; knot.scene.add(knot.mesh); }
  knot.mesh.rotation.y = t;
  camera.fov = 50; camera.aspect = canvas.width / canvas.height; camera.near = 0.1; camera.far = 2000;
  camera.position.set(0, 0, 5); camera.rotation.set(0, 0, 0);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  draw(canvas, knot.scene, { tone: false, clear: false });
};

// ------------------------------------------------------------------ many models, each arriving at its own time
const POP = (p) => { const x = clamp(p) - 1; return p <= 0 ? 0 : 1 + 2.1 * x ** 3 + 1.1 * x ** 2; };
let crowd;
// id, x, z, turn, clip, which word of the sentence brings it in
const PLACES = [
  ['dan-the-robot', -0.75, 3.1, 0.15, 'Idle', 0], ['ramen-chef', 0.55, 2.5, -0.1, 'Idle', 0],
  ['dog', 2.1, 2.9, -0.55, 'Idle', 1],
  ['city-taxi', -5.0, 0.6, 0.75, null, 2],
  ['grocery-store', -6.3, -7.2, 0.12, null, 3], ['corner-bakery', 6.5, -7.2, -0.12, null, 3],
  ['cherry-blossom-tree', 0, -3.9, 0, 'Sway', 4],
  ['vending-machine', 3.3, -1.4, -0.15, null, 5], ['postbox', 4.5, -1.1, 0, null, 5], ['shopping-street-lamp', 5.9, -1.7, 0, null, 5], ['park-bench', 7.5, -0.9, -0.35, null, 5],
];
const parade = (canvas, t, words) => {
  if (!crowd) {
    const { scene, light } = studio(false);
    crowd = { scene, light, list: PLACES.map(([id, x, z, turn, clip, word]) => {
      const ent = settle(make(id), clip ?? undefined);
      ent.group.position.set(x, 0, z); ent.group.rotation.y = turn;
      const floor = shadow(ent.size.x * 1.35, ent.size.z * 1.35);
      floor.rotation.z = turn;
      const spot = new THREE.Group(); spot.position.set(x, 0, z); spot.add(floor);
      scene.add(ent.group, spot);
      return { ent, spot, clip, word };
    }) };
  }
  let order = 0, before = -1;
  for (const c of crowd.list) {
    order = c.word === before ? order + 1 : 0; before = c.word;
    const p = (t - words[c.word] + 0.25 - order * 0.14) / 0.65;
    const s = Math.max(0.0001, POP(p));
    c.ent.group.visible = c.spot.visible = p > 0;
    if (p <= 0) continue;
    if (c.clip) pose(c.ent, [{ clip: c.clip, time: t }]);
    c.ent.group.scale.setScalar(s);
    c.spot.scale.setScalar(s);
  }
  // from the two people back to the whole street
  const a = new THREE.Box3(new THREE.Vector3(-1.6, 0, 2.2), new THREE.Vector3(1.5, 1.9, 3.4));
  const b = new THREE.Box3(new THREE.Vector3(-9.6, 0, -8), new THREE.Vector3(9.8, 6.8, 3.5));
  const p = smooth((t - words[1]) / (words[5] - words[1] + 0.9));
  a.min.lerp(b.min, p); a.max.lerp(b.max, p);
  const { centre, d } = aim(a, { az: 0.2 - 0.03 * (t - words[0]) * 0.5, el: 0.16 + 0.05 * p, zoom: 1.02, pan: [0, 0.03], aspect: canvas.width / canvas.height });
  crowd.light(centre, d);
  draw(canvas, crowd.scene);
};

// ------------------------------------------------------------------ vehicles on a road that runs under them
const roads = new Map();
const drive = (canvas, id, t, o = {}) => {
  let r = roads.get(id);
  if (!r) {
    const { scene, light } = studio(false);
    const ent = settle(make(id));
    scene.add(ent.group, shadow(ent.size.x * 1.5, ent.size.z * 1.2));
    const dashes = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2), new THREE.MeshBasicMaterial({ color: 0xdfeaf7, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });
    roads.set(id, (r = { ent, scene, light, dashes }));
  }
  const clip = r.ent.clips.find((c) => c.name === 'Drive') ?? r.ent.clips[0];
  if (clip) pose(r.ent, [{ clip: clip.name, time: t }, ...(o.also ?? []).filter((l) => r.ent.clips.some((c) => c.name === l.clip))]);
  const gap = 4, run = (t * (o.speed ?? 5)) % gap, span = r.dashes.length * gap;
  r.dashes.forEach((m, i) => {
    const z = span / 2 - i * gap - run;
    m.position.set((i % 2 ? 1 : 1) * (r.ent.size.x / 2 + 0.75), 0.004, z);
    m.material.opacity = 0.75 * clamp(1 - Math.abs(z) / (span * 0.36));
  });
  const box = new THREE.Box3(new THREE.Vector3(-r.ent.size.x / 2, 0, -r.ent.size.z / 2), new THREE.Vector3(r.ent.size.x / 2, r.ent.size.y, r.ent.size.z / 2));
  const { centre, d } = aim(box, { az: 1.0, el: 0.2, zoom: 0.95, ...o, aspect: canvas.width / canvas.height });
  r.light(centre, d);
  draw(canvas, r.scene);
};

// ------------------------------------------------------------------ the small project at the end, in daylight
let world;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const SKY = 0xbfdcf2;
const buildWorld = () => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 26, 62);
  scene.environment = environment; scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.1);
  sun.position.set(-9, 14, 10); sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const flat = (w, d, x, y, z, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), new THREE.MeshStandardMaterial({ color, roughness: 0.95 })); m.position.set(x, y - 0.1, z); m.receiveShadow = true; scene.add(m); return m; };
  flat(160, 120, 0, -0.14, -30, 0x9cc389);
  flat(160, 9.4, 0, -0.1, 5.6, 0x59616e);
  flat(160, 9.2, 0, 0.02, -3.6, 0xd9d3c6);
  flat(160, 0.26, 0, 0.03, 0.98, 0xbcb6a9);
  for (let i = -14; i < 14; i++) flat(1.8, 0.14, i * 3.6, -0.095, 5.2, 0xf2f4f6);
  const list = {};
  const put = (key, id, x, z, turn, clip, y = 0.02) => {
    const ent = settle(make(id), clip);
    for (const m of meshes(ent.root)) { m.castShadow = true; m.receiveShadow = true; }
    ent.group.position.set(x, y, z); ent.group.rotation.y = turn;
    scene.add(ent.group);
    return (list[key] = ent);
  };
  put('grocery', 'grocery-store', -6.3, -6.4, 0);
  put('bakery', 'corner-bakery', 6.9, -6.4, 0);
  put('tree', 'cherry-blossom-tree', 0.2, -3.9, 0.2, 'Sway');
  put('vending', 'vending-machine', 3.0, -2.5, -0.1);
  put('postbox', 'postbox', -2.2, -0.6, 0.1);
  put('lamp', 'shopping-street-lamp', 8.2, -0.3, 0);
  put('lamp2', 'shopping-street-lamp', -8.4, -0.3, 0);
  put('bench', 'park-bench', 4.9, -1.3, -0.12);
  put('dan', 'dan-the-robot', 0.5, -0.5, 0.1, 'Idle');
  put('dog', 'dog', 1.95, -0.35, -0.75, 'Idle');
  put('taxi', 'city-taxi', 14, 3.3, -Math.PI / 2, undefined, -0.1);
  put('runner', 'mannequin', -20, 1.7, Math.PI / 2, 'Sprint_Loop', -0.1);
  put('butterfly', 'blue-butterfly', 0, 0, 0, 'Fly');
  for (const ent of [list.runner]) for (const m of meshes(ent.root)) for (const mat of [m.material].flat()) mat.metalness = Math.min(mat.metalness ?? 0, 0.1);
  const petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.055), new THREE.MeshStandardMaterial({ color: 0xffc9dc, side: THREE.DoubleSide, roughness: 0.8 }), 110);
  petals.frustumCulled = false;
  scene.add(petals);
  return { scene, list, petals };
};
/** t counts from the start of the shot; length is how long it lasts. */
const street = (canvas, t, length) => {
  world ??= buildWorld();
  const { list, petals } = world;
  pose(list.tree, [{ clip: 'Sway', time: t }]);
  // he waves, rests, and waves again at the end
  const wave = clamp((t - 0.6) / 0.4) * (1 - clamp((t - 4.4) / 0.4)) + clamp((t - 7.4) / 0.4);
  pose(list.dan, [{ clip: 'Idle', time: t, weight: 1 - wave }, { clip: 'Wave', time: t, weight: wave }]);
  pose(list.dog, [{ clip: 'Idle', time: t }]);
  pose(list.runner, [{ clip: 'Sprint_Loop', time: t }]);
  list.runner.group.position.x = -4.9 * length * 0.5 + 4.9 * t;
  // the taxi comes in from the right and stops
  const p = clamp(t / 4.5), way = 1 - (1 - p) ** 2.2;
  list.taxi.group.position.x = 17 - 11.4 * way;
  pose(list.taxi, [{ clip: 'Drive', time: (11.4 * way) / 1.95 * 1.2 }]);
  const a = t * 0.9;
  list.butterfly.group.position.set(-0.55 + 0.5 * Math.sin(a), 1.55 + 0.16 * Math.sin(t * 2.3), 0.2 + 0.35 * Math.cos(a));
  list.butterfly.group.rotation.y = a + Math.PI / 2;
  list.butterfly.group.scale.setScalar(1.7);
  pose(list.butterfly, [{ clip: 'Fly', time: t }]);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one1 = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < petals.count; i++) {
    const fall = (hash(i) + t * (0.07 + 0.05 * hash(i + 500))) % 1;
    v.set(-3.4 + 8 * hash(i + 100) + 0.35 * Math.sin(t * 1.3 + i), 5.6 * (1 - fall) + 0.03, -5.6 + 6.6 * hash(i + 200) + fall * 0.8);
    e.set(t * (1 + hash(i + 300)) + i, t * 0.8 + i, t * (0.6 + hash(i + 400)));
    petals.setMatrixAt(i, m.compose(v, q.setFromEuler(e), one1));
  }
  petals.instanceMatrix.needsUpdate = true;
  const k = smooth(t / (length * 0.95));
  const look = new THREE.Vector3(0.5 - 0.1 * k, 1.05 + 0.95 * k, -1.2 - 0.6 * k);
  const az = -0.16 + 0.34 * k, el = 0.11 + 0.05 * k, d = 9.5 + 12 * k;
  camera.fov = 32; camera.aspect = canvas.width / canvas.height; camera.near = 0.3; camera.far = 120;
  camera.position.copy(directionOf(az, el)).multiplyScalar(d).add(look);
  camera.up.copy(UP); camera.lookAt(look);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  draw(canvas, world.scene);
};

const load = async () => {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size[0], size[1], false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.addEventListener('webglcontextlost', () => { window.FILM_ERROR = 'The graphics context was lost'; });
  const pmrem = new THREE.PMREMGenerator(renderer);
  environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), fade = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,.42)'); fade.addColorStop(0.55, 'rgba(0,0,0,.2)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = fade; x.fillRect(0, 0, 128, 128);
  blob = new THREE.CanvasTexture(c);
  const loader = new GLTFLoader();
  await Promise.all(Object.entries(FILES).map(async ([id, url]) => {
    const gltf = await loader.loadAsync(url);
    if (ANIM.has(id)) for (const m of meshes(gltf.scene)) for (const mat of [m.material].flat()) {
      if (mat.isMeshStandardMaterial) mat.metalness = Math.min(mat.metalness, 0.1);
      if (id === 'mannequin') mat.color?.set(0x9a90b8);
    }
    files[id] = { scene: gltf.scene, clips: gltf.animations };
  }));
};

window.G3 = { load, one, project, first, parade, drive, street, has: (id) => !!files[id] };
