import assert from 'node:assert/strict';
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { test } from 'node:test';
import {
  calmClip,
  clipLabel,
  clipLabels,
  clipOf,
  countByCategory,
  featuredOrder,
  fiberSnippet,
  filtersFrom,
  formatBytes,
  formatSeconds,
  htmlSnippet,
  inCategory,
  isFiltered,
  isNonCommercial,
  LEADS,
  liveTurn,
  matchModels,
  metres,
  MODEL_CATEGORIES,
  modelFile,
  modelPages,
  MODELS_PER_PAGE,
  neighbour,
  POP_ROOM,
  posterClip,
  posterFile,
  PREVIEW_MOTIONS,
  previewPose,
  restBefore,
  shortCount,
  SHOWCASE,
  startMotion,
  threeSnippet,
} from '../src/lib/models3d.ts';

const publicDir = new URL('../public/', import.meta.url);
const at = (path) => new URL(`.${path}`, publicDir);
const MODELS = JSON.parse(readFileSync(new URL('../src/data/models3d.json', import.meta.url), 'utf8'));
const FEATURED = featuredOrder(MODELS);
const filters = (query = '') => filtersFrom(new URLSearchParams(query));
const ids = (list) => list.map((m) => m.id);

test('every model has its own id, a name, a known category and sound numbers', () => {
  assert.ok(MODELS.length > 0);
  assert.equal(new Set(ids(MODELS)).size, MODELS.length);
  const categories = new Set(MODEL_CATEGORIES.map((c) => c.id));
  for (const m of MODELS) {
    assert.match(m.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(m.name.trim(), m.id);
    assert.ok(categories.has(m.category), `${m.id}: ${m.category}`);
    assert.ok(m.tris > 0 && Number.isInteger(m.clips), m.id);
    assert.ok(m.dims.length === 3 && m.dims.every((n) => Number.isFinite(n) && n >= 0), m.id);
  }
});

test('every file is a complete GLB of the listed size, under 25 MB, with everything inside', () => {
  for (const m of MODELS) {
    const path = at(modelFile(m.id));
    assert.ok(existsSync(path), `${m.id}.glb is missing`);
    const { size } = statSync(path);
    assert.equal(size, m.size, `${m.id}: the listed size is out of date`);
    assert.ok(size < 25 * 1024 * 1024, `${m.id} is too large for Cloudflare Pages`);
    const data = readFileSync(path);
    assert.equal(data.toString('latin1', 0, 4), 'glTF', m.id);
    assert.equal(data.readUInt32LE(4), 2, m.id);
    assert.equal(data.readUInt32LE(8), size, `${m.id} is cut short`);
    assert.equal(data.toString('latin1', 16, 20), 'JSON', m.id);
    let end = 12;
    while (end < size) end += 8 + data.readUInt32LE(end);
    assert.equal(end, size, `${m.id}: its parts do not add up`);
    const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
    assert.ok(gltf.meshes?.length, `${m.id} has no mesh`);
    const outside = [...(gltf.images ?? []), ...(gltf.buffers ?? [])].filter((x) => x.uri && !x.uri.startsWith('data:'));
    assert.deepEqual(outside, [], `${m.id} needs other files`);
    assert.equal(gltf.animations?.length ?? 0, m.clips, `${m.id}: animations`);
    assert.equal(!!gltf.skins?.length, m.rigged, `${m.id}: rigged`);
  }
});

test('every model has a WebP picture', () => {
  const missing = MODELS.filter((m) => !existsSync(at(posterFile(m.id))));
  assert.deepEqual(ids(missing), []);
  for (const m of MODELS) {
    const head = Buffer.alloc(12);
    const file = openSync(at(posterFile(m.id)), 'r');
    readSync(file, head, 0, 12, 0);
    closeSync(file);
    assert.equal(`${head.toString('latin1', 0, 4)}${head.toString('latin1', 8, 12)}`, 'RIFFWEBP', m.id);
  }
});

test('credits are complete and link to the right licence', () => {
  for (const { id, credit } of MODELS) {
    if (!credit) continue;
    for (const key of ['title', 'author', 'licence', 'url', 'licenceUrl']) assert.ok(credit[key]?.trim(), `${id}: ${key}`);
    assert.ok(credit.url.startsWith('https://') && credit.licenceUrl.startsWith('https://'), id);
    if (credit.licence.startsWith('CC BY')) {
      const [, kind, version] = credit.licence.match(/^CC (BY(?:-NC)?(?:-SA)?) (\d\.\d)$/) ?? [];
      assert.ok(version, `${id}: ${credit.licence}`);
      assert.ok(credit.licenceUrl.startsWith(`https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`), id);
      assert.equal(isNonCommercial(credit), kind.includes('NC'), id);
    }
  }
});

test('models named in the code exist, in the right category', () => {
  const find = new Map(MODELS.map((m) => [m.id, m]));
  for (const id of SHOWCASE) {
    assert.ok(find.has(id), id);
    assert.ok(find.get(id).size < 3_200_000, `${id} is too large to load by itself`);
  }
  assert.equal(new Set(SHOWCASE).size, SHOWCASE.length);
  for (const [category, leads] of Object.entries(LEADS)) for (const id of leads) assert.equal(find.get(id)?.category, category, id);
});

test('the featured order keeps every model, and page 1 shows all categories', () => {
  assert.deepEqual(ids(FEATURED).sort(), ids(MODELS).sort());
  const first = countByCategory(FEATURED.slice(0, MODELS_PER_PAGE));
  assert.equal(first.size, MODEL_CATEGORIES.length);
  assert.ok(Math.max(...first.values()) <= 2);
  for (let i = 0; i < FEATURED.length; i += MODELS_PER_PAGE) {
    const page = FEATURED.slice(i, i + MODELS_PER_PAGE);
    if (page.length > 4) assert.ok(countByCategory(page).size >= 3, `page ${i / MODELS_PER_PAGE + 1} is all alike`);
  }
  assert.deepEqual(featuredOrder([]), []);
});

test('filters read the address and ignore what they do not know', () => {
  assert.deepEqual(filters(), { query: '', category: '', animated: false, rigged: false, textured: false, weight: '', sort: 'featured' });
  assert.deepEqual(filters('category=nope&weight=heavy&sort=random&animated=yes'), filters());
  assert.equal(isFiltered(filters('sort=name&page=3')), false);
  assert.equal(isFiltered(filters('q=%20')), false);
  for (const query of ['q=cat', 'category=park', 'animated=1', 'rigged=1', 'textured=1', 'weight=light']) assert.equal(isFiltered(filters(query)), true, query);
});

test('each filter keeps only what fits, and they add up', () => {
  const check = (query, fits) => {
    const found = matchModels(FEATURED, filters(query));
    assert.ok(found.length > 0, query);
    assert.equal(found.length, MODELS.filter(fits).length, query);
    assert.ok(found.every(fits), query);
  };
  check('', () => true);
  check('animated=1', (m) => m.clips > 0);
  check('rigged=1', (m) => m.rigged);
  check('textured=1', (m) => m.textured);
  check('weight=light', (m) => m.size < 1_000_000);
  check('weight=lowpoly', (m) => m.tris < 5000);
  check('animated=1&weight=light', (m) => m.clips > 0 && m.size < 1_000_000);
  const park = inCategory(FEATURED, 'park');
  assert.ok(park.length > 0 && park.every((m) => m.category === 'park'));
  assert.equal(inCategory(FEATURED, '').length, MODELS.length);
});

test('search finds names first, then categories, and says so when nothing fits', () => {
  assert.equal(matchModels(FEATURED, filters('q=city taxi'))[0].id, 'city-taxi');
  assert.ok(matchModels(FEATURED, filters('q=taxi')).some((m) => m.id === 'city-taxi'));
  const park = matchModels(FEATURED, filters('q=park'));
  assert.match(park[0].name, /park/i);
  assert.ok(park.some((m) => m.category === 'park' && !/park/i.test(m.name)));
  assert.deepEqual(matchModels(FEATURED, filters('q=no-such-thing')), []);
  for (const word of ['taxi', 'tree', 'bench', 'car', 'cat']) assert.ok(matchModels(FEATURED, filters(`q=${word}`)).length, word);
});

test('sorting changes the order and nothing else', () => {
  const before = ids(FEATURED);
  const inOrder = (query, value, down) => {
    const values = matchModels(FEATURED, filters(query)).map(value);
    assert.equal(values.length, MODELS.length);
    for (let i = 1; i < values.length; i++) assert.ok(down ? values[i - 1] >= values[i] : values[i - 1] <= values[i], `${query} at ${i}`);
  };
  inOrder('sort=lightest', (m) => m.size, false);
  inOrder('sort=detailed', (m) => m.tris, true);
  inOrder('sort=tallest', (m) => m.dims[1], true);
  const names = matchModels(FEATURED, filters('sort=name')).map((m) => m.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
  assert.deepEqual(ids(FEATURED), before);
});

test('pages, "load more" ranges and bad input', () => {
  const cases = [
    [[null, null, 100], { page: 1, to: 1, pages: 9, start: 0, end: 12 }],
    [['2', null, 100], { page: 2, to: 2, pages: 9, start: 12, end: 24 }],
    [['2', '4', 100], { page: 2, to: 4, pages: 9, start: 12, end: 48 }],
    [['9', '9', 100], { page: 9, to: 9, pages: 9, start: 96, end: 100 }],
    [['5', '2', 100], { page: 5, to: 5, pages: 9, start: 48, end: 60 }],
    [['1', '999', 100], { page: 1, to: 9, pages: 9, start: 0, end: 100 }],
    [['99', null, 30], { page: 3, to: 3, pages: 3, start: 24, end: 30 }],
    [['abc', '-1', 30], { page: 1, to: 1, pages: 3, start: 0, end: 12 }],
    [['0', '1.5', 30], { page: 1, to: 1, pages: 3, start: 0, end: 12 }],
    [['3', '3', 0], { page: 1, to: 1, pages: 1, start: 0, end: 0 }],
  ];
  for (const [input, expected] of cases) assert.deepEqual(modelPages(...input), expected, JSON.stringify(input));
});

test('previous and next go round the list', () => {
  const list = FEATURED.slice(0, 3);
  assert.equal(neighbour(list, list[0].id, 1), list[1]);
  assert.equal(neighbour(list, list[0].id, -1), list[2]);
  assert.equal(neighbour(list, list[2].id, 1), list[0]);
  assert.equal(neighbour(list, 'nope', 1), undefined);
  assert.equal(neighbour(list.slice(0, 1), list[0].id, 1), undefined);
});

test('numbers and clip names read well', () => {
  assert.deepEqual([4_096, 999_499, 999_600, 3_010_000].map(formatBytes), ['4 KB', '999 KB', '1.0 MB', '3.0 MB']);
  assert.deepEqual([940, 2000, 2540, 9949, 9950, 57121].map(shortCount), ['940', '2k', '2.5k', '9.9k', '10k', '57k']);
  assert.deepEqual([0.33, 1.5, 16.89, 101.67, 18].map(metres), ['0.33', '1.5', '16.9', '101.7', '18']);
  assert.equal(clipLabel('Cat.001|IdleCat', 0), 'Idle cat');
  assert.equal(clipLabel('human_000093', 0), 'Motion 1');
  assert.equal(clipLabel('Native Walk', 3), 'Native walk');
  assert.equal(clipLabel('LED', 0), 'LED');
  assert.equal(clipLabel('', 1), 'Motion 2');
  assert.equal(clipLabel('PropSpin', 0), 'Prop spin');
  assert.deepEqual(clipLabels(['Walk', 'A|Walk', 'Run', 'human_000093']), ['Walk', 'Walk (2)', 'Run', 'Motion 4']);
});

test('the calmest clip comes first', () => {
  const cases = [
    [['Eating', 'Idle_2_HeadLow', 'Idle'], 2],
    [['Native Idle', 'Walk', 'Idle'], 2],
    [['Walk', 'Cat.001|IdleCat'], 1],
    [['Flap', 'Sway'], 1],
    [['Doors', 'Drive'], 1],
    [['Drive', 'Idle'], 1],
    [['Run', 'Walk'], 0],
    [['human_000093'], 0],
    [[], 0],
  ];
  for (const [names, at] of cases) assert.equal(calmClip(names), at, names.join());
});

test('a model with clips starts moving, one without does not, and less motion means none', () => {
  assert.deepEqual(startMotion(['Walk', 'Idle'], false), { motion: 'clip:1', on: true });
  assert.deepEqual(startMotion(['Walk', 'Idle'], true), { motion: 'clip:1', on: false });
  assert.deepEqual(startMotion([], false), { motion: 'turntable', on: false });
  assert.deepEqual(startMotion([], true), { motion: 'turntable', on: false });
  assert.equal(clipOf('clip:12'), 12);
  for (const { id } of PREVIEW_MOTIONS) assert.equal(clipOf(id), -1);
});

test('the motions of the viewer start at rest and stay within the room the camera leaves', () => {
  for (const id of ['turntable', 'float']) assert.deepEqual(previewPose(id, 0), { turn: 0, lift: 0, scale: 1 }, id);
  assert.ok(Math.abs(previewPose('turntable', 7).turn - Math.PI) < 1e-9);
  assert.ok(previewPose('pop', 0).scale < 0.01);
  assert.equal(previewPose('pop', 2).scale, 1);
  for (const { id } of PREVIEW_MOTIONS) {
    for (let t = 0; t < 30; t += 0.02) {
      const { turn, lift, scale } = previewPose(id, t);
      assert.ok(turn >= 0 && turn < Math.PI * 2, `${id} at ${t}`);
      assert.ok(lift >= 0 && lift <= 1, `${id} at ${t}`);
      assert.ok(scale > 0 && scale <= 1 + POP_ROOM, `${id} at ${t}`);
    }
  }
});

test('every clip in the files has a readable name of its own', () => {
  for (const m of MODELS.filter((x) => x.clips > 0)) {
    const data = readFileSync(at(modelFile(m.id)));
    const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
    const labels = clipLabels(gltf.animations.map((a) => a.name ?? ''));
    assert.equal(new Set(labels).size, labels.length, m.id);
    for (const label of labels) assert.doesNotMatch(label, /\d{4}|[_|]/, `${m.id}: ${label}`);
  }
});

test('the code to copy names the file, and plays an animation only when there is one', () => {
  const still = { id: 'city-taxi', clips: 0 };
  const moving = { id: 'dan-the-robot', clips: 20 };
  assert.match(threeSnippet(still), /^\/\/ Put city-taxi\.glb.*\nimport \{ GLTFLoader \}/);
  assert.match(threeSnippet(still), /loadAsync\('\/city-taxi\.glb'\)/);
  assert.doesNotMatch(threeSnippet(still), /AnimationMixer/);
  assert.match(threeSnippet(moving), /import \* as THREE from 'three';[\s\S]*AnimationMixer/);
  assert.match(fiberSnippet(still), /export function CityTaxi\(props\)/);
  assert.doesNotMatch(fiberSnippet(still), /useAnimations/);
  assert.match(fiberSnippet(moving), /export function DanTheRobot\(props\)[\s\S]*useAnimations|useAnimations[\s\S]*DanTheRobot/);
});

test('the HTML code names the file, escapes the name, and plays only what moves', () => {
  const moving = htmlSnippet({ id: 'dan-the-robot', name: 'Dan the robot', clips: 20 });
  assert.match(moving, /src="dan-the-robot\.glb"/);
  assert.match(moving, /alt="Dan the robot"/);
  assert.match(moving, /\n {2}autoplay\n/);
  const still = htmlSnippet({ id: 'sign', name: 'A "big" <sign> & post', clips: 0 });
  assert.doesNotMatch(still, /autoplay/);
  assert.match(still, /alt="A &quot;big&quot; &lt;sign> &amp; post"/);
});

test('non-commercial licences are told apart', () => {
  for (const licence of ['CC BY-NC 4.0', 'CC BY-NC-SA 4.0']) assert.equal(isNonCommercial({ licence }), true, licence);
  for (const licence of ['CC BY 4.0', 'CC BY 3.0', 'CC0', 'MIT']) assert.equal(isNonCommercial({ licence }), false, licence);
});

test('live models start exactly as their picture shows them', () => {
  for (const sway of [true, false]) {
    assert.equal(liveTurn(0, sway), 0);
    // No jerk in the first frame, none when the gentle start ends.
    assert.ok(Math.abs(liveTurn(0.016, sway)) < 0.002);
    for (let t = 0; t < 40; t += 0.02) assert.ok(Math.abs(liveTurn(t + 0.02, sway) - liveTurn(t, sway)) < 0.02, `${sway} at ${t}`);
  }
  for (let t = 0; t < 60; t += 0.1) assert.ok(Math.abs(liveTurn(t, true)) <= 0.55);
  assert.ok(liveTurn(17, false) > Math.PI * 2);
  assert.equal(posterClip(['Walk', 'Cat.001|IdleCat', 'Idle']), 1);
  assert.equal(posterClip(['Walk', 'Run']), 0);
  assert.equal(posterClip([]), 0);
});

test('large files wait longer under the mouse, and times read well', () => {
  assert.equal(restBefore(900_000), 250);
  assert.equal(restBefore(4_000_001), 700);
  assert.deepEqual([0, 1.26, 12].map(formatSeconds), ['0.0 s', '1.3 s', '12.0 s']);
});
