import { useEffect, useMemo, useState } from 'react';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';
import { isMissingColumn } from '@/services/publicToolsService';
import { PICK_CATEGORIES, type GithubCollection, type PickCategory } from '@/data/githubPicks';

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
const CACHE_TTL = 60 * 60_000;

const readCache = (): { at: number; rows: GithubPickRow[] } | null => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picks';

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
    repos: list.map((r) => ({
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
    })),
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

/** Fetches the added repos at most once an hour per browser; shows the cached list instantly. */
export const fetchGithubPicks = async (force = false): Promise<GithubPickRow[]> => {
  const cached = readCache();
  if (!force && cached && Date.now() - cached.at < CACHE_TTL) return cached.rows;
  const { data, error } = await pub.from('github_picks').select('*').order('created_at', { ascending: true });
  if (error) {
    if (cached) return cached.rows;
    throw error;
  }
  const rows = (data as GithubPickRow[]) || [];
  if (rows.length) detailsSupported = 'license' in rows[0];
  localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), rows }));
  return rows;
};

export const useDbGithubCollections = () => {
  const [rows, setRows] = useState<GithubPickRow[]>(() => readCache()?.rows ?? []);
  useEffect(() => {
    let live = true;
    fetchGithubPicks()
      .then((r) => live && setRows(r))
      .catch(() => {
        // Table not created yet or offline: show only the built-in collections.
      });
    return () => {
      live = false;
    };
  }, []);
  return useMemo(() => toCollections(rows), [rows]);
};

/** Accepts "owner/repo" or any github.com URL. */
export const parseRepo = (input: string): string | null => {
  const m = input.trim().replace(/\.git$/, '').match(/(?:github\.com\/)?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/);
  return m ? `${m[1]}/${m[2]}` : null;
};

/** Name, description, language and licence from GitHub's public API (admin form only). */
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
    if (error.code === '23505') throw new Error('That repo is already in your picks.');
    throw error;
  }
  localStorage.removeItem(CACHE_KEY);
};

/** Changes only the columns given. */
export const updateGithubPick = async (id: string, p: Partial<PickInput>) => {
  const { error } = await db.from('github_picks').update(await withKnownColumns(p)).eq('id', id);
  if (error) {
    if (error.code === '23505') throw new Error('That repo is already in your picks.');
    throw error;
  }
  localStorage.removeItem(CACHE_KEY);
};

export const deleteGithubPick = async (id: string) => {
  const { error } = await db.from('github_picks').delete().eq('id', id);
  if (error) throw error;
  localStorage.removeItem(CACHE_KEY);
};
