import { ChevronLeft, ChevronRight } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { pageList } from '@/lib/pickFilters';
import { cn } from '@/lib/utils';

const button = cn(
  'grid h-11 min-w-11 place-items-center rounded-lg px-2 text-sm font-medium tabular-nums text-foreground transition-colors hover:bg-muted aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent sm:h-10 sm:min-w-10',
  focusRing
);

/**
 * "Load more" adds the next page below; the numbers and arrows replace the list with one page.
 * With pages 2 to 4 open, all three numbers are marked, "previous" goes to 1 and "next" to 5.
 */
export function Pager({ page, to, pages, more, onPage, onMore }: { page: number; to: number; pages: number; /** How many models "Load more" adds. */ more: number; onPage: (page: number) => void; onMore: () => void }) {
  if (pages < 2) return null;
  const go = (n: number) => {
    if (n >= 1 && n <= pages) onPage(n);
  };
  return (
    // Without scroll anchoring, so that new cards push this down and the list stays where it is.
    <nav aria-label="Pages" className="flex flex-col items-center gap-4 pt-9 [overflow-anchor:none]">
      {more > 0 && (
        <button
          type="button"
          onClick={onMore}
          className={cn('min-h-12 w-full max-w-[280px] rounded-lg border border-foreground/60 px-6 text-sm font-semibold text-foreground transition-colors hover:bg-muted', focusRing)}
        >
          Load {more} more
        </button>
      )}
      <div className="flex flex-wrap items-center justify-center gap-0.5 sm:gap-1">
        <button type="button" aria-label="Previous page" aria-disabled={page === 1} onClick={() => go(page - 1)} className={button}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        {pageList(to, pages).map((n, i) =>
          n ? (
            <button
              key={n}
              type="button"
              aria-label={n >= page && n < to ? `Page ${n}, shown above` : `Page ${n}`}
              aria-current={n === to ? 'page' : undefined}
              onClick={() => go(n)}
              className={cn(button, n >= page && n < to && 'bg-muted', n === to && 'bg-foreground text-background hover:bg-foreground')}
            >
              {n}
            </button>
          ) : (
            <span key={`gap-${i}`} aria-hidden="true" className="px-0.5 text-muted-foreground">
              …
            </span>
          )
        )}
        <button type="button" aria-label="Next page" aria-disabled={to === pages} onClick={() => go(to + 1)} className={button}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
