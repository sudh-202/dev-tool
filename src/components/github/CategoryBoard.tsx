import { PICK_CATEGORIES, type PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { focusRing } from './parts';
import { CategoryIcon } from './PickIcon';

const IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];

/** Every category at once: a grid of four on a phone, buttons that wrap on a wider screen. */
export function CategoryBoard({ selected, counts, onSelect }: { selected: PickCategory | ''; counts: Map<PickCategory, number>; onSelect: (id: PickCategory) => void }) {
  return (
    <div role="group" aria-label="Filter by category" className="mt-6 grid grid-cols-4 gap-2 min-[640px]:flex min-[640px]:flex-wrap">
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
              'gp-tile flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-0.5 pb-2 pt-2.5 text-xs font-medium transition-colors disabled:opacity-40 min-[640px]:h-11 min-[640px]:flex-row min-[640px]:gap-2.5 min-[640px]:py-0 min-[640px]:pl-1.5 min-[640px]:pr-3.5 min-[640px]:text-sm',
              on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-foreground enabled:hover:border-foreground/30',
              focusRing
            )}
          >
            <CategoryIcon id={id} />
            {short}
            <span className={cn('hidden text-xs font-normal tabular-nums min-[640px]:block', !on && 'text-muted-foreground')}>{n}</span>
          </button>
        );
      })}
    </div>
  );
}
