// Search used by GitHub picks and AI skills. No "@/" imports, so tests/*.test.mjs can load this file directly.
import { parseRepo } from './links.ts';

/** Lower case, accents removed, and hyphens, dots, slashes and spaces all the same: "Open-UI" -> "open ui". */
export const normalizeText = (s: string): string =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();

/** "open-ui" can also be typed as "openui". */
const joined = (s: string): string[] => (s.match(/[\p{L}\p{N}]+(?:[-_.][\p{L}\p{N}]+)+/gu) ?? []).map((w) => w.replace(/[-_.]/g, ''));
const haystack = (fields: string[]): string => ` ${normalizeText([...fields, ...fields.flatMap(joined)].join(' '))} `;

// Short words must start a word, otherwise "ui" would match "build".
// So must "unity", which would match every "community".
const hasWord = (hay: string, word: string): boolean => hay.includes(word.length <= 3 || word === 'unity' ? ` ${word}` : word);

export interface Searchable {
  /** "owner/repo", when there is one. */
  repo?: string | null;
  /** Names: a match here ranks above a match in the text. */
  names: string[];
  text: string[];
  /** Words found only from their start, so that "pose" does not find a "Composer". */
  starts?: string[];
}

/** 0 = no match. Every word of the query has to be found; higher is a better match. */
export const searchScore = (query: string, item: Searchable): number => {
  // A pasted GitHub link finds exactly that repo, or everything from that owner.
  if (/github\.com[/:]/i.test(query)) {
    const repo = parseRepo(query);
    if (repo) return item.repo?.toLowerCase() === repo.toLowerCase() ? 4 : 0;
    const owner = query.trim().match(/github\.com\/([\w-]+)\/?$/i)?.[1];
    if (owner) return item.repo?.toLowerCase().startsWith(`${owner.toLowerCase()}/`) ? 4 : 0;
  }
  const q = normalizeText(query);
  if (!q) return 1;
  const words = q.split(' ');
  const names = haystack([...item.names, item.repo ?? '']);
  if (names.includes(` ${q} `)) return 4;
  if (words.every((w) => hasWord(names, w))) return 3;
  const all = names + haystack(item.text);
  const starts = haystack(item.starts ?? []);
  return words.every((w) => hasWord(all, w) || starts.includes(` ${w}`)) ? 2 : 0;
};

/** The items that match, best first; the order is kept between equally good ones. */
export const searchItems = <T,>(query: string, items: T[], toSearchable: (item: T) => Searchable): T[] =>
  items
    .map((item) => ({ item, score: searchScore(query, toSearchable(item)) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
