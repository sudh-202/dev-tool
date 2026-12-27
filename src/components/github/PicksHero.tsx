import { ArrowDown, Plus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useParallax } from './motion';

// Back to front. `move` is how far a layer follows the mouse, `drift` how fast it leaves on scroll.
const LAYERS = [
  { name: 'bits', move: -10, drift: 0.22, float: '9s' },
  { name: 'window', move: 8, drift: 0.12, float: '7s' },
  { name: 'stars', move: 16, drift: 0.16, float: '6s' },
  { name: 'bird', move: 24, drift: 0.04, float: '5s' },
];

export function PicksHero({ repos, collections, onAdd, onBrowse }: { repos: number; collections: number; onAdd: () => void; onBrowse: () => void }) {
  const ref = useParallax<HTMLElement>();
  return (
    <header ref={ref} className="grid items-center gap-x-6 gap-y-2 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      {/* The box keeps the art's shape before the pictures arrive, so nothing jumps. */}
      <div aria-hidden="true" className="pointer-events-none relative mx-auto aspect-[960/497] w-full max-w-[13rem] select-none sm:max-w-xs lg:order-2 lg:max-w-none">
        {LAYERS.map((l) => (
          <div key={l.name} className="gp-layer absolute inset-0" style={{ '--move': `${l.move}px`, '--drift': l.drift } as CSSProperties}>
            <img
              src={`/github/hero-${l.name}.webp`}
              alt=""
              width={960}
              height={497}
              decoding="async"
              draggable={false}
              className="gp-float h-full w-full object-contain"
              style={{ animationDuration: l.float }}
            />
          </div>
        ))}
      </div>

      <div className="gp-rise min-w-0 text-center lg:text-left">
        <p className="text-sm font-semibold text-muted-foreground">
          GitHub picks · {repos} repos in {collections} collections
        </p>
        <h1 className="mt-1 text-[2rem] leading-[1.08] tracking-tight text-foreground sm:text-5xl">
          <span className="font-light">Find the repo </span>
          <span className="whitespace-nowrap font-bold">you need.</span>
        </h1>
        <p className="mt-2 hidden max-w-md text-[15px] text-muted-foreground sm:mx-auto sm:block lg:mx-0">Type what you want to do, or pick a kind below. Hand-picked, no noise.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2 sm:mt-3 lg:justify-start">
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0B1424] px-4 text-sm sm:px-5 sm:text-[15px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:bg-white dark:text-[#0B1424]"
          >
            <Plus className="h-5 w-5" aria-hidden="true" /> Add a repo
          </button>
          <button
            type="button"
            onClick={onBrowse}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm sm:px-5 sm:text-[15px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]"
          >
            Collections <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
