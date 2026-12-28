import { useLayoutEffect, useState, type RefObject } from 'react';
import { columnsFor } from '@/lib/pickFilters';

/** How many cards fit beside each other in an element, kept up to date while its width changes. */
export function useColumns(ref: RefObject<HTMLElement>): number {
  const [columns, setColumns] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setColumns(columnsFor(el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref]);
  return columns;
}
