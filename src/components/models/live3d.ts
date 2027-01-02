// Models that move on the page itself: one canvas that lies exactly over a model's picture and starts from the same view. Loaded late, because it brings three.js.
import * as THREE from 'three';
import { calmClip, liveTurn, modelSource, posterClip } from '@/lib/models3d';
import { createStudio, directionOf, fetchModel, FOV, freeModel, meshesOf, UP, viewOf, type Shadow } from './scene3d';

export interface LiveStage {
  /**
   * Loads the model and then puts the canvas into `host`, drawn already. `host` has to lie over the 4:3 picture.
   * Until then, and when it fails or is called off, no host holds the canvas.
   */
  show: (host: HTMLElement, model: { id: string; bytes: number }, options: { signal: AbortSignal; onProgress?: (part: number) => void; /** Also turns models that have a clip of their own. */ sway?: boolean }) => Promise<void>;
  /** Takes the canvas out of the page at once. The model stays in memory for the next time. */
  hide: () => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

interface View {
  target: THREE.Vector3;
  distance: number;
}

interface Kept {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  clip: THREE.AnimationClip | null;
  pivot: THREE.Group;
  shadow: Shadow;
  direction: THREE.Vector3;
  /** The view of the picture, and the one with room for everything that moves. */
  start: View;
  turning: View;
  moving: View;
}

const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const ASPECT = 4 / 3;
/** The pictures were taken this far into the clip. */
const POSTER_AT = 0.3;
const EASE_SECONDS = 1.6;
const SHADOW_SECONDS = 0.5;
/** Points looked at when the view for the whole movement is measured. */
const FEW = 2400;

const pointsOf = (root: THREE.Object3D, perMesh: number): THREE.Vector3[] => {
  root.updateMatrixWorld(true);
  const points: THREE.Vector3[] = [];
  for (const mesh of meshesOf(root)) {
    const count = mesh.geometry.attributes.position.count;
    const step = Math.max(1, Math.floor(count / perMesh));
    for (let i = 0; i < count; i += step) points.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
  }
  return points;
};

const thin = (points: THREE.Vector3[]) => {
  const step = Math.max(1, Math.ceil(points.length / FEW));
  return points.filter((_, i) => i % step === 0);
};

const axes = (direction: THREE.Vector3) => {
  const right = new THREE.Vector3().crossVectors(UP, direction).normalize();
  return { right, top: new THREE.Vector3().crossVectors(direction, right) };
};

const distanceTo = (points: THREE.Vector3[], target: THREE.Vector3, direction: THREE.Vector3): number => {
  const { right, top } = axes(direction);
  const p = new THREE.Vector3();
  let distance = 0;
  for (const point of points) {
    p.copy(point).sub(target);
    distance = Math.max(distance, p.dot(direction) + Math.max(Math.abs(p.dot(right)) / (TAN * ASPECT), Math.abs(p.dot(top)) / TAN));
  }
  return distance;
};

/** The same steps as scripts/model-posters/render.html, so that the live model covers its picture. */
const posterView = (points: THREE.Vector3[], center: THREE.Vector3, direction: THREE.Vector3): View => {
  const { right, top } = axes(direction);
  const target = center.clone();
  const p = new THREE.Vector3();
  let distance = 0;
  for (let pass = 0; pass < 3; pass++) {
    distance = distanceTo(points, target, direction);
    let [l, r, b, u] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const point of points) {
      p.copy(point).sub(target);
      const away = distance - p.dot(direction);
      const x = p.dot(right) / away;
      const y = p.dot(top) / away;
      l = Math.min(l, x);
      r = Math.max(r, x);
      b = Math.min(b, y);
      u = Math.max(u, y);
    }
    target.addScaledVector(right, ((l + r) / 2) * distance).addScaledVector(top, ((b + u) / 2) * distance);
  }
  return { target, distance: distance * 1.12 };
};

/** Measures the model and leaves it posed as in its picture. */
const prepare = (root: THREE.Object3D, clips: THREE.AnimationClip[], makeShadow: (width: number, depth: number) => Shadow): Kept => {
  const names = clips.map((c) => c.name);
  const mixer = new THREE.AnimationMixer(root);
  const pose = (clip: THREE.AnimationClip, part: number) => {
    const action = mixer.clipAction(clip);
    if (!action.isRunning()) {
      mixer.stopAllAction();
      action.reset().play();
    }
    action.time = clip.duration * part;
    mixer.update(0);
  };
  const shot = clips[posterClip(names)];
  if (shot) pose(shot, POSTER_AT);

  const points = pointsOf(root, 3000);
  if (!points.length) points.push(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
  const box = new THREE.Box3().setFromPoints(points);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const { azimuth, elevation } = viewOf(size);
  const direction = directionOf(azimuth, elevation);
  const start = posterView(points, center, direction);

  const clip = clips[calmClip(names)] ?? null;
  const few = thin(points);
  if (clip) {
    for (const part of [0, 0.2, 0.4, 0.6, 0.8]) {
      pose(clip, part);
      few.push(...thin(pointsOf(root, 300)));
    }
    pose(clip, POSTER_AT);
  }
  const moving = { target: start.target, distance: Math.max(start.distance, distanceTo(few, start.target, direction) * 1.04) };
  let round = 0;
  for (let i = 0; i < 16; i++) round = Math.max(round, distanceTo(few, center, directionOf(azimuth + (i * Math.PI) / 8, elevation)));
  const turning = { target: center, distance: Math.max(start.distance, round * 1.06) };

  const pivot = new THREE.Group();
  const back = new THREE.Group();
  const shadow = makeShadow(size.x, size.z);
  pivot.position.set(center.x, 0, center.z);
  back.position.set(-center.x, 0, -center.z);
  shadow.position.y = box.min.y - size.length() * 0.002;
  pivot.add(back, shadow);
  back.add(root);
  return { root, mixer, clip, pivot, shadow, direction, start, moving, turning };
};

/** `keep` is how many models stay in memory. Null when this browser gives no WebGL. */
export function createLiveStage(keep: number, onLost: () => void): LiveStage | null {
  const studio = createStudio(onLost);
  if (!studio) return null;
  const { renderer, scene, camera, sun } = studio;
  const canvas = renderer.domElement;
  canvas.className = 'm3-canvas';
  scene.add(sun);

  const kept = new Map<string, Kept>();
  let current: Kept | null = null;
  let sway = false;
  let seconds = 0;
  let last = 0;
  let frame = 0;
  let paused = false;
  let inView = true;
  let disposed = false;
  let compiling: Promise<unknown> | null = null;

  const free = (model: Kept) => {
    model.mixer.stopAllAction();
    model.mixer.uncacheRoot(model.root);
    freeModel(model.root);
    model.shadow.geometry.dispose();
    model.shadow.material.dispose();
  };

  const draw = () => {
    if (!current) return;
    const { direction, start, turning, moving, clip, pivot, shadow } = current;
    const turns = sway || !clip;
    const end = turns ? turning : moving;
    const ease = THREE.MathUtils.smoothstep(seconds, 0, EASE_SECONDS);
    const distance = THREE.MathUtils.lerp(start.distance, end.distance, ease);
    pivot.rotation.y = turns ? liveTurn(seconds, !!clip) : 0;
    shadow.material.opacity = Math.min(1, seconds / SHADOW_SECONDS);
    camera.position.lerpVectors(start.target, end.target, ease);
    camera.position.addScaledVector(direction, distance);
    camera.near = distance / 100;
    camera.far = distance * 10;
    camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(direction, new THREE.Vector3(), UP));
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  // A hidden tab gets no animation frames, so only the other reasons to stop are looked after here.
  const run = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (!current || paused || !inView || disposed) return;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const passed = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      seconds += passed;
      if (current?.clip) current.mixer.update(passed);
      draw();
    };
    frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    draw();
  };
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  const seen =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          const now = entries[entries.length - 1].isIntersecting;
          if (now === inView) return;
          inView = now;
          run();
        });

  const hide = () => {
    if (!current) return;
    scene.remove(current.pivot);
    current = null;
    run();
    sized?.disconnect();
    seen?.disconnect();
    canvas.remove();
  };

  return {
    async show(host, { id, bytes }, { signal, onProgress, sway: turns = false }) {
      hide();
      let model = kept.get(id);
      if (!model) {
        const gltf = await fetchModel(modelSource(id), { bytes, signal, onProgress: onProgress ?? (() => undefined) });
        if (disposed) {
          freeModel(gltf.scene);
          throw new Error('No longer wanted');
        }
        model = prepare(gltf.scene, gltf.animations, studio.makeShadow);
        try {
          // Made ready before it is seen, so that the change from the picture does not stutter.
          compiling = renderer.compileAsync(model.pivot, camera, scene);
          await compiling;
        } finally {
          compiling = null;
          if (signal.aborted || disposed) free(model);
        }
        if (signal.aborted || disposed) throw new Error('No longer wanted');
      }
      // The newest is last, the one unused for longest goes first.
      kept.delete(id);
      kept.set(id, model);
      for (const [other, old] of kept) {
        if (kept.size <= keep) break;
        kept.delete(other);
        free(old);
      }
      current = model;
      sway = turns;
      seconds = 0;
      inView = true;
      if (model.clip) {
        model.mixer.clipAction(model.clip).time = model.clip.duration * POSTER_AT;
        model.mixer.update(0);
      }
      // The light of the picture: from the upper left of the camera, whatever the model does.
      sun.position.copy(model.direction).addScaledVector(UP, 1.1).addScaledVector(axes(model.direction).right, -0.7);
      scene.add(model.pivot);
      host.append(canvas);
      resize();
      sized?.observe(canvas);
      seen?.observe(canvas);
      run();
    },
    hide,
    setPaused(next) {
      if (next === paused) return;
      paused = next;
      run();
    },
    dispose() {
      if (disposed) return;
      hide();
      disposed = true;
      for (const model of kept.values()) free(model);
      kept.clear();
      // three.js keeps asking after programs that are being made, and fails when they are gone.
      if (compiling) compiling.then(studio.dispose, studio.dispose);
      else studio.dispose();
    },
  };
}
