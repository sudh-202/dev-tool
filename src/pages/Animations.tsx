import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Box, ChevronLeft, ChevronRight, Download, LayoutGrid, Move3d, PersonStanding, Play, Search, Sparkles, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { createStage, type Player, type Shot, type Stage } from '@/components/animations/stage';
import { AppLayout } from '@/components/AppLayout';
import { focusRing } from '@/components/github/parts';
import { useColumns } from '@/components/github/useColumns';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ANIMATION_CARDS, ANIMATION_PACKS, animationColumnsFor } from '@/lib/animationCatalog';
import { HYPER3D_BASE, HYPER3D_CLIPS } from '@/lib/hyper3dClips';
import { MOTION } from '@/lib/motionIndex';
import { pageOf, withParams } from '@/lib/pickFilters';
import { cn } from '@/lib/utils';

const MANNEQUIN = ANIMATION_PACKS[0].models[0].file;
const VIEW = { azimuth: 0.4, elevation: 0.12 };

const BODY_META: Record<string, { label: string; color: string }> = {
  human: { label: 'Human', color: '#F59E0B' },
  canine: { label: 'Dogs & wolves', color: '#EA580C' },
  heavyhooved: { label: 'Large hoofed', color: '#A855F7' },
  leanhooved: { label: 'Slim hoofed', color: '#EC4899' },
  fish: { label: 'Fish', color: '#0EA5E9' },
  frog: { label: 'Frogs', color: '#22C55E' },
  bird: { label: 'Birds', color: '#38BDF8' },
  lizard: { label: 'Lizards', color: '#10B981' },
  rodentia: { label: 'Rodents', color: '#EAB308' },
  seaturtle: { label: 'Sea turtles', color: '#14B8A6' },
};

const bodyOf = (key: string) => BODY_META[key] ?? { label: key, color: '#94A3B8' };

interface Item {
  id: string;
  name: string;
  body: string;
  text: string;
  source: string;
  /** Drawn live in 3D. */
  shot?: Shot;
  video?: string;
}

const cc0: Item[] = ANIMATION_CARDS.map((card) => {
  const id = card.pack.models[0].file;
  const body = /dog/i.test(card.pack.name)
    ? 'canine'
    : /horse/i.test(card.pack.name)
      ? 'heavyhooved'
      : /fish/i.test(card.pack.name)
        ? 'fish'
        : /frog/i.test(card.pack.name)
          ? 'frog'
          : 'human';
  return {
    id: card.key,
    name: card.name,
    body,
    text: card.pack.name,
    source: `${card.pack.credit} · CC0`,
    shot: { url: id, prefix: card.pack.prefix, clip: card.clip, view: card.pack.view },
  };
});

const clips: Item[] = HYPER3D_CLIPS.map(([id, body, path, name, text]) =>
  MOTION[id]
    ? { id, body, name, text, source: 'Hyper3D · 3D', shot: { url: MANNEQUIN, motion: MOTION[id], prefix: '', clip: id, view: VIEW } }
    : { id, body, name, text, source: 'Hyper3D preview', video: `${HYPER3D_BASE}${path}#t=0.1` }
);

// Live 3D first, then the preview videos.
const ITEMS: Item[] = [...clips.filter((c) => c.shot), ...cc0, ...clips.filter((c) => c.video)];
const TOTAL_3D = ITEMS.filter((c) => c.shot).length;

/** Sleek single-row filter bar with seamless edge fades and hover-and-click scroll arrows. */
function BodyFilterBar({
  selected,
  movableOnly,
  counts,
  total,
  onToggle3D,
  onSelect,
}: {
  selected: string;
  movableOnly: boolean;
  counts: Map<string, number>;
  total: number;
  onToggle3D: () => void;
  onSelect: (key: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => {
      window.removeEventListener('resize', updateEdges);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [updateEdges, counts]);

  const stopHoverScroll = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startHoverScroll = (dir: -1 | 1) => {
    stopHoverScroll();
    const step = () => {
      const el = scrollerRef.current;
      if (!el) return;
      el.scrollLeft += dir * 6;
      updateEdges();
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const nudge = (dir: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  const pill = (on: boolean) =>
    cn(
      'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
      on ? 'border-foreground bg-foreground text-background shadow-sm' : 'border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted/60',
      focusRing
    );

  const arrowWrap = 'absolute inset-y-0 z-10 flex w-20 items-center sm:w-28';
  const arrowBtn = 'flex h-9 w-9 items-center justify-center rounded-full text-foreground/80 transition-all hover:scale-110 hover:text-foreground';

  return (
    <div className="relative mt-5 sm:mt-6" role="group" aria-label="Filter animations">
      {canLeft && (
        <div
          className={cn(arrowWrap, 'left-0 justify-start bg-gradient-to-r from-background via-background/85 to-transparent')}
          onMouseEnter={() => startHoverScroll(-1)}
          onMouseLeave={stopHoverScroll}
        >
          <button type="button" aria-label="Scroll filters left" onClick={() => nudge(-1)} onBlur={stopHoverScroll} className={cn(arrowBtn, focusRing)}>
            <ChevronLeft className="h-5 w-5 drop-shadow" aria-hidden="true" />
          </button>
        </div>
      )}

      <div ref={scrollerRef} onScroll={updateEdges} className="gp-scroll-hide flex items-center gap-2.5 overflow-x-auto py-1">
        <button
          type="button"
          aria-pressed={movableOnly}
          onClick={onToggle3D}
          className={cn(
            'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors',
            movableOnly
              ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
              : 'border-amber-500/35 bg-amber-500/10 text-amber-600 hover:border-amber-500/60 hover:bg-amber-500/20 dark:text-amber-300',
            focusRing
          )}
        >
          <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">3D Download</span>
          <span className={cn('text-[11px] font-medium tabular-nums', movableOnly ? 'opacity-80' : 'opacity-75')}>{TOTAL_3D}</span>
        </button>

        <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-border" />

        <button type="button" aria-pressed={selected === ''} onClick={() => onSelect('')} className={pill(selected === '')}>
          <LayoutGrid className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
          <span>All</span>
          <span className={cn('text-[11px] font-normal tabular-nums', selected === '' ? 'opacity-75' : 'text-muted-foreground')}>{total}</span>
        </button>

        {Object.keys(BODY_META).map((key) => {
          const count = counts.get(key) ?? 0;
          if (!count && key !== selected) return null;
          const meta = bodyOf(key);
          const on = key === selected;
          return (
            <button key={key} type="button" aria-pressed={on} onClick={() => onSelect(key)} className={pill(on)}>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: on ? 'currentColor' : meta.color }} aria-hidden="true" />
              <span className="whitespace-nowrap">{meta.label}</span>
              <span className={cn('text-[11px] font-normal tabular-nums', on ? 'opacity-75' : 'text-muted-foreground')}>{count}</span>
            </button>
          );
        })}
      </div>

      {canRight && (
        <div
          className={cn(arrowWrap, 'right-0 justify-end bg-gradient-to-l from-background via-background/85 to-transparent')}
          onMouseEnter={() => startHoverScroll(1)}
          onMouseLeave={stopHoverScroll}
        >
          <button type="button" aria-label="Scroll filters right" onClick={() => nudge(1)} onBlur={stopHoverScroll} className={cn(arrowBtn, focusRing)}>
            <ChevronRight className="h-5 w-5 drop-shadow" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function Card({
  item,
  stage,
  columns,
  playing,
  onPlay,
  onOpen,
}: {
  item: Item;
  stage: Stage | null;
  columns: number;
  playing: boolean;
  onPlay: (on: boolean) => void;
  onOpen: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(item.video ? 'ready' : 'loading');
  const touched = useRef(false);
  const { shot } = item;
  const meta = bodyOf(item.body);

  useEffect(() => {
    const clip = video.current;
    if (!clip) return;
    if (playing) void clip.play().catch(() => {});
    else {
      clip.pause();
      clip.currentTime = 0;
    }
  }, [playing]);

  useEffect(() => {
    if (!stage || !shot || !canvas.current) return;
    let gone = false;
    const done = () => !gone && setState('ready');
    const failed = () => !gone && setState('failed');
    let player: Player | undefined;
    if (playing) player = stage.play(shot, canvas.current, { onReady: done, onError: failed });
    else stage.still(shot, canvas.current, () => gone).then(done, failed);
    return () => {
      gone = true;
      player?.stop();
    };
  }, [stage, shot, playing, columns]);

  return (
    <li className="min-w-0">
      <button
        type="button"
        style={{ '--anim-accent': meta.color } as CSSProperties}
        onPointerEnter={(e) => e.pointerType === 'mouse' && onPlay(true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onPlay(false)}
        onPointerDown={(e) => (touched.current = e.pointerType !== 'mouse')}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onPlay(true)}
        onBlur={() => onPlay(false)}
        // A first tap plays, a second one opens.
        onClick={() => (touched.current && !playing ? onPlay(true) : onOpen())}
        className={cn(
          'anim-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/25 motion-reduce:transform-none',
          focusRing
        )}
      >
        {/* Studio stage viewport */}
        <span className={cn('relative block aspect-[4/3] w-full overflow-hidden border-b border-border/70', shot ? 'anim-stage-3d' : 'bg-[#e9e9ed] dark:bg-[#1b202b]')}>
          {shot && <span aria-hidden="true" className="anim-stage-grid pointer-events-none absolute inset-0" />}
          {item.video ? (
            <video ref={video} src={item.video} muted loop playsInline preload="metadata" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          )}

          {/* Subtle bottom scrim for badge contrast */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 to-transparent" />

          {state !== 'ready' && (
            <span className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-muted-foreground">
              {stage === null ? '3D is off in this browser' : state === 'failed' ? 'Did not load' : 'Loading…'}
            </span>
          )}

          {/* Top-left category pill */}
          <span className="pointer-events-none absolute left-2 top-2 inline-flex max-w-[65%] items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-md">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
            <span className="truncate">{meta.label}</span>
          </span>

          {/* Top-right format badge */}
          {shot ? (
            <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold tracking-wide text-slate-950 shadow-sm">
              <Box className="h-2.5 w-2.5" aria-hidden="true" /> 3D
            </span>
          ) : (
            <span className="pointer-events-none absolute right-2 top-2 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
              Video
            </span>
          )}

          {/* Bottom-right live play state indicator */}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md transition-all',
              playing
                ? 'border-amber-400/60 bg-amber-500/90 text-slate-950'
                : 'border-white/20 bg-black/55 text-white/90 opacity-85 group-hover:opacity-100'
            )}
          >
            {playing ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-950" /> Playing
              </>
            ) : (
              <Play className="h-2.5 w-2.5 fill-current" />
            )}
          </span>
        </span>

        {/* Crisp card body */}
        <span className="flex flex-1 flex-col px-3.5 py-2.5">
          <span className="block truncate text-[15px] font-bold capitalize leading-snug tracking-tight text-foreground">{item.name}</span>
          <span className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
            <span className="truncate">{item.source}</span>
            {shot && <Download className="h-3 w-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
          </span>
        </span>
      </button>
    </li>
  );
}

/** The large view, with drag-to-orbit and GLB downloads. */
function Viewer({ item, stage, onClose }: { item: Item; stage: Stage | null; onClose: () => void }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const player = useRef<Player>();
  const last = useRef<[number, number] | null>(null);
  const [note, setNote] = useState('');
  const { shot } = item;
  const meta = bodyOf(item.body);

  useEffect(() => {
    if (!stage || !shot || !canvas) return;
    player.current = stage.play(shot, canvas, { turnable: true });
    return () => player.current?.stop();
  }, [stage, canvas, shot]);

  const save = async (withModel: boolean) => {
    if (!stage || !shot) return;
    setNote('Preparing GLB…');
    try {
      const url = URL.createObjectURL(await stage.save(shot, item.name, withModel));
      const file = `${item.name.replace(/\W+/g, '-').toLowerCase()}${withModel ? '' : '-animation'}.glb`;
      Object.assign(document.createElement('a'), { href: url, download: file }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNote('Download started.');
    } catch {
      setNote('The download did not work. Try again.');
    }
  };

  const button = cn('inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-opacity hover:opacity-90', focusRing);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gp-page max-h-[92dvh] w-[calc(100vw-24px)] max-w-2xl gap-0 overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground">
        <div className="p-5 pb-3">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
              {meta.label}
            </span>
            <span className="text-xs text-muted-foreground">{item.source}</span>
          </div>
          <DialogTitle className="mt-2 pr-8 text-2xl font-bold capitalize tracking-tight">{item.name}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">{item.text}</DialogDescription>
        </div>

        <div className="px-5">
          <div className={cn('relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border', shot ? 'anim-stage-3d' : 'bg-[#e9e9ed] dark:bg-[#1b202b]')}>
            {shot && <span aria-hidden="true" className="anim-stage-grid pointer-events-none absolute inset-0" />}
            {item.video ? (
              <video src={item.video} muted loop autoPlay playsInline controls className="h-full w-full object-contain" />
            ) : (
              <>
                <canvas
                  ref={setCanvas}
                  aria-label="3D view, drag to turn"
                  className="relative h-full w-full cursor-grab touch-none active:cursor-grabbing"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    last.current = [e.clientX, e.clientY];
                  }}
                  onPointerUp={() => (last.current = null)}
                  onPointerMove={(e) => {
                    if (!last.current) return;
                    player.current?.turn((last.current[0] - e.clientX) / 100, (e.clientY - last.current[1]) / 150);
                    last.current = [e.clientX, e.clientY];
                  }}
                />
                <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                  <Move3d className="h-3.5 w-3.5" aria-hidden="true" /> Drag to rotate
                </span>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 border-t border-border p-5 pt-4">
          {shot ? (
            <div className="flex flex-wrap gap-2.5">
              <button type="button" disabled={!stage} onClick={() => save(true)} className={cn(button, 'bg-amber-500 text-slate-950')}>
                <Download className="h-4 w-4" aria-hidden="true" /> Model + animation (.glb)
              </button>
              <button type="button" disabled={!stage} onClick={() => save(false)} className={cn(button, 'border border-border bg-card text-foreground hover:bg-muted')}>
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Animation only (.glb)
              </button>
              <p role="status" className="w-full text-xs text-muted-foreground">
                {note || 'Ready to drop into Three.js, Blender, Unity or Godot.'}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Preview video only — no downloadable motion file is available for this clip yet.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AnimationsView() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const body = params.get('body') ?? '';
  const searchRef = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const columns = useColumns(results, animationColumnsFor);
  const [stage, setStage] = useState<Stage | null>(null);
  const [movableOnly, setMovableOnly] = useState(false);
  const [playing, setPlaying] = useState('');
  const [open, setOpen] = useState<Item | null>(null);

  useEffect(() => {
    const made = createStage(() => setStage(null));
    setStage(made);
    return () => made?.dispose();
  }, []);
  useEffect(() => setPlaying(''), [params]);

  // "/" jumps to search just like GitHub Picks.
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

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = ITEMS.filter((c) => (!movableOnly || c.shot) && words.every((w) => `${c.name} ${c.text} ${c.id}`.toLowerCase().includes(w)));
  const counts = new Map<string, number>();
  matches.forEach((c) => counts.set(c.body, (counts.get(c.body) ?? 0) + 1));

  const visible = body ? matches.filter((c) => c.body === body) : matches;
  const { page, pages, start, end } = pageOf(params.get('page'), visible.length, columns * 4);
  const set = (changes: Record<string, string>, replace = false) => setParams((now) => withParams(now, { page: '', ...changes }), { replace });
  const goTo = (n: number) => {
    set({ page: n === 1 ? '' : String(n) });
    results.current?.scrollIntoView({ block: 'start' });
  };

  const pageButton = cn('min-h-10 rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-40', focusRing);

  return (
    <div className="w-full max-w-[2400px] px-5 pb-12 pt-6 sm:px-8 sm:pt-7 min-[900px]:pt-8">
      {/* Breathable single-row header matching GitHub Picks */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="mr-auto flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500 text-slate-950 shadow-sm" aria-hidden="true">
            <PersonStanding className="h-5 w-5" />
          </span>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="text-[1.6rem] font-bold leading-tight tracking-tight text-foreground min-[900px]:text-[1.85rem]">Animation Library</h1>
            <p role="status" className="whitespace-nowrap text-xs font-medium text-muted-foreground">
              {visible.length} {visible.length === 1 ? 'clip' : 'clips'}
            </p>
          </div>
        </div>

        <p className="hidden text-xs text-muted-foreground lg:block">Hover to play · Click for 3D viewer & GLB download</p>

        <div className="relative flex h-10 min-w-0 flex-1 items-center rounded-xl border border-input bg-card pl-3 transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring min-[900px]:max-w-[280px]">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => set({ q: e.target.value }, !!query)}
            onKeyDown={(e) => e.key === 'Escape' && query && set({ q: '' })}
            aria-label="Search animations"
            placeholder="Search: walk, sword, dance"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                set({ q: '' });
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
        </div>
      </header>

      <BodyFilterBar
        selected={body}
        movableOnly={movableOnly}
        counts={counts}
        total={matches.length}
        onToggle3D={() => {
          setMovableOnly(!movableOnly);
          set({ body: '' });
        }}
        onSelect={(key) => set({ body: key === body ? '' : key })}
      />

      <div ref={results} className="scroll-mt-4 pt-5 sm:pt-6">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
            <p className="text-[15px] text-foreground">No animations matched “{query.trim()}”. Try a shorter word like “walk”, “jump” or “idle”.</p>
            <button type="button" onClick={() => (setMovableOnly(false), set({ q: '', body: '' }))} className={cn(pageButton, 'mt-4')}>
              Show all animations
            </button>
          </div>
        ) : (
          <ul style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} className="grid gap-4">
            {visible.slice(start, end).map((item) => (
              <Card
                key={item.id}
                item={item}
                stage={stage}
                columns={columns}
                playing={playing === item.id && !open}
                onPlay={(on) => setPlaying((now) => (on ? item.id : now === item.id ? '' : now))}
                onOpen={() => setOpen(item)}
              />
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-center gap-3 pt-7">
            <button type="button" disabled={page === 1} onClick={() => goTo(page - 1)} className={pageButton}>
              Previous
            </button>
            <span className="text-sm tabular-nums text-muted-foreground">
              Page {page} of {pages}
            </span>
            <button type="button" disabled={page === pages} onClick={() => goTo(page + 1)} className={pageButton}>
              Next
            </button>
          </nav>
        )}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-5 py-3.5 text-xs text-muted-foreground">
          <span>Models & CC0 motions: Quaternius and Kenney. Preview videos and selected motions: Hyper3D Rodin.</span>
          <span className="font-medium text-foreground/80">Export as ready-to-use .glb</span>
        </footer>
      </div>

      {open && <Viewer item={open} stage={stage} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function Animations() {
  return (
    <AppLayout contribute={false} contentClassName="gp-page overflow-x-clip bg-background text-foreground">
      <AnimationsView />
    </AppLayout>
  );
}
