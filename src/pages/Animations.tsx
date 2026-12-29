import { useEffect, useRef, useState } from 'react';
import { Box, Search, Upload, X } from 'lucide-react';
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
  /** Can be moved onto a visitor's own humanoid model. */
  movable?: boolean;
}

const cc0: Item[] = ANIMATION_CARDS.map((card) => {
  const id = card.pack.models[0].file;
  const body = /dog/i.test(card.pack.name) ? 'canine' : /horse/i.test(card.pack.name) ? 'heavyhooved' : /fish/i.test(card.pack.name) ? 'fish' : /frog/i.test(card.pack.name) ? 'frog' : 'human';
  return {
    id: card.key,
    name: card.name,
    body,
    text: card.pack.name,
    movable: id === MANNEQUIN,
    shot: { url: id, prefix: card.pack.prefix, clip: card.clip, view: card.pack.view },
  };
});

const clips: Item[] = HYPER3D_CLIPS.map(([id, body, path, name, text]) =>
  MOTION[id]
    ? { id, body, name, text, movable: true, shot: { url: MANNEQUIN, motion: MOTION[id], prefix: '', clip: id, view: VIEW } }
    : { id, body, name, text, video: `${HYPER3D_BASE}${path}#t=0.1` }
);

// Live 3D first, then the preview videos.
const ITEMS: Item[] = [...clips.filter((c) => c.shot), ...cc0, ...clips.filter((c) => c.video)];

/** The visitor's model takes the mannequin's place; the file never leaves the browser. */
const onModel = (shot: Shot, model: string): Shot =>
  model ? { ...shot, url: model, prefix: '', motion: shot.motion ?? shot.url, view: VIEW } : shot;

function Card({ item, shot, stage, columns, playing, onPlay, onOpen }: { item: Item; shot?: Shot; stage: Stage | null; columns: number; playing: boolean; onPlay: (on: boolean) => void; onOpen: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(item.video ? 'ready' : 'loading');
  const touched = useRef(false);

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
  }, [stage, shot?.url, shot?.motion, shot?.clip, playing, columns]); // eslint-disable-line react-hooks/exhaustive-deps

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
              {stage === null ? '3D is off in this browser' : state === 'failed' ? 'Cannot play on this model' : 'Loading…'}
            </span>
          )}
          {item.movable && <span className="absolute right-2 top-2 rounded-full bg-[#1c1c22] px-2 py-0.5 text-[11px] font-semibold text-white">3D</span>}
        </span>
        <span className="block px-3 py-2.5">
          <span className="block truncate text-sm font-semibold capitalize text-foreground">{item.name}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{BODIES[item.body]}</span>
        </span>
      </button>
    </li>
  );
}

/** The large view: drag to turn a 3D one; a visitor's model can be saved with the clip. */
function Viewer({ item, shot, own, stage, onClose }: { item: Item; shot?: Shot; own: boolean; stage: Stage | null; onClose: () => void }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const player = useRef<Player>();
  const last = useRef<[number, number] | null>(null);
  const [saving, setSaving] = useState('');

  useEffect(() => {
    if (!stage || !shot || !canvas) return;
    player.current = stage.play(shot, canvas, { turnable: true });
    return () => player.current?.stop();
  }, [stage, canvas, shot?.url, shot?.motion, shot?.clip]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!stage || !shot) return;
    setSaving('Preparing…');
    try {
      const url = URL.createObjectURL(await stage.save(shot));
      Object.assign(document.createElement('a'), { href: url, download: `${item.name.replace(/\W+/g, '-')}.glb` }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setSaving('');
    } catch {
      setSaving('This model could not be saved.');
    }
  };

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
        {own && item.movable && (
          <button type="button" onClick={save} className={cn('min-h-11 rounded-xl bg-foreground px-4 text-sm font-semibold text-background', focusRing)}>
            {saving || 'Download my model with this animation (GLB)'}
          </button>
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
  const [model, setModel] = useState<{ url: string; name: string } | null>(null);
  const [movableOnly, setMovableOnly] = useState(false);
  const [playing, setPlaying] = useState('');
  const [open, setOpen] = useState<Item | null>(null);

  useEffect(() => {
    const made = createStage(() => setStage(null));
    setStage(made);
    return () => made?.dispose();
  }, []);
  useEffect(() => () => void (model && URL.revokeObjectURL(model.url.split('#')[0])), [model]);
  useEffect(() => setPlaying(''), [params]);

  const only = movableOnly || !!model;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = ITEMS.filter((c) => (!only || c.movable) && words.every((w) => `${c.name} ${c.text} ${c.id}`.toLowerCase().includes(w)));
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
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Animation library</h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Hover or tap to play. Cards marked 3D also play on your own rigged character.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className={cn('inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background focus-within:ring-2 focus-within:ring-ring')}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Use your model
            <input type="file" accept=".glb,.fbx" className="sr-only" onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ''))} />
          </label>
          {model && (
            <button type="button" onClick={() => setModel(null)} className={cn(chip(false), 'max-w-full')}>
              <Box className="h-4 w-4" aria-hidden="true" />
              <span className="max-w-[200px] truncate">{model.name}</span>
              <X className="h-4 w-4" aria-label="Remove" />
            </button>
          )}
        </div>
      </header>
      <p className="mt-2 text-xs text-muted-foreground">GLB or FBX with a humanoid skeleton. It stays on your device.</p>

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
        <button type="button" aria-pressed={only} disabled={!!model} onClick={() => (setMovableOnly(!movableOnly), set({ body: '' }))} className={chip(only)}>
          3D ready <span className="text-xs tabular-nums opacity-80">{ITEMS.filter((c) => c.movable).length}</span>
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
              key={`${item.id}:${item.movable ? model?.url : ''}`}
              item={item}
              shot={shotOf(item)}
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
      {open && <Viewer item={open} shot={shotOf(open)} own={!!model} stage={stage} onClose={() => setOpen(null)} />}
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
