import { useRef, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { reducedMotion } from '@/components/github/motion';
import { focusRing } from '@/components/github/parts';
import { useColumns } from '@/components/github/useColumns';
import { animationColumnsFor } from '@/lib/animationCatalog';
import { HYPER3D_BASE, HYPER3D_CLIPS, type Hyper3dClip } from '@/lib/hyper3dClips';
import { pageOf, withParams } from '@/lib/pickFilters';
import { cn } from '@/lib/utils';

const NAMES: Record<string, string> = {
  human: 'Human',
  canine: 'Dogs and wolves',
  lizard: 'Lizards',
  rodentia: 'Rodents',
  heavyhooved: 'Large hoofed',
  fish: 'Fish',
  leanhooved: 'Slim hoofed',
  seaturtle: 'Sea turtles',
  bird: 'Birds',
};

const rewind = (video: HTMLVideoElement) => {
  video.pause();
  video.currentTime = 0;
};

/** Plays while the pointer or keyboard is on it; a tap starts and stops it on a touch screen. */
function Clip({ clip }: { clip: Hyper3dClip }) {
  const [id, category, path, name, text, seconds] = clip;
  const video = useRef<HTMLVideoElement>(null);
  const play = () => void video.current?.play().catch(() => {});
  const stop = () => video.current && rewind(video.current);
  return (
    <li className="min-w-0">
      <button
        type="button"
        onPointerEnter={(e) => e.pointerType === 'mouse' && play()}
        onPointerLeave={(e) => e.pointerType === 'mouse' && stop()}
        onFocus={play}
        onBlur={stop}
        onClick={() => (video.current?.paused ? play() : stop())}
        title={text}
        className={cn('block w-full overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-foreground/30', focusRing)}
      >
        <video ref={video} src={`${HYPER3D_BASE}${path}#t=0.1`} muted loop playsInline preload="metadata" aria-hidden="true" className="aspect-[4/3] w-full bg-muted object-cover" />
        <span className="block px-3 py-2.5">
          <span className="block truncate text-sm font-semibold capitalize text-foreground">{name}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {NAMES[category] ?? category}, {Math.round(seconds * 10) / 10}s
          </span>
          <span className="sr-only">
            {text}. Clip {id}.
          </span>
        </span>
      </button>
    </li>
  );
}

export function Hyper3dLibrary({ tabs }: { tabs: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const category = params.get('cat') ?? '';
  const results = useRef<HTMLDivElement>(null);
  const columns = useColumns(results, animationColumnsFor);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = HYPER3D_CLIPS.filter(([id, , , name, text]) => words.every((w) => `${name} ${text} ${id}`.toLowerCase().includes(w)));
  const visible = category ? matches.filter((c) => c[1] === category) : matches;
  const { page, pages, start, end } = pageOf(params.get('page'), visible.length, columns * 4);
  const set = (changes: Record<string, string>, replace = false) => setParams((now) => withParams(now, { page: '', ...changes }), { replace });
  const goTo = (n: number) => {
    set({ page: n === 1 ? '' : String(n) });
    results.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  const button = cn('min-h-11 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-40', focusRing);

  return (
    <div className="w-full max-w-[2400px] px-4 pb-10 pt-6 sm:px-6 min-[900px]:pt-12">
      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground min-[900px]:text-[2rem]">Animations</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{HYPER3D_CLIPS.length} clips from Hyper3D Rodin. Hover or tap a card to play it.</p>
      {tabs}
      <div className="mt-4 flex h-11 w-full items-center rounded-xl border border-input bg-card pl-3 focus-within:border-ring sm:w-[340px]">
        <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => set({ q: e.target.value }, !!query)}
          aria-label="Search the Hyper3D clips"
          placeholder="Search: walk, sword, dance"
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[15px]"
        />
      </div>
      <div role="group" aria-label="Kind of body" className="mt-4 flex flex-wrap gap-2">
        {['', ...Object.keys(NAMES)].map((key) => {
          const on = key === category;
          const count = key ? matches.filter((c) => c[1] === key).length : matches.length;
          return (
            <button
              key={key || 'all'}
              type="button"
              aria-pressed={on}
              onClick={() => set({ cat: key })}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium',
                on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-foreground hover:bg-muted',
                focusRing
              )}
            >
              {key ? NAMES[key] : 'All'} <span className={cn('text-xs tabular-nums', !on && 'text-muted-foreground')}>{count}</span>
            </button>
          );
        })}
      </div>
      <div ref={results} className="scroll-mt-4 pt-4">
        <p role="status" className="text-sm text-muted-foreground">
          {visible.length} {visible.length === 1 ? 'clip' : 'clips'}
        </p>
        <ul style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} className="grid gap-3 pt-3">
          {visible.slice(start, end).map((clip) => (
            <Clip key={clip[0]} clip={clip} />
          ))}
        </ul>
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-center gap-3 pt-5">
            <button type="button" disabled={page === 1} onClick={() => goTo(page - 1)} className={button}>
              Previous
            </button>
            <span className="text-sm tabular-nums text-muted-foreground">
              Page {page} of {pages}
            </span>
            <button type="button" disabled={page === pages} onClick={() => goTo(page + 1)} className={button}>
              Next
            </button>
          </nav>
        )}
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          Preview videos belong to Hyper3D Rodin and play from its server. The motion files are not included: apply a clip to your own model at{' '}
          <a href="https://hyper3d.ai/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
            hyper3d.ai
          </a>
          .
        </p>
      </div>
    </div>
  );
}
