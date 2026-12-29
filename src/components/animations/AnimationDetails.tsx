import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { ArrowUpRight, Copy, Download, Pause, Play } from 'lucide-react';
import { CopyButton } from '@/components/github/PickDetails';
import { reducedMotion } from '@/components/github/motion';
import { focusRing } from '@/components/github/parts';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import type { AnimationCardData, AnimationModel } from '@/lib/animationCatalog';
import { cn } from '@/lib/utils';
import type { Player, Stage } from './stage';

const SPEEDS = [0.25, 0.5, 1, 2];
const TURNS: Record<string, [number, number]> = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] };
const action = cn('inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted', focusRing);

interface Props {
  card: AnimationCardData;
  model: AnimationModel;
  stage: Stage | null | undefined;
  open: boolean;
  phone: boolean;
  onClose: () => void;
  returnTo: RefObject<HTMLElement>;
}

/** One animation large: turn it, pause it, slow it down, and take the file. */
export function AnimationDetails({ card, model, stage, open, phone, onClose, returnTo }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  // Without motion until asked for, when the system says so.
  const [paused, setPaused] = useState(reducedMotion);
  const [speed, setSpeed] = useState(1);
  const [info, setInfo] = useState<{ clipName: string; duration: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const player = useRef<Player | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const now = useRef({ paused, speed });
  now.current = { paused, speed };
  const { pack, clip } = card;

  useEffect(() => {
    if (!open || !stage || !canvas) return;
    setFailed(false);
    const started = stage.play({ url: model.file, prefix: pack.prefix, clip, view: pack.view }, canvas, {
      ...now.current,
      turnable: true,
      onReady: setInfo,
      onError: () => setFailed(true),
    });
    player.current = started;
    return () => {
      started.stop();
      player.current = null;
    };
  }, [open, stage, canvas, model, pack, clip, attempt]);

  useEffect(() => {
    player.current?.setPaused(paused);
  }, [paused]);
  useEffect(() => {
    player.current?.setSpeed(speed);
  }, [speed]);

  const turnByKey = (e: KeyboardEvent) => {
    const turn = TURNS[e.key];
    if (!turn) return;
    e.preventDefault();
    player.current?.turn(...turn);
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={phone ? 'bottom' : 'right'}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          titleRef.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnTo.current?.focus({ preventScroll: true });
        }}
        className={cn(
          // The panel is drawn outside the page, so it takes the page's colours itself. The last rules size its close button.
          'gp-page flex flex-col gap-0 overflow-hidden bg-card p-0 text-foreground data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-reduce:!animate-none motion-reduce:!transition-none [&>button]:right-2 [&>button]:top-2 [&>button]:grid [&>button]:h-11 [&>button]:w-11 [&>button]:place-items-center [&>button]:rounded-xl [&>button]:bg-card [&>button]:opacity-100',
          phone ? 'max-h-[92dvh] rounded-t-2xl' : 'w-[520px] max-w-full sm:max-w-[520px]'
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-5 [overflow-wrap:anywhere] sm:px-6 sm:pt-6">
          <SheetTitle ref={titleRef} tabIndex={-1} className="pr-12 text-[1.375rem] leading-tight tracking-tight focus:outline-none">
            {card.name}
          </SheetTitle>
          <SheetDescription className="mt-1 text-sm text-muted-foreground">
            {pack.name}
            {card.loop && ', loop'}
          </SheetDescription>

          <div className="relative mt-4 aspect-square max-h-[46dvh] w-full overflow-hidden rounded-xl bg-muted">
            {stage !== null && (
              <canvas
                ref={setCanvas}
                role="img"
                tabIndex={0}
                aria-label={`3D view of ${card.name}. Drag or use the arrow keys to turn it.`}
                onKeyDown={turnByKey}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={(e) => {
                  if (!drag.current) return;
                  player.current?.turn((drag.current.x - e.clientX) * 0.01, (e.clientY - drag.current.y) * 0.006);
                  drag.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={() => {
                  drag.current = null;
                }}
                onPointerCancel={() => {
                  drag.current = null;
                }}
                className={cn('absolute inset-0 h-full w-full cursor-grab touch-none rounded-xl active:cursor-grabbing', focusRing)}
              />
            )}
            {(stage === null || failed || !info) && (
              <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-4 text-center text-sm text-muted-foreground">
                {stage === null ? (
                  'The 3D view needs WebGL. You can still download the model.'
                ) : failed ? (
                  <>
                    The model did not load. Check your connection.
                    <button type="button" onClick={() => setAttempt((n) => n + 1)} className={action}>
                      Try again
                    </button>
                  </>
                ) : (
                  'Loading…'
                )}
              </div>
            )}
          </div>

          {stage !== null && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setPaused(!paused)} className={cn(action, 'min-w-[6.5rem]')}>
                {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
                {paused ? 'Play' : 'Pause'}
              </button>
              <div role="group" aria-label="Speed" className="flex h-11 items-stretch rounded-xl bg-muted p-1">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={s === speed}
                    onClick={() => setSpeed(s)}
                    className={cn('min-w-11 rounded-lg px-2 text-[13px] font-medium tabular-nums', s === speed ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground', focusRing)}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>
          )}

          <dl className="mt-5 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 border-t border-border pt-5 text-sm">
            <dt className="text-muted-foreground">Clip name</dt>
            <dd className="font-mono text-[13px] text-foreground">{info?.clipName ?? pack.prefix + clip}</dd>
            <dt className="text-muted-foreground">Model</dt>
            <dd className="text-foreground">{model.name}</dd>
            {info && (
              <>
                <dt className="text-muted-foreground">Length</dt>
                <dd className="text-foreground">{info.duration.toFixed(2)} s</dd>
              </>
            )}
            <dt className="text-muted-foreground">Licence</dt>
            <dd className="text-foreground">CC0</dd>
            <dt className="text-muted-foreground">Credit</dt>
            <dd>
              <a href={model.source} target="_blank" rel="noopener noreferrer" className={cn('inline-flex items-center gap-1 rounded font-medium text-foreground underline underline-offset-4', focusRing)}>
                {pack.credit} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sr-only">(source, opens in a new tab)</span>
              </a>
            </dd>
          </dl>
          <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
            The GLB file holds the model with all its clips.{model.texture && ' Keep the texture in a folder named Textures beside it.'}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-border px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
          <a
            href={model.file}
            download={`${model.id}.glb`}
            className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-foreground px-3.5 text-sm font-medium text-background transition-opacity hover:opacity-90', focusRing)}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download GLB
          </a>
          {model.texture && (
            <a href={model.texture} download="colormap.png" className={action}>
              <Download className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Texture
            </a>
          )}
          <CopyButton label="Copy clip name" text={info?.clipName ?? pack.prefix + clip} icon={Copy} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
