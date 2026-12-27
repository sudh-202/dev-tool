import { useEffect, useState } from 'react';

const STARS_KEY = 'github-picks-stars-v1';
const STARS_TTL = 12 * 60 * 60 * 1000;

export type StarMap = Record<string, number>;

const readCache = (): StarMap | null => {
  try {
    const raw = localStorage.getItem(STARS_KEY);
    if (!raw) return null;
    const { at, stars } = JSON.parse(raw) as { at: number; stars: StarMap };
    return Date.now() - at < STARS_TTL ? stars : null;
  } catch {
    return null;
  }
};

/**
 * Star counts from the public GitHub search API, one request per 20 repos
 * (`repo:a/b repo:c/d ...`), cached for 12 hours. On any failure the map stays empty
 * and the page shows no stars.
 */
export function useLiveStars(repos: string[]): StarMap {
  const [stars, setStars] = useState<StarMap>(() => readCache() ?? {});
  const key = repos.join(',');

  useEffect(() => {
    const cached = readCache();
    if (cached && repos.every((r) => r.toLowerCase() in cached)) return;
    const ctrl = new AbortController();
    const chunks: string[][] = [];
    for (let i = 0; i < repos.length; i += 20) chunks.push(repos.slice(i, i + 20));

    Promise.all(
      chunks.map(async (chunk) => {
        const q = encodeURIComponent(chunk.map((r) => `repo:${r}`).join(' '));
        const res = await fetch(`https://api.github.com/search/repositories?q=${q}&per_page=100`, {
          headers: { Accept: 'application/vnd.github+json' },
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { items?: Array<{ full_name: string; stargazers_count: number }> };
        return data.items ?? [];
      })
    )
      .then(async (lists) => {
        const next: StarMap = {};
        lists.flat().forEach((i) => (next[i.full_name.toLowerCase()] = i.stargazers_count));
        // GitHub search sometimes leaves a repo out: ask for those directly (a few at most).
        const missing = repos.filter((r) => !(r.toLowerCase() in next)).slice(0, 5);
        await Promise.all(
          missing.map(async (r) => {
            try {
              const res = await fetch(`https://api.github.com/repos/${r}`, {
                headers: { Accept: 'application/vnd.github+json' },
                signal: ctrl.signal,
              });
              if (res.ok) next[r.toLowerCase()] = ((await res.json()) as { stargazers_count: number }).stargazers_count;
            } catch {
              /* stars are optional */
            }
          })
        );
        setStars(next);
        try {
          localStorage.setItem(STARS_KEY, JSON.stringify({ at: Date.now(), stars: next }));
        } catch {
          /* no cache, no problem */
        }
      })
      .catch(() => {
        /* stars are optional */
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return stars;
}

export const formatStars = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(n));
