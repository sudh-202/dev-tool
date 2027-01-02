// The 3D view of the models page. Loaded only when a model is opened, so three.js stays out of the page's first download.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { calmClip, clipOf, POP_ROOM, previewPose, type Motion, type PreviewMotion } from '@/lib/models3d';

export interface LoadedModel {
  clips: string[];
}

export interface ModelViewer {
  /** Takes the old model away and shows this one, in its rest pose. */
  load: (url: string, options: { bytes: number; signal: AbortSignal; onProgress: (part: number) => void }) => Promise<LoadedModel>;
  /** Starts a motion in place of the one before. Null puts the model back in its rest pose. Asking for the one that runs changes nothing. */
  setMotion: (motion: Motion | null) => void;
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
  shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  azimuth: number;
  elevation: number;
}

const FOV = 26;
const UP = new THREE.Vector3(0, 1, 0);

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) out.push(node as THREE.Mesh);
  });
  return out;
};

const materialsOf = (mesh: THREE.Mesh): THREE.Material[] => [mesh.material].flat();

const directionOf = (azimuth: number, elevation: number) =>
  new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));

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

const freeModel = (root: THREE.Object3D) => {
  for (const mesh of meshesOf(root)) {
    mesh.geometry.dispose();
    (mesh as THREE.SkinnedMesh).skeleton?.dispose();
    for (const material of materialsOf(mesh)) {
      for (const value of Object.values(material)) if ((value as THREE.Texture | null)?.isTexture) (value as THREE.Texture).dispose();
      material.dispose();
    }
  }
};

const readAll = async (response: Response, bytes: number, onProgress: (part: number) => void): Promise<ArrayBuffer> => {
  if (!response.body) return response.arrayBuffer();
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    length += value.length;
    onProgress(Math.min(1, length / bytes));
  }
  const all = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all.buffer;
};

/** A soft round shadow as a picture, so that the model stands on something. */
const shadowTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    const fade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(0,0,0,0.42)');
    fade.addColorStop(0.55, 'rgba(0,0,0,0.2)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = fade;
    context.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
};

/** Puts a canvas into the host element. Null when this browser gives no WebGL. */
export function createViewer(host: HTMLElement, onLost: () => void): ModelViewer | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.className = 'absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  // The same light and film curve as the pictures on the cards, so a model keeps its colours when it opens.
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const surroundings = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = surroundings.texture;
  scene.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, 5);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  // The light goes round with the camera, so no side is ever dark.
  sun.position.set(-0.7, 1.1, 1);
  camera.add(sun, sun.target);
  sun.target.position.set(0, 0, 0);
  scene.add(camera);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;

  const blob = shadowTexture();
  const loader = new GLTFLoader();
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
    aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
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
    async load(url, { bytes, signal, onProgress }) {
      clear();
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      const gltf = await loader.parseAsync(await readAll(response, bytes, onProgress), '');
      const root = gltf.scene;
      if (disposed || signal.aborted) {
        freeModel(root);
        throw new Error('No longer wanted');
      }
      clear();
      // A moving skeleton can carry a mesh away from where its culling sphere was measured.
      for (const mesh of meshesOf(root)) if ((mesh as THREE.SkinnedMesh).isSkinnedMesh || mesh.morphTargetInfluences) mesh.frustumCulled = false;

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

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(size.x * 1.5, size.z * 1.5),
        new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, toneMapped: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -radius * 0.004;
      shadow.renderOrder = -1;

      const turner = new THREE.Group();
      const lifter = new THREE.Group();
      const back = new THREE.Group();
      turner.position.copy(foot);
      back.position.copy(foot).negate();
      turner.add(shadow, lifter);
      lifter.add(back);
      back.add(root);

      // The view of the card's picture: long things from the side, flat things from above.
      const flat = size.y < Math.max(size.x, size.z) * 0.12;
      shown = { root, clips, mixer, motion: null, seconds: 0, turner, lifter, rise, box, radius, shadow, azimuth: size.z > size.x * 2 ? 1.05 : 0.6, elevation: flat ? 0.75 : 0.3 };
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
      canvas.removeEventListener('webglcontextlost', lost);
      clear();
      disposed = true;
      controls.dispose();
      surroundings.dispose();
      blob.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
