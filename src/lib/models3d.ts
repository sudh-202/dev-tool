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

/** In the order of the category row. `cover` is the model on its tile. */
export const MODEL_CATEGORIES: { id: ModelCategory; label: string; cover: string }[] = [
  { id: 'vehicles', label: 'Vehicles', cover: 'delivery-scooter' },
  { id: 'people', label: 'People', cover: 'grandmother' },
  { id: 'buildings', label: 'Buildings', cover: 'bookshop-building' },
  { id: 'animals', label: 'Animals', cover: 'shiba-inu' },
  { id: 'nature', label: 'Nature', cover: 'ginkgo-tree' },
  { id: 'street', label: 'Street', cover: 'traffic-light' },
  { id: 'park', label: 'Park', cover: 'playground-slide' },
  { id: 'props', label: 'Props and wearables', cover: 'straw-hat' },
];

const LABELS = new Map<string, string>(MODEL_CATEGORIES.map((c) => [c.id, c.label]));
export const categoryLabel = (id: string): string => LABELS.get(id) ?? id;

/** The models that stand in the header, and how wide each is drawn. */
export const SHOWCASE: { id: string; width: number }[] = [
  { id: 'izakaya-and-ramen-building', width: 1.45 },
  { id: 'dan-the-robot', width: 0.9 },
  { id: 'commuter-train-cab', width: 1.45 },
  { id: 'torii-gate', width: 1.15 },
  { id: 'city-taxi', width: 1.1 },
  { id: 'calico-cat', width: 0.8 },
];

/** Shown first within their category. The ones from the header come later, so the first page adds something new. */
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
export const posterFile = (id: string) => `/models/posters/${id}.webp`;

export const formatBytes = (bytes: number): string => (bytes < 999_500 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

/** 940, 2.5k, 57k */
export const shortCount = (n: number): string => (n < 1000 ? String(n) : n < 9950 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : `${Math.round(n / 1000)}k`);

export const metres = (n: number): string => String(Number(n.toFixed(n < 10 ? 2 : 1)));

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Clip names as people read them: "Cat.001|IdleCat" -> "Idle cat". A name that is only a number becomes "Motion 1". */
export const clipLabel = (name: string, index: number): string => {
  const words = name
    .slice(name.lastIndexOf('|') + 1)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_.\s]+/g, ' ')
    .trim();
  return !words || /\d{4,}/.test(words) ? `Motion ${index + 1}` : sentence(words);
};

/** The clip to start with: standing still if there is one. */
export const firstClip = (names: string[]): number => {
  const exact = names.findIndex((n) => /^idle$/i.test(n));
  return Math.max(0, exact >= 0 ? exact : names.findIndex((n) => /idle/i.test(n)));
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
