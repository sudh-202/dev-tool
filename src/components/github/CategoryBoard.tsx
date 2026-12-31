import { LayoutGrid } from 'lucide-react';
import { PICK_CATEGORIES, type PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { focusRing } from './parts';
import { CategoryIcon } from './PickIcon';

const IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];

/** Sleek single-row scrollable category filter bar with an explicit All pill and live counts. */
export function CategoryBoard({ selected, counts, onSelect }: { selected: PickCategory | ''; counts: Map<PickCategory, number>; onSelect: (id: PickCategory | '') => void }) {
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const allOn = selected === '';
  return (
    <div role="group" aria-label="Filter by category" className="gp-scroll-hide -mx-4 mt-5 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <button
        type="button"
        aria-pressed={allOn}
        onClick={() => onSelect('')}
        className={cn(
          'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors',
          allOn ? 'border-foreground bg-foreground text-background shadow-sm' : 'border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted/60',
          focusRing
        )}
      >
        <LayoutGrid className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
        <span>All</span>
        <span className={cn('text-xs font-normal tabular-nums', allOn ? 'opacity-75' : 'text-muted-foreground')}>{total}</span>
      </button>
      {IDS.map((id) => {
        const { label, short, blurb } = PICK_CATEGORIES[id];
        const n = counts.get(id) ?? 0;
        const on = selected === id;
        // An empty Other would only take room.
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
              'gp-tile inline-flex h-10 shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-sm font-medium transition-colors disabled:opacity-40',
              on ? 'border-foreground bg-foreground text-background shadow-sm' : 'border-border bg-card text-foreground enabled:hover:border-foreground/30 enabled:hover:bg-muted/60',
              focusRing
            )}
          >
            <CategoryIcon id={id} />
            <span className="whitespace-nowrap">{short}</span>
            <span className={cn('text-xs font-normal tabular-nums', on ? 'opacity-75' : 'text-muted-foreground')}>{n}</span>
          </button>
        );
      })}
    </div>
  );
}
