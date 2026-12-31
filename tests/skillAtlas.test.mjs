// The Skill Atlas: every picture and skill file it names exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ENTRIES, FIELDS, pic } from '../src/data/skillAtlas.ts';

const has = (path) => existsSync(new URL(`../public${path}`, import.meta.url));

test('entries have their own ids, a known field, and every file they name', () => {
  assert.equal(new Set(ENTRIES.map((e) => e.id)).size, ENTRIES.length);
  for (const e of ENTRIES) {
    assert.ok(FIELDS.includes(e.field), e.id);
    const names = [e.image, e.before, ...(e.steps ?? []).flatMap((s) => [s.before, s.after])].filter(Boolean);
    for (const n of names) assert.ok(has(pic(n)), `${e.id}: ${n}`);
    if (e.skill) assert.ok(has(e.skill), e.skill);
  }
});
