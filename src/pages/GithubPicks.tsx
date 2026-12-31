import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Github, Layers, Plus, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { Bird } from '@/components/github/Bird';
import { reducedMotion } from '@/components/github/motion';
import { CategoryBoard } from '@/components/github/CategoryBoard';
import { PickCard } from '@/components/github/PickCard';
import { PickDetails } from '@/components/github/PickDetails';
import { focusRing, type Pick } from '@/components/github/parts';
import { useColumns } from '@/components/github/useColumns';
import { useLiveStars } from '@/components/github/useLiveStars';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { GITHUB_COLLECTIONS, PICK_CATEGORIES, PICK_ROLES, type GithubCollection, type GithubRepoPick, type PickCategory } from '@/data/githubPicks';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { toCollections, toPick, useDbGithubPicks } from '@/services/githubPicksService';
import { useMySubmissions } from '@/services/submissionsService';
import { SubmissionDialog } from '@/components/submissions/SubmissionDialog';
import { MySubmissionsSection } from '@/components/submissions/MySubmissions';
import { useAddGate, useOpenOnAddParam } from '@/components/submissions/useAdd';
import { ADD_PATH, clearReturn } from '@/lib/loginReturn';
import { repoFromLink } from '@/lib/links';
import { pageList, pageOf, pageSizeFor, sortFrom, sortPicks, withParams, type PickSort } from '@/lib/pickFilters';
import { searchItems } from '@/lib/search';
import type { UserSubmission } from '@/lib/submissions';

const ALL = 'all';
const MINE = 'mine';
const CATEGORY_IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];
const SORT_LABEL: Record<PickSort, string> = { match: 'Best match', newest: 'Newest', stars: 'Most stars', az: 'A–Z' };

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

/** One entry per repo, whatever the letter case. The later one counts, also for its place in the list, and keeps the role of the earlier one. */
const unique = <T extends GithubRepoPick>(list: T[]): T[] => {
  const byRepo = new Map<string, T>();
  list.forEach((p) => {
    const key = p.repo.toLowerCase();
    const role = p.role ?? byRepo.get(key)?.role;
    byRepo.delete(key);
    byRepo.set(key, { ...p, role });
  });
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

/** Picks the collection to look at. The list says where each one came from. */
function CollectionMenu({ collections, current, onPick }: { collections: Collection[]; current: string; onPick: (id: string) => void }) {
  const nameOf = (c: Collection) => (c.id === ALL ? 'All collections' : c.title);
  const chosen = collections.find((c) => c.id === current) ?? collections[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Collection: ${nameOf(chosen)}`}
          className={cn('inline-flex h-10 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted max-sm:flex-1 sm:max-w-[13rem]', focusRing)}
        >
          <Layers className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">{nameOf(chosen)}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      {/* Drawn outside the page, so it takes the page's colours itself. */}
      <DropdownMenuContent
        align="end"
        collisionPadding={16}
        className="gp-page max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-card p-1.5 text-foreground"
      >
        {collections.map((c) => (
          <DropdownMenuItem
            key={c.id}
            role="menuitemradio"
            aria-checked={c.id === chosen.id}
            onSelect={() => onPick(c.id)}
            className="cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 focus:bg-muted focus:text-foreground"
          >
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className="block text-sm font-medium leading-snug">{nameOf(c)}</span>
              <span className="mt-0.5 block text-[13px] text-muted-foreground">
                {c.source.platform === 'DevTools' ? '' : `by ${c.source.author} on ${c.source.platform}, `}
                {c.repos.length} {c.repos.length === 1 ? 'repo' : 'repos'}
              </span>
            </span>
            <Check className={cn('mt-0.5 h-4 w-4 shrink-0', c.id !== chosen.id && 'invisible')} aria-hidden="true" />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SortControl({ sorts, sort, onSort }: { sorts: PickSort[]; sort: PickSort; onSort: (sort: PickSort) => void }) {
  return (
    <div role="group" aria-label="Sort" className="flex h-10 items-stretch rounded-full bg-muted px-1 max-sm:w-full">
      {sorts.map((s) => (
        <button key={s} type="button" aria-pressed={s === sort} onClick={() => onSort(s)} className={cn('group flex flex-auto items-center rounded-full', focusRing)}>
          <span
            className={cn(
              'flex h-8 w-full items-center justify-center whitespace-nowrap rounded-full px-2.5 text-xs font-medium transition-colors',
              s === sort ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground group-hover:text-foreground'
            )}
          >
            {SORT_LABEL[s]}
          </span>
        </button>
      ))}
    </div>
  );
}

/** A filter that is on; a click takes it off. */
function Chip({ text, onRemove }: { text: string; onRemove: () => void }) {
  return (
    <button type="button" onClick={onRemove} aria-label={`Remove filter ${text}`} className={cn('group inline-flex min-h-11 min-w-0 max-w-full items-center rounded-full', focusRing)}>
      <span className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-muted pl-3 pr-2 text-[13px] font-medium text-foreground">
        <span className="max-w-[14rem] truncate">{text}</span>
        <X className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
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
  // The repo in the details panel; it stays set while the panel slides out.
  const [details, setDetails] = useState<{ pick: Pick; open: boolean } | null>(null);
  const openedFrom = useRef<HTMLElement | null>(null);
  const phone = useIsMobile();
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const columns = useColumns(resultsRef);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const gate = useAddGate();
  const add = (link = '') => gate(ADD_PATH.repo, () => setAdding({ link }));
  useOpenOnAddParam(() => setAdding({ link: '' }));
  // The bar this page leaves out does this elsewhere: an unfinished sign-in leads nowhere later on.
  useEffect(clearReturn, []);

  const set = (changes: Record<string, string>, replace = false) => {
    // Any other filter or order starts at the first page again.
    setParams((now) => withParams(now, { page: '', ...changes }), { replace });
  };
  // Back with the panel open leads to another list: close it.
  useEffect(() => setDetails((d) => d && { ...d, open: false }), [params]);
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
        starts: p.role ? [PICK_ROLES[p.role]] : [],
      })),
    [query]
  );
  const matches = useMemo(() => search(collection.repos), [collection, search]);
  // From "Your repos" the categories lead back to all picks, so they count those.
  const boardMatches = useMemo(() => (mine ? search(collections[0].repos) : matches), [mine, search, collections, matches]);
  const counts = useMemo(() => {
    const n = new Map<PickCategory, number>();
    boardMatches.forEach((p) => n.set(p.category, (n.get(p.category) ?? 0) + 1));
    return n;
  }, [boardMatches]);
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
      if (document.querySelector('[role=dialog], [role=menu]')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const chips = [
    category && !mine && { key: 'cat', text: PICK_CATEGORIES[category].label },
    !showingAll && !mine && { key: 'from', text: collection.title },
    searching && { key: 'q', text: `“${query.trim()}”` },
  ].filter((c): c is { key: string; text: string } => !!c);
  const { page, pages, start, end } = pageOf(params.get('page'), visible.length, pageSizeFor(columns));
  const pastedRepo = repoFromLink(query);
  const reset = () => set({ q: '', cat: '', from: '', sort: '' });
  // The button just used disappears: hand the focus to the result count next to it.
  const clear = (action: () => void) => {
    action();
    statusRef.current?.focus({ preventScroll: true });
  };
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
  const pageButton = cn('min-h-11 min-w-11 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent', focusRing);
  const emptyButton = cn('min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted', focusRing);

  return (
    <div className="w-full max-w-[2400px] px-5 pb-12 pt-6 sm:px-8 sm:pt-7 min-[900px]:pt-8">
      {/* Breathable single-row header with GitHub logo */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="mr-auto flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-foreground text-background shadow-sm" aria-hidden="true">
            <Github className="h-5 w-5" />
          </span>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="text-[1.6rem] font-bold leading-tight tracking-tight text-foreground min-[900px]:text-[1.85rem]">GitHub Picks</h1>
            <p ref={statusRef} role="status" tabIndex={-1} className="whitespace-nowrap text-xs font-medium text-muted-foreground focus:outline-none">
              {visible.length} {searching ? (visible.length === 1 ? 'match' : 'matches') : visible.length === 1 ? 'repo' : 'repos'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 max-sm:w-full">
          {own.length > 0 && (
            <button
              type="button"
              aria-pressed={mine}
              onClick={() => set({ from: mine ? '' : MINE, cat: '' })}
              className={cn(
                'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors',
                mine ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-foreground hover:bg-muted',
                focusRing
              )}
            >
              Your repos <span className={cn('text-[11px] tabular-nums', !mine && 'text-muted-foreground')}>{own.length}</span>
            </button>
          )}
          <CollectionMenu collections={collections.filter((c) => c.id !== MINE)} current={mine ? ALL : collection.id} onPick={(id) => set({ from: id === ALL ? '' : id, cat: '' })} />
          <SortControl sorts={sorts} sort={sort} onSort={(s) => set({ sort: s === sorts[0] ? '' : s }, true)} />
        </div>

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (matchMedia('(pointer: coarse)').matches) searchRef.current?.blur();
          }}
          className="relative flex h-10 min-w-0 flex-1 items-center rounded-xl border border-input bg-card pl-3 transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring min-[900px]:max-w-[260px]"
        >
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && query && type('')}
            aria-label="Search repos by name, topic or link"
            placeholder="Search name or topic"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                type('');
                searchRef.current?.focus({ preventScroll: true });
              }}
              aria-label="Clear search"
              className={cn('grid h-full w-9 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-foreground', focusRing)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <kbd aria-hidden="true" className="mr-2.5 hidden rounded border border-border px-1 font-sans text-[11px] leading-4 text-muted-foreground md:block">
              /
            </kbd>
          )}
        </form>
        <button
          type="button"
          onClick={() => add()}
          className={cn(
            'relative z-10 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-foreground px-3.5 text-xs font-semibold text-background transition-opacity hover:opacity-90',
            focusRing
          )}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add a repo
        </button>
      </header>

      <CategoryBoard selected={mine ? '' : category} counts={counts} onSelect={(id) => set(mine ? { cat: id, from: '' } : { cat: !id || category === id ? '' : id })} />

      <div ref={resultsRef} className="scroll-mt-4 pt-5 sm:pt-6">
        <h2 className="sr-only">Repos</h2>
        {(chips.length > 0 || (!showingAll && !mine) || (category === 'webgames' && !mine)) && (
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            {chips.map((c) => (
              <Chip key={c.key} text={c.text} onRemove={() => clear(() => set({ [c.key]: '' }))} />
            ))}
            {chips.length + (mine ? 1 : 0) > 1 && (
              <button type="button" onClick={() => clear(reset)} className={cn('min-h-8 shrink-0 rounded px-1 text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground', focusRing)}>
                Reset
              </button>
            )}
            {!showingAll && !mine && <Credit collection={collection} />}
            {category === 'webgames' && !mine && (
              <p className="text-xs text-muted-foreground">
                For agents:{' '}
                <a href="/skills/browser-game-kit/SKILL.md" target="_blank" rel="noreferrer" className="font-medium text-foreground underline">
                  game kit SKILL.md
                </a>
              </p>
            )}
          </div>
        )}

        {/* A new key per filter, order and page: the list comes in once, and not on every letter typed. */}
        <div id="github-picks-board" key={[category, collection.id, sort, page].join('|')} className="gp-fade">
          {mine ? (
            <MySubmissionsSection title="Your repos" items={ownShown} />
          ) : (
            visible.length > 0 && (
              <ul style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} className={cn('grid gap-[18px]', !searching && 'gp-rise')}>
                {visible.slice(start, end).map((p, i) => (
                  <PickCard
                    key={p.repo}
                    pick={p}
                    stars={starsOf(p.repo)}
                    index={i}
                    onOpen={(card) => {
                      openedFrom.current = card;
                      setDetails({ pick: p, open: true });
                    }}
                  />
                ))}
              </ul>
            )
          )}

          {!visible.length && (
            <div className="rounded-2xl border border-border bg-card px-5 py-8 [overflow-wrap:anywhere] sm:px-6">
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
          <nav aria-label="Pages" className="flex items-center justify-between gap-1 pt-5 sm:justify-center">
            <button type="button" aria-disabled={page === 1} onClick={() => goTo(page - 1)} className={pageButton}>
              Previous
            </button>
            <span className="text-sm tabular-nums text-muted-foreground sm:hidden">
              Page {page} of {pages}
            </span>
            <span className="hidden items-center gap-1 sm:flex">
              {pageList(page, pages).map((n, i) =>
                n ? (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Page ${n}`}
                    aria-current={n === page ? 'page' : undefined}
                    onClick={() => goTo(n)}
                    className={cn(pageButton, 'tabular-nums', n === page && 'bg-foreground text-background hover:bg-foreground')}
                  >
                    {n}
                  </button>
                ) : (
                  <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted-foreground">
                    …
                  </span>
                )
              )}
            </span>
            <button type="button" aria-disabled={page === pages} onClick={() => goTo(page + 1)} className={pageButton}>
              Next
            </button>
          </nav>
        )}
        <aside aria-label="Suggest a repository" className="relative mt-14 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 sm:px-6 sm:py-5">
          <Bird />
          <div className="min-w-0 pr-16 sm:pr-20">
            <p className="text-sm font-semibold text-foreground">Found a great open-source repo?</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Share it with the catalog so other builders and AI agents can use it too.</p>
          </div>
          <button
            type="button"
            onClick={() => add()}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background transition-opacity hover:opacity-90',
              focusRing
            )}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Suggest a repo
          </button>
        </aside>
      </div>
      {details && (
        <PickDetails
          pick={details.pick}
          stars={starsOf(details.pick.repo)}
          open={details.open}
          phone={phone}
          onClose={() => setDetails({ ...details, open: false })}
          returnTo={openedFrom}
        />
      )}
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
