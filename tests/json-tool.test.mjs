import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson } from '../src/lib/jsonTool.ts';

test('valid JSON is read and broken JSON says where', () => {
  assert.deepEqual(readJson('{"a":[1]}'), { ok: true, value: { a: [1] } });
  const broken = readJson('{\n  "a": 1,\n}');
  assert.equal(broken.ok, false);
  assert.match(broken.message, /line 3/);
});
