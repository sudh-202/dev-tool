import { useEffect, useRef, useState } from 'react';
import { focusRing } from '@/components/github/parts';
import type { AnimationCardData, AnimationModel } from '@/lib/animationCatalog';
import { cn } from '@/lib/utils';
import type { Stage } from './stage';

interface Props {
  card: AnimationCardData;
  model: AnimationModel;
  /** Undefined while starting, null without WebGL. */
  stage: Stage | null | undefined;
  playing: boolean;
  /** Changes when the card's size does, so the picture is drawn again. */
  columns: number;
  onPlay: () => void;
  onStop: () => void;
  onOpen: (card: HTMLButtonElement) => void;
}

/** A still of the clip; it plays under the pointer, with keyboard focus, or after a first tap. */
export function AnimationCard({ card, model, stage, playing, columns, onPlay, onStop, onOpen }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  /** Set by a finger or pen: whether the card was already playing when it came down. */
  const tap = useRef<{ wasPlaying: boolean } | null>(null);
  const { pack, clip } = card;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    let cancelled = false;
    const ready = () => !cancelled && setState('ready');
    const failed = () => !cancelled && setState('failed');
    const shot = { url: model.file, prefix: pack.prefix, clip, view: pack.view };
    if (playing) {
      const player = stage.play(shot, canvas, { onReady: ready, onError: failed });
      return () => {
        cancelled = true;
        player.stop();
      };
    }
    stage.still(shot, canvas, () => cancelled).then(ready, failed);
    return () => {
      cancelled = true;
    };
  }, [stage, model, pack, clip, playing, columns, attempt]);

  return (
    <li className="min-w-0">
      <button
        type="button"
        onPointerEnter={(e) => e.pointerType === 'mouse' && onPlay()}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onStop()}
        onPointerDown={(e) => {
          tap.current = e.pointerType === 'mouse' ? null : { wasPlaying: playing };
        }}
        onPointerCancel={() => {
          tap.current = null;
        }}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onPlay()}
        onBlur={onStop}
        onClick={(e) => {
          const touched = tap.current;
          tap.current = null;
          if (state === 'failed') {
            setState('loading');
            setAttempt((n) => n + 1);
          } else if (stage && touched && !touched.wasPlaying) onPlay();
          else onOpen(e.currentTarget);
        }}
        className={cn(
          'flex h-full w-full flex-col rounded-2xl border bg-card p-2 text-left transition-colors',
          playing ? 'border-foreground' : 'border-border hover:border-muted-foreground',
          focusRing
        )}
      >
        <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-muted">
          <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          {stage !== null && state !== 'ready' && (
            <span className="absolute inset-0 grid place-items-center p-2 text-center text-[13px] text-muted-foreground">
              {state === 'failed' ? 'Did not load. Select to try again.' : 'Loading…'}
            </span>
          )}
        </span>
        <span className="mt-2 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 px-1">
          <span className="min-w-0 text-sm font-medium leading-snug text-foreground [overflow-wrap:anywhere]">{card.name}</span>
          {card.loop && <span className="rounded border border-border px-1 text-[11px] leading-4 text-muted-foreground">loop</span>}
        </span>
        <span className="mt-0.5 px-1 pb-0.5 text-xs text-muted-foreground">{pack.name}</span>
      </button>
    </li>
  );
}
