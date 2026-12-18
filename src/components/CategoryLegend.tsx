import { Category } from '@/types';
import { categoryColor } from '@/lib/categoryColors';

interface CategoryLegendProps {
  categories: Category[];
  selected: string;
  onSelect: (name: string) => void;
}

/** Colour guide: every category with its colour and tool count. Click one to filter. */
export function CategoryLegend({ categories, selected, onSelect }: CategoryLegendProps) {
  const items = [...categories].filter((c) => c.toolCount > 0).sort((a, b) => b.toolCount - a.toolCount);
  if (items.length === 0) return null;

  return (
    <section aria-label="Category colour guide" className="mb-6 rounded-2xl border border-border bg-card p-3 sm:p-4">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-xl leading-none">Colour guide</h2>
        <p className="text-xs font-medium text-foreground/70">Each colour is a category. Tap one to filter.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((c) => {
          const col = categoryColor(c.name);
          const active = selected === c.name;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(active ? 'all' : c.name)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-xs font-bold transition hover:-translate-y-0.5 ${active ? 'ring-2 ring-foreground' : ''}`}
              style={{ background: col.bg, color: col.fg, borderColor: col.bg }}
            >
              {c.name}
              <span className="rounded-full bg-black/20 px-1.5 py-px text-[10px]" style={{ color: col.fg }}>{c.toolCount}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
