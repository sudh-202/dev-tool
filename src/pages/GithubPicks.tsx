import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { Bird } from '@/components/github/Bird';
import { reducedMotion } from '@/components/github/motion';
import { PickRow, type Pick } from '@/components/github/PickRow';
import { useLiveStars } from '@/components/github/useLiveStars';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES, type GithubCollection, type GithubRepoPick, type PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { toCollections, toPick, useDbGithubPicks } from '@/services/githubPicksService';
import { useMySubmissions } from '@/services/submissionsService';
import { SubmissionDialog } from '@/components/submissions/SubmissionDialog';
import { MySubmissionsSection } from '@/components/submissions/MySubmissions';
import { useAddGate, useOpenOnAddParam } from '@/components/submissions/useAdd';
import { ADD_PATH, clearReturn } from '@/lib/loginReturn';
import { repoFromLink } from '@/lib/links';
import { pageOf, sortFrom, sortPicks, withParams, type PickSort } from '@/lib/pickFilters';
import { searchItems } from '@/lib/search';
import type { UserSubmission } from '@/lib/submissions';

const ALL = 'all';
const MINE = 'mine';
const PAGE_SIZE = 12;
const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const CATEGORY_IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];
const SORT_LABEL: Record<PickSort, string> = { match: 'Best match', newest: 'Newest first', stars: 'Most stars', az: 'Name, A to Z' };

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

type Collection = Omit<GithubCollection, 'repos'> & { repos: Pick[] };

/** Where a collection came from, with a link to the post when there is one. */
function Credit({ collection }: { collection: Collection }) {
  const { source } = collection;
  const own = source.platform === 'DevTools';
  return (
    <p className="pt-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">
      {own ? 'Chosen by DevTools' : `Shared by ${source.author}${source.handle ? ` (@${source.handle})` : ''} on ${source.platform}`}
      {collection.added && `, added here ${day(collection.added)}`}.{' '}
      {!own && (
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn('inline-block rounded py-1 font-medium text-foreground underline underline-offset-4', focusRing)}
        >
          Read the post
          <span className="sr-only"> (opens {source.platform} in a new tab)</span>
        </a>
      )}
    </p>
  );
}

function QuietSelect({ label, value, onChange, className, children }: { label: string; value: string; onChange: (value: string) => void; className?: string; children: ReactNode }) {
  return (
    <label className={cn('relative flex min-w-0 items-center', className)}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-lg bg-transparent pr-6 text-base font-medium text-foreground [field-sizing:content] sm:text-sm [&>option]:bg-card [&>option]:text-foreground',
          focusRing
        )}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-0.5 h-4 w-4 text-muted-foreground" />
    </label>
  );
}

function Tab({ on, count, disabled, title, onClick, children }: { on: boolean; count: number; disabled?: boolean; title?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cn(
        'group inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded text-[15px] font-medium transition-colors disabled:opacity-40',
        on ? 'text-foreground' : 'text-muted-foreground enabled:hover:text-foreground',
        focusRing
      )}
    >
      <span className={cn('border-b-2 py-0.5', on ? 'border-foreground' : 'border-transparent')}>
        {children} <span className="text-xs font-normal tabular-nums text-muted-foreground">{count}</span>
      </span>
    </button>
  );
}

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
  // The row whose details are open.
  const [openRepo, setOpenRepo] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const gate = useAddGate();
  const add = (link = '') => gate(ADD_PATH.repo, () => setAdding({ link }));
  useOpenOnAddParam(() => setAdding({ link: '' }));
  // The bar this page leaves out does this elsewhere: an unfinished sign-in leads nowhere later on.
  useEffect(clearReturn, []);

  const set = (changes: Record<string, string>, replace = false) => {
    // Any other filter or order starts at the first page again.
    setParams((now) => withParams(now, { page: '', ...changes }), { replace });
    setOpenRepo('');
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
  const mine = collection.id === MINE;

  // Stars only for the shared repos: the names of your private ones are not sent anywhere.
  const sharedRepos = useMemo(() => unique([...GITHUB_COLLECTIONS.flatMap((c) => c.repos), ...newest]).map((r) => r.repo), [newest]);
  const stars = useLiveStars(sharedRepos);
  const starsOf = (repo: string) => stars[repo.toLowerCase()];

  const search = useMemo(
    () => (repos: Pick[]) =>
      searchItems(query, repos, (p) => ({
        repo: p.repo,
        names: [p.name],
        text: [p.what, p.bestFor, PICK_CATEGORIES[p.category].label, p.language ?? '', p.license ?? '', ...p.tags],
      })),
    [query]
  );
  const matches = useMemo(() => search(collection.repos), [collection, search]);
  // From "Your repos" the categories lead back to all picks, so they count those.
  const tabMatches = useMemo(() => (mine ? search(collections[0].repos) : matches), [mine, search, collections, matches]);
  const counts = useMemo(() => {
    const n = new Map<PickCategory, number>();
    tabMatches.forEach((p) => n.set(p.category, (n.get(p.category) ?? 0) + 1));
    return n;
  }, [tabMatches]);
  const visible = useMemo(
    () => sortPicks(category && !mine ? matches.filter((p) => p.category === category) : matches, sort, stars),
    [matches, category, mine, sort, stars]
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

  // On a phone the categories are one row: keep the chosen one in sight.
  useEffect(() => {
    const row = tabsRef.current;
    const on = row?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (row && on) row.scrollLeft = on.offsetLeft - 40;
  }, [category, collection.id]);

  const filtered = searching || !!category || !showingAll;
  const { page, pages, start, end } = pageOf(params.get('page'), visible.length, PAGE_SIZE);
  const pastedRepo = repoFromLink(query);
  const reset = () => set({ q: '', cat: '', from: '', sort: '' });
  const goTo = (n: number) => {
    if (n < 1 || n > pages) return;
    set({ page: n === 1 ? '' : String(n) });
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }));
  };

  // Your own repos, filtered and sorted like the list.
  const place = new Map(visible.map((p, i) => [p.repo.toLowerCase(), i]));
  const placeOf = (s: UserSubmission) => place.get((s.repo ?? '').toLowerCase()) ?? -1;
  const ownShown = own.filter((s) => placeOf(s) >= 0).sort((a, b) => placeOf(a) - placeOf(b));
  const sorts: PickSort[] = searching ? ['match', 'newest', 'stars', 'az'] : ['newest', 'stars', 'az'];
  const pageButton = cn('min-h-11 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent', focusRing);
  const emptyButton = cn('min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted', focusRing);

  return (
    <div className="w-full max-w-[1088px] px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1">
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground sm:text-[2rem]">GitHub picks</h1>
        <button
          type="button"
          onClick={() => add()}
          className={cn('relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-sm font-medium text-background transition-opacity hover:opacity-90', focusRing)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a repo
        </button>
        {/* The room on the right is where the bird sits. */}
        <p className="col-span-2 pr-20 text-[15px] leading-relaxed text-muted-foreground sm:pr-28">{sharedRepos.length} open-source repos worth using, picked by hand.</p>
      </header>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          // Enter on a phone closes the keyboard, so the results can be seen.
          if (matchMedia('(pointer: coarse)').matches) searchRef.current?.blur();
        }}
        className="relative mt-5 flex items-center rounded-xl border border-input bg-card pl-3.5 pr-1 transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring sm:mt-8"
      >
        <Bird />
        <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && query && type('')}
          aria-label="Search repos by name, topic or link"
          placeholder="Search by name or topic"
          className="h-12 min-w-0 flex-1 bg-transparent px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              type('');
              searchRef.current?.focus({ preventScroll: true });
            }}
            aria-label="Clear search"
            className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground', focusRing)}
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        ) : (
          <kbd aria-hidden="true" className="mr-2.5 hidden rounded border border-border px-1.5 font-sans text-xs leading-5 text-muted-foreground md:block">
            /
          </kbd>
        )}
      </form>

      <div
        ref={tabsRef}
        role="group"
        aria-label="Filter by category"
        className="relative mt-3 flex gap-x-5 max-md:-mx-4 max-md:overflow-x-auto max-md:pl-4 max-md:pr-12 max-md:[mask-image:linear-gradient(to_right,#000_calc(100%_-_3rem),transparent)] max-md:[scrollbar-width:none] sm:max-md:-mx-6 sm:max-md:pl-6 md:flex-wrap max-md:[&::-webkit-scrollbar]:hidden"
      >
        <Tab on={!category && !mine} count={tabMatches.length} onClick={() => set(mine ? { cat: '', from: '' } : { cat: '' })}>
          All
        </Tab>
        {own.length > 0 && (
          <Tab on={mine} count={own.length} onClick={() => set({ from: MINE, cat: '' })}>
            Your repos
          </Tab>
        )}
        {CATEGORY_IDS.map((id) => {
          const on = category === id && !mine;
          const n = counts.get(id) ?? 0;
          return (
            <Tab key={id} on={on} count={n} disabled={!n && !on} title={PICK_CATEGORIES[id].blurb} onClick={() => set(mine ? { cat: id, from: '' } : { cat: on ? '' : id })}>
              {PICK_CATEGORIES[id].label}
            </Tab>
          );
        })}
      </div>

      <div ref={resultsRef} className="scroll-mt-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-x-6 border-b border-border">
          <div className="flex min-w-0 items-center gap-x-4">
            <p role="status" className="min-h-11 min-w-0 py-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {searching
                ? `${visible.length} ${visible.length === 1 ? 'repo matches' : 'repos match'} “${query.trim()}”`
                : `${visible.length} ${visible.length === 1 ? 'repo' : 'repos'}`}
            </p>
            {filtered && (
              <button type="button" onClick={reset} className={cn('min-h-11 shrink-0 rounded text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground', focusRing)}>
                Reset
              </button>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-x-5 max-sm:w-full">
            <QuietSelect label="Collection" value={mine ? ALL : collection.id} onChange={(id) => set({ from: id === ALL ? '' : id, cat: '' })} className="max-sm:flex-1 sm:max-w-[16rem]">
              {collections
                .filter((c) => c.id !== MINE)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id === ALL ? 'All collections' : c.title}
                  </option>
                ))}
            </QuietSelect>
            <QuietSelect label="Sort" value={sort} onChange={(s) => set({ sort: s === sorts[0] ? '' : s }, true)} className="shrink-0">
              {sorts.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABEL[s]}
                </option>
              ))}
            </QuietSelect>
          </div>
        </div>
        {!showingAll && !mine && <Credit collection={collection} />}

        {/* A new key per filter, order and page: the list fades in once, and not on every letter typed. */}
        <div id="github-picks-board" key={[category, collection.id, sort, page].join('|')} className="gp-fade">
          {mine ? (
            <MySubmissionsSection title="Your repos" items={ownShown} className="pt-5" />
          ) : (
            visible.length > 0 && (
              <ul>
                {visible.slice(start, end).map((p) => (
                  <PickRow key={p.repo} pick={p} stars={starsOf(p.repo)} open={openRepo === p.repo} onToggle={() => setOpenRepo(openRepo === p.repo ? '' : p.repo)} />
                ))}
              </ul>
            )
          )}

          {!visible.length && (
            <div className="py-10 [overflow-wrap:anywhere]">
              <p className="text-[15px] text-foreground">
                {searching ? `Nothing found for “${query.trim()}”. Try a shorter word, such as “pose”, “audio” or “MCP”.` : 'No repos here with these filters.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {searching && (category || !showingAll) && (
                  <button type="button" onClick={() => set({ cat: '', from: '' })} className={emptyButton}>
                    Search all picks
                  </button>
                )}
                {pastedRepo && (
                  <button type="button" onClick={() => add(query.trim())} className={emptyButton}>
                    Add {pastedRepo}
                  </button>
                )}
                <button type="button" onClick={reset} className={emptyButton}>
                  Show all repos
                </button>
              </div>
            </div>
          )}
        </div>

        {!mine && pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-2 pt-4 sm:justify-start sm:gap-4">
            <button type="button" aria-disabled={page === 1} onClick={() => goTo(page - 1)} className={cn(pageButton, 'sm:-ml-1')}>
              Previous
            </button>
            <span aria-current="page" className="text-sm tabular-nums text-muted-foreground">
              Page {page} of {pages}
            </span>
            <button type="button" aria-disabled={page === pages} onClick={() => goTo(page + 1)} className={pageButton}>
              Next
            </button>
          </nav>
        )}
      </div>
      {adding && <SubmissionDialog kind="repo" initialLink={adding.link} onClose={() => setAdding(null)} />}
    </div>
  );
}

export default function GithubPicks() {
  return (
    <AppLayout contribute={false} contentClassName="gp-page overflow-x-clip bg-background text-foreground">
      <GithubPicksView />
    </AppLayout>
  );
}
