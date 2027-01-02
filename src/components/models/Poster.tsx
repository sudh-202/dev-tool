import { useState } from 'react';
import { Box } from 'lucide-react';
import { posterFile } from '@/lib/models3d';
import { cn } from '@/lib/utils';

/** A model's picture, or a plain box when there is none. Decorative: the name always stands next to it. */
export function Poster({ id, eager, className }: { id: string; eager?: boolean; className?: string }) {
  const [failed, setFailed] = useState('');
  if (failed === id) {
    return (
      <span className={cn('grid aspect-[4/3] place-items-center text-[color:var(--m3-ink)]', className)}>
        <Box className="h-1/4 max-h-10 min-h-5 w-auto" strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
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
      onError={() => setFailed(id)}
      className={cn('aspect-[4/3] h-auto object-contain', className)}
    />
  );
}
