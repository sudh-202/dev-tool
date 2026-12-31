// Sorting, paging and address parameters for GitHub picks. No "@/" imports, so tests/*.test.mjs can load this file directly.

export type PickSort = 'match' | 'newest' | 'stars' | 'az';

interface Sortable {
  repo: string;
  name: string;
  /** ISO date or time the repo was added here. */
  added: string;
}

/** The sort in use: what the address asks for, else best match while searching and newest otherwise. */
export const sortFrom = (param: string | null, searching: boolean): PickSort => {
  if (param === 'stars' || param === 'az' || param === 'newest') return param;
  return searching ? 'match' : 'newest';
};

/** A new list; equal repos keep the order they came in. Repos without a star count go last. */
export const sortPicks = <T extends Sortable>(list: T[], sort: PickSort, stars: Record<string, number>): T[] => {
  const out = [...list];
  if (sort === 'newest') out.sort((a, b) => b.added.slice(0, 10).localeCompare(a.added.slice(0, 10)));
  if (sort === 'az') out.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  if (sort === 'stars') {
    const of = (p: T) => stars[p.repo.toLowerCase()] ?? -1;
    out.sort((a, b) => of(b) - of(a));
  }
  return out;
};

/** The query string after changing some parameters; an empty value removes one. */
export const withParams = (search: string | URLSearchParams, changes: Record<string, string>): URLSearchParams => {
  const next = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
};

/** The page the address asks for, kept within the pages there are, and the part of the list it shows. */
export const pageOf = (param: string | null, total: number, size: number) => {
  const pages = Math.max(1, Math.ceil(total / size));
  const wanted = /^\d+$/.test(param ?? '') ? Number(param) : 1;
  const page = Math.min(Math.max(wanted, 1), pages);
  return { page, pages, start: (page - 1) * size, end: Math.min(page * size, total) };
};

/** The page numbers to offer: the first, the last and those around the open one. 0 stands for a gap. */
export const pageList = (page: number, pages: number): number[] => {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const near = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages);
  return near.flatMap((n, i) => {
    const before = near[i - 1] ?? n - 1;
    if (n - before === 1) return [n];
    // A gap of one page is shown as that page.
    return n - before === 2 ? [n - 1, n] : [0, n];
  });
};

const CARD_MIN = 300;
const CARD_GAP = 18;

/** Cards beside each other in a list this many pixels wide: 1 on phones, 2 on tablets, 3 on laptops, max 4 on desktops so cards stay tall and scannable. */
export const columnsFor = (width: number): number => Math.min(4, Math.max(1, Math.floor((width + CARD_GAP) / (CARD_MIN + CARD_GAP))));

/** Repos on one page: always 12 (divisible by 1, 2, 3 and 4 full rows). */
export const pageSizeFor = (_columns: number): number => 12;
