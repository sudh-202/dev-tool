import { forwardRef, useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, Grid3x3, Maximize, Minimize, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { clipLabels, clipOf, formatSeconds, MOTION_SPEEDS, PREVIEW_MOTIONS, type Motion } from '@/lib/models3d';
import { cn } from '@/lib/utils';
import type { ModelViewer } from './viewer3d';

const ring = cn(focusRing, 'focus-visible:ring-offset-0');
const button = cn(
  'grid h-11 w-11 shrink-0 place-items-center rounded-[8px] text-foreground transition-colors hover:bg-muted disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent aria-pressed:bg-[color:var(--m3-tint)] aria-pressed:text-[color:var(--m3-blue)] min-[900px]:h-9 min-[900px]:w-9',
  ring
);

function Tool({ label, pressed, disabled, onClick, children }: { label: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className={button}>
      {children}
    </button>
  );
}

function Select({ label, value, disabled, onChange, className, children }: { label: string; value: string; disabled: boolean; onChange: (value: string) => void; className?: string; children: ReactNode }) {
  return (
    <span className={cn('relative min-w-0', className)}>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={cn('h-11 w-full cursor-pointer appearance-none truncate rounded-[8px] border border-input bg-card pl-3 pr-7 text-base font-medium text-foreground transition-colors hover:border-foreground/40 disabled:cursor-default disabled:opacity-50 min-[900px]:h-9 min-[900px]:text-sm', ring)}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </span>
  );
}

const STEPS = 1000;

/** Where the running clip is. Follows the viewer without drawing React again, and holds the clip while it is dragged. */
function Progress({ viewer, paused }: { viewer: ModelViewer; paused: boolean }) {
  const bar = useRef<HTMLInputElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const held = useRef(false);
  const letGo = useRef<() => void>(() => undefined);
  const wasPaused = useRef(paused);
  wasPaused.current = paused;

  const show = (at: number, length: number) => {
    const el = bar.current;
    if (!el) return;
    const part = length > 0 ? Math.min(1, at / length) : 0;
    if (!held.current) el.value = String(Math.round(part * STEPS));
    el.style.setProperty('--m3-at', `${(part * 100).toFixed(2)}%`);
    if (time.current) time.current.textContent = `${at.toFixed(1)} / ${formatSeconds(length)}`;
  };

  useEffect(() => {
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const now = viewer.clipTime();
      if (now) show(now.at, now.length);
    };
    follow();
    return () => {
      cancelAnimationFrame(frame);
      letGo.current();
    };
  }, [viewer]);

  const seek = (part: number) => {
    viewer.seek(part);
    const now = viewer.clipTime();
    // Said only when the person moves it, not at every frame.
    if (now) bar.current?.setAttribute('aria-valuetext', `${formatSeconds(now.at)} of ${formatSeconds(now.length)}`);
  };
  const hold = () => {
    if (held.current) return;
    held.current = true;
    viewer.setPaused(true);
    // The finger may come up anywhere on the page.
    const release = () => {
      held.current = false;
      letGo.current = () => undefined;
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      viewer.setPaused(wasPaused.current);
    };
    letGo.current = release;
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!by || !bar.current) return;
    e.preventDefault();
    seek(Math.min(1, Math.max(0, Number(bar.current.value) / STEPS + by * 0.05)));
  };

  return (
    <>
      <input
        ref={bar}
        type="range"
        min={0}
        max={STEPS}
        step={1}
        defaultValue={0}
        aria-label="Position in the motion"
        onPointerDown={hold}
        onInput={(e) => seek(Number(e.currentTarget.value) / STEPS)}
        onKeyDown={onKeyDown}
        className="m3-range"
      />
      <span ref={time} aria-hidden="true" className="w-[5.5rem] shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground" />
    </>
  );
}

/** The controls over the lower edge of the 3D view: the animation of the model, and how it is looked at. */
export const Dock = forwardRef<
  HTMLDivElement,
  {
    viewer: ModelViewer | null;
    /** Names as the file has them; empty until it is loaded. */
    clips: string[];
    ready: boolean;
    on: boolean;
    /** The one that plays, or that the switch starts. */
    motion: Motion;
    paused: boolean;
    speed: number;
    wireframe: boolean;
    dark: boolean;
    full: boolean;
    onSwitch: () => void;
    onMotion: (motion: Motion) => void;
    onPaused: (paused: boolean) => void;
    onSpeed: (speed: number) => void;
    onWireframe: () => void;
    onBackdrop: () => void;
    onFull: () => void;
  }
>(function Dock({ viewer, clips, ready, on, motion, paused, speed, wireframe, dark, full, onSwitch, onMotion, onPaused, onSpeed, onWireframe, onBackdrop, onFull }, ref) {
  const id = useId();
  const inFile = clipOf(motion) >= 0;

  return (
    <div ref={ref} role="group" aria-label="Controls of the 3D view" className="m3-dock">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={`${id}-animation`}
        disabled={!ready}
        onClick={onSwitch}
        className={cn('m3-dock-switch flex h-11 items-center gap-2 rounded-[8px] px-1 text-sm font-semibold text-foreground disabled:opacity-50 min-[900px]:h-9 min-[900px]:px-2', ring)}
      >
        <span id={`${id}-animation`}>Animation</span>
        <span aria-hidden="true" className={cn('flex h-[22px] w-[38px] shrink-0 items-center rounded-full border p-0.5 transition-colors', on ? 'border-[color:var(--m3-blue)] bg-[color:var(--m3-blue)]' : 'border-foreground/60 bg-card')}>
          <span className={cn('h-4 w-4 rounded-full transition-transform motion-reduce:transition-none', on ? 'translate-x-4 bg-card' : 'bg-foreground/70')} />
        </span>
      </button>

      <div className="m3-dock-play flex min-w-0 items-center gap-1.5">
        <Tool label={paused ? 'Play' : 'Pause'} disabled={!ready || !on} onClick={() => onPaused(!paused)}>
          {paused ? <Play className="h-5 w-5" aria-hidden="true" /> : <Pause className="h-5 w-5" aria-hidden="true" />}
        </Tool>
        <Select label="Motion" value={ready ? motion : ''} disabled={!ready} onChange={(next) => onMotion(next as Motion)} className="flex-1 min-[900px]:w-40 min-[900px]:flex-none">
          {!ready && <option value="">Motions</option>}
          {clips.length > 0 && (
            <optgroup label="In the file">
              {clipLabels(clips).map((label, i) => (
                <option key={i} value={`clip:${i}`}>
                  {label}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Preview only, not in the download">
            {PREVIEW_MOTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </optgroup>
        </Select>
        <Select label="Speed" value={String(speed)} disabled={!ready || !on} onChange={(next) => onSpeed(Number(next))} className="w-[4.75rem] shrink-0">
          {MOTION_SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </Select>
      </div>

      <div className="m3-dock-time flex min-w-0 items-center gap-2 px-1.5">
        {viewer && ready && on && inFile ? (
          <Progress key={motion} viewer={viewer} paused={paused} />
        ) : (
          <p className="text-xs leading-snug text-muted-foreground">
            {!ready ? '' : inFile ? 'The animation is off.' : 'Preview only, not in the download.'}
          </p>
        )}
      </div>

      <div role="group" aria-label="View" className="m3-dock-tools flex items-center">
        <Tool label="Wireframe" pressed={wireframe} disabled={!ready} onClick={onWireframe}>
          <Grid3x3 className="h-[18px] w-[18px]" aria-hidden="true" />
        </Tool>
        <Tool label={dark ? 'Light backdrop' : 'Dark backdrop'} onClick={onBackdrop}>
          {dark ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
        </Tool>
        <Tool label="Reset view" disabled={!ready} onClick={() => viewer?.reset()}>
          <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" />
        </Tool>
        {document.fullscreenEnabled && (
          <Tool label={full ? 'Leave full screen' : 'Full screen'} onClick={onFull}>
            {full ? <Minimize className="h-[18px] w-[18px]" aria-hidden="true" /> : <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />}
          </Tool>
        )}
      </div>
    </div>
  );
});
