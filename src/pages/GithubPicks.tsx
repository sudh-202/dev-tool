import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { Magpie } from '@/components/github/Magpie';
import { reducedMotion, useReveal, useTilt } from '@/components/github/motion';
import { PickCard, focusRing, type Pick } from '@/components/github/PickCard';
import { PicksHero } from '@/components/github/PicksHero';
import { useLiveStars } from '@/components/github/useLiveStars';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES, type GithubCollection, type GithubRepoPick, type PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { toCollections, toPick, useDbGithubPicks } from '@/services/githubPicksService';
import { useMySubmissions } from '@/services/submissionsService';
import { SubmissionDialog } from '@/components/submissions/SubmissionDialog';
import { MySubmissionsSection } from '@/components/submissions/MySubmissions';
import { useAddGate, useOpenOnAddParam } from '@/components/submissions/useAdd';
import { ADD_PATH } from '@/lib/loginReturn';
import { repoFromLink } from '@/lib/links';
import { sortFrom, sortPicks, withParams, type PickSort } from '@/lib/pickFilters';
import { searchItems } from '@/lib/search';
import type { UserSubmission } from '@/lib/submissions';

const ALL = 'all';
const MINE = 'mine';
const RECENT = 6;
const PAGE_SIZE = 24;
const CATEGORY_IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];
const SORT_LABEL: Record<PickSort, string> = { match: 'Best match', newest: 'Newest', stars: 'Most stars', az: 'A-Z' };

const fromMine = (s: UserSubmission): Pick => ({
  repo: s.repo!,
  name: s.name,
  category: (s.category in PICK_CATEGORIES ? s.category : 'other') as PickCategory,
  what: s.what,
  bestFor: s.best_for,
  tags: s.tags,
  language: s.language,
  added: s.created_at,
  mine: s.status,
});

/** One entry per repo, whatever the letter case. A later one replaces the earlier one in its place. */
const unique = <T extends GithubRepoPick>(list: T[]): T[] => {
  const byRepo = new Map<string, T>();
  list.forEach((p) => byRepo.set(p.repo.toLowerCase(), p));
  return [...byRepo.values()];
};

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const scrollTo = (el: HTMLElement | null) => {
  el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
};

type Collection = Omit<GithubCollection, 'repos'> & { repos: Pick[] };

/** Where a collection came from, with a link to the post when there is one. */
function Credit({ collection }: { collection: Collection }) {
  const { source } = collection;
  if (collection.id === MINE) return <p className="text-sm text-muted-foreground">Only you see these. Send one to the admin to share it with everyone.</p>;
  const own = source.platform === 'DevTools';
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <span>
        {own ? 'Chosen by DevTools' : `From ${source.author}${source.handle ? ` (@${source.handle})` : ''} on ${source.platform}`}
        {collection.added && ` · added ${day(collection.added)}`}
      </span>
      {!own && (
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn('relative z-10 inline-flex min-h-8 items-center gap-1 rounded-full font-semibold text-foreground underline-offset-4 hover:underline', focusRing)}
        >
          Read the post <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only"> (opens {source.platform} in a new tab)</span>
        </a>
      )}
    </p>
  );
}

function CollectionCard({ collection, onShow }: { collection: Collection; onShow: () => void }) {
  const reveal = useReveal<HTMLLIElement>();
  return (
    <li ref={reveal} className="flex min-w-0">
      <article className="gp-card gp-tilt flex w-full flex-col gap-2 rounded-3xl border border-border bg-card p-4 [overflow-wrap:anywhere] hover:border-[#00A8E8] sm:p-5">
        <h3 className="font-display text-xl leading-snug text-foreground">{collection.title}</h3>
        <Credit collection={collection} />
        <button
          type="button"
          onClick={onShow}
          className={cn('mt-auto min-h-11 self-start rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground hover:bg-secondary/80', focusRing)}
        >
          Show {collection.repos.length} {collection.repos.length === 1 ? 'repo' : 'repos'}
          <span className="sr-only"> from {collection.title}</span>
        </button>
      </article>
    </li>
  );
}

const Grid = ({ picks, starsOf }: { picks: Pick[]; starsOf: (repo: string) => number | undefined }) => (
  <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
    {picks.map((p) => (
      <PickCard key={p.repo} pick={p} stars={starsOf(p.repo)} />
    ))}
  </ul>
);

function GithubPicksView() {
  const added = useDbGithubPicks();
  const { rows: own } = useMySubmissions('repo');
  // Search, category, collection and sort live in the address, so it can be shared and Back works.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const catParam = params.get('cat') ?? '';
  const category = (CATEGORY_IDS as string[]).includes(catParam) ? (catParam as PickCategory) : '';
  const collectionId = params.get('from') ?? ALL;
  const searching = !!query.trim();
  const sort = sortFrom(params.get('sort'), searching);
  // The open add form; `link` fills its first field.
  const [adding, setAdding] = useState<{ link: string } | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const collectionsRef = useRef<HTMLElement>(null);
  const tilt = useTilt();
  const gate = useAddGate();
  const add = (link = '') => gate(ADD_PATH.repo, () => setAdding({ link }));
  useOpenOnAddParam(() => setAdding({ link: '' }));

  const set = (changes: Record<string, string>, replace = false) => {
    setParams((now) => withParams(now, changes), { replace });
    setLimit(PAGE_SIZE);
  };
  // Typing adds one step to the history, not one per letter.
  const type = (q: string) => set({ q }, !!query || !q);

  const newest = useMemo<Pick[]>(
    () => [...added].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((r) => ({ ...toPick(r), added: r.created_at })),
    [added]
  );

  // "All picks" first, then the built-in collections, the ones from the admin page, and your own.
  const collections = useMemo<Collection[]>(() => {
    const status = new Map(own.map((s) => [s.repo!.toLowerCase(), s.status]));
    const mark = (list: Pick[]) => unique(list).map((p) => ({ ...p, mine: status.get(p.repo.toLowerCase()) }));
    const createdAt = new Map(added.map((r) => [r.repo.toLowerCase(), r.created_at]));
    const sources: Collection[] = [...GITHUB_COLLECTIONS, ...toCollections(added)].map((c) => ({
      ...c,
      repos: mark(c.repos.map((r) => ({ ...r, added: c.id.startsWith('db-') ? createdAt.get(r.repo.toLowerCase()) ?? c.added : c.added }))),
    }));
    const shared = [...GITHUB_COLLECTIONS.flatMap((c) => c.repos.map((r) => ({ ...r, added: c.added }))), ...newest];
    const sharedKeys = new Set(shared.map((p) => p.repo.toLowerCase()));
    const list: Collection[] = [
      {
        id: ALL,
        title: 'All picks',
        source: { url: '/github', author: 'DevTools', platform: 'DevTools' },
        added: '',
        repos: mark([...shared, ...own.map(fromMine).filter((p) => !sharedKeys.has(p.repo.toLowerCase()))]),
      },
      ...sources,
    ];
    if (own.length) {
      list.push({ id: MINE, title: 'Your repos', source: { url: '/github', author: 'Added by you', platform: 'DevTools' }, added: '', repos: own.map(fromMine) });
    }
    return list;
  }, [added, newest, own]);
  const collection = collections.find((c) => c.id === collectionId) ?? collections[0];
  const showingAll = collection.id === ALL;

  // Stars only for the shared repos: the names of your private ones are not sent anywhere.
  const sharedRepos = useMemo(() => unique([...GITHUB_COLLECTIONS.flatMap((c) => c.repos), ...newest]).map((r) => r.repo), [newest]);
  const stars = useLiveStars(sharedRepos);
  const starsOf = (repo: string) => stars[repo.toLowerCase()];

  const matches = useMemo(
    () =>
      searchItems(query, collection.repos, (p) => ({
        repo: p.repo,
        names: [p.name],
        text: [p.what, p.bestFor, PICK_CATEGORIES[p.category].label, p.language ?? '', p.license ?? '', ...p.tags],
      })),
    [collection, query]
  );
  const counts = useMemo(() => {
    const n = new Map<PickCategory, number>();
    matches.forEach((p) => n.set(p.category, (n.get(p.category) ?? 0) + 1));
    return n;
  }, [matches]);
  const visible = useMemo(
    () => sortPicks(category ? matches.filter((p) => p.category === category) : matches, sort, stars),
    [matches, category, sort, stars]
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

  const filtered = searching || !!category || !showingAll;
  // What the admin added lately gets its own row on top of the untouched page.
  const recentKeys = new Set(!filtered && sort === 'newest' ? newest.slice(0, RECENT).map((p) => p.repo.toLowerCase()) : []);
  const recent = visible.filter((p) => recentKeys.has(p.repo.toLowerCase()));
  const rest = visible.filter((p) => !recentKeys.has(p.repo.toLowerCase()));
  const shown = rest.slice(0, limit);
  const left = rest.length - shown.length;
  const pastedRepo = repoFromLink(query);
  const reset = () => set({ q: '', cat: '', from: '', sort: '' });

  const pickCategory = (id: PickCategory) => {
    set({ cat: category === id ? '' : id });
    // Bring the results up when the tiles have pushed them out of sight.
    const top = resultsRef.current?.getBoundingClientRect().top ?? 0;
    if (category !== id && top > window.innerHeight * 0.6) requestAnimationFrame(() => scrollTo(resultsRef.current));
  };
  const showCollection = (id: string) => {
    set({ from: id, cat: '', q: '' });
    requestAnimationFrame(() => scrollTo(resultsRef.current));
  };

  const others = collections.filter((c) => c.id !== ALL && c.id !== MINE).sort((a, b) => b.added.localeCompare(a.added));
  const label = [searching && `“${query.trim()}”`, category && PICK_CATEGORIES[category].label, !showingAll && collection.title].filter(Boolean).join(' · ');
  const sorts: PickSort[] = searching ? ['match', 'stars', 'newest', 'az'] : ['newest', 'stars', 'az'];

  return (
    <div className="mx-auto w-full max-w-7xl px-3 pb-10 pt-4 sm:px-6" {...tilt}>
      <PicksHero
        repos={collections[0].repos.length}
        collections={others.length}
        onAdd={() => add()}
        onBrowse={() => scrollTo(collectionsRef.current)}
      />

      {/* The search box stays at the top while scrolling. */}
      <div className="sticky top-0 z-20 -mx-3 bg-background px-3 py-3 sm:-mx-6 sm:px-6">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            // Enter on a phone closes the keyboard, so the results can be seen.
            if (matchMedia('(pointer: coarse)').matches) searchRef.current?.blur();
          }}
          className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border-2 border-border bg-card py-1.5 pl-4 pr-1.5 shadow-[0_8px_30px_-18px_rgba(11,20,36,0.45)] focus-within:border-[#00A8E8] sm:pl-5"
        >
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && query && type('')}
            aria-label="Search repos by name, topic or link"
            placeholder="Search: pose, MCP, CAD…"
            className="h-11 min-w-0 flex-1 bg-transparent text-base font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground/70 focus:outline-none sm:text-lg [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                type('');
                searchRef.current?.focus({ preventScroll: true });
              }}
              aria-label="Clear search"
              className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground', focusRing)}
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <kbd aria-hidden="true" className="hidden rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground sm:block">
              /
            </kbd>
          )}
          <button
            type="button"
            onClick={() => searchRef.current?.focus({ preventScroll: true })}
            aria-label="Search"
            className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#00A8E8] text-[#0B1424]', focusRing)}
          >
            <Search className="h-5 w-5" />
          </button>
        </form>
      </div>

      {/* Kinds of repo: big picture tiles, a slim row of chips once you type. */}
      <div
        role="group"
        aria-label="Filter by category"
        className={cn(searching ? 'flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]' : 'grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6')}
      >
        {CATEGORY_IDS.filter((id) => !searching || counts.get(id) || category === id).map((id, i) => {
          const on = category === id;
          const n = counts.get(id) ?? 0;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              disabled={!n && !on}
              onClick={() => pickCategory(id)}
              title={PICK_CATEGORIES[id].blurb}
              style={{ animationDelay: `${i * 30}ms` }}
              className={cn(
                'gp-card gp-tilt group relative flex min-w-0 items-center rounded-2xl border text-foreground disabled:opacity-40',
                searching ? 'min-h-11 shrink-0 gap-2 rounded-full px-3 text-sm' : 'gp-rise flex-col justify-start gap-1 px-1 pb-2 pt-2 text-center sm:px-2',
                on ? 'border-[#00A8E8] bg-secondary ring-2 ring-[#00A8E8]' : 'border-border bg-card enabled:hover:border-[#00A8E8]',
                focusRing
              )}
            >
              <img
                src={`/github/cat-${id}.webp`}
                alt=""
                width={searching ? 28 : 72}
                height={searching ? 28 : 72}
                loading="lazy"
                decoding="async"
                className={cn(
                  'shrink-0 transition-transform duration-300 group-enabled:group-hover:-translate-y-1 group-enabled:group-hover:scale-110 motion-reduce:transform-none',
                  searching ? 'h-7 w-7' : 'h-14 w-14 sm:h-[4.5rem] sm:w-[4.5rem]'
                )}
              />
              <span className={cn('min-w-0 font-semibold leading-tight', !searching && 'text-[12px] [overflow-wrap:anywhere] sm:text-[13px]')}>
                {PICK_CATEGORIES[id].label}
              </span>
              <span className={cn('text-xs tabular-nums text-muted-foreground', !searching && 'absolute right-2 top-1.5')}>
                {n}
                <span className="sr-only"> repos</span>
              </span>
            </button>
          );
        })}
      </div>

      <div ref={resultsRef} className="scroll-mt-24 pt-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">
              {category ? PICK_CATEGORIES[category].label : !showingAll ? collection.title : searching ? 'Results' : 'All repos'}
            </h2>
            <p role="status" className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {searching
                ? `${visible.length} ${visible.length === 1 ? 'repo matches' : 'repos match'} ${label}`
                : `${visible.length} ${visible.length === 1 ? 'repo' : 'repos'}${category ? `. ${PICK_CATEGORIES[category].blurb}` : ''}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Sort" className="flex w-full rounded-full border border-border bg-card p-1 sm:w-auto">
              {sorts.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={sort === s}
                  onClick={() => set({ sort: s === sorts[0] ? '' : s }, true)}
                  className={cn(
                    'min-h-9 flex-1 whitespace-nowrap rounded-full px-1.5 text-[13px] sm:flex-none sm:px-3 sm:text-sm',
                    sort === s ? 'bg-[#0B1424] font-semibold text-white dark:bg-white dark:text-[#0B1424]' : 'text-muted-foreground hover:text-foreground',
                    focusRing
                  )}
                >
                  {SORT_LABEL[s]}
                </button>
              ))}
            </div>
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 lg:flex-none">
              <span className="shrink-0 text-xs text-muted-foreground">Collection</span>
              <select
                value={collection.id}
                onChange={(e) => set({ from: e.target.value === ALL ? '' : e.target.value, cat: '' })}
                className="min-w-0 flex-1 truncate bg-transparent py-2 text-sm font-semibold text-foreground focus:outline-none focus-visible:underline lg:max-w-[14rem] [&>option]:bg-card"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            {filtered && (
              <button type="button" onClick={reset} className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-foreground hover:bg-muted', focusRing)}>
                <X className="h-4 w-4" aria-hidden="true" /> Reset
              </button>
            )}
          </div>
        </div>
        {!showingAll && (
          <div className="mt-2">
            <Credit collection={collection} />
          </div>
        )}

        <div id="github-picks-board" className="mt-4 space-y-6">
          {!searching && !category && (showingAll || collection.id === MINE) && <MySubmissionsSection title="Your repos" items={own} />}

          {recent.length > 0 && (
            <section aria-labelledby="recent-title" className="space-y-3">
              <h3 id="recent-title" className="text-lg font-semibold text-foreground">
                Recently added
              </h3>
              <Grid picks={recent} starsOf={starsOf} />
            </section>
          )}

          {shown.length > 0 && <Grid picks={shown} starsOf={starsOf} />}

          {left > 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setLimit(limit + PAGE_SIZE)}
                className={cn('min-h-12 rounded-full border border-border bg-card px-6 text-sm font-semibold text-foreground hover:border-[#00A8E8]', focusRing)}
              >
                Show {Math.min(PAGE_SIZE, left)} more ({left} left)
              </button>
            </div>
          )}

          {!visible.length && (
            <div className="gp-rise flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card px-6 py-10 text-center [overflow-wrap:anywhere]">
              <Magpie still className="h-24 w-24" />
              <p className="text-base font-semibold text-foreground">Nothing found{searching ? ` for “${query.trim()}”` : ''}.</p>
              <p className="max-w-sm text-sm text-muted-foreground">Try a shorter word, such as “pose”, “audio” or “MCP”, or clear the filters.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {searching && (category || !showingAll) && (
                  <button type="button" onClick={() => set({ cat: '', from: '' })} className={cn('min-h-11 rounded-full border border-border px-5 text-sm font-semibold', focusRing)}>
                    Search all picks
                  </button>
                )}
                {pastedRepo && (
                  <button type="button" onClick={() => add(query.trim())} className={cn('min-h-11 rounded-full border border-border px-5 text-sm font-semibold', focusRing)}>
                    Add {pastedRepo}
                  </button>
                )}
                <button type="button" onClick={reset} className={cn('min-h-11 rounded-full bg-[#0B1424] px-5 text-sm font-semibold text-white dark:bg-white dark:text-[#0B1424]', focusRing)}>
                  Show all repos
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <section ref={collectionsRef} aria-labelledby="collections-title" className="scroll-mt-24 space-y-3 pt-10">
        <div>
          <h2 id="collections-title" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Collections
          </h2>
          <p className="text-sm text-muted-foreground">Lists these picks came from, with the post that shared them.</p>
        </div>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {others.map((c) => (
            <CollectionCard key={c.id} collection={c} onShow={() => showCollection(c.id)} />
          ))}
        </ul>
      </section>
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
