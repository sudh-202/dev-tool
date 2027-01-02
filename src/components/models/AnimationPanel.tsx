import { useId } from 'react';
import { Pause, Play } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { clipLabels, MOTION_SPEEDS, PREVIEW_MOTIONS, type Motion } from '@/lib/models3d';
import { cn } from '@/lib/utils';

const chip = cn(
  'min-h-11 rounded-lg border border-input px-3 text-sm font-medium text-foreground transition-colors hover:border-foreground/40 disabled:cursor-default disabled:opacity-50 disabled:hover:border-input aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background min-[900px]:min-h-9 min-[900px]:px-2.5',
  focusRing,
  'focus-visible:ring-offset-card'
);

/** Switches the motion of the open model on and off and chooses it: the clips of its file, and motions that only the viewer makes. */
export function AnimationPanel({
  clips,
  expectsClips,
  ready,
  on,
  motion,
  paused,
  speed,
  onSwitch,
  onMotion,
  onPaused,
  onSpeed,
}: {
  /** Names as the file has them; empty until it is loaded. */
  clips: string[];
  /** The list says that the file has clips. */
  expectsClips: boolean;
  ready: boolean;
  on: boolean;
  /** The one that plays, or that the switch starts. */
  motion: Motion;
  paused: boolean;
  speed: number;
  onSwitch: () => void;
  onMotion: (motion: Motion) => void;
  onPaused: (paused: boolean) => void;
  onSpeed: (speed: number) => void;
}) {
  const id = useId();
  const option = (value: Motion, label: string) => (
    <button key={value} type="button" disabled={!ready} aria-pressed={on && motion === value} onClick={() => onMotion(value)} className={chip}>
      {label}
    </button>
  );

  return (
    <section aria-labelledby={`${id}-title`} className="mt-1 rounded-xl bg-muted px-3.5 pb-3.5 pt-1">
      <div className="flex items-center justify-between gap-3">
        <h3 id={`${id}-title`} className="text-base font-semibold text-foreground">
          Animation
        </h3>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby={`${id}-title`}
          disabled={!ready}
          onClick={onSwitch}
          className={cn('flex min-h-11 items-center gap-2.5 rounded-lg pl-3 text-sm font-medium text-foreground disabled:opacity-50', focusRing, 'focus-visible:ring-offset-muted')}
        >
          <span aria-hidden="true">{on ? 'On' : 'Off'}</span>
          <span aria-hidden="true" className={cn('flex h-6 w-11 items-center rounded-full border p-0.5 transition-colors', on ? 'border-foreground bg-foreground' : 'border-foreground/60 bg-card')}>
            <span className={cn('h-[18px] w-[18px] rounded-full transition-transform motion-reduce:transition-none', on ? 'translate-x-5 bg-background' : 'bg-foreground/70')} />
          </span>
        </button>
      </div>

      {(clips.length > 0 || expectsClips) && (
        <div role="group" aria-labelledby={`${id}-file`} className="mt-1">
          <h4 id={`${id}-file`} className="text-sm text-muted-foreground">
            In the file
          </h4>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {clips.length ? clipLabels(clips).map((label, i) => option(`clip:${i}`, label)) : <p className="flex min-h-11 items-center text-sm text-muted-foreground min-[900px]:min-h-9">Listed once the model has loaded.</p>}
          </div>
        </div>
      )}

      <div role="group" aria-labelledby={`${id}-preview`} aria-describedby={`${id}-note`} className="mt-3">
        <h4 id={`${id}-preview`} className="text-sm text-muted-foreground">
          Preview only
        </h4>
        <div className="mt-1.5 flex flex-wrap gap-1.5">{PREVIEW_MOTIONS.map((m) => option(m.id, m.label))}</div>
        <p id={`${id}-note`} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Made by this viewer, not part of the downloaded file.
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button type="button" disabled={!ready || !on} onClick={() => onPaused(!paused)} className={cn(chip, 'inline-flex items-center gap-2')}>
          {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          {paused ? 'Play' : 'Pause'}
        </button>
        <div role="group" aria-label="Speed" className="ml-auto flex gap-1.5">
          {MOTION_SPEEDS.map((s) => (
            <button key={s} type="button" disabled={!ready || !on} aria-pressed={speed === s} onClick={() => onSpeed(s)} className={cn(chip, 'px-2.5 tabular-nums')}>
              {s}x
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
