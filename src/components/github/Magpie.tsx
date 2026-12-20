import { cn } from '@/lib/utils';

/**
 * Pica, the GitHub picks magpie: magpies collect shiny things, this page collects good repos.
 * An 11-frame animated WebP cut from one 12-pose Gemini sprite sheet (so every frame matches);
 * people who prefer reduced motion get the still frame.
 */
export function Magpie({ className, still = false }: { className?: string; still?: boolean }) {
  return (
    <picture className="contents">
      {!still && <source srcSet="/github/magpie-still.webp" media="(prefers-reduced-motion: reduce)" />}
      <img
        src={still ? '/github/magpie-still.webp' : '/github/magpie.webp'}
        alt=""
        width={320}
        height={320}
        decoding="async"
        className={cn('select-none', className)}
        draggable={false}
      />
    </picture>
  );
}
