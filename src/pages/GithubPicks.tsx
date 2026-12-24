import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, Bot, Box, Code2, Cpu, Dumbbell, Eye, Palette, Plus, Route, Search, Sparkles, Star, Users, Volume2, Wand2, X } from 'lucide-react';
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
import { toCollections, toPick, useDbGithubPicks } from '@/services/githubPicksService';
import { useMySubmissions } from '@/services/submissionsService';
import { SubmissionDialog } from '@/components/submissions/SubmissionDialog';
import { MySubmissionsSection } from '@/components/submissions/MySubmissions';
import { useAddGate, useOpenOnAddParam } from '@/components/submissions/useAdd';
import { ADD_PATH } from '@/lib/loginReturn';
import { repoFromLink } from '@/lib/links';
import { searchItems } from '@/lib/search';
import { STATUS_LABEL, type SubmissionStatus, type UserSubmission } from '@/lib/submissions';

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
  design: Palette,
};
const categoryIcon = (c: PickCategory) => CATEGORY_ICONS[c] ?? Sparkles;

/** A card on this page. `mine` is set on repos the signed-in person added themselves. */
type Pick = GithubRepoPick & { mine?: SubmissionStatus };

const ALL = 'all';
const MINE = 'mine';
const RECENT = 6;
const CHART_BARS = 16;

const fromMine = (s: UserSubmission): Pick => ({
  repo: s.repo!,
  name: s.name,
  category: (s.category in PICK_CATEGORIES ? s.category : 'other') as PickCategory,
  what: s.what,
  bestFor: s.best_for,
  tags: s.tags,
  language: s.language,
  mine: s.status,
});

/** One entry per repo, whatever the letter case. A later one replaces the earlier one in its place. */
const unique = (list: Pick[]): Pick[] => {
  const byRepo = new Map<string, Pick>();
  list.forEach((p) => byRepo.set(p.repo.toLowerCase(), p));
  return [...byRepo.values()];
};

function MineBadge({ status, className }: { status: SubmissionStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full bg-[#F5B83D] px-2.5 py-1 text-xs font-semibold text-[#0B1424]', className)}>
      Yours · {STATUS_LABEL[status]}
    </span>
  );
}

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

function FeaturedCard({ pick, stars }: { pick: Pick; stars?: number }) {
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
        {pick.mine && <MineBadge status={pick.mine} />}
      </div>

      <div className="mt-auto pt-8">
        <h3 className="font-display text-4xl leading-none tracking-tight [overflow-wrap:anywhere] sm:text-5xl">{name}</h3>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/75 [overflow-wrap:anywhere]">{pick.what}</p>
        {pick.bestFor && (
          <p className="mt-2 text-sm text-white/90 [overflow-wrap:anywhere]">
            <span className="font-semibold">Best for:</span> {pick.bestFor}
          </p>
        )}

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
  const known = repos.map((r) => ({ repo: r.repo, name: r.repo.split('/')[1], n: stars[r.repo.toLowerCase()] })).filter((r) => r.n !== undefined) as Array<{
    repo: string;
    name: string;
    n: number;
  }>;
  // A long list becomes the most starred ones, so every bar stays wide enough to pick.
  const short = known.length > CHART_BARS;
  const rows = short ? [...known].sort((a, b) => b.n - a.n).slice(0, CHART_BARS) : known;
  const top = rows.reduce<(typeof rows)[number] | null>((a, r) => (!a || r.n > a.n ? r : a), null);
  const [picked, setPicked] = useState<string | null>(null);
  if (!top) return null;
  const shown = rows.find((r) => r.repo === picked) ?? top;
  const total = known.reduce((n, r) => n + r.n, 0);

  return (
    <section className={cn(panel, 'p-5 sm:p-6')} aria-label="Stars by repo">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{short ? 'Most starred' : 'Stars'}</h2>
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
        {formatStars(total)} stars across {known.length} repos, live from GitHub.{short && ` The bars show the top ${CHART_BARS}.`}
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ source ticket */

function SourceTicket({ collection }: { collection: GithubCollection }) {
  const added = new Date(collection.added).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  // Collections put together here have no post to link to.
  const own = collection.source.platform === 'DevTools';
  const all = collection.id === ALL;
  const mine = collection.id === MINE;
  const className = cn(
    'group relative block rounded-[28px] bg-[#00A8E8] p-5 text-[#0B1424] sm:p-6',
    'bg-[radial-gradient(rgba(11,20,36,0.14)_1.2px,transparent_1.4px)] bg-[length:22px_22px]',
    '[mask:radial-gradient(circle_at_0_66%,transparent_13px,#000_14px)_left/51%_100%_no-repeat,radial-gradient(circle_at_100%_66%,transparent_13px,#000_14px)_right/51%_100%_no-repeat]',
    focus
  );
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold">{all ? 'All picks' : mine ? 'Your repos' : own ? 'Our own picks' : 'Source post'}</h2>
        {collection.added && <span className="text-xs font-medium text-[#0B1424]/70">{all || mine ? 'Last added' : 'Added'} {added}</span>}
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
          {all || mine ? collection.source.author : own ? 'Chosen by DevTools' : collection.source.author}
          {collection.source.handle && ` @${collection.source.handle}`}
        </span>
        <span>repos</span>
      </div>

      <div className="mt-5 border-t border-dashed border-[#0B1424]/35 pt-4">
        <p className="font-display text-xl leading-snug">{collection.title}</p>
        {own ? (
          <p className="mt-3 text-sm font-medium text-[#0B1424]/75">
            {all ? 'Search looks through all of them. Pick a collection to see just one.' : mine ? 'Send one to the admin to share it with everyone.' : 'Every card links straight to the repo.'}
          </p>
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

function RepoCard({ pick, stars }: { pick: Pick; stars?: number }) {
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
          {pick.mine && <MineBadge status={pick.mine} className="mt-2" />}
        </div>
        <OpenMark />
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-foreground [overflow-wrap:anywhere]">{pick.what}</p>
      <div className="mt-auto flex items-end justify-between gap-3 pt-5 text-sm">
        {pick.bestFor && (
          <p className="flex min-w-0 items-start gap-2 text-muted-foreground [overflow-wrap:anywhere]">
            <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="sr-only">Best for: </span>
              {pick.bestFor}
            </span>
          </p>
        )}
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
  const added = useDbGithubPicks();
  const { rows: own } = useMySubmissions('repo');
  const [collectionId, setCollectionId] = useState<string>(ALL);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PickCategory | ''>('');
  // The open add form; `link` fills its first field.
  const [adding, setAdding] = useState<{ link: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const gate = useAddGate();
  const add = (link = '') => gate(ADD_PATH.repo, () => setAdding({ link }));
  useOpenOnAddParam(() => setAdding({ link: '' }));

  const newest = useMemo(() => [...added].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(toPick), [added]);

  // "All picks" first, then the built-in collections, the ones from the admin page, and your own.
  const collections = useMemo(() => {
    const sources = [...GITHUB_COLLECTIONS, ...toCollections(added)];
    const status = new Map(own.map((s) => [s.repo!.toLowerCase(), s.status]));
    const mark = (list: GithubRepoPick[]): Pick[] => unique(list).map((p) => ({ ...p, mine: status.get(p.repo.toLowerCase()) }));
    const shared = [...GITHUB_COLLECTIONS.flatMap((c) => c.repos), ...newest];
    const sharedKeys = new Set(shared.map((p) => p.repo.toLowerCase()));
    const everything: GithubCollection & { repos: Pick[] } = {
      id: ALL,
      title: 'Every repo in one list',
      source: { url: '/github', author: `${sources.length} collections`, platform: 'DevTools' },
      added: [...GITHUB_COLLECTIONS.map((c) => c.added), ...added.map((r) => r.created_at.slice(0, 10))].sort().pop() ?? '',
      repos: mark([...shared, ...own.map(fromMine).filter((p) => !sharedKeys.has(p.repo.toLowerCase()))]),
    };
    const list = [everything, ...sources.map((c) => ({ ...c, repos: mark(c.repos) }))];
    if (own.length) {
      list.push({
        id: MINE,
        title: 'Repos you added yourself',
        source: { url: '/github', author: 'Added by you', platform: 'DevTools' },
        added: own.map((s) => s.created_at.slice(0, 10)).sort().pop() ?? '',
        repos: own.map(fromMine),
      });
    }
    return list;
  }, [added, newest, own]);
  const collection = collections.find((c) => c.id === collectionId) ?? collections[0];
  const showingAll = collection.id === ALL;
  const optionName = (c: GithubCollection) => (c.id === ALL ? 'All picks' : c.id === MINE ? 'Your repos' : c.title);

  // Stars only for the shared repos: the names of your private ones are not sent anywhere.
  const sharedRepos = useMemo(
    () => unique([...GITHUB_COLLECTIONS.flatMap((c) => c.repos), ...newest]).map((r) => r.repo),
    [newest]
  );
  const stars = useLiveStars(sharedRepos);
  const starsOf = (repo: string) => stars[repo.toLowerCase()];

  // Categories in this collection, in the order PICK_CATEGORIES lists them.
  const categories = useMemo(
    () =>
      (Object.keys(PICK_CATEGORIES) as PickCategory[])
        .map((id) => ({ id, count: collection.repos.filter((r) => r.category === id).length }))
        .filter((c) => c.count > 0),
    [collection]
  );

  const visible = useMemo(
    () =>
      searchItems(
        query,
        collection.repos.filter((p) => !category || p.category === category),
        (p) => ({ repo: p.repo, names: [p.name], text: [p.what, p.bestFor, PICK_CATEGORIES[p.category].label, p.language ?? '', ...p.tags] })
      ),
    [collection, query, category]
  );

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

  const searching = !!query.trim();
  // What the admin added lately gets its own row on top of the unfiltered "All picks" view.
  const recentKeys = new Set(showingAll && !searching && !category ? newest.slice(0, RECENT).map((p) => p.repo.toLowerCase()) : []);
  const recent = newest.filter((p) => recentKeys.has(p.repo.toLowerCase())).map((p) => visible.find((v) => v.repo.toLowerCase() === p.repo.toLowerCase()) ?? p);
  const [featured, ...rest] = visible.filter((p) => !recentKeys.has(p.repo.toLowerCase()));
  const groups = categories
    .map(({ id }) => ({ id, repos: rest.filter((r) => r.category === id) }))
    .filter((g) => g.repos.length > 0);
  const pickCollection = (id: string) => {
    setCollectionId(id);
    setCategory('');
  };
  const clear = () => {
    setQuery('');
    pickCollection(ALL);
  };
  const pastedRepo = repoFromLink(query);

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

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center xl:w-auto xl:shrink-0">
          {/* Results update while typing, right below, so nothing has to scroll: the button puts you in the field. */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              // Enter on a phone closes the keyboard, so the results under the field can be seen.
              if (matchMedia('(pointer: coarse)').matches) searchRef.current?.blur();
            }}
            className={cn(panel, 'flex w-full items-center gap-2 rounded-full p-2 pl-5 focus-within:border-[#00A8E8] sm:max-w-xl xl:w-[27rem]')}
          >
            <label className="min-w-0 flex-1">
              <span className="block text-[11px] text-muted-foreground">Search</span>
              <span className="relative flex items-center">
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, topic or link"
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
            <label className="hidden border-l border-border pl-4 sm:block">
              <span className="block text-[11px] text-muted-foreground">Collection</span>
              <select
                value={collection.id}
                onChange={(e) => pickCollection(e.target.value)}
                className="max-w-[8rem] truncate bg-transparent text-[15px] font-medium text-foreground focus:outline-none"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {optionName(c)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => searchRef.current?.focus()} aria-label="Search" className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-full', ink, focus)}>
              <Search className="h-5 w-5" />
            </button>
          </form>
          <div className="flex gap-2 sm:contents">
            <label className={cn(panel, 'flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full px-4 sm:hidden')}>
              <span className="shrink-0 text-[11px] text-muted-foreground">Collection</span>
              <select
                value={collection.id}
                onChange={(e) => pickCollection(e.target.value)}
                className="min-w-0 flex-1 truncate bg-transparent py-2 text-[15px] font-medium text-foreground focus:outline-none"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {optionName(c)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => add()}
              className={cn('inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold', ink, focus)}
            >
              <Plus className="h-5 w-5" aria-hidden="true" /> Add a repo
            </button>
          </div>
        </div>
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

      <p role="status" className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground empty:hidden">
        {searching && (
          <span>
            {visible.length} {visible.length === 1 ? 'repo matches' : 'repos match'} “{query.trim()}” in {optionName(collection)}
            {category && `, ${PICK_CATEGORIES[category].label}`}.
          </span>
        )}
      </p>

      <div id="github-picks-board" className="space-y-6">
        {!searching && !category && (showingAll || collection.id === MINE) && <MySubmissionsSection title="Your repos" items={own} />}

        {recent.length > 0 && (
          <section aria-labelledby="recent-title" className="space-y-4">
            <h2 id="recent-title" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Recently added
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {recent.map((p) => (
                <RepoCard key={p.repo} pick={p} stars={starsOf(p.repo)} />
              ))}
            </div>
          </section>
        )}

        {featured ? (
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="flex lg:col-span-7 [&>*]:flex-1">
              <FeaturedCard pick={featured} stars={starsOf(featured.repo)} />
            </div>
            {/* grid-cols-1: without it the column grows to its widest card and pushes the page sideways. */}
            <div className="grid grid-cols-1 content-start gap-4 lg:col-span-5">
              <StarsChart repos={collection.repos} stars={stars} />
              <SourceTicket collection={collection} />
            </div>
          </div>
        ) : (
          <div className={cn(panel, 'flex flex-col items-center gap-3 px-6 py-12 text-center')}>
            <Magpie still className="h-24 w-24" />
            <p className="text-base font-semibold text-foreground">No repos match{query ? ` “${query.trim()}”` : ' this category'}.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {(category || !showingAll) && searching && (
                <button type="button" onClick={() => pickCollection(ALL)} className={cn('min-h-11 rounded-full border border-border px-5 text-sm font-semibold', focus)}>
                  Search all picks
                </button>
              )}
              {pastedRepo && (
                <button type="button" onClick={() => add(query.trim())} className={cn('min-h-11 rounded-full border border-border px-5 text-sm font-semibold', focus)}>
                  Add {pastedRepo}
                </button>
              )}
              <button type="button" onClick={clear} className={cn('min-h-11 rounded-full px-5 text-sm font-semibold', ink, focus)}>
                Show all repos
              </button>
            </div>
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
      {adding && <SubmissionDialog kind="repo" initialLink={adding.link} onClose={() => setAdding(null)} />}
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
