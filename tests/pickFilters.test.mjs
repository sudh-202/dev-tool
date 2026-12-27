import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageOf, sortFrom, sortPicks, withParams } from '../src/lib/pickFilters.ts';

const list = [
  { repo: 'a/beta', name: 'beta', added: '2026-12-20' },
  { repo: 'A/Gamma', name: 'Gamma', added: '2026-12-27' },
  { repo: 'a/alpha', name: 'alpha', added: '2026-12-27T09:00:00Z' },
];
const names = (l) => l.map((p) => p.name).join(' ');

test('the default sort is newest, or best match while searching', () => {
  assert.equal(sortFrom(null, false), 'newest');
  assert.equal(sortFrom(null, true), 'match');
  assert.equal(sortFrom('stars', true), 'stars');
  assert.equal(sortFrom('nonsense', false), 'newest');
});

test('sorts by date, name and stars without changing the given list', () => {
  assert.equal(names(sortPicks(list, 'newest', {})), 'Gamma alpha beta');
  assert.equal(names(sortPicks(list, 'az', {})), 'alpha beta Gamma');
  assert.equal(names(sortPicks(list, 'stars', { 'a/alpha': 5, 'a/gamma': 9 })), 'Gamma alpha beta');
  assert.equal(names(sortPicks(list, 'stars', {})), 'beta Gamma alpha');
  assert.equal(names(sortPicks(list, 'match', {})), 'beta Gamma alpha');
  assert.equal(names(list), 'beta Gamma alpha');
});

test('changes only the parameters given and drops empty ones', () => {
  assert.equal(withParams('?q=x&add=1', { q: '', cat: 'vision' }).toString(), 'add=1&cat=vision');
});

test('pages: the last one may be short, and odd values land on a page that exists', () => {
  assert.deepEqual(pageOf(null, 65, 12), { page: 1, pages: 6, start: 0, end: 12 });
  assert.deepEqual(pageOf('6', 65, 12), { page: 6, pages: 6, start: 60, end: 65 });
  assert.equal(pageOf('2', 24, 12).pages, 2);
  for (const [param, page] of [['999', 6], ['99999999999999999999', 6], ['0', 1], ['-2', 1], ['2.5', 1], ['x', 1], ['', 1]]) assert.equal(pageOf(param, 65, 12).page, page, param);
  assert.deepEqual(pageOf('3', 0, 12), { page: 1, pages: 1, start: 0, end: 0 });
});
