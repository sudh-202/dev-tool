import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Category } from '@/types';
import { categoryColor } from '@/lib/categoryColors';
import { CategoryIcon } from '@/components/CategoryIcon';

interface CategoryLegendProps {
  categories: Category[];
  selected: string;
  onSelect: (name: string) => void;
}

const VISIBLE = 12;

/** Browse by category: one tile per category, each opening that category's own page. */
export function CategoryLegend({ categories, selected, onSelect }: CategoryLegendProps) {
  const [expanded, setExpanded] = useState(false);
  const items = categories.filter((c) => c.toolCount > 0).sort((a, b) => b.toolCount - a.toolCount);
  if (items.length === 0) return null;

  const hidden = items.length - VISIBLE;

  return (
    <section aria-labelledby="category-guide-title" className="mb-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="category-guide-title" className="text-sm font-semibold text-foreground">Browse by category</h2>
        <p className="text-xs font-medium text-foreground/60">{items.length} categories<span className="sm:hidden"> · swipe for more</span></p>
      </div>
      <ul className="-mx-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4 xl:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {items.map((c, i) => {
          const col = categoryColor(c.name);
          const active = selected === c.name;
          return (
            <li key={c.id} className={`w-[8.75rem] shrink-0 snap-start sm:w-auto ${!expanded && i >= VISIBLE ? 'sm:hidden' : ''}`}>
              <button
                type="button"
                onClick={() => onSelect(c.name)}
                aria-current={active ? 'page' : undefined}
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
                }}
                style={{ ['--accent' as string]: col.bg }}
                className={`dt-spot ci-host relative flex w-full flex-col items-start gap-2 rounded-2xl border bg-card p-3 text-left sm:flex-row sm:items-center sm:gap-3 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0 ${active ? 'border-[var(--accent)]' : 'border-border'}`}
              >
                <CategoryIcon name={c.name} size={20} tile />
                <span className="min-w-0">
                  <span className="block truncate text-[0.8125rem] font-semibold text-foreground">{c.name}</span>
                  <span className="block text-xs font-medium tabular-nums text-foreground/60">{c.toolCount} {c.toolCount === 1 ? 'tool' : 'tools'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {items.length > VISIBLE && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-2 hidden h-8 items-center sm:inline-flex gap-1.5 rounded-lg px-3 text-[0.8125rem] font-semibold text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? 'Show fewer' : `Show ${hidden} more`}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
