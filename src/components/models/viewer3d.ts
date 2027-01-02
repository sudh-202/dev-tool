// The 3D view of the models page. Loaded only when a model is opened, so three.js stays out of the page's first download.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { calmClip, clipOf, POP_ROOM, previewPose, type Motion, type PreviewMotion } from '@/lib/models3d';
import { createStudio, directionOf, fetchModel, FOV, freeModel, materialsOf, meshesOf, UP, viewOf, type LoadOptions, type Shadow } from './scene3d';

export interface LoadedModel {
  clips: string[];
}

export interface ModelViewer {
  /** Takes the old model away and shows this one, in its rest pose. */
  load: (url: string, options: LoadOptions) => Promise<LoadedModel>;
  /** Starts a motion in place of the one before. Null puts the model back in its rest pose. Asking for the one that runs changes nothing. */
  setMotion: (motion: Motion | null) => void;
  /** Where the running clip of the file is, in seconds. Null while none runs. */
  clipTime: () => { at: number; length: number } | null;
  /** Moves the running clip to a part of its length, 0 to 1. */
  seek: (part: number) => void;
  setPaused: (paused: boolean) => void;
  setSpeed: (speed: number) => void;
  setWireframe: (on: boolean) => void;
  reset: () => void;
  /** Turns the camera, in radians. */
  turn: (azimuth: number, elevation: number) => void;
  /** Above 1 moves closer, below 1 moves away. */
  zoom: (factor: number) => void;
  dispose: () => void;
}

interface Shown {
  root: THREE.Object3D;
  clips: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  motion: Motion | null;
  /** Seconds into a motion of the viewer. */
  seconds: number;
  /** Turns the model and its shadow about the middle of its foot; the viewer's motions move only these groups, never the model. */
  turner: THREE.Group;
  /** Lifts and scales the model alone. */
  lifter: THREE.Group;
  /** How high "Float" lifts, in metres. */
  rise: number;
  /** Room for the rest pose, every clip and every motion of the viewer, so the camera can stay where it is. */
  box: THREE.Box3;
  radius: number;
  shadow: Shadow;
  azimuth: number;
  elevation: number;
}

/** How far the camera must stand so that the box stays in the picture while it turns all the way round. */
const distanceFor = (box: THREE.Box3, elevation: number, aspect: number): number => {
  const center = box.getCenter(new THREE.Vector3());
  const tangent = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const corner = new THREE.Vector3();
  let distance = 0;
  for (let turn = 0; turn < 16; turn++) {
    const direction = directionOf((turn * Math.PI) / 8, elevation);
    const right = new THREE.Vector3().crossVectors(UP, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right);
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
      const side = Math.max(Math.abs(corner.dot(right)) / (tangent * aspect), Math.abs(corner.dot(up)) / tangent);
      distance = Math.max(distance, corner.dot(direction) + side);
    }
  }
  return distance * 1.05 || 1;
};

const SAMPLES = 10;
/** Points looked at for all clips together, so that a model with twenty clips does not hold up the page. */
const POINTS = 200_000;

/** Calls `visit` with the room the model takes in each clip; the model is back in its rest pose afterwards. */
const measureClips = (root: THREE.Object3D, mixer: THREE.AnimationMixer, clips: THREE.AnimationClip[], visit: (index: number, box: THREE.Box3) => void) => {
  const point = new THREE.Vector3();
  const meshes = meshesOf(root);
  const perMesh = THREE.MathUtils.clamp(Math.floor(POINTS / (clips.length * SAMPLES * meshes.length || 1)), 40, 1500);
  clips.forEach((clip, index) => {
    const box = new THREE.Box3();
    const action = mixer.clipAction(clip).play();
    for (let i = 0; i < SAMPLES; i++) {
      action.time = (clip.duration * i) / SAMPLES;
      mixer.update(0);
      root.updateMatrixWorld(true);
      for (const mesh of meshes) {
        const count = mesh.geometry.attributes.position.count;
        const step = Math.max(1, Math.ceil(count / perMesh));
        for (let v = 0; v < count; v += step) box.expandByPoint(mesh.getVertexPosition(v, point).applyMatrix4(mesh.matrixWorld));
      }
    }
    // Stopping puts every moved part back exactly where the file has it.
    mixer.stopAllAction();
    if (!box.isEmpty()) visit(index, box);
  });
  root.updateMatrixWorld(true);
};

/** Puts a canvas into the host element. `dock` lies over its lower edge: the model is shown in the part above it. Null when this browser gives no WebGL. */
export function createViewer(host: HTMLElement, dock: HTMLElement | null, onLost: () => void): ModelViewer | null {
  const studio = createStudio(onLost);
  if (!studio) return null;
  const { renderer, scene, camera, sun } = studio;
  const canvas = renderer.domElement;
  canvas.className = 'absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing';
  host.append(canvas);

  camera.position.set(0, 0, 5);
  // The light goes round with the camera, so no side is ever dark.
  sun.position.set(-0.7, 1.1, 1);
  camera.add(sun, sun.target);
  sun.target.position.set(0, 0, 0);
  scene.add(camera);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;

  let shown: Shown | null = null;
  let fit = 1;
  let aspect = 1;
  let paused = false;
  let speed = 1;
  let wireframe = false;
  let dirty = true;
  let disposed = false;
  let frame = 0;
  let last = 0;

  const render = () => {
    dirty = false;
    renderer.render(scene, camera);
  };

  const resize = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (disposed || !width || !height) return;
    renderer.setSize(width, height, false);
    // The picture is composed for the part above the dock and goes on below it.
    const covered = dock ? Math.max(0, host.getBoundingClientRect().bottom - dock.getBoundingClientRect().top) : 0;
    const open = Math.max(height * 0.4, height - covered);
    aspect = width / open;
    camera.setViewOffset(width, open, 0, 0, width, height);
    if (shown) {
      // Keep the zoom the person chose, in the new shape.
      const next = distanceFor(shown.box, shown.elevation, aspect);
      camera.position.sub(controls.target).multiplyScalar(next / fit).add(controls.target);
      fit = next;
      controls.maxDistance = fit * 3;
      camera.far = Math.max(camera.far, fit * 4);
      camera.updateProjectionMatrix();
      controls.update();
    }
    // Changing the size clears the picture, so draw at once.
    render();
  };
  const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  seen?.observe(host);
  if (dock) seen?.observe(dock);

  const place = (model: Shown, motion: PreviewMotion) => {
    const { turn, lift, scale } = previewPose(motion, model.seconds);
    model.turner.rotation.y = turn;
    model.lifter.position.y = lift * model.rise;
    model.lifter.scale.setScalar(scale);
    // Smaller under a model that is up in the air.
    model.shadow.scale.setScalar(scale * (1 - lift * 0.15));
  };

  const rest = (model: Shown) => {
    model.mixer.stopAllAction();
    model.motion = null;
    model.seconds = 0;
    model.turner.rotation.y = 0;
    model.lifter.position.y = 0;
    model.lifter.scale.setScalar(1);
    model.shadow.scale.setScalar(1);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const seconds = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!shown) return;
    if (controls.update(seconds)) dirty = true;
    if (shown.motion && !paused) {
      if (clipOf(shown.motion) >= 0) shown.mixer.update(seconds * speed);
      else {
        shown.seconds += seconds * speed;
        place(shown, shown.motion as PreviewMotion);
      }
      dirty = true;
    }
    if (dirty) render();
  };

  const reset = () => {
    if (!shown) return;
    const { box, radius, azimuth, elevation } = shown;
    fit = distanceFor(box, elevation, aspect);
    camera.near = radius / 100;
    camera.far = fit * 3 + radius * 4;
    camera.updateProjectionMatrix();
    controls.minDistance = radius * 0.25;
    controls.maxDistance = fit * 3;
    // Any drift left from a drag would move the new view: an update without damping clears it.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    box.getCenter(controls.target);
    camera.position.copy(directionOf(azimuth, elevation)).multiplyScalar(fit).add(controls.target);
    controls.update();
    dirty = true;
  };

  const applyWireframe = () => {
    if (!shown) return;
    for (const mesh of meshesOf(shown.root)) {
      for (const material of materialsOf(mesh)) if ('wireframe' in material) (material as THREE.MeshStandardMaterial).wireframe = wireframe;
    }
    dirty = true;
  };

  const clear = () => {
    if (!shown) return;
    shown.mixer.stopAllAction();
    shown.mixer.uncacheRoot(shown.root);
    scene.remove(shown.turner);
    freeModel(shown.root);
    shown.shadow.geometry.dispose();
    shown.shadow.material.dispose();
    shown = null;
    render();
  };

  resize();
  frame = requestAnimationFrame(tick);

  return {
    async load(url, options) {
      clear();
      const gltf = await fetchModel(url, options);
      const root = gltf.scene;
      if (disposed) {
        freeModel(root);
        throw new Error('No longer wanted');
      }
      clear();

      const clips = gltf.animations;
      const names = clips.map((c) => c.name);
      const mixer = new THREE.AnimationMixer(root);
      root.updateMatrixWorld(true);
      const still = new THREE.Box3().setFromObject(root, true);
      if (still.isEmpty()) still.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
      /** As it stands at the start; the rest pose of people has the arms spread out. */
      let stand = still;
      const all = still.clone();
      measureClips(root, mixer, clips, (index, room) => {
        all.union(room);
        if (index === calmClip(names)) stand = room;
      });

      const size = stand.getSize(new THREE.Vector3());
      const center = stand.getCenter(new THREE.Vector3());
      const foot = new THREE.Vector3(center.x, stand.min.y, center.z);
      const radius = size.length() / 2 || 1;
      const rise = radius * 0.14;
      // The same room on both sides of the foot, since the model turns about it.
      const halfX = Math.max(all.max.x - foot.x, foot.x - all.min.x) * (1 + POP_ROOM);
      const halfZ = Math.max(all.max.z - foot.z, foot.z - all.min.z) * (1 + POP_ROOM);
      const top = all.max.y + Math.max(rise, (all.max.y - foot.y) * POP_ROOM);
      const box = new THREE.Box3(new THREE.Vector3(foot.x - halfX, all.min.y, foot.z - halfZ), new THREE.Vector3(foot.x + halfX, top, foot.z + halfZ));

      const shadow = studio.makeShadow(size.x, size.z);
      shadow.position.y = -radius * 0.004;

      const turner = new THREE.Group();
      const lifter = new THREE.Group();
      const back = new THREE.Group();
      turner.position.copy(foot);
      back.position.copy(foot).negate();
      turner.add(shadow, lifter);
      lifter.add(back);
      back.add(root);

      shown = { root, clips, mixer, motion: null, seconds: 0, turner, lifter, rise, box, radius, shadow, ...viewOf(size) };
      scene.add(turner);
      applyWireframe();
      reset();
      render();
      return { clips: names };
    },

    setMotion(motion) {
      if (!shown || shown.motion === motion) return;
      rest(shown);
      dirty = true;
      if (!motion) return;
      const index = clipOf(motion);
      if (index >= 0) {
        const clip = shown.clips[index];
        if (!clip) return;
        shown.mixer.clipAction(clip).reset().play();
        shown.mixer.update(0);
      } else place(shown, motion as PreviewMotion);
      shown.motion = motion;
    },
    clipTime() {
      const index = shown?.motion ? clipOf(shown.motion) : -1;
      if (!shown || index < 0) return null;
      const clip = shown.clips[index];
      return { at: shown.mixer.clipAction(clip).time, length: clip.duration };
    },
    seek(part) {
      const index = shown?.motion ? clipOf(shown.motion) : -1;
      if (!shown || index < 0) return;
      const clip = shown.clips[index];
      shown.mixer.clipAction(clip).time = THREE.MathUtils.clamp(part, 0, 0.9999) * clip.duration;
      shown.mixer.update(0);
      dirty = true;
    },
    setPaused(next) {
      paused = next;
    },
    setSpeed(next) {
      speed = next;
    },
    setWireframe(on) {
      wireframe = on;
      applyWireframe();
    },
    reset,
    turn(azimuth, elevation) {
      controls.rotateLeft(azimuth);
      controls.rotateUp(elevation);
      dirty = true;
    },
    zoom(factor) {
      if (!shown) return;
      const away = camera.position.clone().sub(controls.target);
      away.setLength(THREE.MathUtils.clamp(away.length() / factor, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(away);
      controls.update();
      dirty = true;
    },

    dispose() {
      if (disposed) return;
      cancelAnimationFrame(frame);
      seen?.disconnect();
      clear();
      disposed = true;
      controls.dispose();
      studio.dispose();
    },
  };
}
