import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools, row, rows, startMock, textOf } from './helpers.mjs';
import { createLiveSource } from '../server/live.js';
import { overlay } from '../scripts/mock-data-api.mjs';

const MIN = 60_000;

test('reads once, then answers from memory for five minutes, then sees new rows', async () => {
  const mock = await startMock();
  let t = Date.now();
  const load = mock.source({ now: () => t });
  try {
    await Promise.all([load(), load(), load()]);
    assert.equal((await mock.stats()).public_tools, 1, 'callers at the same moment share one read');
    await mock.control('add-row', { table: 'public_tools', row: { title: 'Fresh Tool', url: 'https://fresh.example' } });
    t += 4 * MIN;
    assert.ok(!(await load()).tables.public_tools.some((r) => r.title === 'Fresh Tool'));
    t += 2 * MIN;
    const c = await load();
    assert.ok(c.tables.public_tools.some((r) => r.title === 'Fresh Tool'));
    assert.deepEqual([c.missing, c.stale], [[], []]);
    assert.equal((await mock.stats())['token/anonymous'], 1, 'the token is reused');
  } finally { await mock.close(); }
});

test('a new row reaches find_tools', async () => {
  const mock = await startMock();
  let t = Date.now();
  const call = makeTools({ loadLive: mock.source({ now: () => t }) });
  try {
    assert.match(textOf(await call('find_tools', { need: 'zeppelin simulator' })), /^Nothing/);
    await mock.control('add-row', { row: { title: 'Zeppelin Lab', url: 'https://zep.example', description: 'A zeppelin simulator.' } });
    t += 6 * MIN;
    assert.match(textOf(await call('find_tools', { need: 'zeppelin simulator' })), /Zeppelin Lab/);
  } finally { await mock.close(); }
});

test('when a refresh fails the last good copy answers, and says how old it is', async () => {
  const mock = await startMock();
  let t = Date.now();
  const load = mock.source({ now: () => t });
  const call = makeTools({ loadLive: load });
  try {
    await load();
    await mock.control('down', {});
    t += 6 * MIN;
    const text = textOf(await call('find_tools', { need: 'icons' }));
    assert.match(text, /Free Icons Co/);
    assert.match(text, /could not be refreshed\. This answer uses the copy from \d{4}-/);
    // Back up: picked up again without waiting five minutes.
    await mock.control('down', { down: false });
    t += MIN;
    assert.doesNotMatch(textOf(await call('find_tools', { need: 'icons' })), /NOTE/);
  } finally { await mock.close(); }
});

test('database down from the start: built-in lists answer, and "nothing fits" is never claimed', async () => {
  const mock = await startMock();
  const call = makeTools({ loadLive: mock.source() });
  try {
    await mock.control('down', {});
    const hit = textOf(await call('find_tools', { need: 'game sound effects' }));
    assert.match(hit, /Boomkit/);
    assert.match(hit, /^NOTE: the live part of the catalog .* is unavailable/);
    const half = textOf(await call('find_tools', { need: 'purple sound effects' }));
    assert.match(half, /^NOTE: .*\n\nThese entries cover part of/);
    assert.doesNotMatch(half, /No clean match|nothing fits/i);
    const miss = textOf(await call('find_tools', { need: 'icons' }));
    assert.match(miss, /^NOTE: .* is unavailable .*\nCould not check the whole catalog/);
    assert.doesNotMatch(miss, /nothing|No clean match/i);
    for (const [name, args] of [['get_tool', { id: 'nope' }], ['list_categories', {}]]) assert.match(textOf(await call(name, args)), /unavailable/);
  } finally { await mock.close(); }
});

test('a missing github_picks or ai_skills table is not a failure', async () => {
  const mock = await startMock({ public_tools: rows(), github_picks: null, ai_skills: null });
  try {
    const c = await mock.source()();
    assert.deepEqual([c.missing, c.stale], [[], []]);
    assert.equal(c.tables.public_tools.length, rows().length);
  } finally { await mock.close(); }
});

test('one broken extra table leaves the others working and is named', async () => {
  const mock = await startMock();
  try {
    await mock.control('down', { tables: ['ai_skills'] });
    const c = await mock.source()();
    assert.deepEqual(c.missing, ['ai_skills']);
    assert.ok(c.tables.public_tools.length);
    const text = textOf(await makeTools({ loadLive: async () => c })('find_tools', { need: 'biryani recipe' }));
    assert.match(text, /^NOTE: .*newly added AI skills\) is unavailable/);
    assert.doesNotMatch(text, /nothing/i);
  } finally { await mock.close(); }
});

test('an empty main table counts as a failure, not as an empty catalog', async () => {
  const mock = await startMock({ public_tools: [] });
  try { assert.deepEqual((await mock.source()()).missing, ['public_tools']); } finally { await mock.close(); }
});

test('a database that never answers is given up on', async () => {
  const mock = await startMock();
  try {
    await mock.control('down', { mode: 'hang' });
    const started = Date.now();
    assert.ok((await mock.source({ timeout: 100 })()).missing.includes('public_tools'));
    assert.ok(Date.now() - started < 1500);
  } finally { await mock.close(); }
});

test('after a failure the database is not asked again at once', async () => {
  const mock = await startMock();
  try {
    await mock.control('down', {});
    const load = mock.source();
    for (let i = 0; i < 5; i += 1) await load();
    const s = await mock.stats();
    assert.ok(s['token/anonymous'] <= 5, `asked ${s['token/anonymous']} times`);
  } finally { await mock.close(); }
});

test('an expired token is replaced once', async () => {
  let token = 'old';
  let asked = 0;
  const f = async (url, init) => {
    if (url.endsWith('/token/anonymous')) { asked += 1; return Response.json({ token: asked === 1 ? 'old' : (token = 'new'), expires_at: Date.now() / 1000 + 900 }); }
    return init.headers.authorization === 'Bearer new' ? Response.json([row({ title: 'A' })]) : new Response('{}', { status: 401 });
  };
  const c = await createLiveSource({ apiUrl: 'https://db.example', authUrl: 'https://auth.example', fetch: f })();
  assert.deepEqual(c.missing, []);
  assert.equal(token, 'new');
});

test('without addresses set, the live part is reported as missing', async () => {
  assert.equal((await createLiveSource({})()).missing.length, 3);
});

test('the mock lays facts over rows by url', () => {
  const { rows: out, applied } = overlay(
    [{ url: 'https://a.example', description: 'old', tags: [] }, { url: 'https://b.example', tags: ['x'] }],
    [{ url: 'https://a.example', description: 'new', tags: ['t'], pricing: 'free', use_cases: ['u'], component_types: [], license: null }],
  );
  assert.equal(applied, 1);
  assert.deepEqual([out[0].description, out[0].pricing, out[0].tags, out[0].license], ['new', 'free', ['t'], null]);
  assert.deepEqual([out[1].pricing, out[1].use_cases], ['unknown', []]);
});

test('the mock replaces wrong tags with the corrected list, and fills only empty ones', () => {
  const { rows: out } = overlay(
    [{ url: 'https://a.example', tags: ['wrong', 'kept'] }, { url: 'https://b.example', tags: [] }, { url: 'https://c.example', tags: ['own'] }],
    [{ url: 'https://a.example', tags_replace: ['kept', 'new'] }, { url: 'https://b.example', tags_replace: ['x'] }, { url: 'https://c.example', tags: ['ignored'] }],
  );
  assert.deepEqual(out.map((r) => r.tags), [['kept', 'new'], [], ['own']]);
});
