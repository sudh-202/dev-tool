// neon-user-submissions.sql against a real Postgres: who can read and change what.
//   node --test tests/e2e/rls.test.mjs
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { USERS } from './config.mjs';
import { as, readSql, sql, startDb, stopDb } from './db.mjs';

const A = USERS.a.id;
const B = USERS.b.id;
const OWNER = USERS.admin.id;

before(() => startDb());
after(stopDb);
beforeEach(() => sql('TRUNCATE user_submissions; DELETE FROM github_picks; DELETE FROM ai_skills;'));

const code = (c) => (e) => {
  assert.equal(e.code, c, `expected ${c}, got ${e.code}: ${e.message}`);
  return true;
};
/** Adds a repo as `sub`, the way the app does. Any field can be overridden with SQL text. */
const add = (sub, over = {}) => {
  const f = { kind: `'repo'`, url: `'https://github.com/x/y'`, repo: `'x/y'`, name: `'Y'`, ...over };
  return as(sub, `INSERT INTO user_submissions (${Object.keys(f)}) VALUES (${Object.values(f)}) RETURNING id`);
};
const skill = (over = {}) => ({ kind: `'skill'`, url: `'https://example.com/skill'`, repo: 'NULL', agents: `'{claude}'`, ...over });
const one = (id) => sql(`SELECT json_build_object('status', status, 'name', name, 'sent', submitted_at IS NOT NULL, 'reviewed', reviewed_at IS NOT NULL) FROM user_submissions WHERE id = '${id}'`).then(JSON.parse);
const count = (sub) => as(sub, 'SELECT count(*) FROM user_submissions').then(Number);

test('a person reads only their own items; a visitor reads nothing', async () => {
  await add(A);
  await add(B);
  assert.equal(await count(A), 1);
  assert.equal(await count(B), 1);
  assert.equal(await count(null), 0);
  assert.equal(await count('someone_without_a_clerk_id'), 0);
});

test('the owner cannot read, change, approve or delete a private item', async () => {
  const id = await add(A);
  assert.equal(await count(OWNER), 0);
  assert.equal(await as(OWNER, `UPDATE user_submissions SET status = 'approved' WHERE id = '${id}' RETURNING id`), '');
  assert.equal(await as(OWNER, `DELETE FROM user_submissions WHERE id = '${id}' RETURNING id`), '');
  assert.equal((await one(id)).status, 'private');
});

test('the owner reads a sent item, and loses it again when it is taken back', async () => {
  const id = await add(A, { status: `'pending'` });
  assert.equal(await count(OWNER), 1);
  assert.equal(await count(B), 0);
  await as(A, `UPDATE user_submissions SET status = 'private' WHERE id = '${id}'`);
  assert.equal(await count(OWNER), 0);
  assert.deepEqual(await one(id), { status: 'private', name: 'Y', sent: false, reviewed: false });
});

test('nobody can approve their own item, on insert or later', async () => {
  for (const s of ['approved', 'rejected']) {
    await assert.rejects(add(A, { status: `'${s}'` }), code('42501'));
    for (const from of ['private', 'pending']) {
      const id = await add(A, { status: `'${from}'` });
      await assert.rejects(as(A, `UPDATE user_submissions SET status = '${s}' WHERE id = '${id}'`), code('42501'));
      assert.equal((await one(id)).status, from);
      await as(A, `DELETE FROM user_submissions WHERE id = '${id}'`);
    }
  }
});

test('a made-up review date or creation date is ignored', async () => {
  const id = await add(A, { reviewed_at: 'now()', created_at: `'2001-01-01'`, submitted_at: `'2001-01-01'` });
  assert.deepEqual(await one(id), { status: 'private', name: 'Y', sent: false, reviewed: false });
  assert.equal(await sql(`SELECT created_at > now() - interval '1 minute' FROM user_submissions`), 't');
});

test('nobody can add or move an item to another person, and a visitor cannot add one', async () => {
  await assert.rejects(add(A, { user_id: `'${B}'` }), code('42501'));
  await assert.rejects(add(null), (e) => ['42501', '23502'].includes(e.code));
  await assert.rejects(add(null, { user_id: `'${A}'` }), code('42501'));
  await assert.rejects(add('no_prefix'), code('42501'));
  const id = await add(A);
  await assert.rejects(as(A, `UPDATE user_submissions SET user_id = '${B}' WHERE id = '${id}'`), code('42501'));
});

test('another person cannot change or delete an item, whatever its status', async () => {
  const id = await add(A, { status: `'pending'` });
  for (const what of [`UPDATE user_submissions SET name = 'hacked'`, `UPDATE user_submissions SET status = 'private'`, 'DELETE FROM user_submissions']) {
    assert.equal(await as(B, `${what} WHERE id = '${id}' RETURNING id`), '');
    assert.equal(await as(null, `${what} WHERE id = '${id}' RETURNING id`), '');
  }
  assert.equal((await one(id)).name, 'Y');
});

test('a review sets only the status: the owner cannot rewrite the text', async () => {
  const id = await add(A, { status: `'pending'` });
  await as(OWNER, `UPDATE user_submissions SET status = 'approved', name = 'Changed', url = 'https://github.com/evil/evil', repo = 'evil/evil' WHERE id = '${id}'`);
  assert.deepEqual(await one(id), { status: 'approved', name: 'Y', sent: true, reviewed: true });
  await assert.rejects(as(OWNER, `UPDATE user_submissions SET status = 'private' WHERE id = '${id}'`), code('42501'));
  await assert.rejects(as(OWNER, `UPDATE user_submissions SET name = 'x', status = 'pending' WHERE id = '${id}'`), code('42501'));
});

test('editing a published item makes it private again and leaves the public copy alone', async () => {
  const id = await add(A, { status: `'pending'` });
  await as(OWNER, `INSERT INTO github_picks (repo, name) VALUES ('x/y', 'Y')`);
  await as(OWNER, `UPDATE user_submissions SET status = 'approved' WHERE id = '${id}'`);
  // Also when the browser sends the old status along.
  await as(A, `UPDATE user_submissions SET name = 'New name', status = 'approved' WHERE id = '${id}'`);
  assert.deepEqual(await one(id), { status: 'private', name: 'New name', sent: false, reviewed: false });
  assert.equal(await sql(`SELECT name FROM github_picks WHERE repo = 'x/y'`), 'Y');
});

test('people cannot write the public tables', async () => {
  for (const sub of [A, null]) {
    await assert.rejects(as(sub, `INSERT INTO github_picks (repo, name) VALUES ('a/b', 'B')`), code('42501'));
    await assert.rejects(as(sub, `INSERT INTO ai_skills (name, url) VALUES ('B', 'https://example.com')`), code('42501'));
  }
  await as(OWNER, `INSERT INTO github_picks (repo, name) VALUES ('a/b', 'B')`);
  assert.equal(await as(A, `UPDATE github_picks SET name = 'x' RETURNING repo`), '');
  assert.equal(await as(A, `DELETE FROM github_picks RETURNING repo`), '');
});

test('bad links are refused', async () => {
  for (const url of ['javascript:alert(1)', 'http://example.com', 'https://a b', '', ' https://example.com', 'data:text/html,x', 'https://']) {
    await assert.rejects(add(A, skill({ url: `'${url}'` })), code('23514'), url);
  }
  // A repo's link must open the repo it names.
  await assert.rejects(add(A, { url: `'https://github.com/other/repo'` }), code('23514'));
  await assert.rejects(add(A, { url: `'https://evil.example/x/y'` }), code('23514'));
  await assert.rejects(add(A, { repo: 'NULL' }), code('23514'));
});

test('oversize and odd values are refused', async () => {
  const long = (n) => `repeat('x', ${n})`;
  const bad = {
    name: [long(81), `'   '`, `''`], what: [long(401)], best_for: [long(201)], category: [long(41)], language: [long(41)],
    publisher: [long(81)], install: [long(601)], note: [long(401)], user_name: [long(121)], user_email: [long(255)],
    tags: [`array_fill('t'::text, ARRAY[13])`, `ARRAY[repeat('x', 401)]`, `ARRAY[NULL::text]`],
    agents: [`'{claude,claude,claude,claude}'`, `'{other}'`, `'{}'`, `ARRAY[NULL::text]`],
    kind: [`'tool'`], url: [`'https://' || repeat('x', 500)`],
  };
  for (const [field, values] of Object.entries(bad)) {
    for (const v of values) await assert.rejects(add(A, skill({ [field]: v })), code('23514'), `${field} ${v}`);
  }
  await add(A, skill({ name: long(80), what: long(400), install: long(600), agents: `'{claude,codex,gemini}'` }));
});

test('the same link only once per person, whatever the letter case', async () => {
  await add(A);
  await assert.rejects(add(A, { url: `'https://github.com/X/Y'`, repo: `'X/Y'` }), code('23505'));
  await add(B);
});

test('at most 200 items per person, also with many requests at once', async () => {
  await as(A, `INSERT INTO user_submissions (kind, url, name, agents) SELECT 'skill', 'https://example.com/' || i, 'S', '{claude}' FROM generate_series(1, 195) i`);
  const tries = await Promise.allSettled(Array.from({ length: 12 }, (_, i) => add(A, skill({ url: `'https://example.com/more-${i}'` }))));
  const failed = tries.filter((t) => t.status === 'rejected');
  assert.equal(failed.length, 7);
  failed.forEach((t) => assert.equal(t.reason.code, '54000'));
  assert.equal(await count(A), 200);
  await assert.rejects(as(A, `INSERT INTO user_submissions (kind, url, name, agents) SELECT 'skill', 'https://b.example/' || i, 'S', '{claude}' FROM generate_series(1, 5) i`), code('54000'));
  await add(B);
});

test('running the file again keeps rows and rules', async () => {
  const id = await add(A);
  const before = await sql(`SELECT count(*) FROM pg_policies WHERE tablename = 'user_submissions'`);
  await sql(readSql('neon-user-submissions.sql'));
  assert.equal(await sql(`SELECT count(*) FROM pg_policies WHERE tablename = 'user_submissions'`), before);
  assert.equal((await one(id)).status, 'private');
  await assert.rejects(add(A, { status: `'approved'`, url: `'https://github.com/x/z'`, repo: `'x/z'` }), code('42501'));
});
