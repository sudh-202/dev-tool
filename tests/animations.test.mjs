import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { ANIMATION_CARDS, ANIMATION_PACKS, animationColumnsFor, readClip, resolveClip, searchCards } from '../src/lib/animationCatalog.ts';

const publicDir = new URL('../public/', import.meta.url);
const at = (path) => new URL(`.${path}`, publicDir);

/** The JSON chunk at the start of a binary glTF file. */
const gltfOf = (path) => {
  const data = readFileSync(at(path));
  assert.equal(data.toString('latin1', 0, 4), 'glTF', `${path} is not a GLB (an LFS pointer or a broken copy?)`);
  assert.equal(data.readUInt32LE(8), data.length, `${path} is cut short`);
  assert.equal(data.toString('latin1', 16, 20), 'JSON', path);
  return JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
};

for (const pack of ANIMATION_PACKS) {
  test(`${pack.name}: every model has every clip and texture, and is under 25 MB`, () => {
    assert.ok(pack.models.length);
    for (const { file, texture } of pack.models) {
      assert.ok(existsSync(at(file)), `${file} is missing`);
      assert.ok(statSync(at(file)).size < 25 * 1024 * 1024, `${file} is too large for Cloudflare Pages`);
      const gltf = gltfOf(file);
      const names = gltf.animations.map((a) => a.name);
      for (const clip of pack.clips) assert.ok(resolveClip(names, pack.prefix, clip), `${file} has no clip ${clip}`);
      const external = [...(gltf.images ?? []), ...(gltf.buffers ?? [])].map((i) => i.uri).filter((uri) => uri && !uri.startsWith('data:'));
      for (const uri of external) {
        const path = `${file.slice(0, file.lastIndexOf('/') + 1)}${uri}`;
        assert.ok(existsSync(at(path)), `${file} needs ${path}`);
      }
      assert.deepEqual(external.map((uri) => `${file.slice(0, file.lastIndexOf('/') + 1)}${uri}`), texture ? [texture] : [], file);
    }
  });
}

test('one card per clip, with its own key and a readable name within its pack', () => {
  assert.equal(new Set(ANIMATION_CARDS.map((c) => c.key)).size, ANIMATION_CARDS.length);
  assert.equal(new Set(ANIMATION_CARDS.map((c) => `${c.pack.id}:${c.name}`)).size, ANIMATION_CARDS.length);
  assert.deepEqual(ANIMATION_PACKS.map((p) => p.clips.length), [45, 24, 11, 32, 13, 12, 6, 4]);
  assert.equal(ANIMATION_PACKS[0].id, 'mannequin');
  assert.ok(!ANIMATION_CARDS.some((c) => c.clip === 'A_TPose'));
});

test('clip names read well and say when they loop', () => {
  const cases = {
    Walk_Formal_Loop: ['Walk formal', true],
    Jog_Fwd_Loop: ['Jog forward', true],
    Death01: ['Death 01', false],
    Sword_Attack_RM: ['Sword attack (root motion)', false],
    HitRecieve_2: ['Hit receive 2', false],
    PickUp_Table: ['Pick up table', false],
    Jump_toIdle: ['Jump to idle', false],
    'emote-yes': ['Emote yes', false],
  };
  for (const [clip, [name, loop]] of Object.entries(cases)) assert.deepEqual(readClip(clip), { name, loop }, clip);
});

test('the prefixed clip wins over a plain copy, and a plain one still counts', () => {
  assert.equal(resolveClip(['Idle', 'A|Idle'], 'A|', 'Idle'), 'A|Idle');
  assert.equal(resolveClip(['Idle'], 'A|', 'Idle'), 'Idle');
  assert.equal(resolveClip(['A|Walk'], 'A|', 'Idle'), undefined);
});

test('search takes every word, as shown or as written in the file', () => {
  assert.ok(searchCards('walk formal').some((c) => c.clip === 'Walk_Formal_Loop'));
  assert.ok(searchCards('Jog_Fwd').some((c) => c.clip === 'Jog_Fwd_Loop'));
  assert.equal(searchCards('  ').length, ANIMATION_CARDS.length);
  assert.equal(searchCards('no-such-clip').length, 0);
});

test('two cards per row on phones, four or more on a laptop, at most eight', () => {
  assert.deepEqual([288, 343, 990, 1150, 3000].map(animationColumnsFor), [2, 2, 4, 5, 8]);
});

test('the Hyper3D list is complete and points at videos', async () => {
  const { HYPER3D_CLIPS, HYPER3D_BASE } = await import('../src/lib/hyper3dClips.ts');
  assert.equal(HYPER3D_CLIPS.length, 491);
  assert.equal(new Set(HYPER3D_CLIPS.map((c) => c[0])).size, 491);
  assert.ok(HYPER3D_BASE.startsWith('https://file.hyper3d.com/'));
  assert.deepEqual(HYPER3D_CLIPS.filter((c) => !c[2].endsWith('.mp4') || /[\s?#]/.test(c[2])), []);
});

test('every motion file holds the clips listed for it', async () => {
  const { MOTION } = await import('../src/lib/motionIndex.ts');
  const { readFileSync } = await import('node:fs');
  for (const [id, url] of Object.entries(MOTION)) {
    const data = readFileSync(new URL(`../public${url}`, import.meta.url));
    const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
    assert.ok(json.animations.some((a) => a.name === id), id);
    assert.equal(json.meshes, undefined);
    assert.equal(json.images, undefined);
  }
});
