import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, Bot, Box, Code2, Cpu, Dumbbell, Eye, Route, Search, Sparkles, Star, Users, Volume2, Wand2, X } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Magpie } from '@/components/github/Magpie';
import {
  GITHUB_COLLECTIONS,
  PICK_CATEGORIES,
  repoUrl,
  type GithubCollection,
  type GithubRepoPick,
  type PickCategory,
} from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { useDbGithubCollections } from '@/services/githubPicksService';

const CATEGORY_ICONS: Partial<Record<PickCategory, typeof Bot>> = {
  agents: Bot,
  training: Dumbbell,
  simulation: Box,
  control: Route,
  learning: BookOpen,
  vision: Eye,
  hardware: Cpu,
  sound: Volume2,
  vfx: Wand2,
};
const categoryIcon = (c: PickCategory) => CATEGORY_ICONS[c] ?? Sparkles;

/* ------------------------------------------------------------------ live stars */

const STARS_KEY = 'github-picks-stars-v1';
const STARS_TTL = 12 * 60 * 60 * 1000;

type StarMap = Record<string, number>;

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
function useLiveStars(repos: string[]): StarMap {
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

const formatStars = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(n);

/* ------------------------------------------------------------------ shared styles */

const panel = 'rounded-[28px] border border-border/70 bg-card shadow-[0_1px_2px_rgba(11,20,36,0.05)]';
const ink = 'bg-[#0B1424] text-white dark:bg-white dark:text-[#0B1424]';
const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function OwnerAvatar({ owner, size = 40, className }: { owner: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-sm font-bold text-foreground', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {failed ? (
        owner.charAt(0).toUpperCase()
      ) : (
        <img src={`https://github.com/${owner}.png?size=${size * 2}`} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

/** The round "open" mark from the reference design. */
const OpenMark = ({ inverse = false, className }: { inverse?: boolean; className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      'grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform group-hover:rotate-45',
      inverse ? 'bg-white text-[#0B1424]' : ink,
      className
    )}
  >
    <ArrowUpRight className="h-5 w-5" />
  </span>
);

/* ------------------------------------------------------------------ featured */

function FeaturedCard({ pick, stars }: { pick: GithubRepoPick; stars?: number }) {
  const [owner, name] = pick.repo.split('/');
  const chips = [
    { icon: categoryIcon(pick.category), label: 'Category', value: PICK_CATEGORIES[pick.category].label },
    pick.language && { icon: Code2, label: 'Language', value: pick.language },
    stars !== undefined && { icon: Star, label: 'Stars', value: formatStars(stars) },
  ].filter(Boolean) as Array<{ icon: typeof Star; label: string; value: string }>;

  return (
    <a
      href={repoUrl(pick.repo)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'group relative flex min-h-[25rem] flex-col overflow-hidden rounded-[28px] bg-[#0B1424] p-5 text-white sm:p-6',
        'bg-[radial-gradient(rgba(255,255,255,0.09)_1.2px,transparent_1.4px)] bg-[length:22px_22px]',
        'dark:border dark:border-[#00A8E8]/25',
        focus
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm backdrop-blur">
          <Star className="h-4 w-4 fill-[#FFD166] text-[#FFD166]" aria-hidden="true" />
          {stars !== undefined ? `${formatStars(stars)} stars` : 'First pick'}
        </span>
        <OpenMark inverse />
      </div>

      <div className="mt-8 flex items-center gap-3">
        <OwnerAvatar owner={owner} size={56} className="bg-white text-[#0B1424] ring-4 ring-white/10" />
        <span className="text-base font-semibold text-white/90">{owner}</span>
      </div>

      <div className="mt-auto pt-8">
        <h3 className="font-display text-4xl leading-none tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{name}</h3>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/75">{pick.what}</p>
        <p className="mt-2 text-sm text-white/90">
          <span className="font-semibold">Best for:</span> {pick.bestFor}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {chips.map(({ icon: Icon, label, value }) => (
            <span key={label} className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.07] py-1.5 pl-1.5 pr-4">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-[#0B1424]">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="leading-tight">
                <span className="block text-[11px] text-white/60">{label}</span>
                <span className="block text-sm font-semibold">{value}</span>
              </span>
            </span>
          ))}
          <span className="ml-auto hidden rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1424] sm:inline-block">
            Open on GitHub
          </span>
        </div>
      </div>
      <span className="sr-only"> (opens GitHub in a new tab)</span>
    </a>
  );
}

/* ------------------------------------------------------------------ stars chart */

function StarsChart({ repos, stars }: { repos: GithubRepoPick[]; stars: StarMap }) {
  const rows = repos.map((r) => ({ repo: r.repo, name: r.repo.split('/')[1], n: stars[r.repo.toLowerCase()] })).filter((r) => r.n !== undefined) as Array<{
    repo: string;
    name: string;
    n: number;
  }>;
  const top = rows.reduce<(typeof rows)[number] | null>((a, r) => (!a || r.n > a.n ? r : a), null);
  const [picked, setPicked] = useState<string | null>(null);
  if (!top) return null;
  const shown = rows.find((r) => r.repo === picked) ?? top;
  const total = rows.reduce((n, r) => n + r.n, 0);

  return (
    <section className={cn(panel, 'p-5 sm:p-6')} aria-label="Stars by repo">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">Stars</h2>
          <p className="truncate text-xs text-muted-foreground">{shown.repo}</p>
        </div>
        <p className="shrink-0 text-3xl font-semibold tabular-nums text-foreground" aria-live="polite">
          {shown.n.toLocaleString()}
        </p>
      </div>
      <div className="mt-5 flex h-36 items-end gap-1" role="group" aria-label="Pick a repo to see its stars">
        {rows.map((r) => {
          const on = r.repo === shown.repo;
          return (
            <button
              key={r.repo}
              type="button"
              aria-pressed={on}
              aria-label={`${r.name}, ${r.n.toLocaleString()} stars`}
              onClick={() => setPicked(r.repo)}
              onMouseEnter={() => setPicked(r.repo)}
              className={cn('group flex h-full min-w-0 flex-1 items-end rounded-full', focus)}
            >
              <span
                className={cn(
                  'block w-full rounded-full transition-colors',
                  on ? 'bg-[#0B1424] dark:bg-[#00A8E8]' : 'bg-muted group-hover:bg-[#00A8E8]/40'
                )}
                style={{ height: `${Math.max(6, (r.n / top.n) * 100)}%` }}
              />
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {formatStars(total)} stars across {rows.length} repos, live from GitHub.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ source ticket */

function SourceTicket({ collection }: { collection: GithubCollection }) {
  const added = new Date(collection.added).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  // Collections put together here have no post to link to.
  const own = collection.source.platform === 'DevTools';
  const className = cn(
    'group relative block rounded-[28px] bg-[#00A8E8] p-5 text-[#0B1424] sm:p-6',
    'bg-[radial-gradient(rgba(11,20,36,0.14)_1.2px,transparent_1.4px)] bg-[length:22px_22px]',
    '[mask:radial-gradient(circle_at_0_66%,transparent_13px,#000_14px)_left/51%_100%_no-repeat,radial-gradient(circle_at_100%_66%,transparent_13px,#000_14px)_right/51%_100%_no-repeat]',
    focus
  );
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold">{own ? 'Our own picks' : 'Source post'}</h2>
        <span className="text-xs font-medium text-[#0B1424]/70">Added {added}</span>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <span className={cn('font-semibold leading-none', own ? 'text-4xl' : 'text-5xl')}>{collection.source.platform}</span>
        <span aria-hidden="true" className="h-px flex-1 bg-[#0B1424]/30" />
        <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-white text-[#0B1424]">
          <ArrowRight className="h-5 w-5" />
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-[#0B1424]/30" />
        <span className="text-5xl font-semibold leading-none tabular-nums">{collection.repos.length}</span>
      </div>
      <div className="mt-1.5 flex justify-between text-xs font-medium text-[#0B1424]/75">
        <span>
          {own ? 'Chosen by DevTools' : collection.source.author}
          {collection.source.handle && ` @${collection.source.handle}`}
        </span>
        <span>repos</span>
      </div>

      <div className="mt-5 border-t border-dashed border-[#0B1424]/35 pt-4">
        <p className="font-display text-xl leading-snug">{collection.title}</p>
        {own ? (
          <p className="mt-3 text-sm font-medium text-[#0B1424]/75">Every card links straight to the repo.</p>
        ) : (
          <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 group-hover:underline">
            Read the post <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  );
  if (own) return <div className={className}>{body}</div>;
  return (
    <a href={collection.source.url} target="_blank" rel="noopener noreferrer" className={className}>
      {body}
      <span className="sr-only"> (opens {collection.source.platform} in a new tab)</span>
    </a>
  );
}

/* ------------------------------------------------------------------ repo card */

function RepoCard({ pick, stars }: { pick: GithubRepoPick; stars?: number }) {
  const [owner, name] = pick.repo.split('/');
  return (
    <a href={repoUrl(pick.repo)} target="_blank" rel="noopener noreferrer" className={cn(panel, 'group flex min-w-0 flex-col p-5 hover:border-[#00A8E8]/60', focus)}>
      <div className="flex items-start gap-3">
        <OwnerAvatar owner={owner} />
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h3 className="text-[17px] font-semibold leading-snug text-foreground">{pick.name}</h3>
          <p className="text-sm text-muted-foreground">
            {owner}/{name}
          </p>
        </div>
        <OpenMark />
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-foreground">{pick.what}</p>
      <div className="mt-auto flex items-end justify-between gap-3 pt-5 text-sm">
        <p className="flex min-w-0 items-start gap-2 text-muted-foreground">
          <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="sr-only">Best for: </span>
            {pick.bestFor}
          </span>
        </p>
        {stars !== undefined && (
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-foreground">
            <Star className="h-4 w-4 fill-[#FFD166] text-[#E0A800]" aria-hidden="true" />
            {formatStars(stars)}
            <span className="sr-only"> stars</span>
          </span>
        )}
      </div>
      <span className="sr-only"> (opens GitHub in a new tab)</span>
    </a>
  );
}

/* ------------------------------------------------------------------ page */

function GithubPicksView() {
  // Built-in collections first, then repos the owner added from the admin page.
  const dbCollections = useDbGithubCollections();
  const collections = useMemo(() => [...GITHUB_COLLECTIONS, ...dbCollections], [dbCollections]);
  const [collectionId, setCollectionId] = useState(GITHUB_COLLECTIONS[0]?.id ?? '');
  const collection = collections.find((c) => c.id === collectionId) ?? collections[0];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PickCategory | ''>('');
  const searchRef = useRef<HTMLInputElement>(null);

  const allRepos = useMemo(() => collections.flatMap((c) => c.repos.map((r) => r.repo)), [collections]);
  const stars = useLiveStars(allRepos);
  const starsOf = (repo: string) => stars[repo.toLowerCase()];

  // Categories in this collection, in the order PICK_CATEGORIES lists them.
  const categories = useMemo(
    () =>
      (Object.keys(PICK_CATEGORIES) as PickCategory[])
        .map((id) => ({ id, count: collection?.repos.filter((r) => r.category === id).length ?? 0 }))
        .filter((c) => c.count > 0),
    [collection]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (collection?.repos ?? []).filter(
      (p) =>
        (!category || p.category === category) &&
        (!q || [p.repo, p.name, p.what, p.bestFor, PICK_CATEGORIES[p.category].label, ...p.tags].join(' ').toLowerCase().includes(q))
    );
  }, [collection, query, category]);

  // GitHub's shortcut: "/" jumps to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!collection) return null;
  const [featured, ...rest] = visible;
  const groups = categories
    .map(({ id }) => ({ id, repos: rest.filter((r) => r.category === id) }))
    .filter((g) => g.repos.length > 0);
  const clear = () => {
    setQuery('');
    setCategory('');
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-3 py-5 sm:px-6 sm:py-8">
      {/* header: mascot + two-tone headline, search on the right */}
      <header className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Magpie className="h-24 w-24 shrink-0 sm:h-32 sm:w-32" />
          <h1 className="text-[2rem] leading-[1.05] tracking-tight text-foreground sm:text-5xl">
            <span className="font-light text-muted-foreground/70">Which repo </span>
            <span className="font-normal">will you </span>
            <span className="font-bold">star next?</span>
          </h1>
        </div>

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            document.getElementById('github-picks-board')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={cn(panel, 'flex w-full items-center gap-2 rounded-full p-2 pl-5 md:max-w-xl xl:max-w-sm')}
        >
          <label className="min-w-0 flex-1">
            <span className="block text-[11px] text-muted-foreground">Search</span>
            <span className="relative flex items-center">
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Repo, topic or who it's for"
                className="w-full bg-transparent pr-7 text-[15px] font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className={cn('absolute right-0 grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:text-foreground', focus)}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </span>
          </label>
          {collections.length > 1 && (
            <label className="hidden border-l border-border pl-4 sm:block">
              <span className="block text-[11px] text-muted-foreground">Collection</span>
              <select
                value={collection.id}
                onChange={(e) => {
                  setCollectionId(e.target.value);
                  setCategory('');
                }}
                className="max-w-[10rem] bg-transparent text-[15px] font-medium text-foreground focus:outline-none"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" aria-label="Show results" className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-full', ink, focus)}>
            <Search className="h-5 w-5" />
          </button>
        </form>
        {collections.length > 1 && (
          <label className={cn(panel, 'flex min-h-[44px] items-center gap-3 rounded-full px-5 sm:hidden')}>
            <span className="shrink-0 text-[11px] text-muted-foreground">Collection</span>
            <select
              value={collection.id}
              onChange={(e) => {
                setCollectionId(e.target.value);
                setCategory('');
              }}
              className="min-w-0 flex-1 truncate bg-transparent py-2 text-[15px] font-medium text-foreground focus:outline-none"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>

      {/* category pills: what you want to do */}
      <div className="-mx-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div className={cn(panel, 'inline-flex gap-1 rounded-full p-1.5 lg:flex-wrap lg:rounded-[28px]')} role="group" aria-label="Filter by category">
          {[{ id: '' as const, count: collection.repos.length }, ...categories].map(({ id, count }) => {
            const on = category === id;
            const Icon = id ? categoryIcon(id) : Sparkles;
            return (
              <button
                key={id || 'all'}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(on && id ? '' : id)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm transition-colors',
                  on ? cn(ink, 'font-semibold') : 'text-muted-foreground hover:text-foreground',
                  focus
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {id ? PICK_CATEGORIES[id].label : 'All'}
                <span className={cn('text-xs tabular-nums', on ? 'opacity-70' : 'opacity-60')}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div id="github-picks-board" className="scroll-mt-4 space-y-6">
        {featured ? (
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="flex lg:col-span-7 [&>*]:flex-1">
              <FeaturedCard pick={featured} stars={starsOf(featured.repo)} />
            </div>
            <div className="grid content-start gap-4 lg:col-span-5">
              <StarsChart repos={collection.repos} stars={stars} />
              <SourceTicket collection={collection} />
            </div>
          </div>
        ) : (
          <div className={cn(panel, 'flex flex-col items-center gap-3 px-6 py-12 text-center')}>
            <Magpie still className="h-24 w-24" />
            <p className="text-base font-semibold text-foreground">No repos match{query ? ` “${query.trim()}”` : ' this category'}.</p>
            <button type="button" onClick={clear} className={cn('min-h-11 rounded-full px-5 text-sm font-semibold', ink, focus)}>
              Show all repos
            </button>
          </div>
        )}

        {groups.map(({ id, repos }) => {
          const Icon = categoryIcon(id);
          return (
            <section key={id} aria-labelledby={`cat-${id}`} className="space-y-4 pt-2">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full', ink)}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 id={`cat-${id}`} className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {PICK_CATEGORIES[id].label}
                  </h2>
                  <p className="text-sm text-muted-foreground">{PICK_CATEGORIES[id].blurb}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {repos.map((p) => (
                  <RepoCard key={p.repo} pick={p} stars={starsOf(p.repo)} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default function GithubPicks() {
  return (
    <AppLayout>
      <GithubPicksView />
    </AppLayout>
  );
}
