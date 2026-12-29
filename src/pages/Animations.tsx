import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { createStage, type Player, type Shot, type Stage } from '@/components/animations/stage';
import { AppLayout } from '@/components/AppLayout';
import { focusRing } from '@/components/github/parts';
import { useColumns } from '@/components/github/useColumns';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ANIMATION_CARDS, ANIMATION_PACKS, animationColumnsFor } from '@/lib/animationCatalog';
import { HYPER3D_BASE, HYPER3D_CLIPS } from '@/lib/hyper3dClips';
import { MOTION } from '@/lib/motionIndex';
import { pageOf, withParams } from '@/lib/pickFilters';
import { cn } from '@/lib/utils';

const MANNEQUIN = ANIMATION_PACKS[0].models[0].file;
const VIEW = { azimuth: 0.4, elevation: 0.12 };
const BODIES: Record<string, string> = {
  human: 'Human', canine: 'Dogs and wolves', lizard: 'Lizards', rodentia: 'Rodents', heavyhooved: 'Large hoofed',
  leanhooved: 'Slim hoofed', fish: 'Fish', seaturtle: 'Sea turtles', bird: 'Birds', frog: 'Frogs',
};

interface Item {
  id: string;
  name: string;
  body: string;
  text: string;
  /** Drawn live in 3D. */
  shot?: Shot;
  video?: string;
}

const cc0: Item[] = ANIMATION_CARDS.map((card) => {
  const id = card.pack.models[0].file;
  const body = /dog/i.test(card.pack.name) ? 'canine' : /horse/i.test(card.pack.name) ? 'heavyhooved' : /fish/i.test(card.pack.name) ? 'fish' : /frog/i.test(card.pack.name) ? 'frog' : 'human';
  return {
    id: card.key,
    name: card.name,
    body,
    text: card.pack.name,
    shot: { url: id, prefix: card.pack.prefix, clip: card.clip, view: card.pack.view },
  };
});

const clips: Item[] = HYPER3D_CLIPS.map(([id, body, path, name, text]) =>
  MOTION[id]
    ? { id, body, name, text, shot: { url: MANNEQUIN, motion: MOTION[id], prefix: '', clip: id, view: VIEW } }
    : { id, body, name, text, video: `${HYPER3D_BASE}${path}#t=0.1` }
);

// Live 3D first, then the preview videos.
const ITEMS: Item[] = [...clips.filter((c) => c.shot), ...cc0, ...clips.filter((c) => c.video)];

function Card({ item, stage, columns, playing, onPlay, onOpen }: { item: Item; stage: Stage | null; columns: number; playing: boolean; onPlay: (on: boolean) => void; onOpen: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(item.video ? 'ready' : 'loading');
  const touched = useRef(false);
  const { shot } = item;

  useEffect(() => {
    const clip = video.current;
    if (!clip) return;
    if (playing) void clip.play().catch(() => {});
    else {
      clip.pause();
      clip.currentTime = 0;
    }
  }, [playing]);

  useEffect(() => {
    if (!stage || !shot || !canvas.current) return;
    let gone = false;
    const done = () => !gone && setState('ready');
    const failed = () => !gone && setState('failed');
    let player: Player | undefined;
    if (playing) player = stage.play(shot, canvas.current, { onReady: done, onError: failed });
    else stage.still(shot, canvas.current, () => gone).then(done, failed);
    return () => {
      gone = true;
      player?.stop();
    };
  }, [stage, shot, playing, columns]);

  return (
    <li className="min-w-0">
      <button
        type="button"
        onPointerEnter={(e) => e.pointerType === 'mouse' && onPlay(true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onPlay(false)}
        onPointerDown={(e) => (touched.current = e.pointerType !== 'mouse')}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onPlay(true)}
        onBlur={() => onPlay(false)}
        // A first tap plays, a second one opens.
        onClick={() => (touched.current && !playing ? onPlay(true) : onOpen())}
        className={cn('group block w-full overflow-hidden rounded-2xl bg-card text-left shadow-sm ring-1 ring-border transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-foreground/30 motion-reduce:transform-none', focusRing)}
      >
        <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[#e9e9ed]">
          {item.video ? (
            <video ref={video} src={item.video} muted loop playsInline preload="metadata" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          )}
          {state !== 'ready' && (
            <span className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-[#55555f]">
              {stage === null ? '3D is off in this browser' : state === 'failed' ? 'Did not load' : 'Loading…'}
            </span>
          )}
          {shot && <span className="absolute right-2 top-2 rounded-full bg-[#1c1c22] px-2 py-0.5 text-[11px] font-semibold text-white">3D</span>}
        </span>
        <span className="block px-3 py-2.5">
          <span className="block truncate text-sm font-semibold capitalize text-foreground">{item.name}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{BODIES[item.body]}</span>
        </span>
      </button>
    </li>
  );
}

/** The large view, with the downloads. Drag to turn a 3D one. */
function Viewer({ item, stage, onClose }: { item: Item; stage: Stage | null; onClose: () => void }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const player = useRef<Player>();
  const last = useRef<[number, number] | null>(null);
  const [note, setNote] = useState('');
  const { shot } = item;

  useEffect(() => {
    if (!stage || !shot || !canvas) return;
    player.current = stage.play(shot, canvas, { turnable: true });
    return () => player.current?.stop();
  }, [stage, canvas, shot]);

  const save = async (withModel: boolean) => {
    if (!stage || !shot) return;
    setNote('Preparing…');
    try {
      const url = URL.createObjectURL(await stage.save(shot, item.name, withModel));
      const file = `${item.name.replace(/\W+/g, '-').toLowerCase()}${withModel ? '' : '-animation'}.glb`;
      Object.assign(document.createElement('a'), { href: url, download: file }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNote('');
    } catch {
      setNote('The download did not work. Try again.');
    }
  };

  const button = cn('min-h-11 flex-1 rounded-xl px-4 text-sm font-semibold', focusRing);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gp-page max-h-[92dvh] w-[calc(100vw-24px)] max-w-2xl overflow-y-auto rounded-2xl bg-card p-4 text-foreground">
        <DialogTitle className="pr-8 capitalize">{item.name}</DialogTitle>
        <DialogDescription>{item.text}</DialogDescription>
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#e9e9ed]">
          {item.video ? (
            <video src={item.video} muted loop autoPlay playsInline controls className="h-full w-full object-contain" />
          ) : (
            <canvas
              ref={setCanvas}
              aria-label="3D view, drag to turn"
              className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                last.current = [e.clientX, e.clientY];
              }}
              onPointerUp={() => (last.current = null)}
              onPointerMove={(e) => {
                if (!last.current) return;
                player.current?.turn((last.current[0] - e.clientX) / 100, (e.clientY - last.current[1]) / 150);
                last.current = [e.clientX, e.clientY];
              }}
            />
          )}
        </div>
        {shot ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!stage} onClick={() => save(true)} className={cn(button, 'bg-foreground text-background')}>
              Download model + animation
            </button>
            <button type="button" disabled={!stage} onClick={() => save(false)} className={cn(button, 'bg-card text-foreground ring-1 ring-border hover:bg-muted')}>
              Download animation only
            </button>
            <p role="status" className="w-full text-xs text-muted-foreground">{note || 'GLB files.'}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Preview only: there is no motion file for this one yet, so it cannot be downloaded.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AnimationsView() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const body = params.get('body') ?? '';
  const results = useRef<HTMLDivElement>(null);
  const columns = useColumns(results, animationColumnsFor);
  const [stage, setStage] = useState<Stage | null>(null);
  const [movableOnly, setMovableOnly] = useState(false);
  const [playing, setPlaying] = useState('');
  const [open, setOpen] = useState<Item | null>(null);

  useEffect(() => {
    const made = createStage(() => setStage(null));
    setStage(made);
    return () => made?.dispose();
  }, []);
  useEffect(() => setPlaying(''), [params]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = ITEMS.filter((c) => (!movableOnly || c.shot) && words.every((w) => `${c.name} ${c.text} ${c.id}`.toLowerCase().includes(w)));
  const visible = body ? matches.filter((c) => c.body === body) : matches;
  const { page, pages, start, end } = pageOf(params.get('page'), visible.length, columns * 4);
  const set = (changes: Record<string, string>, replace = false) => setParams((now) => withParams(now, { page: '', ...changes }), { replace });
  const goTo = (n: number) => {
    set({ page: n === 1 ? '' : String(n) });
    results.current?.scrollIntoView({ block: 'start' });
  };
  const shotOf = (item: Item) => item.shot && onModel(item.shot, item.movable ? model?.url ?? '' : '');
  const choose = (file?: File) => {
    if (!file) return;
    setModel({ url: `${URL.createObjectURL(file)}${/\.fbx$/i.test(file.name) ? '#.fbx' : ''}`, name: file.name });
    set({ body: '' });
  };

  const chip = (on: boolean) =>
    cn('inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium ring-1 transition-colors', on ? 'bg-foreground text-background ring-foreground' : 'bg-card text-foreground ring-border hover:bg-muted', focusRing);
  const pageButton = cn('min-h-11 rounded-full bg-card px-5 text-sm font-medium text-foreground ring-1 ring-border hover:bg-muted disabled:opacity-40', focusRing);

  return (
    <div className="w-full max-w-[2400px] px-4 pb-10 pt-6 sm:px-6 min-[900px]:pt-12">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Animation library</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          Hover or tap to play. Cards marked 3D can be downloaded.
        </p>
      </header>

      <div className="mt-5 flex h-12 w-full max-w-xl items-center rounded-full bg-card pl-4 ring-1 ring-border focus-within:ring-2 focus-within:ring-ring">
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => set({ q: e.target.value }, !!query)}
          aria-label="Search animations"
          placeholder="Search: walk, sword, dance"
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[15px]"
        />
      </div>
      <div role="group" aria-label="Filters" className="mt-4 flex flex-wrap gap-2">
        <button type="button" aria-pressed={movableOnly} onClick={() => (setMovableOnly(!movableOnly), set({ body: '' }))} className={chip(movableOnly)}>
          3D download <span className="text-xs tabular-nums opacity-80">{ITEMS.filter((c) => c.shot).length}</span>
        </button>
        <span aria-hidden="true" className="mx-1 w-px self-stretch bg-border" />
        {['', ...Object.keys(BODIES)].map((key) => {
          const count = key ? matches.filter((c) => c.body === key).length : matches.length;
          if (!count && key !== body) return null;
          return (
            <button key={key} type="button" aria-pressed={key === body} onClick={() => set({ body: key })} className={chip(key === body)}>
              {key ? BODIES[key] : 'All'} <span className="text-xs tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      <div ref={results} className="scroll-mt-4 pt-5">
        <p role="status" className="text-sm text-muted-foreground">
          {visible.length ? `${visible.length} animations` : 'Nothing found. Try a shorter word.'}
        </p>
        <ul style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} className="grid gap-3 pt-3 sm:gap-4">
          {visible.slice(start, end).map((item) => (
            <Card
              key={item.id}
              item={item}
              stage={stage}
              columns={columns}
              playing={playing === item.id && !open}
              onPlay={(on) => setPlaying((now) => (on ? item.id : now === item.id ? '' : now))}
              onOpen={() => setOpen(item)}
            />
          ))}
        </ul>
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-center gap-3 pt-6">
            <button type="button" disabled={page === 1} onClick={() => goTo(page - 1)} className={pageButton}>Previous</button>
            <span className="text-sm tabular-nums text-muted-foreground">Page {page} of {pages}</span>
            <button type="button" disabled={page === pages} onClick={() => goTo(page + 1)} className={pageButton}>Next</button>
          </nav>
        )}
        <p className="mt-8 text-xs text-muted-foreground">Preview videos and some motions: Hyper3D Rodin. Other models and motions: Quaternius and Kenney (CC0).</p>
      </div>
      {open && <Viewer item={open} stage={stage} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function Animations() {
  return (
    <AppLayout contribute={false} contentClassName="gp-page overflow-x-clip bg-background text-foreground">
      <AnimationsView />
    </AppLayout>
  );
}
