import { useEffect, useState } from 'react';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';

// The functions from neon-admin-extras.sql are not in the generated types.
const pub = neonPublic as unknown as PostgrestClient;
const db = neon as unknown as PostgrestClient;

// ---------------------------------------------------------------------------------------------
// Usage counts. Clicks are added up in this browser and sent as one small batch at most every
// 10 minutes (or when the tab is hidden, if 10 minutes have passed), so the database sees a
// handful of calls per visitor per day instead of one per click.
// ---------------------------------------------------------------------------------------------

type Kind = 'category' | 'tool';
const PENDING_KEY = 'usage-pending-v1';
const FLUSHED_KEY = 'usage-flushed-at';
const FLUSH_EVERY = 10 * 60_000;
const MAX_KEYS = 30;

const readPending = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || '{}') as Record<string, number>;
  } catch {
    return {};
  }
};

let timer: ReturnType<typeof setTimeout> | undefined;
let flushing = false;

const flush = async () => {
  if (flushing) return;
  const last = Number(localStorage.getItem(FLUSHED_KEY) || 0);
  if (Date.now() - last < FLUSH_EVERY) return schedule();
  const pending = readPending();
  const entries = Object.entries(pending).slice(0, MAX_KEYS);
  if (!entries.length) return;
  flushing = true;
  // Mark the attempt first so several tabs don't all send at once.
  localStorage.setItem(FLUSHED_KEY, String(Date.now()));
  const events = entries.map(([k, n]) => {
    const [kind, ...rest] = k.split('|');
    return { kind, key: rest.join('|'), n };
  });
  try {
    const { error } = await pub.rpc('record_usage', { events });
    if (!error) {
      // Keep anything counted while the call was in flight.
      const now = readPending();
      for (const [k, n] of entries) {
        const left = (now[k] || 0) - n;
        if (left > 0) now[k] = left;
        else delete now[k];
      }
      localStorage.setItem(PENDING_KEY, JSON.stringify(now));
    }
  } catch {
    // Offline or the function is missing: keep the counts for next time.
  } finally {
    flushing = false;
  }
};

function schedule() {
  if (timer) return;
  const last = Number(localStorage.getItem(FLUSHED_KEY) || 0);
  const wait = Math.max(FLUSH_EVERY - (Date.now() - last), 60_000);
  timer = setTimeout(() => {
    timer = undefined;
    void flush();
  }, wait);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}

/** Count one view of a category or one open of a tool. Costs nothing until the next batch. */
export const trackUsage = (kind: Kind, key: string) => {
  const name = key.trim().slice(0, 80);
  if (!name) return;
  try {
    const pending = readPending();
    const k = `${kind}|${name}`;
    if (!(k in pending) && Object.keys(pending).length >= MAX_KEYS) return;
    pending[k] = Math.min((pending[k] || 0) + 1, 50);
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    schedule();
  } catch {
    // Storage full or blocked: skip counting.
  }
};

// ---------------------------------------------------------------------------------------------
// "N people use DevTools": one count, cached in the browser for 6 hours.
// ---------------------------------------------------------------------------------------------

export interface PublicCount {
  users: number;
  active7: number;
}

/** The home page shows the user count only from this many users on: a very small number puts visitors off. */
export const MIN_PUBLIC_USERS = 100;

const COUNT_KEY = 'public-user-count-v1';
const COUNT_TTL = 6 * 60 * 60_000;
let countInflight: Promise<PublicCount | null> | null = null;

const readCount = (): (PublicCount & { at: number }) | null => {
  try {
    return JSON.parse(localStorage.getItem(COUNT_KEY) || 'null');
  } catch {
    return null;
  }
};

const fetchCount = () => {
  countInflight ??= (async () => {
    try {
      const { data, error } = await pub.rpc('public_user_count');
      if (error || !data) return null;
      const c = data as PublicCount;
      localStorage.setItem(COUNT_KEY, JSON.stringify({ ...c, at: Date.now() }));
      return c;
    } catch {
      return null;
    } finally {
      countInflight = null;
    }
  })();
  return countInflight;
};

export const usePublicUserCount = (): PublicCount | null => {
  const cached = readCount();
  const [count, setCount] = useState<PublicCount | null>(cached);
  useEffect(() => {
    if (cached && Date.now() - cached.at < COUNT_TTL) return;
    // Wait until the page is idle so this never competes with loading the tools.
    const run = () => void fetchCount().then((c) => c && setCount(c));
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 2000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return count;
};

// ---------------------------------------------------------------------------------------------
// Admin stats: computed only when the owner opens the admin page, cached for 5 minutes.
// ---------------------------------------------------------------------------------------------

export interface UsageRow {
  name: string;
  hits7: number | null;
  hits30: number | null;
}

export interface AdminStats {
  users: number;
  active7: number;
  new7: number;
  pending: number;
  categories: UsageRow[];
  tools: UsageRow[];
  saved: { name: string; tools: number; people: number }[];
}

const STATS_KEY = 'admin-stats-v1';
const STATS_TTL = 5 * 60_000;

export const getAdminStats = async (force = false): Promise<AdminStats> => {
  if (!force) {
    try {
      const hit = JSON.parse(sessionStorage.getItem(STATS_KEY) || 'null') as { at: number; data: AdminStats } | null;
      if (hit && Date.now() - hit.at < STATS_TTL) return hit.data;
    } catch {
      // ignore a broken cache
    }
  }
  const { data, error } = await db.rpc('admin_stats');
  if (error) throw error;
  sessionStorage.setItem(STATS_KEY, JSON.stringify({ at: Date.now(), data }));
  return data as AdminStats;
};

/** True when neon-admin-extras.sql has not been run yet. */
export const isMissingFunction = (err: unknown) => {
  const e = err as { code?: string; message?: string } | null;
  return !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function|does not exist/i.test(e.message || ''));
};
