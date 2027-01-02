import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, Grid2x2, Grid3x3, Search, X } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { MODEL_SORTS, MODEL_WEIGHTS, type ModelFilters } from '@/lib/models3d';
import { cn } from '@/lib/utils';

const control = 'h-11 rounded-[8px] border border-input bg-card text-foreground transition-colors hover:border-foreground/40 sm:h-9';

function Choice({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (value: string) => void }) {
  return (
    <span className="relative min-w-0 flex-[1_1_0%] sm:flex-none">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(control, 'w-full cursor-pointer appearance-none pl-3 pr-8 text-base sm:text-sm', focusRing)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </span>
  );
}

const Toggle = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={cn('px-3 text-sm font-medium', control, on && 'border-[color:var(--m3-blue)] bg-[color:var(--m3-tint)] text-[color:var(--m3-blue)] hover:border-[color:var(--m3-blue)]', focusRing)}
  >
    {children}
  </button>
);

/** Search, filters, order and card size. Every change goes to the address through `set`. */
export function Toolbar({ filters, compact, set }: { filters: ModelFilters; compact: boolean; set: (changes: Record<string, string>, replace?: boolean) => void }) {
  const search = useRef<HTMLInputElement>(null);
  const { query } = filters;

  // "/" jumps to search, as on the other pages.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      if (document.querySelector('[role=dialog], [role=menu]')) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const sizes = [
    { compact: false, label: 'Large cards', icon: Grid2x2 },
    { compact: true, label: 'Small cards', icon: Grid3x3 },
  ];

  return (
    <div role="search" aria-label="Find a model" className="flex flex-wrap items-center gap-2">
      <div className={cn(control, 'flex min-w-0 flex-[1_1_0%] items-center pl-3 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring sm:basis-full xl:basis-0')}>
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          ref={search}
          type="search"
          value={query}
          onChange={(e) => set({ q: e.target.value }, !!query)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) set({ q: '' });
          }}
          aria-label="Search models"
          placeholder="Search models"
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              set({ q: '' });
              search.current?.focus({ preventScroll: true });
            }}
            aria-label="Clear search"
            className={cn('grid h-full w-11 shrink-0 place-items-center rounded-[8px] text-muted-foreground hover:text-foreground sm:w-9', focusRing)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <kbd aria-hidden="true" className="mr-2.5 hidden rounded border border-border px-1.5 font-sans text-xs leading-5 text-muted-foreground md:block">
            /
          </kbd>
        )}
      </div>

      <div role="group" aria-label="Show only" className="flex flex-wrap gap-2 max-sm:order-2 max-sm:basis-full">
        <Toggle on={filters.animated} onClick={() => set({ animated: filters.animated ? '' : '1' })}>
          Animated
        </Toggle>
        <Toggle on={filters.rigged} onClick={() => set({ rigged: filters.rigged ? '' : '1' })}>
          Rigged
        </Toggle>
        <Toggle on={filters.textured} onClick={() => set({ textured: filters.textured ? '' : '1' })}>
          Textured
        </Toggle>
      </div>

      <div className="flex min-w-0 gap-2 max-sm:order-3 max-sm:basis-full sm:ml-auto xl:ml-0">
        <Choice label="Weight" value={filters.weight} options={MODEL_WEIGHTS} onChange={(weight) => set({ weight })} />
        <Choice label="Sort by" value={filters.sort} options={MODEL_SORTS} onChange={(sort) => set({ sort: sort === 'featured' ? '' : sort })} />
      </div>
      {/* Next to the search on phones, where the row below has no room for it. */}
      <div role="group" aria-label="Card size" className={cn(control, 'flex shrink-0 hover:border-input sm:p-0.5 max-sm:order-1')}>
        {sizes.map(({ compact: small, label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={compact === small}
            onClick={() => set({ size: small ? 'compact' : '' })}
            className={cn('grid w-11 place-items-center rounded-[6px] transition-colors sm:w-8', compact === small ? 'bg-[color:var(--m3-tint)] text-[color:var(--m3-blue)]' : 'text-muted-foreground hover:text-foreground', focusRing, 'focus-visible:ring-offset-0')}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
