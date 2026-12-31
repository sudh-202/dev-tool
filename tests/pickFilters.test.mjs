import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageList, pageOf, sortFrom, sortPicks, withParams, columnsFor, pageSizeFor } from '../src/lib/pickFilters.ts';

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

test('offers the first, last and nearby pages, with a gap only where two or more are left out', () => {
  assert.deepEqual(pageList(1, 1), [1]);
  assert.deepEqual(pageList(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pageList(1, 9), [1, 2, 0, 9]);
  assert.deepEqual(pageList(4, 9), [1, 2, 3, 4, 5, 0, 9]);
  assert.deepEqual(pageList(5, 9), [1, 0, 4, 5, 6, 0, 9]);
  assert.deepEqual(pageList(9, 9), [1, 0, 8, 9]);
});

test('cards per row follow the width, cap at four, and a page holds full rows', () => {
  assert.deepEqual([288, 328, 620, 940, 1260, 1800, 3000].map(columnsFor), [1, 1, 2, 3, 4, 4, 4]);
  for (let c = 1; c <= 4; c++) assert.equal(pageSizeFor(c) % c, 0, `${c}`);
});
