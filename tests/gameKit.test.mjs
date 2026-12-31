// The browser game kit: the skill file, the agent tool and the picks list the same repos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GITHUB_COLLECTIONS } from '../src/data/githubPicks.ts';
import { GAME_KIT } from '../server/gameKit.js';
import { makeTools } from './helpers.mjs';

test('the skill file is what the tool returns, and names every repo of the collection', async () => {
  assert.equal(readFileSync(new URL('../public/skills/browser-game-kit/SKILL.md', import.meta.url), 'utf8'), GAME_KIT);
  const { repos } = GITHUB_COLLECTIONS.find((c) => c.id === 'browser-game-kit');
  assert.equal(repos.length, 20);
  for (const r of repos) assert.ok(GAME_KIT.includes(`https://github.com/${r.repo}`), r.repo);
  const out = await makeTools()('game_dev_kit', {});
  assert.equal(out.content[0].text, GAME_KIT);
});
