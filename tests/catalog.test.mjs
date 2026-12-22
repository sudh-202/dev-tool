import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, isOpenSource, safeUrl, siteKey } from '../server/catalog.js';
import { clean, stem } from '../server/text.js';
import catalogSource from '../server/catalog-data.generated.js';
import { buildSource } from '../server/build-data.mjs';
import { readFile } from 'node:fs/promises';
import { row, rows, source } from './helpers.mjs';

const build = (tables = { public_tools: rows() }) => buildCatalog(source(), tables);
const byId = (list, id) => list.find((e) => e.id === id);

test('the generated file matches the lists it is made from', async () => {
  const current = await readFile(new URL('../server/catalog-data.generated.js', import.meta.url), 'utf8');
  assert.ok(await buildSource() === current, 'server/catalog-data.generated.js is out of date. Run: npm run catalog:build');
});

test('the same site in the library index and the database is one entry with both sets of facts', () => {
  const list = build();
  const shiny = list.filter((e) => siteKey(e.url).host === 'shiny.example.com');
  assert.equal(shiny.length, 1);
  const [e] = shiny;
  assert.equal(e.id, 'shiny-ui');
  assert.equal(e.kind, 'ui-library');
  assert.equal(e.pricing, 'freemium');
  assert.equal(e.pricing_note, 'Free components; Pro is paid');
  assert.equal(e.license, 'MIT');
  assert.equal(e.avoid, 'Dense app screens.');
  assert.deepEqual(e.component_types, ['hero sections']);
  assert.equal(e.install, 'npx shadcn@latest add @shiny/hero', 'a real command beats "See component page"');
  assert.equal(e.checked_at, '2026-02-01');
});

test('a repo listed twice is one entry, whatever the letter case', () => {
  const sims = build().filter((e) => e.name === 'Sim Lab');
  assert.equal(sims.length, 1);
  assert.ok(sims[0].tags.includes('physics') && sims[0].tags.includes('gpu'));
});

test('different products on a shared host stay apart', () => {
  assert.equal(build().filter((e) => e.url.startsWith('https://labs.google')).length, 2);
});

test('film rows and links that are not http are dropped', () => {
  const list = build();
  assert.ok(!list.some((e) => /film/i.test(e.name) || e.name === 'Bad Link'));
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://a.example', 'https://u:p@a.example', 'https://a.example/ x', 'https://localhost', 'nope', '', null, 7]) assert.equal(safeUrl(bad), null, String(bad));
  assert.equal(safeUrl(' https://a.example/b '), 'https://a.example/b');
});

test('only known columns leave the database', () => {
  const secret = 'SECRET-VALUE';
  const list = buildCatalog(source(), {
    public_tools: [row({ title: 'A', url: 'https://a.example', owner_email: secret, internal_notes: secret, logo_url: secret, source_url: secret, id: secret })],
    github_picks: [{ repo: 'a/b', name: 'B', what: 'b', best_for: '', category: 'other', tags: [], owner_email: secret, id: secret }],
    ai_skills: [{ name: 'C', url: 'https://c.example', what: 'c', best_for: '', category: 'design', agents: ['claude'], owner_email: secret }],
  });
  assert.equal(list.filter((e) => ['A', 'B', 'C'].includes(e.name)).length, 3);
  assert.ok(!JSON.stringify(list).includes(secret));
});

test('rows without the new columns work', () => {
  const e = byId(build({ public_tools: [{ title: 'Old Row', url: 'https://old.example', description: null, category: null, tags: null }] }), 'old-row');
  assert.equal(e.pricing, 'unknown');
  assert.deepEqual(e.use_cases, []);
  assert.equal(e.checked_at, null);
});

test('an open-source licence makes a repo free; other licences and websites do not', () => {
  const list = build();
  assert.equal(byId(list, 'boomkit').pricing, 'free');
  assert.equal(byId(list, 'boomkit').license, 'MIT');
  assert.equal(byId(list, 'closed-thing').pricing, 'unknown');
  assert.equal(byId(list, 'sim-lab').pricing, 'unknown');
  for (const l of ['MIT', 'Apache-2.0', 'BSD-3-Clause', 'GPL-3.0', 'AGPL-3.0', 'LGPL-2.1', 'MPL-2.0', 'ISC', 'Unlicense', 'Apache License 2.0']) assert.ok(isOpenSource(l), l);
  for (const l of [null, '', 'NOASSERTION', 'Other', 'CC-BY-NC-4.0', 'MIT, models non-commercial', 'BUSL-1.1', 'Sustainable Use License', 'MIT + Commons Clause']) assert.ok(!isOpenSource(l), String(l));
});

test('ids are unique and same names get their host', () => {
  const list = build();
  assert.equal(new Set(list.map((e) => e.id)).size, list.length);
  assert.ok(byId(list, 'notes-notes-example') && byId(list, 'notes-othernotes-example'));
});

test('untrusted text is cleaned and capped', () => {
  assert.equal(clean('a\u0000b\u001b[31m\r\nc\u202e\u200bd'), 'a b [31m cd');
  assert.equal(clean('dash ‚Äî here'), 'dash — here');
  assert.equal(clean('x'.repeat(900), 100).length, 100);
  assert.equal(clean({}), '');
  const e = byId(build({ public_tools: [row({ title: 'Long\nName', url: 'https://l.example', description: 'y'.repeat(5000), tags: Array(200).fill(0).map((_, i) => `t${i}`), install: 'npm i a\nnpm i b' })] }), 'long-name');
  assert.ok(e.description.length <= 400);
  assert.ok(e.tags.length <= 25);
  assert.equal(e.install, 'npm i a\nnpm i b');
});

test('stems join word forms without merging different words', () => {
  assert.equal(stem('animated'), stem('animation'));
  assert.equal(stem('libraries'), stem('library'));
  assert.equal(stem('icons'), stem('icon'));
  assert.notEqual(stem('theme'), stem('them'));
  assert.notEqual(stem('canvas'), stem('canva'));
  assert.notEqual(stem('state'), stem('stats'));
});

test('a database row with component types counts as a UI library only when it has components', () => {
  const list = build({ public_tools: [
    row({ title: 'Kit', url: 'https://kit.example', description: 'Animated React components.', component_types: ['buttons'] }),
    row({ title: 'Cli', url: 'https://cli.example', component_types: ['charts'], install: 'npx add chart' }),
    row({ title: 'Photos', url: 'https://photos.example', description: 'Background pictures.', component_types: ['backgrounds'] }),
  ] });
  assert.deepEqual(['kit', 'cli', 'photos'].map((id) => byId(list, id).kind), ['ui-library', 'ui-library', 'website']);
});

test('one product under two endings is one entry, a look-alike name is not', () => {
  const list = build({ public_tools: [
    row({ title: 'Padly', url: 'https://padly.so' }), row({ title: 'Padly', url: 'https://www.padly.com/' }),
    row({ title: 'Kira', url: 'https://kira.dev' }), row({ title: 'Kira', url: 'https://xkira.com' }),
  ] });
  assert.equal(list.filter((e) => e.name === 'Padly').length, 1);
  assert.equal(list.filter((e) => e.name === 'Kira').length, 2);
});

test('library prices: a confirmed price in the database wins, an unknown one does not', () => {
  const src = source();
  Object.assign(src.library.sources[0], { pricing: 'paid', pricing_note: 'From the file', license: 'File licence', checkedAt: '2026-01-05' });
  const shiny = (o) => byId(buildCatalog(src, { public_tools: o ? [row({ title: 'Shiny', url: 'https://shiny.example.com', ...o })] : [] }), 'shiny-ui');
  const pick = (e) => [e.pricing, e.pricing_note, e.license, e.checked_at];
  assert.deepEqual(pick(shiny()), ['paid', 'From the file', 'File licence', '2026-01-05']);
  assert.deepEqual(pick(shiny({})), ['paid', 'From the file', 'File licence', '2026-01-05']);
  assert.deepEqual(pick(shiny({ pricing: 'unknown' })), ['paid', 'From the file', 'File licence', '2026-01-05']);
  assert.deepEqual(pick(shiny({ pricing: 'free', license: 'MIT', checked_at: '2026-02-01' })), ['free', null, 'MIT', '2026-02-01']);
});

test('every library in the index has a price', () => {
  for (const e of buildCatalog(catalogSource, {}).filter((x) => x.kind === 'ui-library')) assert.notEqual(e.pricing, 'unknown', e.id);
});
