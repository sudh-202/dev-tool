import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, ChevronLeft, ChevronRight, Code, Download, Grid3x3, Link, Maximize, Minimize, Pause, Play, Rotate3d, RotateCcw, X } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { reducedMotion } from '@/components/github/motion';
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { categoryLabel, clipLabel, fiberSnippet, firstClip, formatBytes, metres, modelFile, threeSnippet, type Model3D } from '@/lib/models3d';
import { cn } from '@/lib/utils';
import { Poster } from './Poster';
import type { ModelViewer } from './viewer3d';

/** From opening a model to seeing it, the code for the 3D view included. */
const LIMIT_MS = 90_000;

type Status = 'loading' | 'ready' | 'failed' | 'no-webgl';
type Backdrop = 'studio' | 'dark' | 'light';

const BACKDROPS: { id: Backdrop; label: string; swatch: string }[] = [
  { id: 'studio', label: 'Studio backdrop', swatch: 'm3-stage' },
  { id: 'dark', label: 'Dark backdrop', swatch: 'bg-[#16191f]' },
  { id: 'light', label: 'Light backdrop', swatch: 'bg-[#f1f3f6]' },
];

const iconButton = cn(
  'grid h-11 w-11 shrink-0 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent aria-pressed:bg-foreground aria-pressed:text-background',
  focusRing,
  'focus-visible:ring-offset-0'
);

function Tool({ label, pressed, disabled, onClick, children }: { label: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className={iconButton}>
      {children}
    </button>
  );
}

function CopyButton({ text, label, icon: Icon }: { text: () => string; label: string; icon: typeof Link }) {
  const [state, setState] = useState<'' | 'Copied' | 'Could not copy'>('');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = () => {
    const done = (next: 'Copied' | 'Could not copy') => {
      setState(next);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState(''), 1800);
    };
    if (!navigator.clipboard) return done('Could not copy');
    navigator.clipboard.writeText(text()).then(
      () => done('Copied'),
      () => done('Could not copy')
    );
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={cn('flex min-h-11 w-full items-center gap-2.5 rounded-lg border border-border px-3.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted', focusRing)}
    >
      {state === 'Copied' ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}

const outLink = cn('rounded-sm font-medium text-foreground underline underline-offset-2 hover:no-underline', focusRing);

function Facts({ model }: { model: Model3D }) {
  const { credit } = model;
  const facts: [string, string][] = [
    ['Width', `${metres(model.dims[0])} m`],
    ['Height', `${metres(model.dims[1])} m`],
    ['Depth', `${metres(model.dims[2])} m`],
    ['Triangles', model.tris.toLocaleString('en')],
    ['File size', formatBytes(model.size)],
    ['Skeleton', model.rigged ? 'Rigged' : 'None'],
    ['Animations', model.clips ? String(model.clips) : 'None'],
    ['Textures', model.textured ? 'Included' : 'None, plain colours'],
  ];
  return (
    <>
      <dl className="mt-5 text-sm">
        {facts.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-4 border-b border-border py-2">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="text-right font-medium tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <a
        href={modelFile(model.id)}
        download={`${model.id}.glb`}
        className={cn('mt-5 flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#2f5bea] px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#2449c8]', focusRing)}
      >
        <Download className="h-[18px] w-[18px]" aria-hidden="true" />
        Download GLB
      </a>
      <div className="mt-2 grid gap-2">
        {/* Keyed, so that "Copied" does not stay when the next model is shown. */}
        <CopyButton key={`link-${model.id}`} label="Copy link" icon={Link} text={() => `${window.location.origin}/models?model=${model.id}`} />
        <CopyButton key={`three-${model.id}`} label="Copy Three.js code" icon={Code} text={() => threeSnippet(model)} />
        <CopyButton key={`fiber-${model.id}`} label="Copy React Three Fiber code" icon={Code} text={() => fiberSnippet(model)} />
      </div>

      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
        {credit ? (
          <>
            Based on{' '}
            <a href={credit.url} target="_blank" rel="noopener noreferrer" className={outLink}>
              {credit.title} by {credit.author}
            </a>
            , changed for this library. Licence:{' '}
            <a href={credit.licenceUrl} target="_blank" rel="noopener noreferrer" className={outLink}>
              {credit.licence}
            </a>
            .{credit.licence.startsWith('CC BY') && ' Name the author when you use it.'}
          </>
        ) : (
          'Made by DevTools. Free to use in your projects.'
        )}
      </p>
    </>
  );
}

/** One model, large: the 3D view with its controls, and the facts beside it. */
export function ModelDialog({
  model,
  position,
  count,
  onStep,
  onClose,
  returnTo,
}: {
  model: Model3D;
  /** Its place in the list the arrows go through, from 1. */
  position: number;
  count: number;
  onStep: (step: 1 | -1) => void;
  onClose: () => void;
  /** Gets the focus back when the dialog closes. */
  returnTo: RefObject<HTMLElement | null>;
}) {
  const content = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const making = useRef<Promise<ModelViewer | null> | null>(null);

  const [viewer, setViewer] = useState<ModelViewer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>('loading');
  const [percent, setPercent] = useState(0);
  const [clips, setClips] = useState<string[]>([]);
  const [clip, setClip] = useState(0);
  const [paused, setPaused] = useState(reducedMotion);
  const [turning, setTurning] = useState(() => !reducedMotion());
  const [wireframe, setWireframe] = useState(false);
  const [backdrop, setBackdrop] = useState<Backdrop>('studio');
  const [full, setFull] = useState(false);

  const ready = status === 'ready';
  const { id, size } = model;

  // One renderer for as long as the dialog is open. "Try again" makes a new one.
  useEffect(() => {
    let gone = false;
    const made = import('./viewer3d').then(({ createViewer }) =>
      gone || !host.current
        ? null
        : createViewer(host.current, () => {
            if (gone) return;
            // This renderer is of no more use, also not for the next model.
            making.current = Promise.reject(new Error('The graphics chip let go of the page'));
            making.current.catch(() => undefined);
            setStatus('failed');
          })
    );
    making.current = made;
    made.then(
      (next) => {
        if (!gone) setViewer(next);
      },
      () => undefined
    );
    return () => {
      gone = true;
      setViewer(null);
      made.then(
        (next) => next?.dispose(),
        () => undefined
      );
    };
  }, [attempt]);

  useEffect(() => {
    let gone = false;
    const abort = new AbortController();
    setStatus('loading');
    setPercent(0);
    setClips([]);
    const stop = () => {
      gone = true;
      abort.abort();
      window.clearTimeout(timer);
    };
    const fail = () => {
      if (gone) return;
      stop();
      setStatus('failed');
    };
    const timer = window.setTimeout(fail, LIMIT_MS);

    const show = async () => {
      const making3d = making.current;
      const made = await making3d;
      if (gone) return;
      if (!made) {
        window.clearTimeout(timer);
        setStatus('no-webgl');
        return;
      }
      const loaded = await made.load(modelFile(id), {
        bytes: size,
        signal: abort.signal,
        pick: firstClip,
        onProgress: (part) => {
          if (!gone) setPercent(Math.floor(part * 100));
        },
      });
      if (gone || making.current !== making3d) return;
      window.clearTimeout(timer);
      setClips(loaded.clips);
      setClip(firstClip(loaded.clips));
      setStatus('ready');
    };
    show().catch(fail);
    return stop;
  }, [id, size, attempt]);

  useEffect(() => {
    viewer?.setAutoRotate(turning);
  }, [viewer, turning]);
  useEffect(() => {
    viewer?.setWireframe(wireframe);
  }, [viewer, wireframe]);
  useEffect(() => {
    viewer?.setPaused(paused);
  }, [viewer, paused]);

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // The newest handler, so the listener below is added only once.
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => {
    const el = e.target as HTMLElement | null;
    if (e.metaKey || e.ctrlKey || e.altKey || (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (arrow && e.shiftKey) {
      viewer?.turn(arrow[0] * 0.2, arrow[1] * 0.12);
    } else if (arrow && arrow[0] && count > 1) {
      if (!e.repeat) onStep(arrow[0] > 0 ? 1 : -1);
    } else if (e.key === '+' || e.key === '=') {
      viewer?.zoom(1.2);
    } else if (e.key === '-') {
      viewer?.zoom(1 / 1.2);
    } else return;
    e.preventDefault();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleFull = () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : view.current?.requestFullscreen();
    change?.catch(() => undefined);
  };

  const stepButton = cn('absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted', focusRing);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={content}
          className="gp-page m3-dialog bg-card text-foreground shadow-2xl"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            content.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
          }}
          // The first Escape only leaves full screen.
          onEscapeKeyDown={(e) => {
            if (document.fullscreenElement) e.preventDefault();
          }}
        >
          <div ref={view} className="m3-view bg-card text-foreground">
            <div data-category={model.category} className={cn('m3-stage relative min-h-0 flex-1 overflow-hidden', backdrop === 'dark' && 'm3-on-dark', backdrop === 'light' && 'm3-on-light')}>
              <div ref={host} role="img" aria-label={`3D view of ${model.name}`} className={cn('absolute inset-0', !ready && 'invisible')} />

              {!ready && (
                <div className="absolute inset-0 grid place-items-center p-4">
                  <Poster id={id} eager className={cn('max-h-full w-full max-w-[720px]', status === 'loading' && 'opacity-60')} />
                </div>
              )}

              {status === 'loading' && (
                <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                  <div className="w-full max-w-[260px] rounded-lg bg-card px-3.5 py-2.5 text-sm text-foreground">
                    <p className="flex justify-between gap-3">
                      <span>{percent < 100 ? 'Loading model' : 'Preparing model'}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {percent}% of {formatBytes(size)}
                      </span>
                    </p>
                    <div role="progressbar" aria-label={`Loading ${model.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div style={{ width: `${percent}%` }} className="h-full bg-foreground" />
                    </div>
                  </div>
                </div>
              )}

              {(status === 'failed' || status === 'no-webgl') && (
                <div role="alert" className="absolute inset-x-0 bottom-4 flex justify-center px-4">
                  <div className="flex max-w-[420px] flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-lg bg-card px-4 py-3 text-sm text-foreground">
                    {status === 'failed' ? (
                      <>
                        <span>The 3D view did not load. Check your connection.</span>
                        <button type="button" onClick={() => setAttempt((n) => n + 1)} className={cn('min-h-11 rounded-lg bg-foreground px-4 font-semibold text-background sm:min-h-9', focusRing)}>
                          Try again
                        </button>
                      </>
                    ) : (
                      <span>3D is off in this browser, so this is a picture. The download still works.</span>
                    )}
                  </div>
                </div>
              )}

              {count > 1 && (
                <>
                  <button type="button" aria-label="Previous model" title="Previous model" onClick={() => onStep(-1)} className={cn(stepButton, 'left-3')}>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Next model" title="Next model" onClick={() => onStep(1)} className={cn(stepButton, 'right-3')}>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div role="group" aria-label="View controls" className="flex flex-wrap items-center gap-x-1 border-t border-border px-2 py-1">
              {model.clips > 0 && (
                <div className="flex min-w-0 items-center gap-1 pr-1">
                  <Tool label={paused ? 'Play animation' : 'Pause animation'} disabled={!ready} onClick={() => setPaused(!paused)}>
                    {paused ? <Play className="h-5 w-5" aria-hidden="true" /> : <Pause className="h-5 w-5" aria-hidden="true" />}
                  </Tool>
                  {clips.length > 1 && (
                    <select
                      aria-label="Animation"
                      value={clip}
                      disabled={!ready}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setClip(next);
                        setPaused(false);
                        viewer?.play(next);
                      }}
                      className={cn('h-10 min-w-0 max-w-[150px] cursor-pointer rounded-lg border border-input bg-card px-2 text-base text-foreground sm:text-sm', focusRing)}
                    >
                      {clips.map((name, i) => (
                        <option key={`${name}-${i}`} value={i}>
                          {clipLabel(name, i)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              <Tool label="Turn by itself" pressed={turning} disabled={!ready} onClick={() => setTurning(!turning)}>
                <Rotate3d className="h-5 w-5" aria-hidden="true" />
              </Tool>
              <Tool label="Wireframe" pressed={wireframe} disabled={!ready} onClick={() => setWireframe(!wireframe)}>
                <Grid3x3 className="h-5 w-5" aria-hidden="true" />
              </Tool>
              <Tool label="Reset view" disabled={!ready} onClick={() => viewer?.reset()}>
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
              </Tool>
              {document.fullscreenEnabled && (
                <Tool label={full ? 'Leave full screen' : 'Full screen'} onClick={toggleFull}>
                  {full ? <Minimize className="h-5 w-5" aria-hidden="true" /> : <Maximize className="h-5 w-5" aria-hidden="true" />}
                </Tool>
              )}
              <div role="group" aria-label="Backdrop" className="flex items-center sm:ml-auto">
                {BACKDROPS.map((b) => (
                  <button key={b.id} type="button" aria-label={b.label} title={b.label} aria-pressed={backdrop === b.id} onClick={() => setBackdrop(b.id)} className={cn('group grid h-11 w-10 place-items-center rounded-lg', focusRing, 'focus-visible:ring-offset-0')}>
                    <span
                      data-category={model.category}
                      className={cn('block h-6 w-6 rounded-full border border-foreground/40 ring-foreground ring-offset-2 ring-offset-card group-aria-pressed:ring-2', b.swatch)}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="m3-facts border-border px-5 pb-6 max-[899px]:border-t min-[900px]:border-l">
            {/* Stays in place while the facts scroll, so Close is always there. */}
            <div className="sticky top-0 z-10 -mx-5 flex items-start gap-3 bg-card px-5 pb-2 pt-3">
              <div className="min-w-0 flex-1 pt-1.5">
                <DialogTitle className="text-2xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{model.name}</DialogTitle>
                <DialogDescription className="mt-1 text-sm text-muted-foreground">
                  {categoryLabel(model.category)}
                  {count > 1 && `, ${position} of ${count} in this list`}
                </DialogDescription>
              </div>
              <DialogPrimitive.Close aria-label="Close" title="Close" className={cn(iconButton, '-mr-2')}>
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Drag to turn, scroll or pinch to zoom.
              <span className="hidden md:inline"> Keys: left and right change the model, Shift with an arrow turns it, plus and minus zoom.</span>
            </p>
            <Facts model={model} />
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
