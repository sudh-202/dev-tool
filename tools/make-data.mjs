// Copies the real texts, pictures, models and icons of the site into this folder. Needed only when the site changes.
// Usage: node --experimental-strip-types tools/make-data.mjs <path to the dev-tool checkout> [path to gsap.min.js]
import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = process.argv[2];
if (!site) { console.error('Usage: node --experimental-strip-types tools/make-data.mjs <dev-tool checkout> [gsap.min.js]'); process.exit(1); }
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => path.join(site, 'src', f);
const load = (f) => import(pathToFileURL(src(f)).href);
const copied = new Set();
/** Copies a public file and gives back its address inside this folder. */
const take = (address) => {
  const clean = address.split('?')[0].replace(/^\//, '');
  if (!copied.has(clean)) {
    const to = path.join(out, 'assets/site', clean);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(site, 'public', clean), to);
    copied.add(clean);
  }
  return `assets/site/${clean}`;
};

const m = await load('lib/models3d.ts');
const g = await load('data/githubPicks.ts');
const look = await load('components/github/look.ts');
const { GLYPHS } = await load('components/github/glyphs.ts');
const filt = await load('lib/pickFilters.ts');
const an = await load('lib/animationCatalog.ts');
const hy = await load('lib/hyper3dClips.ts');
const { MOTION } = await load('lib/motionIndex.ts');
const sk = await load('data/aiSkills.ts');
const at = await load('data/skillAtlas.ts');
const list = JSON.parse(fs.readFileSync(src('data/models3d.json'), 'utf8'));

// ---- models
const MODEL_FILES = ['dan-the-robot', 'dog', 'blue-butterfly', 'city-taxi', 'commuter-train-car', 'city-bus', 'food-truck', 'sedan', 'hatchback', 'grocery-store', 'corner-bakery', 'cherry-blossom-tree', 'postbox', 'vending-machine', 'shopping-street-lamp', 'park-bench', 'ramen-chef'];
for (const id of MODEL_FILES) take(`/models/${id}.glb`);
const card = (x) => ({
  id: x.id, name: x.name, category: x.category, label: m.categoryLabel(x.category), tris: x.tris, trisShort: m.shortCount(x.tris), size: m.formatBytes(x.size), dims: x.dims.map(m.metres),
  clips: x.clips, rigged: !!x.rigged, textured: !!x.textured, credit: x.credit ?? null, poster: take(`/models/posters/${x.id}.webp`),
});
const order = m.featuredOrder(list);
const inFilter = (query) => { const f = m.filtersFrom(new URLSearchParams(query)); return m.inCategory(m.matchModels(order, f), f.category); };
const counts = m.countByCategory(list);
const countsFor = (query) => { const c = m.countByCategory(m.matchModels(order, m.filtersFrom(new URLSearchParams(query)))); return m.MODEL_CATEGORIES.map((x) => c.get(x.id) ?? 0); };
const find = (id) => list.find((x) => x.id === id);
const models = {
  categories: m.MODEL_CATEGORIES.map((c) => ({ ...c, count: counts.get(c.id) ?? 0 })),
  animated: list.filter((x) => x.clips).length,
  featured: order.slice(0, 12).map(card),
  people: inFilter('category=people&animated=1').slice(0, 8).map(card),
  peopleAnimated: inFilter('category=people&animated=1').length,
  light: inFilter('animated=1&weight=light').slice(0, 8).map(card),
  countsAnimated: countsFor('animated=1'), countsLight: countsFor('animated=1&weight=light'),
  lightCount: inFilter('animated=1&weight=light').length,
  animatedFirst: inFilter('animated=1').slice(0, 8).map(card),
  showcase: m.SHOWCASE.map((id) => card(find(id))),
  byId: Object.fromEntries(MODEL_FILES.map((id) => [id, card(find(id))])),
  danPlace: order.findIndex((x) => x.id === 'dan-the-robot') + 1,
  snippets: { three: m.threeSnippet(find('dan-the-robot')), fiber: m.fiberSnippet(find('dan-the-robot')), html: m.htmlSnippet(find('dan-the-robot')) },
};

// ---- GitHub picks. Star numbers were read once from api.github.com on 2 January 2027.
const STARS = { 'mrdoob/three.js': 123931, 'pmndrs/postprocessing': 3477, 'dgreenheck/ez-tree': 2011, 'alchemist0823/three.quarks': 1679, 'yomotsu/camera-controls': 2544, 'sparkjsdev/spark': 4315 };
const LANG = { TypeScript: '#3178C6', JavaScript: '#F1E05A', Python: '#3572A5', Rust: '#DEA584', 'C++': '#F34B7D', C: '#8892A0', 'C#': '#178600', GDScript: '#355570', GLSL: '#5686A5', HTML: '#E34C26' };
const stars = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(n));
const unique = new Map();
for (const c of g.GITHUB_COLLECTIONS) for (const r of c.repos) if (!unique.has(r.repo.toLowerCase())) unique.set(r.repo.toLowerCase(), { ...r, added: r.added ?? c.added });
const all = [...unique.values()];
const pick = (r) => {
  const l = look.lookOf(r), b = look.backdropOf(r);
  return {
    repo: r.repo, name: r.name, what: r.what, bestFor: r.bestFor, language: r.language, languageColor: LANG[r.language] ?? '#7C8798', license: r.license || 'Not stated', useCases: r.useCases ?? [], install: r.install ?? '',
    category: g.PICK_CATEGORIES[r.category].label, job: r.role ? g.PICK_ROLES[r.role] : g.PICK_CATEGORIES[r.category].label, color: l.color, glyph: l.glyph, logo: l.logo ? take(l.logo) : '', square: l.square,
    tags: (r.useCases?.length ? r.useCases : r.tags).map((t) => t.trim().replace(/[,/&]+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ')).filter(Boolean).slice(0, 2),
    image: take(b.src), specific: b.specific, stars: STARS[r.repo.toLowerCase()] ? stars(STARS[r.repo.toLowerCase()]) : '',
  };
};
const SEARCH = ['mrdoob/three.js', 'alchemist0823/three.quarks', 'pmndrs/postprocessing', '00vchannel/00gamedevs-vfx-library', 'dgreenheck/ez-tree', 'zyfou/proceduralterrains', 'sparkjsdev/spark', 'yomotsu/camera-controls'];
const byCategory = all.reduce((o, r) => ((o[r.category] = (o[r.category] ?? 0) + 1), o), {});
const picks = {
  total: all.length,
  categories: ['games', 'webgames', 'vfx', 'sound', 'vision', 'agents', 'training', 'simulation', 'control', 'hardware', 'learning', 'design', 'cad'].filter((id) => byCategory[id]).map((id) => ({ id, label: g.PICK_CATEGORIES[id].short ?? g.PICK_CATEGORIES[id].label, count: byCategory[id], image: take(`/github/categories/${id}.webp`) })),
  newest: filt.sortPicks(all, 'newest', {}).slice(0, 9).map(pick),
  vfx: filt.sortPicks(all.filter((r) => r.category === 'vfx'), 'newest', {}).slice(0, 9).map(pick),
  search: SEARCH.map((id) => pick(unique.get(id))),
};

// ---- animations
for (const f of ['mannequin/mannequin.glb', 'motion/m7.glb', 'kenney-mini/character-female-a.glb', 'horses/horse.glb', 'dogs/fox.glb', 'women/woman-casual.glb', 'fish/koi.glb', 'kenney-mini/Textures/colormap.png']) take(`/animations/${f}`);
const clips3d = hy.HYPER3D_CLIPS.filter(([id]) => MOTION[id]).length;
const packs = Object.fromEntries(an.ANIMATION_PACKS.map((p) => [p.id, { name: p.name, credit: p.credit, prefix: p.prefix, view: p.view, clips: p.clips.length }]));
const bodies = { human: 0, canine: 0, heavyhooved: 0, leanhooved: 0, fish: 0, frog: 0, bird: 0, lizard: 0, rodentia: 0, seaturtle: 0 };
const packBody = { dogs: 'canine', horses: 'heavyhooved', fish: 'fish', frog: 'frog' };
const bodies3d = { ...bodies };
for (const c of an.ANIMATION_CARDS) { const b = packBody[c.pack.id] ?? 'human'; bodies[b]++; bodies3d[b]++; }
for (const [id, body] of hy.HYPER3D_CLIPS) { bodies[body] = (bodies[body] ?? 0) + 1; if (MOTION[id]) bodies3d[body]++; }
const animations = { total: hy.HYPER3D_CLIPS.length + an.ANIMATION_CARDS.length, download3d: clips3d + an.ANIMATION_CARDS.length, bodies, bodies3d, packs };

// ---- AI skills
const COVER = { design: 'design', creative: 'vfx', documents: 'learning', development: 'webgames', security: 'control', data: 'simulation', finance: 'training', marketing: 'vision', productivity: 'other', plugins: 'agents', robotics: 'hardware' };
const ICON = { design: 'palette', creative: 'wand-sparkles', documents: 'file-text', development: 'code-xml', security: 'shield-check', data: 'chart-column', finance: 'wallet', marketing: 'megaphone', productivity: 'list-checks', plugins: 'plug', robotics: 'bot' };
const skill = (s) => ({ name: s.name, what: s.what, bestFor: s.bestFor, publisher: s.publisher, official: !!s.official, agents: s.agents, install: s.install ?? '', label: sk.SKILL_CATEGORIES[s.category].label, icon: ICON[s.category], cover: take(`/github/previews/cat-${COVER[s.category]}.webp`) });
const guide = (e) => ({ id: e.id, name: e.name, field: e.field, line: e.line, about: e.about, prompt: e.prompt, image: take(at.pic(e.image)), before: e.before ? take(at.pic(e.before)) : '', labels: e.labels ?? [] });
const three = sk.AI_SKILLS.find((s) => s.repo === 'CloudAI-X/threejs-skills');
// The order of the page: a guide, a skill, a guide, with the first skills each from another category.
const seen = new Set(), firstOnes = [], others = [];
for (const s of sk.AI_SKILLS) { (seen.has(s.category) ? others : firstOnes).push(s); seen.add(s.category); }
const ordered = [...firstOnes, ...others];
const mixed = at.ENTRIES.flatMap((e, i) => [{ kind: 'guide', value: e }, { kind: 'skill', value: ordered[i] }]).concat(ordered.slice(at.ENTRIES.length).map((value) => ({ kind: 'skill', value })));
const { searchItems } = await load('lib/search.ts');
const hits = searchItems('three.js', mixed, (x) => x.kind === 'guide' ? { names: [x.value.name], text: [x.value.field, x.value.line, x.value.about, x.value.prompt] } : { repo: x.value.repo, names: [x.value.name], text: [x.value.what, x.value.bestFor, x.value.publisher, sk.SKILL_CATEGORIES[x.value.category].label] });
const tile = (x) => ({ kind: x.kind, ...(x.kind === 'guide' ? guide(x.value) : skill(x.value)) });
const skills = {
  page: mixed.slice(0, 8).map(tile), hits: hits.slice(0, 8).map(tile), hitCount: hits.length,
  total: sk.AI_SKILLS.length, guidesTotal: at.ENTRIES.length,
  three: skill(three),
  guides: ['frame-check', 'golden-hour', 'cel-shading', 'volumetric-light', 'isometric-view', 'low-poly', 'long-exposure', 'ukiyo-e'].map((id) => at.ENTRIES.find((e) => e.id === id)).filter(Boolean).map(guide),
  howto: sk.SKILL_HOWTO.map((h) => ({ title: h.title, agent: h.agent, steps: h.steps })),
};

// ---- icons: Lucide outlines and Phosphor symbols, the sets the site uses
const LUCIDE = ['search', 'folder', 'heart', 'layout-grid', 'chevron-down', 'chevron-up', 'chevron-left', 'chevron-right', 'compass', 'github', 'person-standing', 'box', 'wrench', 'copy', 'check', 'terminal', 'arrow-up-right', 'star', 'plus', 'download', 'play', 'pause', 'link', 'x', 'shuffle', 'grid-2x2', 'grid-3x3', 'moon', 'rotate-ccw', 'maximize', 'bookmark', 'sliders-horizontal', 'chevrons-left-right', 'lock', 'file', 'file-text', 'move-3d', 'folder-open', 'mouse-pointer-2', ...Object.values(ICON)];
const ALIAS = { 'grid-2x2': ['grid-2x2', 'grid-2-x-2'], 'grid-3x3': ['grid-3x3', 'grid-3-x-3'], 'code-xml': ['code-xml', 'code-2'], 'chart-column': ['chart-column', 'bar-chart-3'], 'wand-sparkles': ['wand-sparkles', 'wand-2'], 'move-3d': ['move-3d', 'move3d'], 'mouse-pointer-2': ['mouse-pointer-2', 'mouse-pointer2'] };
const icons = {};
for (const name of new Set(LUCIDE)) {
  const file = (ALIAS[name] ?? [name]).map((n) => path.join(site, 'node_modules/lucide-react/dist/esm/icons', `${n}.js`)).find((f) => fs.existsSync(f));
  if (!file) { console.error('No Lucide icon', name); process.exitCode = 1; continue; }
  const text = fs.readFileSync(file, 'utf8');
  const start = text.indexOf('createLucideIcon(', text.indexOf('const ')) ;
  const body = text.slice(text.indexOf('[', start), text.lastIndexOf(');'));
  const nodes = JSON.parse(JSON.stringify(Function(`return ${body}`)()));
  icons[name] = nodes.map(([tag, { key, ...a }]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
}
const used = new Set([...picks.newest, ...picks.vfx, ...picks.search].map((p) => p.glyph));
const glyphs = Object.fromEntries([...used].map((k) => [k, GLYPHS[k]]));

fs.writeFileSync(path.join(out, 'data.js'), `// Made by tools/make-data.mjs from the site's own source. Do not edit by hand.\nwindow.DATA = ${JSON.stringify({ models, picks, animations, skills, icons, glyphs }, null, 1)};\n`);

// ---- libraries and the site's own code that puts a motion on another skeleton
fs.writeFileSync(path.join(out, 'js/retarget.js'), `// Copy of src/lib/retarget.ts from the site, types removed.\n${stripTypeScriptTypes(fs.readFileSync(src('lib/retarget.ts'), 'utf8'))}`);
const three3 = path.join(site, 'node_modules/three');
const lib = (from, to) => { const t = path.join(out, 'vendor/three', to); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(three3, from), t); };
for (const f of fs.readdirSync(path.join(three3, 'build')).filter((f) => /^three\.(module|core)(\.min)?\.js$/.test(f))) lib(`build/${f}`, `build/${f}`);
for (const f of ['loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js', 'environments/RoomEnvironment.js']) lib(`examples/jsm/${f}`, `addons/${f}`);
lib('LICENSE', 'LICENSE');
if (process.argv[3]) fs.copyFileSync(process.argv[3], path.join(out, 'vendor/gsap.min.js'));
console.log(`${copied.size} site files, ${Object.keys(icons).length} icons; models ${list.length}, picks ${all.length}, clips ${animations.total} (${animations.download3d} in 3D), skills ${skills.total}`);
