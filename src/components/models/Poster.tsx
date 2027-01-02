import { useState, type CSSProperties } from 'react';
import { Box } from 'lucide-react';
import { posterFile } from '@/lib/models3d';
import { cn } from '@/lib/utils';

/** The share of the picture's height that is empty below the model, read from a small copy of it. */
const gapBelow = (image: HTMLImageElement): number => {
  const width = 64;
  const height = 48;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return 0;
  try {
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 60) return (height - 1 - y) / height;
  } catch {
    // A picture that cannot be read stays where it is.
  }
  return 0;
};

/** A model's picture, or a plain box when there is none. Decorative: the name always stands next to it. */
export function Poster({ id, eager, grounded, className }: { id: string; eager?: boolean; /** Moves the model down until it stands on the picture's lower edge. */ grounded?: boolean; className?: string }) {
  const [failed, setFailed] = useState('');
  const [gap, setGap] = useState<number | null>(null);
  if (failed === id) {
    return (
      <span className={cn('grid aspect-[4/3] place-items-center text-muted-foreground', className)}>
        <Box className="h-1/4 max-h-10 min-h-5 w-auto" strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
  const style: CSSProperties | undefined = grounded ? { transform: `translateY(${((gap ?? 0) * 100).toFixed(1)}%)`, opacity: gap === null ? 0 : 1 } : undefined;
  return (
    <img
      key={id}
      src={posterFile(id)}
      alt=""
      width={640}
      height={480}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      style={style}
      onLoad={grounded ? (e) => setGap(gapBelow(e.currentTarget)) : undefined}
      onError={() => setFailed(id)}
      className={cn('aspect-[4/3] h-auto object-contain', className)}
    />
  );
}
