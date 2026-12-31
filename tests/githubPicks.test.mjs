// The lists behind the GitHub picks page: every name used exists, and has its symbol, colour and logo file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES, PICK_ROLES } from '../src/data/githubPicks.ts';
import { GLYPHS } from '../src/components/github/glyphs.ts';
import { backdropOf, CATEGORY_BACKDROPS, CATEGORY_SIGN, lookOf, MARKS, previewOf, PREVIEWS, ROLE_SIGN } from '../src/components/github/look.ts';

const repos = GITHUB_COLLECTIONS.flatMap((c) => c.repos);

test('every category has a one-word name', () => {
  for (const [id, c] of Object.entries(PICK_CATEGORIES)) {
    assert.match(c.short, /^\S+$/, id);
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

test('every category and role has a symbol and a colour', () => {
  assert.deepEqual(Object.keys(CATEGORY_SIGN).sort(), Object.keys(PICK_CATEGORIES).sort());
  assert.deepEqual(Object.keys(ROLE_SIGN).sort(), Object.keys(PICK_ROLES).sort());
  for (const { glyph, color } of [...Object.values(CATEGORY_SIGN), ...Object.values(ROLE_SIGN)]) {
    assert.ok(Object.hasOwn(GLYPHS, glyph), glyph);
    assert.match(color, /^#[0-9A-F]{6}$/);
  }
});

test('logos: every name belongs to a listed repo, every file exists and is used', () => {
  const listed = new Set(repos.map((r) => r.repo.toLowerCase()));
  const used = new Set();
  for (const [repo, mark] of Object.entries(MARKS)) {
    assert.ok(listed.has(repo), `${repo} is not listed`);
    if (mark.glyph) assert.ok(Object.hasOwn(GLYPHS, mark.glyph), mark.glyph);
    if (mark.logo) used.add(mark.logo);
  }
  const folder = new URL('../public/github/logos/', import.meta.url);
  assert.deepEqual([...used].filter((f) => !existsSync(new URL(f, folder))), []);
  assert.deepEqual(readdirSync(folder).filter((f) => !f.startsWith('.') && !f.startsWith('Icon') && !used.has(f)), []);
});

test('a pick shows its logo, or the symbol of its job or category', () => {
  assert.equal(lookOf({ repo: 'CoplayDev/unity-mcp', role: 'unity', category: 'games' }).logo, '/github/logos/unity.svg');
  assert.deepEqual(lookOf({ repo: 'someone/new', category: 'cad' }), { ...CATEGORY_SIGN.cad, logo: undefined, square: false, symbolFirst: true, badge: false });
  assert.equal(lookOf({ repo: 'Klipper3d/klipper', category: 'hardware' }).badge, false);
  assert.equal(lookOf({ repo: 'someone/new', role: 'rigging', category: 'vfx' }).glyph, 'bone');
});

test('every category has its own icon file', () => {
  for (const id of Object.keys(PICK_CATEGORIES)) assert.ok(existsSync(new URL(`../public/github/categories/${id}.webp`, import.meta.url)), id);
});

test('previews: every name belongs to a listed repo, every category has a backdrop, every file exists and is used', () => {
  const listed = new Set(repos.map((r) => r.repo.toLowerCase()));
  const used = new Set();
  for (const [repo, file] of Object.entries(PREVIEWS)) {
    assert.ok(listed.has(repo), `${repo} is not listed`);
    used.add(file);
  }
  assert.deepEqual(Object.keys(CATEGORY_BACKDROPS).sort(), Object.keys(PICK_CATEGORIES).sort());
  for (const file of Object.values(CATEGORY_BACKDROPS)) used.add(file);
  const folder = new URL('../public/github/previews/', import.meta.url);
  assert.deepEqual([...used].filter((f) => !existsSync(new URL(f, folder))), []);
  assert.deepEqual(readdirSync(folder).filter((f) => !f.startsWith('.') && !f.startsWith('Icon') && !used.has(f)), []);
  assert.equal(previewOf('Bndrwe/bob'), '/github/previews/bob.webp');
  assert.equal(previewOf('someone/new'), undefined);
  assert.deepEqual(backdropOf({ repo: 'Bndrwe/bob', category: 'games' }), { src: '/github/previews/bob.webp', specific: true });
  assert.deepEqual(backdropOf({ repo: 'someone/new', category: 'cad' }), { src: '/github/previews/cat-cad.webp', specific: false });
});
