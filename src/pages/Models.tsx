import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { focusRing } from '@/components/github/parts';
import { reducedMotion } from '@/components/github/motion';
import { useLiveCards } from '@/components/models/live';
import { CategoryRow } from '@/components/models/CategoryRow';
import { ModelCard } from '@/components/models/ModelCard';
import { ModelDialog } from '@/components/models/ModelDialog';
import { Pager } from '@/components/models/Pager';
import { Showcase } from '@/components/models/Showcase';
import { Toolbar } from '@/components/models/Toolbar';
import models3d from '@/data/models3d.json';
import {
  categoryLabel,
  countByCategory,
  featuredOrder,
  FILTER_PARAMS,
  filtersFrom,
  inCategory,
  isFiltered,
  isNonCommercial,
  matchModels,
  modelPages,
  MODELS_PER_PAGE,
  neighbour,
  type Model3D,
} from '@/lib/models3d';
import { withParams } from '@/lib/pickFilters';
import { cn } from '@/lib/utils';

const MODELS = featuredOrder(models3d as unknown as Model3D[]);

/** Everyone whose work some of the models are based on, each once. */
const CREDITS = [
  ...new Map(
    MODELS.flatMap(({ credit }) => (credit ? [[`${credit.url} ${credit.licence}`, credit] as const] : []))
  ).values(),
].sort((a, b) => a.author.localeCompare(b.author));

const link = cn('rounded-sm text-foreground underline underline-offset-2 hover:no-underline', focusRing);

function ModelsView() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const results = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closing = useRef(false);
  /** Where the next added card stands in the list, until it has got the focus. */
  const added = useRef(-1);

  const filters = useMemo(() => filtersFrom(params), [params]);
  const compact = params.get('size') === 'compact';
  const matches = useMemo(() => matchModels(MODELS, filters), [filters]);
  const counts = useMemo(() => countByCategory(matches), [matches]);
  const visible = useMemo(() => inCategory(matches, filters.category), [matches, filters.category]);
  const { page, to, pages, start, end } = modelPages(params.get('page'), params.get('to'), visible.length);

  const modelId = params.get('model');
  const open = modelId ? MODELS.find((m) => m.id === modelId) : undefined;
  // The arrows follow the list on the page; a model that is not in it is shown among all models.
  const around = open && !visible.includes(open) ? MODELS : visible;

  /** A change of search, filters or order starts at page 1 again; the card size does not. */
  const set = useCallback(
    (changes: Record<string, string>, replace = false) => {
      const keep = Object.keys(changes).every((key) => key === 'size');
      setParams((now) => withParams(now, keep ? changes : { page: '', to: '', ...changes }), { replace });
      // Asked for from the bar that stays on screen: the new list is shown from its start.
      if (!keep && !('page' in changes))
        requestAnimationFrame(() => {
          const el = results.current;
          if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
        });
    },
    [setParams]
  );
  const clear = () => set(Object.fromEntries(FILTER_PARAMS.map((key) => [key, ''])));

  const goTo = (n: number) => {
    set({ page: n === 1 ? '' : String(n) });
    requestAnimationFrame(() => {
      results.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
  };
  const loadMore = () => {
    added.current = end;
    setParams((now) => withParams(now, { to: String(to + 1) }), { replace: true });
  };
  // After "Load more" the keyboard goes on from the first new card. The page does not move.
  useEffect(() => {
    if (added.current < 0) return;
    const cards = results.current?.querySelectorAll<HTMLElement>('[data-model]');
    cards?.[added.current - start]?.focus({ preventScroll: true });
    added.current = -1;
  }, [start, end]);

  const openModel = useCallback(
    (id: string, from: HTMLElement) => {
      opener.current = from;
      // Nothing is open here, so a model in the address is one that does not exist: it is replaced, not kept for Back.
      setParams((now) => withParams(now, { model: id }), modelId ? { replace: true } : { state: { modelOpenedHere: true } });
    },
    [modelId, setParams]
  );
  const step = (by: 1 | -1) => {
    const next = open && neighbour(around, open.id, by);
    if (next) setParams((now) => withParams(now, { model: next.id }), { replace: true, state: location.state });
  };
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    // Opened from this page: go back to the list, so that Back does not open the model again.
    if ((location.state as { modelOpenedHere?: boolean } | null)?.modelOpenedHere) navigate(-1);
    else setParams((now) => withParams(now, { model: '' }), { replace: true });
  };
  useEffect(() => {
    closing.current = false;
  }, [modelId]);

  const live = useLiveCards(results, !!open);
  const filtered = isFiltered(filters);
  const textButton = cn('inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-medium text-foreground underline underline-offset-4 hover:no-underline sm:min-h-8', focusRing);
  const solidButton = cn('m3-outline min-h-11 px-4 text-sm font-semibold sm:min-h-10', focusRing);

  return (
    <main className="w-full max-w-[2400px]">
      <Showcase models={MODELS} quiet={!!open} onOpen={openModel} />

      <div className="relative px-5 pb-12 sm:px-8">
        <h2 className="sr-only">Browse the models</h2>
        {/* On wide screens the tabs and the tools stay on top together; below that this box has no box of its own, and only the tabs stay. */}
        <div className="contents xl:sticky xl:top-0 xl:z-20 xl:-mx-8 xl:block xl:border-b xl:border-border xl:bg-background">
          <div className="sticky top-0 z-20 -mx-5 border-b border-border bg-background sm:-mx-8 xl:static xl:mx-0">
            <CategoryRow selected={filters.category} counts={counts} total={matches.length} onSelect={(category) => set({ category })} />
          </div>
          <div className="pt-3 xl:px-8 xl:pb-3">
            <Toolbar filters={filters} compact={compact} set={set} />
          </div>
        </div>

        <section ref={results} aria-label="Models" className="scroll-mt-[49px] pt-2 xl:scroll-mt-[110px]" {...live}>
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 sm:min-h-8">
            <p role="status" className="text-sm tabular-nums text-muted-foreground">
              {visible.length ? `Showing ${start + 1} to ${end} of ${visible.length}` : 'No models found'}
            </p>
            {filtered && (
              <button type="button" onClick={clear} className={cn(textButton, '-mr-3')}>
                Clear filters
              </button>
            )}
          </div>

          {modelId && !open && (
            <div role="alert" className="mb-4 mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[10px] bg-muted px-4 py-2 text-sm text-foreground">
              <span>There is no model at this link. It may have been renamed or removed.</span>
              <button type="button" onClick={() => setParams((now) => withParams(now, { model: '' }), { replace: true })} className={cn(textButton, '-mr-3')}>
                Close this message
              </button>
            </div>
          )}

          {visible.length === 0 ? (
            <div className="rounded-[10px] bg-muted px-5 py-12 text-center">
              <p className="mx-auto max-w-[52ch] text-[15px] text-foreground">
                {matches.length && filters.category
                  ? `Nothing in ${categoryLabel(filters.category)} fits, but ${matches.length} in other categories ${matches.length === 1 ? 'does' : 'do'}.`
                  : filters.query.trim()
                    ? `Nothing fits “${filters.query.trim()}”. Try a shorter word like “tree”, “car” or “cat”, or remove a filter.`
                    : 'No model has all of these. Remove a filter to see more.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {matches.length > 0 && filters.category && (
                  <button type="button" onClick={() => set({ category: '' })} className={solidButton}>
                    Look in all categories
                  </button>
                )}
                <button type="button" onClick={clear} className={solidButton}>
                  Show all models
                </button>
              </div>
            </div>
          ) : (
            <ul
              className={cn(
                'mt-1 grid',
                compact
                  ? 'grid-cols-2 gap-x-3 gap-y-6 min-[600px]:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6'
                  : 'grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 min-[1000px]:grid-cols-3 xl:grid-cols-4 min-[2000px]:grid-cols-6'
              )}
            >
              {visible.slice(start, end).map((model) => (
                <ModelCard key={model.id} model={model} compact={compact} onOpen={openModel} />
              ))}
            </ul>
          )}

          <Pager page={page} to={to} pages={pages} more={Math.min(MODELS_PER_PAGE, visible.length - end)} onPage={goTo} onMore={loadMore} />
        </section>

        <footer className="mt-12 max-w-[75ch] text-sm leading-relaxed text-muted-foreground">
          <p>Sizes are in metres, one unit is one metre. The files open in Three.js, Blender, Unity and Godot.</p>
          {CREDITS.length > 0 && (
            <details className="mt-2">
              <summary className={cn('inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-foreground underline underline-offset-4 sm:min-h-8', focusRing)}>Credits and licences</summary>
              <p className="mt-1">Some models are changed versions of work by these authors. Each one is named on its model too.{CREDITS.some(isNonCommercial) && ' The ones with NC in the licence are for non-commercial use only.'}</p>
              <ul className="mt-2 grid gap-1.5">
                {CREDITS.map((c) => (
                  <li key={`${c.url} ${c.licence}`}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className={link}>
                      {c.title} by {c.author}
                    </a>
                    ,{' '}
                    <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer" className={link}>
                      {c.licence}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </footer>
      </div>

      {open && <ModelDialog model={open} position={around.indexOf(open) + 1} count={around.length} onStep={step} onClose={close} returnTo={opener} />}
    </main>
  );
}

export default function Models() {
  return (
    <AppLayout contribute={false} contentClassName="gp-page m3 overflow-x-clip bg-background text-foreground">
      <ModelsView />
    </AppLayout>
  );
}
