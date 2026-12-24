// What people type into the forms: links without https://, the Smart Input line, and imported files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRepo, webLink, withHttps } from '../src/lib/links.ts';
import { parseSmartInput } from '../src/lib/smartInput.ts';
import { cleanInput } from '../src/lib/submissions.ts';
import { IMPORT_MAX_BYTES, importProblem, noteFromFile } from '../src/lib/notebook.ts';

test('links: https:// is added to a bare address', () => {
  for (const [typed, saved] of [
    ['figma.com', 'https://figma.com'],
    ['  www.excalidraw.com/app?x=1#y ', 'https://www.excalidraw.com/app?x=1#y'],
    ['sub.domain.co.uk:8080/a', 'https://sub.domain.co.uk:8080/a'],
    ['münchen.de', 'https://münchen.de'],
    ['https://a.com', 'https://a.com'],
    ['http://a.com', 'http://a.com'],
  ]) {
    assert.equal(webLink(typed), saved, typed);
  }
});

test('links: other schemes and non-addresses stay refused', () => {
  for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)//a.com', 'data:text/html,x', 'mailto:a@b.com', 'file:///etc/hosts', 'ftp://a.com', '//a.com', 'figma', 'a b.com', 'user@a.com', 'https://', '']) {
    assert.equal(webLink(bad), null, bad);
  }
  assert.equal(withHttps('javascript:alert(1)'), 'javascript:alert(1)');
});

test('links: a skill link and a repo work without https://', () => {
  const skill = { kind: 'skill', url: 'github.com/owner/repo/tree/main/skills/x', repo: null, name: 'X', what: 'Does x', best_for: '', category: 'development', language: null, tags: [], agents: ['claude'], publisher: '', install: null, note: null };
  assert.equal(cleanInput(skill).url, 'https://github.com/owner/repo/tree/main/skills/x');
  assert.equal(cleanInput(skill).repo, 'owner/repo');
  assert.equal(cleanInput({ ...skill, url: 'example.com/skill' }).url, 'https://example.com/skill');
  for (const url of ['javascript:alert(1)', 'http://example.com/skill']) assert.throws(() => cleanInput({ ...skill, url }), /starting with https/, url);
  for (const typed of ['github.com/owner/repo', 'www.github.com/owner/repo', 'owner/repo']) assert.equal(parseRepo(typed), 'owner/repo', typed);
});

test('smart input: the name and link are cut out cleanly', () => {
  for (const [typed, name, url, description] of [
    ['Add Excalidraw: https://excalidraw.com for quick hand drawn diagrams', 'Excalidraw', 'https://excalidraw.com', 'For quick hand drawn diagrams'],
    ['Add Notion: https://notion.so for docs and planning, great for productivity', 'Notion', 'https://notion.so', 'For docs and planning, great for productivity'],
    ['add excalidraw.com for quick hand drawn diagrams', 'Excalidraw', 'https://excalidraw.com', 'For quick hand drawn diagrams'],
    ['https://figma.com design tool', 'Figma', 'https://figma.com', 'Design tool'],
    ['Figma https://figma.com', 'Figma', 'https://figma.com', ''],
    ['Add Notion (https://notion.so) for docs.', 'Notion', 'https://notion.so', 'For docs.'],
    ['Excalidraw is great for diagrams https://excalidraw.com.', 'Excalidraw', 'https://excalidraw.com', 'Excalidraw is great for diagrams'],
    ['Add Excalidraw - excalidraw.com - Excalidraw boards', 'Excalidraw', 'https://excalidraw.com', 'Excalidraw boards'],
    ['Add Notion for docs', 'Notion', '', 'For docs'],
    ['Add Notion: docs and planning', 'Notion', '', 'Docs and planning'],
    ['Add Vite: https://vite.dev reads vite.config.js', 'Vite', 'https://vite.dev', 'Reads vite.config.js'],
  ]) {
    const got = parseSmartInput(typed);
    assert.deepEqual([got.name, got.url, got.description], [name, url, description], typed);
  }
});

test('smart input: an email address is not taken for the link', () => {
  const got = parseSmartInput('Add Notion: notion.so for docs, login me@example.com');
  assert.equal(got.url, 'https://notion.so');
  assert.equal(got.email, 'me@example.com');
  assert.ok(!got.description.includes('@'), got.description);
  assert.deepEqual(got.tags, ['docs']);
});

test('import: only .txt and .md up to the size limit, with text in them', () => {
  assert.equal(importProblem('a.md', 10), null);
  assert.equal(importProblem('A.TXT', IMPORT_MAX_BYTES), null);
  assert.match(importProblem('a.pdf', 10), /\.txt or \.md/);
  assert.match(importProblem('a.md', IMPORT_MAX_BYTES + 1), /too large/);
  assert.deepEqual(noteFromFile('My plan.md', '# Plan\r\n\r\nShip it\r\n\n'), { title: 'My plan', body: '# Plan\n\nShip it' });
  assert.throws(() => noteFromFile('a.txt', ' \n '), /empty/);
  assert.throws(() => noteFromFile('a.txt', 'PK\u0000\u0003'), /not plain text/);
});
