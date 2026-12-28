import { PICK_CATEGORIES, PICK_GROUPS, type PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { categoryIcon, hueOf } from './look';
import { focusRing } from './parts';

const IDS = Object.keys(PICK_CATEGORIES) as PickCategory[];

/**
 * Every category at once. Below 900 px it is one plain grid of four columns; from there on each
 * group is a panel (two beside each other with Robots underneath, then all three in one row).
 */
export function CategoryBoard({ selected, counts, onSelect }: { selected: PickCategory | ''; counts: Map<PickCategory, number>; onSelect: (id: PickCategory) => void }) {
  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="mt-6 grid grid-cols-4 gap-1.5 min-[480px]:gap-2 min-[900px]:grid-flow-dense min-[900px]:grid-cols-2 min-[900px]:gap-3 min-[1280px]:grid-cols-[2fr_3fr_2fr]"
    >
      {PICK_GROUPS.map((group) => {
        const robots = group === 'Robots';
        return (
          <div
            key={group}
            role="group"
            aria-label={group}
            className={cn('contents min-[900px]:block min-[900px]:rounded-2xl min-[900px]:border min-[900px]:border-border min-[900px]:bg-card min-[900px]:p-2.5', robots && 'min-[900px]:col-span-2 min-[1280px]:col-span-1')}
          >
            <p aria-hidden="true" className="hidden px-1.5 pb-2 pt-0.5 text-[13px] font-medium text-muted-foreground min-[900px]:block">
              {group}
            </p>
            <div className={cn('contents min-[900px]:grid min-[900px]:gap-1.5', robots ? 'min-[900px]:grid-cols-3 min-[1150px]:grid-cols-6 min-[1280px]:grid-cols-3' : 'min-[900px]:grid-cols-2')}>
              {IDS.filter((id) => PICK_CATEGORIES[id].group === group).map((id) => {
                const { label, short, blurb } = PICK_CATEGORIES[id];
                const n = counts.get(id) ?? 0;
                const on = selected === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${short}: ${label}, ${n} ${n === 1 ? 'repo' : 'repos'}`}
                    title={`${label}. ${blurb}`}
                    disabled={!n && !on}
                    onClick={() => onSelect(id)}
                    style={hueOf(id)}
                    className={cn(
                      'gp-tile flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-2 text-foreground disabled:opacity-40 min-[900px]:flex-row min-[900px]:justify-start min-[900px]:gap-1.5 min-[900px]:px-1 min-[900px]:py-1',
                      id === 'other' && 'min-[900px]:col-span-2',
                      // On a phone an empty Other would take a row of its own.
                      id === 'other' && !n && !on && 'max-[899px]:hidden',
                      focusRing
                    )}
                  >
                    <img src={categoryIcon(id)} alt="" width={34} height={34} decoding="async" draggable={false} className="gp-icon shrink-0" />
                    <span className="flex min-w-0 flex-col items-center leading-tight min-[900px]:items-start">
                      <span className="text-xs font-medium min-[900px]:text-sm min-[900px]:leading-tight">{short}</span>
                      <span className={cn('hidden text-xs tabular-nums min-[900px]:block', on ? 'text-foreground' : 'text-muted-foreground')}>{n}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
