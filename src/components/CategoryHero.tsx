import { useEffect, useRef } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Category } from '@/types';
import { cn } from '@/lib/utils';

interface CategoryHeroProps {
  name: string;
  count: number;
  /** Every category to offer, in display order; the current one is highlighted. */
  related: Category[];
  onSelect: (view: string) => void;
}

/**
 * The category picker on a category page. It sticks under the top bar while you scroll,
 * so you can jump to another category without going back.
 */
export function CategoryHero({ name, related, onSelect }: CategoryHeroProps) {
  const rowRef = useRef<HTMLUListElement>(null);

  // Bring the current category's chip into view when it changes.
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !chip) return;
    row.scrollTo({ left: chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
  }, [name]);

  const nudge = (dir: 1 | -1) => rowRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });

  return (
    <nav
      aria-label="Categories"
      className="sticky top-14 z-20 -mx-3 mb-5 flex items-center gap-2 border-b border-border/60 bg-background/90 px-3 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-0"
    >
      <button
        type="button"
        onClick={() => onSelect('categories')}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All
      </button>
      <button
        type="button"
        aria-label="Scroll categories left"
        onClick={() => nudge(-1)}
        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <ul
        ref={rowRef}
        className="flex min-w-0 flex-1 gap-2 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {related.map((c) => {
          const current = c.name === name;
          return (
            <li key={c.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(c.name)}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'ci-host inline-flex h-9 items-center gap-1.5 rounded-full border pl-1 pr-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  current
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-card text-foreground hover:border-foreground/40',
                )}
              >
                <CategoryIcon name={c.name} size={13} tile draw={false} />
                {c.name}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        aria-label="Scroll categories right"
        onClick={() => nudge(1)}
        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
