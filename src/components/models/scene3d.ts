// What the large 3D view and the small live pictures share: reading a file, light, shadow and freeing memory. Loads three.js, so import it only from files that are loaded late.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** The field of view of the pictures on the cards. */
export const FOV = 26;
export const UP = new THREE.Vector3(0, 1, 0);

export const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) out.push(node as THREE.Mesh);
  });
  return out;
};

export const materialsOf = (mesh: THREE.Mesh): THREE.Material[] => [mesh.material].flat();

export const directionOf = (azimuth: number, elevation: number) =>
  new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));

/** Where the pictures on the cards were taken from: long things from the side, flat things from above. */
export const viewOf = (size: THREE.Vector3) => ({
  azimuth: size.z > size.x * 2 ? 1.05 : 0.6,
  elevation: size.y < Math.max(size.x, size.z) * 0.12 ? 0.75 : 0.3,
});

export const freeModel = (root: THREE.Object3D) => {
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

export interface LoadOptions {
  bytes: number;
  signal: AbortSignal;
  onProgress: (part: number) => void;
}

const loader = new GLTFLoader();

/** Reads a model. One that is no longer wanted when it arrives is freed again and refused. */
export const fetchModel = async (url: string, { bytes, signal, onProgress }: LoadOptions): Promise<GLTF> => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const gltf = await loader.parseAsync(await readAll(response, bytes, onProgress), '');
  if (signal.aborted) {
    freeModel(gltf.scene);
    throw new Error('No longer wanted');
  }
  // A moving skeleton can carry a mesh away from where its culling sphere was measured.
  for (const mesh of meshesOf(gltf.scene)) if ((mesh as THREE.SkinnedMesh).isSkinnedMesh || mesh.morphTargetInfluences) mesh.frustumCulled = false;
  return gltf;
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

export type Shadow = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export interface Studio {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  makeShadow: (width: number, depth: number) => Shadow;
  dispose: () => void;
}

/** A transparent canvas with the light and film curve of the pictures on the cards. Null when this browser gives no WebGL. */
export function createStudio(onLost: () => void): Studio | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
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
  const blob = shadowTexture();

  return {
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(FOV, 4 / 3, 0.1, 100),
    sun: new THREE.DirectionalLight(0xffffff, 2.2),
    makeShadow(width, depth) {
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(width * 1.5, depth * 1.5),
        new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, toneMapped: false })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.renderOrder = -1;
      return shadow;
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      surroundings.dispose();
      blob.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
