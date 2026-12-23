import { useEffect, useState } from 'react';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';
import { isMissingColumn } from '@/services/publicToolsService';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES, type GithubCollection, type GithubRepoPick, type PickCategory } from '@/data/githubPicks';
import { AlreadyPublicError } from '@/lib/submissions';

export { parseRepo } from '@/lib/links';

// github_picks (neon-admin-extras.sql) is not in the generated types.
const pub = neonPublic as unknown as PostgrestClient;
const db = neon as unknown as PostgrestClient;

export interface GithubPickRow {
  id: string;
  repo: string;
  name: string;
  what: string;
  best_for: string;
  category: string;
  collection: string;
  language: string | null;
  tags: string[] | null;
  created_at: string;
  // From neon-agent-catalog.sql: missing from every row until that file has been run.
  license?: string | null;
  use_cases?: string[] | null;
  install?: string | null;
  checked_at?: string | null;
}

const DETAIL_COLUMNS = ['license', 'use_cases', 'install', 'checked_at'] as const;
type PickInput = Omit<GithubPickRow, 'id' | 'created_at'>;

const CACHE_KEY = 'github-picks-db-v1';
// The cached list is only for a quick first paint: every page load asks again, at most once a minute.
const REFRESH_AFTER = 60_000;
/** Sent after this browser adds, changes or removes a pick, so open lists load it straight away. */
export const PICKS_CHANGED_EVENT = 'devtools:github-picks-changed';

const readCache = (): { at: number; rows: GithubPickRow[] } | null => {
  try {
    const hit = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return Array.isArray(hit?.rows) ? hit : null;
  } catch {
    return null;
  }
};
const writeCache = (at: number, rows: GithubPickRow[]) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at, rows }));
  } catch {
    /* no cache, no problem */
  }
};
/** The list is out of date, but stays on screen until the new one is in. */
const changed = () => {
  writeCache(0, readCache()?.rows ?? []);
  window.dispatchEvent(new Event(PICKS_CHANGED_EVENT));
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picks';

export const toPick = (r: GithubPickRow): GithubRepoPick => ({
  repo: r.repo,
  name: r.name,
  category: (r.category in PICK_CATEGORIES ? r.category : 'other') as PickCategory,
  what: r.what,
  bestFor: r.best_for,
  tags: r.tags || [],
  language: r.language,
  license: r.license ?? null,
  useCases: r.use_cases ?? [],
  install: r.install ?? null,
  checkedAt: r.checked_at ?? undefined,
});

/** Turns the owner's added repos into collections shaped like the built-in ones. */
export const toCollections = (rows: GithubPickRow[]): GithubCollection[] => {
  const groups = new Map<string, GithubPickRow[]>();
  for (const r of rows) {
    const k = r.collection?.trim() || 'More picks';
    groups.set(k, [...(groups.get(k) || []), r]);
  }
  return [...groups.entries()].map(([title, list]) => ({
    id: `db-${slug(title)}`,
    title,
    source: { url: '/github', author: 'DevTools', platform: 'DevTools' },
    added: list.map((r) => r.created_at).sort()[0]?.slice(0, 10) ?? '',
    repos: list.map(toPick),
  }));
};

// Whether the database has the agent columns. Set only from live answers, never from the local cache.
let detailsSupported: boolean | null = null;

/** True once neon-agent-catalog.sql has been run. Throws when the database could not be asked. */
export const supportsPickDetails = async (): Promise<boolean> => {
  if (detailsSupported === null) {
    const { error } = await pub.from('github_picks').select('license').limit(1);
    if (error && !isMissingColumn(error)) throw error;
    detailsSupported = !error;
  }
  return detailsSupported;
};

/** Drops the agent columns while the database does not have them. */
const withKnownColumns = async (p: Partial<PickInput>): Promise<Partial<PickInput>> => {
  if (!DETAIL_COLUMNS.some((c) => c in p) || (await supportsPickDetails())) return p;
  const row = { ...p };
  DETAIL_COLUMNS.forEach((c) => delete row[c]);
  return row;
};

/** The added repos. Asks the database at most once a minute; a failed request keeps the last list. */
export const fetchGithubPicks = async (force = false): Promise<GithubPickRow[]> => {
  const cached = readCache();
  if (!force && cached && Date.now() - cached.at < REFRESH_AFTER) return cached.rows;
  const { data, error } = await pub.from('github_picks').select('*').order('created_at', { ascending: true });
  if (error) {
    if (cached) return cached.rows;
    throw error;
  }
  const rows = (data as GithubPickRow[]) || [];
  if (rows.length) detailsSupported = 'license' in rows[0];
  writeCache(Date.now(), rows);
  return rows;
};

/** Repos added from the admin page: the last known list at once, then the current one. */
export const useDbGithubPicks = () => {
  const [rows, setRows] = useState<GithubPickRow[]>(() => readCache()?.rows ?? []);
  useEffect(() => {
    let live = true;
    const load = (force: boolean) =>
      fetchGithubPicks(force)
        .then((r) => live && setRows(r))
        .catch(() => {
          // Table not created yet or offline: show only the built-in collections.
        });
    const reload = () => void load(true);
    void load(false);
    window.addEventListener(PICKS_CHANGED_EVENT, reload);
    return () => {
      live = false;
      window.removeEventListener(PICKS_CHANGED_EVENT, reload);
    };
  }, []);
  return rows;
};

/** True when everyone already sees this repo, whatever the letter case. */
export const isPublicRepo = async (repo: string): Promise<boolean> => {
  const key = repo.toLowerCase();
  if (GITHUB_COLLECTIONS.some((c) => c.repos.some((r) => r.repo.toLowerCase() === key))) return true;
  return (await fetchGithubPicks(true)).some((r) => r.repo.toLowerCase() === key);
};

/** Name, description, language and licence from GitHub's public API (used by the add forms). */
export const lookupRepo = async (repo: string) => {
  const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(res.status === 404 ? 'GitHub has no repo with that name.' : 'GitHub did not answer. Fill the fields by hand.');
  const j = (await res.json()) as { name?: string; description?: string | null; language?: string | null; topics?: string[]; license?: { spdx_id?: string | null } | null };
  // NOASSERTION is GitHub's way of saying it found a licence file it could not recognise.
  const spdx = j.license?.spdx_id;
  return {
    name: j.name ?? repo.split('/')[1],
    what: j.description ?? '',
    language: j.language ?? null,
    tags: (j.topics ?? []).slice(0, 6),
    license: spdx && spdx !== 'NOASSERTION' ? spdx : null,
  };
};

export const addGithubPick = async (p: PickInput) => {
  const { error } = await db.from('github_picks').insert(await withKnownColumns(p));
  if (error) {
    if (error.code === '23505') throw new AlreadyPublicError('That repo is already in your picks.');
    throw error;
  }
  changed();
};

/** Changes only the columns given. */
export const updateGithubPick = async (id: string, p: Partial<PickInput>) => {
  const { error } = await db.from('github_picks').update(await withKnownColumns(p)).eq('id', id);
  if (error) {
    if (error.code === '23505') throw new Error('That repo is already in your picks.');
    throw error;
  }
  changed();
};

export const deleteGithubPick = async (id: string) => {
  const { error } = await db.from('github_picks').delete().eq('id', id);
  if (error) throw error;
  changed();
};
