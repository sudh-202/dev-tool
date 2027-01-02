import { useEffect, useRef, useState, type RefObject } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { reducedMotion } from '@/components/github/motion';
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { categoryLabel, formatBytes, modelSource, startMotion, type Model3D, type Motion } from '@/lib/models3d';
import { cn } from '@/lib/utils';
import { Dock } from './Dock';
import { Facts } from './Facts';
import { Poster } from './Poster';
import type { ModelViewer } from './viewer3d';

/** From opening a model to seeing it, the code for the 3D view included. */
const LIMIT_MS = 90_000;

type Status = 'loading' | 'ready' | 'failed' | 'no-webgl';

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
  const dock = useRef<HTMLDivElement>(null);
  const making = useRef<Promise<ModelViewer | null> | null>(null);

  const [viewer, setViewer] = useState<ModelViewer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>('loading');
  const [percent, setPercent] = useState(0);
  const [clips, setClips] = useState<string[]>([]);
  const [motion, setMotion] = useState<Motion>('turntable');
  const [on, setOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [wireframe, setWireframe] = useState(false);
  /** Follows the site until the person chooses. */
  const [backdrop, setBackdrop] = useState<'' | 'dark' | 'light'>('');
  const [full, setFull] = useState(false);

  const ready = status === 'ready';
  const { id, size } = model;
  const dark = backdrop ? backdrop === 'dark' : document.documentElement.classList.contains('dark');

  // One renderer for as long as the dialog is open. "Try again" makes a new one.
  useEffect(() => {
    let gone = false;
    const made = import('./viewer3d').then(({ createViewer }) =>
      gone || !host.current
        ? null
        : createViewer(host.current, dock.current, () => {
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
    setOn(false);
    setPaused(false);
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
      const loaded = await made.load(modelSource(id), {
        bytes: size,
        signal: abort.signal,
        onProgress: (part) => {
          if (!gone) setPercent(Math.floor(part * 100));
        },
      });
      if (gone || making.current !== making3d) return;
      window.clearTimeout(timer);
      setClips(loaded.clips);
      // Started here already, so that the first thing seen is not the rest pose.
      const start = startMotion(loaded.clips, reducedMotion());
      made.setMotion(start.on ? start.motion : null);
      setMotion(start.motion);
      setOn(start.on);
      setStatus('ready');
    };
    show().catch(fail);
    return stop;
  }, [id, size, attempt]);

  useEffect(() => {
    viewer?.setMotion(on ? motion : null);
  }, [viewer, on, motion]);
  useEffect(() => {
    viewer?.setSpeed(speed);
  }, [viewer, speed]);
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
    // The arrows move between the tabs of the code and scroll it.
    if (el?.closest('[role=tablist], pre')) return;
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

  const stepButton = cn('absolute top-[38%] z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-card min-[900px]:top-1/2 text-foreground transition-colors hover:bg-muted', focusRing);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={content}
          className="gp-page m3 m3-dialog bg-card text-foreground"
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
          <div ref={view} className={cn('m3-view m3-stage text-foreground', backdrop === 'dark' && 'm3-on-dark', backdrop === 'light' && 'm3-on-light')}>
            <div ref={host} role="img" aria-label={`3D view of ${model.name}`} className={cn('absolute inset-0', !ready && 'invisible')} />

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

            {/* Everything here lies over the view; only the boxes themselves take the mouse. */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center">
              <div className="relative min-h-0 w-full flex-1">
                {!ready && (
                  <div className="absolute inset-0 grid place-items-center p-4">
                    <Poster id={id} eager className="max-h-full w-full max-w-[720px]" />
                  </div>
                )}
                {status === 'loading' && (
                  <div className="absolute inset-x-0 bottom-3 flex justify-center px-4">
                    <div className="w-full max-w-[260px] rounded-[10px] bg-card px-3.5 py-2.5 text-sm text-foreground">
                      <p className="flex justify-between gap-3">
                        <span>{percent < 100 ? 'Loading model' : 'Preparing model'}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {percent}% of {formatBytes(size)}
                        </span>
                      </p>
                      <div role="progressbar" aria-label={`Loading ${model.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                        <div style={{ width: `${percent}%` }} className="h-full bg-[color:var(--m3-blue)]" />
                      </div>
                    </div>
                  </div>
                )}
                {(status === 'failed' || status === 'no-webgl') && (
                  <div role="alert" className="absolute inset-x-0 bottom-3 flex justify-center px-4">
                    <div className="pointer-events-auto flex max-w-[420px] flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-[10px] bg-card px-4 py-3 text-sm text-foreground">
                      {status === 'failed' ? (
                        <>
                          <span>The 3D view did not load. Check your connection.</span>
                          <button type="button" onClick={() => setAttempt((n) => n + 1)} className={cn('m3-solid h-11 px-4 font-semibold sm:h-9', focusRing)}>
                            Try again
                          </button>
                        </>
                      ) : (
                        <span>3D is off in this browser, so this is a picture. The download still works.</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {status !== 'no-webgl' && (
                <Dock
                  ref={dock}
                  viewer={viewer}
                  clips={clips}
                  ready={ready}
                  on={on}
                  motion={motion}
                  paused={paused}
                  speed={speed}
                  wireframe={wireframe}
                  dark={dark}
                  full={full}
                  onSwitch={() => {
                    setOn(!on);
                    setPaused(false);
                  }}
                  onMotion={(next) => {
                    setMotion(next);
                    setOn(true);
                    setPaused(false);
                  }}
                  onPaused={setPaused}
                  onSpeed={setSpeed}
                  onWireframe={() => setWireframe(!wireframe)}
                  onBackdrop={() => setBackdrop(dark ? 'light' : 'dark')}
                  onFull={toggleFull}
                />
              )}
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
              <DialogPrimitive.Close aria-label="Close" title="Close" className={cn('-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-[8px] text-foreground transition-colors hover:bg-muted', focusRing, 'focus-visible:ring-offset-0')}>
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
            <Facts model={model} />
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
