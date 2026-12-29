// One WebGL renderer for the whole page. It draws a posed model off screen and copies it into a card's own 2D canvas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { resolveClip } from '@/lib/animationCatalog';
import { retarget } from '@/lib/retarget';

export interface Shot {
  url: string;
  prefix: string;
  clip: string;
  view: { azimuth: number; elevation: number };
  /** A file with the clip on another skeleton, to be moved onto this model. */
  motion?: string;
}

export interface PlayOptions {
  /** The camera can be turned: keep one distance that holds the model from every side. */
  turnable?: boolean;
  paused?: boolean;
  speed?: number;
  onReady?: (info: { clipName: string; duration: number }) => void;
  onError?: () => void;
}

export interface Player {
  setPaused: (paused: boolean) => void;
  setSpeed: (speed: number) => void;
  /** Turns the camera, in radians. */
  turn: (azimuth: number, elevation: number) => void;
  stop: () => void;
}

export interface Stage {
  /** Draws the middle of the clip into the canvas. */
  still: (shot: Shot, canvas: HTMLCanvasElement, cancelled: () => boolean) => Promise<void>;
  /** Plays the clip in the canvas. Only one plays at a time. */
  play: (shot: Shot, canvas: HTMLCanvasElement, options?: PlayOptions) => Player;
  /** This one clip as a GLB file, with the model's body or with its skeleton only. */
  save: (shot: Shot, name: string, withModel: boolean) => Promise<Blob>;
  dispose: () => void;
}

interface Model {
  scene: THREE.Scene;
  root: THREE.Object3D;
  sun: THREE.DirectionalLight;
  clips: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  action: THREE.AnimationAction | null;
  /** Room each clip takes from start to end. */
  boxes: Map<THREE.AnimationClip, THREE.Box3>;
  moved: Map<string, THREE.AnimationClip>;
}

const FOV = 28;
const LOAD_LIMIT_MS = 90_000;
const SAMPLES = 20;
const VERTICES_PER_MESH = 1500;

const pose = (model: Model, clip: THREE.AnimationClip, time: number) => {
  if (model.action?.getClip() !== clip) {
    model.mixer.stopAllAction();
    model.action = model.mixer.clipAction(clip).reset().play();
  }
  model.action.time = time;
  model.mixer.update(0);
};

/** The box around the model over the whole clip, with skinning and root motion. */
const boxOf = (model: Model, clip: THREE.AnimationClip): THREE.Box3 => {
  const known = model.boxes.get(clip);
  if (known) return known;
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let i = 0; i <= SAMPLES; i++) {
    pose(model, clip, (clip.duration * i) / SAMPLES);
    model.root.updateMatrixWorld(true);
    model.root.traverseVisible((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const count = mesh.geometry.attributes.position.count;
      const step = Math.max(1, Math.floor(count / VERTICES_PER_MESH));
      for (let v = 0; v < count; v += step) box.expandByPoint(mesh.getVertexPosition(v, point).applyMatrix4(mesh.matrixWorld));
    });
  }
  model.boxes.set(clip, box);
  return box;
};

const UP = new THREE.Vector3(0, 1, 0);
const directionOf = (azimuth: number, elevation: number) =>
  new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));

/** How far the camera must stand in this direction for all eight corners of the box to be in the picture. */
const distanceFor = (box: THREE.Box3, direction: THREE.Vector3, aspect: number) => {
  const center = box.getCenter(new THREE.Vector3());
  const right = new THREE.Vector3().crossVectors(UP, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const tangent = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const corner = new THREE.Vector3();
  let distance = 0;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
    const side = Math.max(Math.abs(corner.dot(right)) / (tangent * aspect), Math.abs(corner.dot(up)) / tangent);
    distance = Math.max(distance, corner.dot(direction) + side);
  }
  return distance * 1.08 || 1;
};

const free = (model: Model) => {
  model.mixer.stopAllAction();
  model.root.traverse((node) => {
    const mesh = node as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    mesh.skeleton?.dispose();
    for (const material of [mesh.material].flat()) {
      for (const value of Object.values(material)) if ((value as THREE.Texture)?.isTexture) (value as THREE.Texture).dispose();
      material.dispose();
    }
  });
};

/** Null when this browser gives no WebGL. */
export function createStage(onLost: () => void): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  renderer.domElement.addEventListener('webglcontextlost', lost);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const loader = new GLTFLoader();
  const models = new Map<string, Promise<Model>>();
  let queue: Promise<unknown> = Promise.resolve();
  let playing: Player | null = null;
  let disposed = false;

  const fetchModel = async (url: string): Promise<Model> => {
    const abort = new AbortController();
    let timer = 0;
    const tooLong = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => {
        abort.abort();
        reject(new Error(`Loading ${url} took too long`));
      }, LOAD_LIMIT_MS);
    });
    const read = async () => {
      const response = await fetch(url, { signal: abort.signal });
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      const data = await response.arrayBuffer();
      return loader.parseAsync(data, url.slice(0, url.lastIndexOf('/') + 1));
    };
    try {
      const gltf = await Promise.race([read(), tooLong]);
      const root = gltf.scene;
      root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        // A moving skeleton can carry a mesh away from where its culling sphere was measured.
        mesh.frustumCulled = false;
        for (const material of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
          // With no surroundings to mirror, metal would look black.
          if (material.isMeshStandardMaterial) material.metalness = Math.min(material.metalness, 0.1);
          // The same studio colour as the preview videos.
          if (url.includes('/mannequin/')) material.color?.set(0x9a90b8);
        }
      });
      const scene = new THREE.Scene();
      const sun = new THREE.DirectionalLight(0xffffff, 1.8);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x777d88, 2), sun, root);
      const model: Model = { scene, root, sun, clips: gltf.animations, mixer: new THREE.AnimationMixer(root), action: null, boxes: new Map(), moved: new Map() };
      if (disposed) {
        free(model);
        throw new Error('The page was left');
      }
      return model;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const load = (url: string) => {
    let model = models.get(url);
    if (!model) {
      model = fetchModel(url);
      models.set(url, model);
      // A failed load is tried again the next time it is asked for.
      model.catch(() => models.delete(url));
    }
    return model;
  };

  const clipOf = (model: Model, shot: Shot) => {
    const name = resolveClip(model.clips.map((c) => c.name), shot.prefix, shot.clip);
    const clip = model.clips.find((c) => c.name === name);
    if (!clip) throw new Error(`${shot.url} has no clip ${shot.clip}`);
    return clip;
  };

  const rested = (model: Model) => {
    model.mixer.stopAllAction();
    model.action = null;
    return model;
  };

  /** The model and the clip to play on it. */
  const prepare = async (shot: Shot): Promise<[Model, THREE.AnimationClip]> => {
    if (!shot.motion) {
      const model = await load(shot.url);
      return [model, clipOf(model, shot)];
    }
    const [model, source] = await Promise.all([load(shot.url), load(shot.motion)]);
    const key = `${shot.motion} ${shot.clip}`;
    let clip = model.moved.get(key);
    if (!clip) {
      const made = retarget(rested(source).root, clipOf(source, shot), rested(model).root);
      if (!made) throw new Error('No humanoid skeleton');
      model.moved.set(key, (clip = made));
    }
    return [model, clip];
  };

  const draw = (model: Model, clip: THREE.AnimationClip, time: number, canvas: HTMLCanvasElement, azimuth: number, elevation: number, turnable: boolean) => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (disposed || !width || !height) return;
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height) renderer.setSize(width, height, false);

    const box = boxOf(model, clip);
    pose(model, clip, time);
    const aspect = width / height;
    const direction = directionOf(azimuth, elevation);
    let distance = distanceFor(box, direction, aspect);
    if (turnable) for (let i = 0; i < 16; i++) distance = Math.max(distance, distanceFor(box, directionOf((i * Math.PI) / 8, elevation), aspect));
    const center = box.getCenter(new THREE.Vector3());
    camera.aspect = aspect;
    camera.near = distance / 100;
    camera.far = distance * 10;
    camera.position.copy(direction).multiplyScalar(distance).add(center);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    model.sun.position.copy(direction).add(UP);
    renderer.render(model.scene, camera);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const context = canvas.getContext('2d');
    context?.clearRect(0, 0, width, height);
    context?.drawImage(renderer.domElement, 0, 0);
  };

  return {
    async still(shot, canvas, cancelled) {
      const [model, clip] = await prepare(shot);
      // One picture per task, so the page stays responsive while a row of cards is drawn.
      const job = queue
        .then(() => new Promise((resolve) => window.setTimeout(resolve, 0)))
        .then(() => {
          if (cancelled() || disposed) return;
          draw(model, clip, clip.duration / 2, canvas, shot.view.azimuth, shot.view.elevation, false);
        });
      queue = job.catch(() => undefined);
      await job;
    },

    play(shot, canvas, { turnable = false, paused = false, speed = 1, onReady, onError } = {}) {
      playing?.stop();
      let { azimuth, elevation } = shot.view;
      let model: Model | null = null;
      let clip: THREE.AnimationClip | null = null;
      let stopped = false;
      let frame = 0;
      let last = 0;
      let at = 0;

      const redraw = () => {
        if (!stopped && model && clip) draw(model, clip, Math.min(at, clip.duration), canvas, azimuth, elevation, turnable);
      };
      const tick = (now: number) => {
        frame = 0;
        if (stopped || paused || !clip) return;
        // A death stays down for a moment before it starts again.
        const length = clip.duration + (/death|^die$/i.test(shot.clip) ? 0.8 : 0);
        if (last && length > 0) at = (at + Math.min(0.1, (now - last) / 1000) * speed) % length;
        last = now;
        redraw();
        frame = requestAnimationFrame(tick);
      };
      const run = () => {
        if (frame || paused || stopped || !clip) return;
        last = 0;
        frame = requestAnimationFrame(tick);
      };

      prepare(shot)
        .then(([loaded, ready]) => {
          if (stopped) return;
          model = loaded;
          clip = ready;
          if (paused) at = clip.duration / 2;
          redraw();
          onReady?.({ clipName: clip.name, duration: clip.duration });
          run();
        })
        .catch(() => {
          if (!stopped) onError?.();
        });

      const player: Player = {
        setPaused(next) {
          paused = next;
          if (paused) {
            cancelAnimationFrame(frame);
            frame = 0;
          } else run();
        },
        setSpeed(next) {
          speed = next;
        },
        turn(by, up) {
          azimuth += by;
          elevation = THREE.MathUtils.clamp(elevation + up, -0.15, 1.3);
          if (paused) redraw();
        },
        stop() {
          stopped = true;
          cancelAnimationFrame(frame);
          if (playing === player) playing = null;
        },
      };
      playing = player;
      return player;
    },

    async save(shot, name, withModel) {
      const [model, clip] = await prepare(shot);
      const named = clip.clone();
      named.name = name;
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      const hidden: THREE.Object3D[] = [];
      if (!withModel) model.root.traverse((node) => (node as THREE.Mesh).isMesh && node.visible && hidden.push(node));
      let data: unknown;
      try {
        hidden.forEach((node) => (node.visible = false));
        data = await new GLTFExporter().parseAsync(rested(model).root, { binary: true, animations: [named] });
      } finally {
        hidden.forEach((node) => (node.visible = true));
      }
      return new Blob([data as ArrayBuffer], { type: 'model/gltf-binary' });
    },

    dispose() {
      disposed = true;
      playing?.stop();
      models.forEach((model) => model.then(free, () => undefined));
      models.clear();
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
