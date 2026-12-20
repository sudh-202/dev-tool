import { useEffect, useMemo, useState } from 'react';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';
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
}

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
    })),
  }));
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

/** Name, description and language from GitHub's public API (admin form only). */
export const lookupRepo = async (repo: string) => {
  const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(res.status === 404 ? 'GitHub has no repo with that name.' : 'GitHub did not answer. Fill the fields by hand.');
  const j = (await res.json()) as { name?: string; description?: string | null; language?: string | null; topics?: string[] };
  return { name: j.name ?? repo.split('/')[1], what: j.description ?? '', language: j.language ?? null, tags: (j.topics ?? []).slice(0, 6) };
};

export const addGithubPick = async (p: Omit<GithubPickRow, 'id' | 'created_at'>) => {
  const { error } = await db.from('github_picks').insert(p);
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
