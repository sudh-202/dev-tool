// The 3D models page as plain functions: order, filters, paging and text. No "@/" imports, so tests/models3d.test.mjs can load this file directly.
import { pageOf } from './pickFilters.ts';
import { searchItems } from './search.ts';

export type ModelCategory = 'people' | 'buildings' | 'street' | 'nature' | 'park' | 'vehicles' | 'props' | 'animals';

export interface ModelCredit {
  title: string;
  author: string;
  licence: string;
  url: string;
  licenceUrl: string;
}

export interface Model3D {
  id: string;
  name: string;
  category: ModelCategory;
  /** Bytes. */
  size: number;
  tris: number;
  /** Width, height and depth in metres. */
  dims: [number, number, number];
  rigged: boolean;
  clips: number;
  textured: boolean;
  credit: ModelCredit | null;
}

/** In the order of the category row. */
export const MODEL_CATEGORIES: { id: ModelCategory; label: string }[] = [
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'people', label: 'People' },
  { id: 'buildings', label: 'Buildings' },
  { id: 'animals', label: 'Animals' },
  { id: 'nature', label: 'Nature' },
  { id: 'street', label: 'Street' },
  { id: 'park', label: 'Park' },
  { id: 'props', label: 'Props and wearables' },
];

const LABELS = new Map<string, string>(MODEL_CATEGORIES.map((c) => [c.id, c.label]));
export const categoryLabel = (id: string): string => LABELS.get(id) ?? id;

/** The models of the header stage, the first one shown first. Loaded without being asked for, so none is much over 3 MB. */
export const SHOWCASE = ['dan-the-robot', 'city-taxi', 'calico-cat', 'izakaya-and-ramen-building', 'retro-bicycle', 'torii-gate'];

/** Shown first within their category. Most from the header come later, so the first page adds something new. */
export const LEADS: Record<ModelCategory, string[]> = {
  vehicles: ['passenger-jet', 'compact-kei-car', 'retro-bicycle', 'commuter-train-cab', 'city-taxi'],
  people: ['ramen-chef', 'police-officer', 'grandfather', 'dan-the-robot', 'construction-worker'],
  buildings: ['grocery-store', 'city-tower', 'school-building', 'izakaya-and-ramen-building', 'cottage'],
  animals: ['dog', 'crow', 'mallard-duck', 'calico-cat', 'blue-butterfly'],
  nature: ['cherry-blossom-tree', 'garden-pond', 'sacred-tree', 'terraced-park-hill', 'japanese-black-pine'],
  street: ['vending-machine-row', 'bus-shelter', 'shopping-street-arch', 'torii-gate', 'postbox'],
  park: ['playground-swings', 'basketball-hoop', 'sandbox', 'baseball-scoreboard', 'viewing-deck'],
  props: ['backpack', 'glasses', 'watering-can', 'hard-hat', 'straw-hat'],
};

const strength = (m: Model3D) => Math.log10(Math.max(1, m.tris)) + (m.textured ? 0.5 : 0) + (m.clips ? 0.5 : 0);

/** One from each category in turn for the first rounds, after that each category spread evenly to the end. */
const ROUNDS = 4;

export const featuredOrder = (list: Model3D[]): Model3D[] => {
  const placed: { model: Model3D; at: number }[] = [];
  MODEL_CATEGORIES.forEach(({ id }, column) => {
    const leads = LEADS[id];
    const rank = (m: Model3D) => (leads.includes(m.id) ? leads.indexOf(m.id) : leads.length);
    const own = list.filter((m) => m.category === id).sort((a, b) => rank(a) - rank(b) || strength(b) - strength(a) || a.id.localeCompare(b.id));
    const rest = own.length - ROUNDS;
    own.forEach((model, i) => placed.push({ model, at: i < ROUNDS ? i + column / 100 : ROUNDS + (i - ROUNDS + 0.5) / rest }));
  });
  return placed.sort((a, b) => a.at - b.at).map((p) => p.model);
};

export type ModelSort = 'featured' | 'name' | 'lightest' | 'detailed' | 'tallest';
export type ModelWeight = '' | 'light' | 'lowpoly';

export const MODEL_SORTS: { id: ModelSort; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'name', label: 'Name' },
  { id: 'lightest', label: 'Smallest file' },
  { id: 'detailed', label: 'Most detailed' },
  { id: 'tallest', label: 'Tallest' },
];

export const MODEL_WEIGHTS: { id: ModelWeight; label: string }[] = [
  { id: '', label: 'Any weight' },
  { id: 'light', label: 'Under 1 MB' },
  { id: 'lowpoly', label: 'Under 5k triangles' },
];

export interface ModelFilters {
  query: string;
  category: ModelCategory | '';
  animated: boolean;
  rigged: boolean;
  textured: boolean;
  weight: ModelWeight;
  sort: ModelSort;
}

/** What the address asks for; anything unknown counts as not set. */
export const filtersFrom = (params: URLSearchParams): ModelFilters => {
  const category = params.get('category') ?? '';
  return {
    query: params.get('q') ?? '',
    category: LABELS.has(category) ? (category as ModelCategory) : '',
    animated: params.get('animated') === '1',
    rigged: params.get('rigged') === '1',
    textured: params.get('textured') === '1',
    weight: MODEL_WEIGHTS.find((w) => w.id === params.get('weight'))?.id ?? '',
    sort: MODEL_SORTS.find((s) => s.id === params.get('sort'))?.id ?? 'featured',
  };
};

/** Address parameters that narrow the list; "Clear filters" removes these. */
export const FILTER_PARAMS = ['q', 'category', 'animated', 'rigged', 'textured', 'weight'];

export const isFiltered = (f: ModelFilters): boolean => !!(f.query.trim() || f.category || f.animated || f.rigged || f.textured || f.weight);

const compare: Record<Exclude<ModelSort, 'featured'>, (a: Model3D, b: Model3D) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  lightest: (a, b) => a.size - b.size,
  detailed: (a, b) => b.tris - a.tris,
  tallest: (a, b) => b.dims[1] - a.dims[1],
};

/**
 * Everything that fits except the category, in the chosen order; `list` has to be in featured order.
 * With the featured sort, a search puts the best matches first.
 */
export const matchModels = (list: Model3D[], f: ModelFilters): Model3D[] => {
  const kept = list.filter(
    (m) =>
      (!f.animated || m.clips > 0) &&
      (!f.rigged || m.rigged) &&
      (!f.textured || m.textured) &&
      (f.weight !== 'light' || m.size < 1_000_000) &&
      (f.weight !== 'lowpoly' || m.tris < 5000)
  );
  const found = searchItems(f.query, kept, (m) => ({
    names: [m.name],
    text: [categoryLabel(m.category), m.clips ? 'animated' : '', m.rigged ? 'rigged' : '', m.credit?.author ?? ''],
  }));
  return f.sort === 'featured' ? found : found.sort(compare[f.sort]);
};

export const inCategory = (list: Model3D[], category: ModelCategory | ''): Model3D[] => (category ? list.filter((m) => m.category === category) : list);

export const countByCategory = (list: Model3D[]): Map<ModelCategory, number> => {
  const counts = new Map<ModelCategory, number>();
  for (const m of list) counts.set(m.category, (counts.get(m.category) ?? 0) + 1);
  return counts;
};

export const MODELS_PER_PAGE = 12;

/**
 * ?page=2 shows page 2. "Load more" adds pages below it and keeps the first: ?page=2&to=4 shows pages 2, 3 and 4.
 * A `to` before the page, past the end or not a number is put right.
 */
export const modelPages = (pageParam: string | null, toParam: string | null, total: number, size = MODELS_PER_PAGE) => {
  const first = pageOf(pageParam, total, size);
  const last = pageOf(toParam, total, size);
  const to = Math.max(first.page, last.page);
  return { page: first.page, to, pages: first.pages, start: first.start, end: Math.min(to * size, total) };
};

/** The model before or after this one in a list, going round at the ends. */
export const neighbour = (list: Model3D[], id: string, step: 1 | -1): Model3D | undefined => {
  const at = list.findIndex((m) => m.id === id);
  return at < 0 || list.length < 2 ? undefined : list[(at + step + list.length) % list.length];
};

export const modelFile = (id: string) => `/models/${id}.glb`;
/** Browsers keep these files for a week: raise the number when existing models or their pictures change. */
const FILES_VERSION = 5;
/** What the page itself loads; links and code use the plain address. */
export const modelSource = (id: string) => `${modelFile(id)}?v=${FILES_VERSION}`;
export const posterFile = (id: string) => `/models/posters/${id}.webp?v=${FILES_VERSION}`;

export const formatBytes = (bytes: number): string => (bytes < 999_500 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

/** 940, 2.5k, 57k */
export const shortCount = (n: number): string => (n < 1000 ? String(n) : n < 9950 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : `${Math.round(n / 1000)}k`);

export const metres = (n: number): string => String(Number(n.toFixed(n < 10 ? 2 : 1)));

/** "LED" and other short names in capitals stay as they are. */
const sentence = (s: string) => (/^[A-Z]{2,4}$/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase());

/** Clip names as people read them: "Cat.001|IdleCat" -> "Idle cat". A name that is only a number becomes "Motion 1". */
export const clipLabel = (name: string, index: number): string => {
  const words = name
    .slice(name.lastIndexOf('|') + 1)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_.\s]+/g, ' ')
    .trim();
  return !words || /\d{4,}/.test(words) ? `Motion ${index + 1}` : sentence(words);
};

/** The labels of all clips of one file; a name that comes twice gets a number. */
export const clipLabels = (names: string[]): string[] => {
  const seen = new Map<string, number>();
  return names.map((name, i) => {
    const label = clipLabel(name, i);
    const times = (seen.get(label) ?? 0) + 1;
    seen.set(label, times);
    return times > 1 ? `${label} (${times})` : label;
  });
};

const CALM = [/^led$/, /^idle$/, /\bidle\b/, /\bsway/, /\bwind\b/, /\bdrive\b/];

/** The calmest clip: a lit sign that changes, standing still, swaying or driving before anything livelier, else the first one. */
export const calmClip = (names: string[]): number => {
  const labels = names.map((name, i) => clipLabel(name, i).toLowerCase());
  for (const calm of CALM) {
    const at = labels.findIndex((label) => calm.test(label));
    if (at >= 0) return at;
  }
  return 0;
};

/** The clip that the pictures on the cards were taken from; scripts/model-posters/render.html chooses the same way. */
export const posterClip = (names: string[]): number => Math.max(0, names.findIndex((name) => /idle/i.test(name)));

/** How long the mouse rests on a card before its model loads, in milliseconds. Large files wait longer. */
export const restBefore = (bytes: number): number => (bytes > 4_000_000 ? 700 : 250);

const ROUND_SECONDS = 16;

/** How far a live model is turned (radians). It sets off gently from its picture: all the way round, or a little to both sides. */
export const liveTurn = (seconds: number, sway: boolean): number => {
  if (sway) return Math.sin(seconds * 0.45) * 0.55 * Math.min(1, seconds);
  return ((seconds < 1 ? (seconds * seconds) / 2 : seconds - 0.5) / ROUND_SECONDS) * Math.PI * 2;
};

/** 3.25 -> "3.3 s" */
export const formatSeconds = (seconds: number): string => `${seconds.toFixed(1)} s`;

/** What moves a model: a clip from its file, or a motion that only the viewer makes. */
export type PreviewMotion = 'turntable' | 'float' | 'pop';
export type Motion = PreviewMotion | `clip:${number}`;

export const PREVIEW_MOTIONS: { id: PreviewMotion; label: string }[] = [
  { id: 'turntable', label: 'Turntable' },
  { id: 'float', label: 'Float' },
  { id: 'pop', label: 'Pop in' },
];

export const MOTION_SPEEDS = [0.5, 1, 2];

/** The number of the clip in the file, or -1 for a motion of the viewer. */
export const clipOf = (motion: Motion): number => (motion.startsWith('clip:') ? Number(motion.slice(5)) : -1);

/** How a model starts: its calmest clip, playing; without clips the turntable, off. Nothing starts by itself for people who asked for less motion. */
export const startMotion = (names: string[], reduced: boolean): { motion: Motion; on: boolean } => ({
  motion: names.length ? `clip:${calmClip(names)}` : 'turntable',
  on: names.length > 0 && !reduced,
});

const TURN_SECONDS = 14;
const FLOAT_SECONDS = 3.2;
const POP_SECONDS = 0.7;
const POP_AGAIN = 3;
const OVERSHOOT = 1.2;
/** The most a popping model grows past its size, as a share of it; the camera leaves this room. */
export const POP_ROOM = 0.06;

/** Where a viewer motion is after some seconds: turned (radians), lifted (0 to 1) and scaled. */
export const previewPose = (motion: PreviewMotion, seconds: number): { turn: number; lift: number; scale: number } => {
  if (motion === 'turntable') return { turn: ((seconds % TURN_SECONDS) / TURN_SECONDS) * Math.PI * 2, lift: 0, scale: 1 };
  if (motion === 'float') return { turn: 0, lift: (1 - Math.cos((seconds / FLOAT_SECONDS) * Math.PI * 2)) / 2, scale: 1 };
  // Grows a little too far and settles, stands for a while, then comes again.
  const back = Math.min(1, (seconds % POP_AGAIN) / POP_SECONDS) - 1;
  return { turn: 0, lift: 0, scale: Math.max(0.001, 1 + (OVERSHOOT + 1) * back ** 3 + OVERSHOOT * back ** 2) };
};

const componentName = (id: string) =>
  id
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
    .replace(/^(?=\d)/, 'Model');

export const threeSnippet = (m: Pick<Model3D, 'id' | 'clips'>): string =>
  [
    `// Put ${m.id}.glb in your public folder. "scene" is your THREE.Scene.`,
    m.clips ? `import * as THREE from 'three';` : '',
    `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';`,
    '',
    `const gltf = await new GLTFLoader().loadAsync('/${m.id}.glb');`,
    `scene.add(gltf.scene);`,
    ...(m.clips
      ? ['', `const mixer = new THREE.AnimationMixer(gltf.scene);`, `mixer.clipAction(gltf.animations[0]).play();`, `// In your render loop: mixer.update(secondsSinceLastFrame);`]
      : []),
  ]
    .filter((line, i) => line || i !== 1)
    .join('\n');

export const fiberSnippet = (m: Pick<Model3D, 'id' | 'clips'>): string => {
  const name = componentName(m.id);
  const file = `'/${m.id}.glb'`;
  return m.clips
    ? `// Put ${m.id}.glb in your public folder. Use <${name} /> inside <Canvas>.
import { useEffect } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';

export function ${name}(props) {
  const { scene, animations } = useGLTF(${file});
  const { actions, names } = useAnimations(animations, scene);
  useEffect(() => {
    actions[names[0]]?.play();
  }, [actions, names]);
  return <primitive object={scene} {...props} />;
}

useGLTF.preload(${file});`
    : `// Put ${m.id}.glb in your public folder. Use <${name} /> inside <Canvas>.
import { useGLTF } from '@react-three/drei';

export function ${name}(props) {
  const { scene } = useGLTF(${file});
  return <primitive object={scene} {...props} />;
}

useGLTF.preload(${file});`;
};

const inAttribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const htmlSnippet = (m: Pick<Model3D, 'id' | 'name' | 'clips'>): string =>
  [
    `<!-- Put ${m.id}.glb next to this page. -->`,
    '<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js"></script>',
    '',
    '<model-viewer',
    `  src="${m.id}.glb"`,
    `  alt="${inAttribute(m.name)}"`,
    '  camera-controls',
    ...(m.clips ? ['  autoplay'] : []),
    '  style="width: 100%; height: 400px"',
    '></model-viewer>',
  ].join('\n');

/** "CC BY-NC 4.0" and the like: not for work that earns money. */
export const isNonCommercial = (credit: ModelCredit): boolean => /\bNC\b/.test(credit.licence);
