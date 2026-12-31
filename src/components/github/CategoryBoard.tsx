import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { PICK_CATEGORIES, type PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { focusRing } from './parts';
import { CategoryIcon } from './PickIcon';

const IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];

/** Sleek single-row scrollable category filter bar with hover-and-click scroll arrows and live counts. */
export function CategoryBoard({ selected, counts, onSelect }: { selected: PickCategory | ''; counts: Map<PickCategory, number>; onSelect: (id: PickCategory | '') => void }) {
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
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const allOn = selected === '';

  const arrowWrap = 'absolute inset-y-0 z-10 flex w-20 items-center sm:w-28';
  const arrowBtn =
    'group flex h-9 w-9 items-center justify-center rounded-full text-foreground/80 transition-all hover:scale-110 hover:text-foreground';

  return (
    <div className="relative mt-5 sm:mt-6" role="group" aria-label="Filter by category">
      {canLeft && (
        <div
          className={cn(arrowWrap, 'left-0 justify-start bg-gradient-to-r from-background via-background/85 to-transparent')}
          onMouseEnter={() => startHoverScroll(-1)}
          onMouseLeave={stopHoverScroll}
        >
          <button
            type="button"
            aria-label="Scroll categories left"
            onClick={() => nudge(-1)}
            onBlur={stopHoverScroll}
            className={cn(arrowBtn, focusRing)}
          >
            <ChevronLeft className="h-5 w-5 drop-shadow" aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        ref={scrollerRef}
        onScroll={updateEdges}
        className="gp-scroll-hide flex items-center gap-2.5 overflow-x-auto py-1"
      >
        <button
          type="button"
          aria-pressed={allOn}
          onClick={() => onSelect('')}
          className={cn(
            'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
            allOn ? 'border-foreground bg-foreground text-background shadow-sm' : 'border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted/60',
            focusRing
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
          <span>All</span>
          <span className={cn('text-[11px] font-normal tabular-nums', allOn ? 'opacity-75' : 'text-muted-foreground')}>{total}</span>
        </button>
        {IDS.map((id) => {
          const { label, short, blurb } = PICK_CATEGORIES[id];
          const n = counts.get(id) ?? 0;
          const on = selected === id;
          if (id === 'other' && !n && !on) return null;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              aria-label={`${short}: ${label}, ${n} ${n === 1 ? 'repo' : 'repos'}`}
              title={`${label}. ${blurb}`}
              disabled={!n && !on}
              onClick={() => onSelect(id)}
              className={cn(
                'gp-tile inline-flex h-10 shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-[13px] font-medium transition-colors disabled:opacity-40',
                on ? 'border-foreground bg-foreground text-background shadow-sm' : 'border-border bg-card text-foreground enabled:hover:border-foreground/30 enabled:hover:bg-muted/60',
                focusRing
              )}
            >
              <CategoryIcon id={id} />
              <span className="whitespace-nowrap">{short}</span>
              <span className={cn('text-[11px] font-normal tabular-nums', on ? 'opacity-75' : 'text-muted-foreground')}>{n}</span>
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
          <button
            type="button"
            aria-label="Scroll categories right"
            onClick={() => nudge(1)}
            onBlur={stopHoverScroll}
            className={cn(arrowBtn, focusRing)}
          >
            <ChevronRight className="h-5 w-5 drop-shadow" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
