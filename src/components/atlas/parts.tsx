import { useState } from 'react';
import { Bookmark, Check, ChevronsLeftRight, Copy } from 'lucide-react';
import { pic } from '@/data/skillAtlas';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cn } from '@/lib/utils';

/** Two pictures of one scene with a line to drag between them. Arrow keys work too. */
export function Compare({ before, after, labels, className }: { before: string; after: string; labels: [string, string]; className?: string }) {
  const [at, setAt] = useState(50);
  return (
    <div className={cn('relative aspect-video overflow-hidden rounded-2xl bg-muted', className)}>
      <img src={pic(after)} alt={labels[1]} className="absolute inset-0 h-full w-full object-cover" />
      <img src={pic(before)} alt={labels[0]} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white" style={{ left: `${at}%` }}>
        <span className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-black shadow-lg">
          <ChevronsLeftRight className="h-4 w-4" />
        </span>
      </div>
      {labels.map((label, i) => (
        <span key={label} className={cn('pointer-events-none absolute bottom-2 rounded-md bg-black/70 px-2 py-1 text-xs font-medium text-white', i ? 'right-2' : 'left-2')}>
          {label}
        </span>
      ))}
      <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={`Compare: ${labels[0]} and ${labels[1]}`} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
    </div>
  );
}

export function CopyButton({ text, label = 'Copy prompt' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
      className="inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-primary hover:underline"
    >
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {done ? 'Copied' : label}
    </button>
  );
}

/** Saved entries stay in this browser; no sign-in. */
export function useSaved() {
  const [saved, setSaved] = useLocalStorage<string[]>('atlas-saved', []);
  return { saved, toggle: (id: string) => setSaved(saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]) };
}

export function SaveButton({ on, name, onClick, className }: { on: boolean; name: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={`${on ? 'Remove from saved' : 'Save'}: ${name}`} className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground', className)}>
      <Bookmark className={cn('h-4 w-4', on && 'fill-current text-primary')} />
    </button>
  );
}
