import { useEffect, useRef, type ReactNode } from 'react';
import { LayoutGrid } from 'lucide-react';
import { MODEL_CATEGORIES, type ModelCategory } from '@/lib/models3d';
import { Poster } from './Poster';

/** The categories as picture tiles. Scrolls sideways where they do not all fit. */
export function CategoryRow({
  selected,
  counts,
  total,
  onSelect,
}: {
  selected: ModelCategory | '';
  counts: Map<ModelCategory, number>;
  total: number;
  onSelect: (category: ModelCategory | '') => void;
}) {
  const row = useRef<HTMLDivElement>(null);

  // A chosen tile outside the visible part is brought into it, without moving the page.
  useEffect(() => {
    const el = row.current;
    const tile = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !tile) return;
    const left = tile.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + tile.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = left - 24;
  }, [selected]);

  const tile = (id: ModelCategory | '', label: string, count: number, picture: ReactNode) => (
    <button key={id || 'all'} type="button" aria-pressed={selected === id} onClick={() => onSelect(selected === id ? '' : id)} className="m3-tile m3-card">
      <span data-category={id || undefined} className="m3-stage m3-tile-stage grid h-16 w-full place-items-center overflow-hidden rounded-lg">
        {picture}
      </span>
      <span className="mt-1.5 block w-full text-[13px] font-medium leading-tight text-foreground">
        {label}
      </span>
      <span className="block text-xs leading-tight tabular-nums text-muted-foreground">
        {count}
        <span className="sr-only"> {count === 1 ? 'model' : 'models'}</span>
      </span>
    </button>
  );

  return (
    <div ref={row} role="group" aria-label="Categories" className="gp-scroll-hide -mx-5 flex gap-2.5 overflow-x-auto px-5 py-1 sm:-mx-8 sm:px-8">
      {tile('', 'All', total, <LayoutGrid className="h-6 w-6 text-foreground" strokeWidth={1.75} aria-hidden="true" />)}
      {MODEL_CATEGORIES.map((c) => tile(c.id, c.label, counts.get(c.id) ?? 0, <Poster id={c.cover} eager className="m3-lift h-16 w-auto p-1" />))}
    </div>
  );
}
