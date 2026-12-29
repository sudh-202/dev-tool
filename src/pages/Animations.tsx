import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AnimationCard } from '@/components/animations/AnimationCard';
import { AnimationDetails } from '@/components/animations/AnimationDetails';
import { Hyper3dLibrary } from '@/components/animations/Hyper3dLibrary';
import { createStage, type Stage } from '@/components/animations/stage';
import { AppLayout } from '@/components/AppLayout';
import { reducedMotion } from '@/components/github/motion';
import { focusRing } from '@/components/github/parts';
import { useColumns } from '@/components/github/useColumns';
import { useIsMobile } from '@/hooks/use-mobile';
import { HYPER3D_CLIPS } from '@/lib/hyper3dClips';
import { ANIMATION_CARDS, ANIMATION_PACKS, animationColumnsFor, searchCards, type AnimationCardData, type AnimationModel, type AnimationPack } from '@/lib/animationCatalog';
import { pageList, pageOf, withParams } from '@/lib/pickFilters';
import { cn } from '@/lib/utils';

const ROWS = 4;

function AnimationsView({ tabs }: { tabs: ReactNode }) {
  // Pack, search, page and model live in the address, so it can be shared and Back works.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const pack = ANIMATION_PACKS.find((p) => p.id === params.get('pack'));
  const chosen = pack?.models.find((m) => m.id === params.get('model'));
  const modelOf = (p: AnimationPack) => (p === pack && chosen) || p.models[0];

  const [stage, setStage] = useState<Stage | null>();
  const [lost, setLost] = useState(false);
  const [playing, setPlaying] = useState('');
  const [details, setDetails] = useState<{ card: AnimationCardData; model: AnimationModel; open: boolean } | null>(null);
  const openedFrom = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const columns = useColumns(resultsRef, animationColumnsFor);
  const phone = useIsMobile();

  useEffect(() => {
    const made = createStage(() => setLost(true));
    setStage(made);
    return () => made?.dispose();
  }, []);
  // Back or a new filter leads to another list: stop and close.
  useEffect(() => {
    setPlaying('');
    setDetails((d) => d && { ...d, open: false });
  }, [params]);

  const set = (changes: Record<string, string>, replace = false) => setParams((now) => withParams(now, { page: '', ...changes }), { replace });
  // Typing adds one step to the history, not one per letter.
  const type = (q: string) => set({ q }, !!query || !q);

  const matches = useMemo(() => searchCards(query), [query]);
  const visible = pack ? matches.filter((c) => c.pack === pack) : matches;
  const { page, pages, start, end } = pageOf(params.get('page'), visible.length, columns * ROWS);
  const goTo = (n: number) => {
    if (n < 1 || n > pages) return;
    set({ page: n === 1 ? '' : String(n) });
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }));
  };

  const chips = [{ id: '', name: 'All', count: matches.length }, ...ANIMATION_PACKS.map((p) => ({ id: p.id, name: p.name, count: matches.filter((c) => c.pack === p).length }))];
  const pageButton = cn('min-h-11 min-w-11 rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent', focusRing);

  return (
    <div className="w-full max-w-[2400px] px-4 pb-10 pt-6 sm:px-6 min-[900px]:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground min-[900px]:text-[2rem]">Animations</h1>
          <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
            {ANIMATION_CARDS.length} CC0 animations on 3D models. Hover or tap a card to play it.
          </p>
        </div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
          }}
          className="flex h-11 w-full min-w-0 items-center rounded-xl border border-input bg-card pl-3 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring sm:w-[340px]"
        >
          <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && query && type('')}
            aria-label="Search animations by clip name"
            placeholder="Search by clip name"
            className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[15px] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => type('')} aria-label="Clear search" className={cn('grid h-full w-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-foreground', focusRing)}>
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
        </form>
      </header>

      {tabs}

      <div role="group" aria-label="Pack" className="mt-5 flex flex-wrap gap-2">
        {chips.map((c) => {
          const on = c.id === (pack?.id ?? '');
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => set({ pack: c.id, model: '' })}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
                on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-foreground hover:bg-muted',
                focusRing
              )}
            >
              {c.name} <span className={cn('text-xs tabular-nums', !on && 'text-muted-foreground')}>{c.count}</span>
            </button>
          );
        })}
      </div>

      {(stage === null || lost) && (
        <p role="alert" className="mt-4 rounded-2xl border border-border bg-card px-5 py-4 text-[15px] leading-relaxed text-foreground">
          {lost
            ? 'The 3D view stopped. Reload the page to start it again.'
            : 'This browser cannot show 3D here, because WebGL is off or not available. Turn on hardware acceleration or try another browser. You can still open a card and download its model.'}
        </p>
      )}

      <div ref={resultsRef} className="scroll-mt-4 pt-4">
        <h2 className="sr-only">Clips</h2>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p role="status" className="text-sm text-muted-foreground">
            {visible.length} {visible.length === 1 ? 'animation' : 'animations'}
          </p>
          {pack && pack.models.length > 1 && (
            <label className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
              Model
              <select
                value={modelOf(pack).id}
                onChange={(e) => set({ model: e.target.value === pack.models[0].id ? '' : e.target.value, page: params.get('page') ?? '' })}
                className={cn('h-11 min-w-0 rounded-xl border border-border bg-card px-3 text-base font-medium text-foreground sm:text-sm', focusRing)}
              >
                {pack.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {visible.length > 0 ? (
          <ul style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} className="grid gap-3 pt-3">
            {visible.slice(start, end).map((card) => {
              const model = modelOf(card.pack);
              return (
                <AnimationCard
                  key={`${card.key}:${model.id}`}
                  card={card}
                  model={model}
                  stage={lost ? null : stage}
                  playing={playing === card.key && !details?.open}
                  columns={columns}
                  onPlay={() => setPlaying(card.key)}
                  onStop={() => setPlaying((now) => (now === card.key ? '' : now))}
                  onOpen={(button) => {
                    openedFrom.current = button;
                    setPlaying('');
                    setDetails({ card, model, open: true });
                  }}
                />
              );
            })}
          </ul>
        ) : (
          <div className="mt-3 rounded-2xl border border-border bg-card px-5 py-8 [overflow-wrap:anywhere] sm:px-6">
            <p className="text-[15px] text-foreground">No clip is named “{query.trim()}” here. Try a shorter word, such as “walk”, “idle” or “death”.</p>
            <button
              type="button"
              onClick={() => set({ q: '', pack: '', model: '' })}
              className={cn('mt-4 min-h-11 rounded-xl border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted', focusRing)}
            >
              Show all animations
            </button>
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-1 pt-5 sm:justify-center">
            <button type="button" aria-disabled={page === 1} onClick={() => goTo(page - 1)} className={pageButton}>
              Previous
            </button>
            <span className="text-sm tabular-nums text-muted-foreground sm:hidden">
              Page {page} of {pages}
            </span>
            <span className="hidden flex-wrap items-center justify-center gap-1 sm:flex">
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
      </div>

      {details && (
        <AnimationDetails
          key={`${details.card.key}:${details.model.id}`}
          card={details.card}
          model={details.model}
          stage={lost ? null : stage}
          open={details.open}
          phone={phone}
          onClose={() => setDetails({ ...details, open: false })}
          returnTo={openedFrom}
        />
      )}
    </div>
  );
}

const VIEWS = [
  { src: '', name: `Hyper3D library (${HYPER3D_CLIPS.length})` },
  { src: 'models', name: `On 3D models (${ANIMATION_CARDS.length})` },
];

export default function Animations() {
  const [params, setParams] = useSearchParams();
  const src = params.get('src') === 'models' ? 'models' : '';
  const tabs = (
    <div role="group" aria-label="Library" className="mt-5 flex flex-wrap gap-1 self-start">
      {VIEWS.map((v) => (
        <button
          key={v.name}
          type="button"
          aria-pressed={v.src === src}
          onClick={() => setParams(v.src ? { src: v.src } : {})}
          className={cn('min-h-11 rounded-xl px-4 text-sm font-semibold', v.src === src ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground', focusRing)}
        >
          {v.name}
        </button>
      ))}
    </div>
  );
  return (
    <AppLayout contribute={false} contentClassName="gp-page overflow-x-clip bg-background text-foreground">
      {src ? <AnimationsView tabs={tabs} /> : <Hyper3dLibrary tabs={tabs} />}
    </AppLayout>
  );
}
