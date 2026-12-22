import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockedUrl, createSafeFetch } from '../server/net.js';
import { createComponentFinder } from '../server/components.js';
import { LLMS, makeTools, okFetch, source, textOf } from './helpers.mjs';

const URLS = ['https://good.example/llms.txt', 'https://other.example/r/index.json'];
const redirect = (to) => new Response(null, { status: 302, headers: { location: to } });

test('only listed addresses are fetched', async () => {
  let calls = 0;
  const f = createSafeFetch({ urls: URLS, fetch: async () => { calls += 1; return new Response('ok'); } });
  assert.equal(await f(URLS[0]), 'ok');
  for (const bad of ['https://good.example/other', 'http://good.example/llms.txt', 'https://evil.example/', 'http://169.254.169.254/latest/meta-data', 'http://localhost:5432', 'file:///etc/passwd']) {
    await assert.rejects(f(bad), BlockedUrl, bad);
  }
  assert.equal(calls, 1);
});

test('a redirect may only go to a listed host over https', async () => {
  for (const to of ['https://evil.example/llms.txt', 'http://good.example/llms.txt', 'https://169.254.169.254/', 'https://127.0.0.1/', 'https://good.example:8443/', 'https://good.example@evil.example/', 'https://good.example.evil.example/', 'file:///etc/passwd']) {
    const seen = [];
    const f = createSafeFetch({ urls: URLS, fetch: async (u) => { seen.push(u); return seen.length === 1 ? redirect(to) : new Response('secret'); } });
    await assert.rejects(f(URLS[0]), BlockedUrl, to);
    assert.equal(seen.length, 1, `${to} was fetched`);
  }
  const ok = createSafeFetch({ urls: URLS, fetch: async (u) => (u.includes('www.') ? new Response('moved') : redirect('https://www.good.example/llms.txt')) });
  assert.equal(await ok(URLS[0]), 'moved');
  const loop = createSafeFetch({ urls: URLS, fetch: async () => redirect('/llms.txt') });
  await assert.rejects(loop(URLS[0]), /too many redirects/);
});

test('large, slow and failing answers are given up on', async () => {
  const big = createSafeFetch({ urls: URLS, maxBytes: 1000, fetch: async () => new Response('x'.repeat(1001)) });
  await assert.rejects(big(URLS[0]), /too large/);
  const declared = createSafeFetch({ urls: URLS, maxBytes: 1000, fetch: async () => new Response('x', { headers: { 'content-length': '99999' } }) });
  await assert.rejects(declared(URLS[0]), /too large/);
  const slow = createSafeFetch({ urls: URLS, timeout: 50, fetch: (_, { signal }) => new Promise((_ok, no) => { signal.addEventListener('abort', () => no(signal.reason)); }) });
  // Keeps the process busy: the abort timer alone does not.
  const busy = setTimeout(() => {}, 5000);
  try { await assert.rejects(slow(URLS[0])); } finally { clearTimeout(busy); }
  await assert.rejects(createSafeFetch({ urls: URLS, fetch: async () => new Response('', { status: 500 }) })(URLS[0]), /HTTP 500/);
});

test('real names with link and install command', async () => {
  const t = textOf(await makeTools()('find_components', { query: 'hero' }));
  assert.match(t, /- Hero Video Dialog: A hero video dialog component\.\n {2}https:\/\/magicui\.design\/docs\/components\/hero-video-dialog\n {2}npx shadcn@latest add @magicui\/hero-video-dialog/);
  assert.doesNotMatch(t, /evil\.example|Hero Demo|Hero question/, 'other hosts, demos and FAQ pages are not components');
});

test('several words are matched together', async () => {
  const t = textOf(await makeTools()('find_components', { query: 'text animation' }));
  assert.match(t, /Text Reveal/);
  assert.doesNotMatch(t, /Bento Grid/);
});

test('one library can be chosen by id or name', async () => {
  for (const library of ['mantine', 'Mantine', 'https://mantine.dev']) assert.match(textOf(await makeTools()('find_components', { query: 'table', library })), /^1 component matches "table" in Mantine/);
  const r = await makeTools()('find_components', { query: 'table', library: 'http://169.254.169.254/' });
  assert.equal(r.isError, true);
  assert.match(textOf(r), /Libraries that can be searched: shiny-ui, magic-ui, mantine/);
});

test('a library that cannot be read is named, and no match is not claimed for it', async () => {
  const f = async (u) => (u.includes('mantine') ? new Response('', { status: 503 }) : okFetch(u));
  assert.match(textOf(await makeTools({ fetch: f })('find_components', { query: 'hero' })), /Could not be read right now: Mantine/);
  const none = textOf(await makeTools({ fetch: async () => { throw new Error('offline'); } })('find_components', { query: 'hero' }));
  assert.match(none, /no component list could be read right now\. This is not a "nothing fits" answer/);
});

test('a list in an unknown format counts as unreadable', async () => {
  const t = textOf(await makeTools({ fetch: async (u) => (u.includes('mantine') ? new Response('<html>new site</html>') : okFetch(u)) })('find_components', { query: 'hero' }));
  assert.match(t, /Could not be read right now: Mantine/);
});

test('lists are kept for hours and an old list beats none', async () => {
  let t = 0;
  let calls = 0;
  let broken = false;
  const f = async (u) => { calls += 1; return broken ? new Response('', { status: 500 }) : new Response(LLMS[u]); };
  const finder = createComponentFinder({ library: { ...source().library, sources: source().library.sources.slice(1) }, fetch: f, now: () => t });
  await finder.find('table');
  t += 5 * 3600_000;
  await finder.find('table');
  assert.equal(calls, 2);
  broken = true;
  t += 2 * 3600_000;
  const r = await finder.find('table');
  assert.equal(calls, 4);
  assert.equal(r.full.length, 1);
  assert.deepEqual(r.failed, []);
});
