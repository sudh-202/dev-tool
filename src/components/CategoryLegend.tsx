import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Category } from '@/types';
import { categoryColor } from '@/lib/categoryColors';

interface CategoryLegendProps {
  categories: Category[];
  selected: string;
  onSelect: (name: string) => void;
}

const VISIBLE = 10;

/** Browse by category. The dot colour is the same one used on every card and in the sidebar. */
export function CategoryLegend({ categories, selected, onSelect }: CategoryLegendProps) {
  const [expanded, setExpanded] = useState(false);
  const items = categories.filter((c) => c.toolCount > 0).sort((a, b) => b.toolCount - a.toolCount);
  if (items.length === 0) return null;

  // Keep the selected category visible even when the list is collapsed.
  const collapsed = items.slice(0, VISIBLE);
  const picked = items.find((c) => c.name === selected);
  if (picked && !collapsed.includes(picked)) collapsed.push(picked);
  const shown = expanded ? items : collapsed;
  const hidden = items.length - shown.length;

  return (
    <section aria-labelledby="category-guide-title" className="mb-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="category-guide-title" className="text-sm font-semibold text-foreground">Browse by category</h2>
        <p className="text-xs font-medium text-foreground/60">The dot colour matches the card and the sidebar.</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {shown.map((c) => {
          const col = categoryColor(c.name);
          const active = selected === c.name;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(active ? 'all' : c.name)}
                aria-pressed={active}
                className={`inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-[0.8125rem] font-semibold text-foreground transition-[background-color,border-color] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? 'border-foreground bg-muted' : 'border-border bg-card'}`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.bg }} aria-hidden="true" />
                {c.name}
                <span className="font-medium tabular-nums text-foreground/60">{c.toolCount}</span>
              </button>
            </li>
          );
        })}
        {items.length > VISIBLE && (
          <li>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-semibold text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {expanded ? 'Show fewer' : `${hidden} more`}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
