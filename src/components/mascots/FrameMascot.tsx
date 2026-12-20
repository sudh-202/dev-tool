import { cn } from '@/lib/utils';
import { FRAME_RATIO } from './frames';

// Each mascot is one strip of 6 frames in public/mascots/<slug>.webp (big) and <slug>-s.webp (small):
// 0 idle, 1 blink, 2 lean, 3 prop up, 4 sparkle, 5 wink. The order below is one idle loop.
const FRAMES = 6;
const ORDER = [0, 0, 0, 1, 0, 0, 2, 2, 2, 0, 3, 4, 4, 3, 5, 5, 0, 0];
const TICK = 0.26;

/** CSS keyframes shared by every strip: each step shows one frame. */
const KEYFRAMES = `@keyframes fm-loop{${ORDER.map(
  (f, i) => `${((i / ORDER.length) * 100).toFixed(2)}%{background-position:${(f / (FRAMES - 1)) * 100}% 0}`,
).join('')}100%{background-position:0 0}}`;

export const hasFrameMascot = (slug: string) => slug in FRAME_RATIO;

interface FrameMascotProps {
  slug: string;
  /** The square box the mascot fits inside, in px. */
  size?: number;
  play?: 'always' | 'hover' | 'never';
  /** Show the head and shoulders only (for very small icons). */
  crop?: boolean;
  /** Seed for a per-mascot delay so a page of mascots doesn't move in step. */
  seed?: number;
  className?: string;
  title?: string;
}

export function FrameMascot({ slug, size = 64, play = 'hover', crop = false, seed = 0, className, title }: FrameMascotProps) {
  const ratio = FRAME_RATIO[slug] ?? 1;
  // Fit one frame inside the square box; when cropping, zoom in and keep the top.
  const zoom = crop ? 1.55 : 1;
  const h = (ratio > 1 ? size / ratio : size) * zoom;
  const w = h * ratio;
  const small = h <= 80;
  const loop = ORDER.length * TICK;

  return (
    <span
      className={cn('fm-box relative inline-block shrink-0 overflow-hidden', className)}
      style={{ width: size, height: size }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <style>{KEYFRAMES}</style>
      <span
        className="fm absolute left-1/2"
        data-play={play}
        style={{
          width: w,
          height: h,
          top: crop ? 0 : size - h,
          marginLeft: -w / 2,
          backgroundImage: `url(/mascots/${slug}${small ? '-s' : ''}.webp)`,
          backgroundSize: `${FRAMES * 100}% 100%`,
          backgroundRepeat: 'no-repeat',
          animation: `fm-loop ${loop.toFixed(2)}s steps(1, end) infinite`,
          animationDelay: `-${((seed % 97) / 97) * loop}s`,
        }}
      />
    </span>
  );
}
