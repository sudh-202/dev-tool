// Sorting and address parameters for GitHub picks. No "@/" imports, so tests/*.test.mjs can load this file directly.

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
