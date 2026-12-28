// The lists behind the GitHub picks page: every name used exists, and has its picture and colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES, PICK_GROUPS, PICK_ROLES } from '../src/data/githubPicks.ts';
import { CATEGORY_HUE, categoryIcon, pickIcon } from '../src/components/github/look.ts';

const repos = GITHUB_COLLECTIONS.flatMap((c) => c.repos);

test('every category has a one-word name, a known group and a colour', () => {
  for (const [id, c] of Object.entries(PICK_CATEGORIES)) {
    assert.match(c.short, /^\S+$/, id);
    assert.ok(PICK_GROUPS.includes(c.group), id);
    assert.equal(typeof CATEGORY_HUE[id], 'number', id);
  }
  assert.equal(new Set(Object.values(PICK_CATEGORIES).map((c) => c.short)).size, Object.keys(PICK_CATEGORIES).length);
});

test('every repo uses a category and a role that exist', () => {
  for (const p of repos) {
    assert.ok(Object.hasOwn(PICK_CATEGORIES, p.category), p.repo);
    if (p.role !== undefined) assert.ok(Object.hasOwn(PICK_ROLES, p.role), p.repo);
  }
});

test('collections have their own ids and hold no repo twice', () => {
  assert.equal(new Set(GITHUB_COLLECTIONS.map((c) => c.id)).size, GITHUB_COLLECTIONS.length);
  for (const c of GITHUB_COLLECTIONS) assert.equal(new Set(c.repos.map((r) => r.repo.toLowerCase())).size, c.repos.length, c.id);
});

test('every category and role has its picture', () => {
  const wanted = [...Object.keys(PICK_CATEGORIES).map(categoryIcon), ...Object.keys(PICK_ROLES).map((role) => pickIcon({ role, category: 'other' }))];
  const missing = wanted.filter((path) => !existsSync(new URL(`../public${path}`, import.meta.url)));
  assert.deepEqual(missing, []);
});
