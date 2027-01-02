import { useEffect, useRef } from 'react';
import { focusRing } from '@/components/github/parts';
import { MODEL_CATEGORIES, type ModelCategory } from '@/lib/models3d';
import { cn } from '@/lib/utils';

/** The categories with how many models fit in each. Scrolls sideways where they do not all fit. */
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

  // A chosen tab outside the visible part is brought into it, without moving the page.
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !tab) return;
    const left = tab.offsetLeft;
    if (left < el.scrollLeft || left + tab.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = left - 24;
  }, [selected]);

  const tab = (id: ModelCategory | '', label: string, count: number) => (
    <button key={id || 'all'} type="button" aria-pressed={selected === id} onClick={() => onSelect(selected === id ? '' : id)} className={cn('m3-tab', focusRing, 'focus-visible:ring-inset focus-visible:ring-offset-0')}>
      {label}
      <span className="text-[13px] font-normal tabular-nums text-muted-foreground">
        {count}
        <span className="sr-only"> {count === 1 ? 'model' : 'models'}</span>
      </span>
    </button>
  );

  return (
    <div ref={row} role="group" aria-label="Categories" className="gp-scroll-hide relative flex overflow-x-auto px-2 sm:px-5">
      {tab('', 'All', total)}
      {MODEL_CATEGORIES.map((c) => tab(c.id, c.label, counts.get(c.id) ?? 0))}
    </div>
  );
}
