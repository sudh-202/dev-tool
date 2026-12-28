// Search on GitHub picks and AI skills, link checks, and approving what people send in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { linkKey, parseRepo, repoFromLink, safeHttps } from '../src/lib/links.ts';
import { normalizeText, searchItems } from '../src/lib/search.ts';
import { AlreadyPublicError, approve, cleanInput, samePublicItem, toPickInput, toSkillInput } from '../src/lib/submissions.ts';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES } from '../src/data/githubPicks.ts';

const items = [
  { repo: 'someone/build-tool', name: 'Builder', text: ['Builds things quickly', 'Teams'] },
  { repo: '21ar/open-ui', name: 'Open UI', text: ['Ready-made buttons and forms', 'Website makers'] },
  { repo: 'acme/kit', name: 'Kit', text: ['An open set of UI parts', 'Designers'] },
  { repo: 'robo/Arm-Control', name: 'Arm control', text: ['Move a robot arm', 'Robotics students'] },
];
const find = (q, list = items) => searchItems(q, list, (x) => ({ repo: x.repo, names: [x.name], text: x.text })).map((x) => x.repo);

test('search: hyphens, spaces, letter case and accents make no difference', () => {
  for (const q of ['open ui', 'open-ui', 'Open UI', 'OPENUI', 'openui', '21ar/open-ui', ' open   ui ']) assert.equal(find(q)[0], '21ar/open-ui', q);
  assert.equal(normalizeText('Café-Bar_2.0'), 'cafe bar 2 0');
});

test('search: every word has to match, in any order and any field', () => {
  assert.deepEqual(find('forms open'), ['21ar/open-ui']);
  assert.deepEqual(find('robot students'), ['robo/Arm-Control']);
  assert.deepEqual(find('robot buttons'), []);
  assert.deepEqual(find('ui open'), ['21ar/open-ui', 'acme/kit'], 'a name match comes before a text match');
  assert.ok(!find('ui').includes('someone/build-tool'), '"ui" does not match inside "build"');
});

test('search: a role is found from its start only', () => {
  const byRole = (q) => searchItems(q, ['Composer', 'Talking characters'], (role) => ({ names: ['X'], text: [], starts: [role] }));
  assert.deepEqual(byRole('compos'), ['Composer']);
  assert.deepEqual(byRole('characters'), ['Talking characters']);
  assert.deepEqual(byRole('pose'), []);
});

test('search: a pasted GitHub link finds that repo or that owner', () => {
  for (const q of ['https://github.com/21ar/open-ui', 'github.com/21AR/Open-UI/', 'https://github.com/21ar/open-ui/tree/main/src?x=1#readme', 'git@github.com:21ar/open-ui.git']) {
    assert.deepEqual(find(q), ['21ar/open-ui'], q);
  }
  assert.deepEqual(find('https://github.com/21ar'), ['21ar/open-ui']);
  assert.deepEqual(find('https://github.com/not/here'), []);
});

test('search: nothing typed shows everything in its own order', () => {
  assert.deepEqual(find('  '), items.map((x) => x.repo));
  assert.deepEqual(find('!!'), items.map((x) => x.repo));
});

test('search: every built-in repo is found by its own name, link and spaced name', () => {
  const all = GITHUB_COLLECTIONS.flatMap((c) => c.repos).map((p) => ({ repo: p.repo, name: p.name, text: [p.what, p.bestFor, ...p.tags] }));
  for (const p of all) {
    for (const q of [p.name, p.repo, `https://github.com/${p.repo}`, p.repo.split('/')[1].replace(/[-_]/g, ' ')]) {
      assert.ok(find(q, all).includes(p.repo), `${q} should find ${p.repo}`);
    }
  }
  for (const p of GITHUB_COLLECTIONS.flatMap((c) => c.repos)) assert.ok(PICK_CATEGORIES[p.category], p.repo);
});

test('links: only normal https pages get through', () => {
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'http://a.com', '//a.com', 'data:text/html,x', 'https://user:pass@a.com', 'https://a b.com', 'https://localhost', '', null, undefined, ' javascript:alert(1)//https://a.com']) {
    assert.equal(safeHttps(bad), null, String(bad));
  }
  assert.equal(safeHttps(' https://a.com/x?y=1 '), 'https://a.com/x?y=1');
});

test('links: the repo name comes out as owner/name', () => {
  for (const ok of ['21ar/open-ui', 'https://github.com/21ar/open-ui', 'http://www.github.com/21ar/open-ui/', 'https://github.com/21ar/open-ui.git', 'https://github.com/21ar/open-ui/blob/main/a/b.md']) {
    assert.equal(parseRepo(ok), '21ar/open-ui', ok);
  }
  for (const bad of ['https://gitlab.com/a/b', 'https://github.com/21ar', 'https://github.com/topics/ui', 'a/b/c', 'nothing', '../..', '', null]) assert.equal(parseRepo(bad), null, String(bad));
  assert.equal(repoFromLink('a/b'), null);
  assert.equal(linkKey('https://www.Example.com/A/'), linkKey('http://example.com/a'));
});

const sent = (over = {}) => ({
  kind: 'skill', url: 'https://github.com/21ar/open-ui', repo: null, name: ' Open UI ', what: 'x', best_for: '', category: 'design', language: null,
  tags: [], agents: ['claude'], publisher: '', install: null, note: 'please', official: true, user_email: 'asha@example.com', status: 'pending', submitted_at: 't1', ...over,
});

test('input: trimmed, repo and publisher filled in, problems said in plain words', () => {
  const c = cleanInput(sent());
  assert.equal(c.name, 'Open UI');
  assert.equal(c.repo, '21ar/open-ui');
  assert.equal(c.publisher, '21ar');
  assert.equal(cleanInput(sent({ url: 'https://www.example.com/skill' })).publisher, 'example.com');
  assert.equal(cleanInput(sent({ kind: 'repo', url: 'https://github.com/21ar/open-ui/tree/main' })).url, 'https://github.com/21ar/open-ui');
  assert.throws(() => cleanInput(sent({ url: 'javascript:alert(1)' })), /https:\/\//);
  assert.throws(() => cleanInput(sent({ agents: [] })), /agent/);
  assert.throws(() => cleanInput(sent({ name: ' ' })), /name/);
  assert.throws(() => cleanInput(sent({ kind: 'repo', url: 'https://gitlab.com/a/b' })), /owner\/name/);
});

test('public copies: never official, and nothing about the sender', () => {
  const s = toSkillInput(cleanInput(sent()));
  const r = toPickInput(cleanInput(sent({ kind: 'repo' })));
  assert.equal(s.official, false);
  for (const copy of [s, r]) for (const k of ['note', 'user_email', 'user_name', 'user_id', 'status']) assert.ok(!(k in copy), k);
});

test('same item: repos by name, skills by link', () => {
  assert.ok(samePublicItem('repo', { repo: 'A/B', url: '' }, { repo: 'a/b', url: 'x' }));
  assert.ok(!samePublicItem('repo', { repo: null, url: 'x' }, { repo: null, url: 'x' }));
  assert.ok(samePublicItem('skill', { url: 'https://a.com/x/' }, { url: 'https://A.com/x' }));
});

const steps = (over = {}) => {
  const log = [];
  return {
    log,
    unchanged: async () => true,
    publish: async (i) => void log.push(['publish', i.name]),
    markApproved: async () => void log.push(['mark']),
    ...over,
  };
};

test('approve: publishes with the edits, then marks', async () => {
  const s = steps();
  assert.deepEqual(await approve(sent(), { name: 'Better name' }, s), { alreadyPublic: false });
  assert.deepEqual(s.log, [['publish', 'Better name'], ['mark']]);
});

test('approve: when only the marking fails, a second try works', async () => {
  let isPublic = false;
  let markFails = true;
  let marked = 0;
  const s = steps({
    publish: async () => {
      if (isPublic) throw new AlreadyPublicError('already there');
      isPublic = true;
    },
    markApproved: async () => {
      if (markFails) throw new Error('no connection');
      marked += 1;
    },
  });
  await assert.rejects(approve(sent(), {}, s), /public now.*Press Approve again/);
  markFails = false;
  assert.deepEqual(await approve(sent(), {}, s), { alreadyPublic: true });
  assert.equal(marked, 1);
});

test('approve: nothing is marked when publishing fails, nothing is published when the sender changed it', async () => {
  const a = steps({ publish: async () => { throw new Error('down'); } });
  await assert.rejects(approve(sent(), {}, a), /down/);
  assert.deepEqual(a.log, []);
  const b = steps({ unchanged: async () => false });
  await assert.rejects(approve(sent(), {}, b), /changed or took back/);
  assert.deepEqual(b.log, []);
  const c = steps();
  await assert.rejects(approve(sent({ url: 'javascript:alert(1)' }), {}, c), /https/);
  assert.deepEqual(c.log, []);
});

test('"unity" does not find a "community"', () => {
  const list = [{ n: 'Manim', r: 'ManimCommunity/manim' }, { n: 'MCP for Unity', r: 'CoplayDev/unity-mcp' }];
  assert.deepEqual(searchItems('unity', list, (x) => ({ repo: x.r, names: [x.n], text: [] })).map((x) => x.n), ['MCP for Unity']);
});
