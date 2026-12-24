import { useEffect, useState } from 'react';
import { Play, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useLocalStorage } from '@/hooks/useLocalStorage';

export const TOUR_SRC = '/devtools-tour.mp4';

/** The 45-second DevTools tour in a dialog. The video only loads once it is opened. */
export function TourDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[94vw] max-w-5xl overflow-hidden rounded-2xl border-0 bg-black p-0 sm:rounded-3xl [&>button]:z-10 [&>button]:rounded-full [&>button]:bg-black/60 [&>button]:p-2 [&>button]:text-white [&>button]:opacity-100 [&>button]:hover:bg-black/80">
        <DialogTitle className="sr-only">DevTools in 45 seconds</DialogTitle>
        <DialogDescription className="sr-only">
          A narrated tour of DevTools: the tool catalog, categories, search, tool details and most visited.
        </DialogDescription>
        <video
          src={TOUR_SRC}
          className="aspect-video w-full bg-black"
          controls
          autoPlay
          playsInline
          preload="auto"
        />
      </DialogContent>
    </Dialog>
  );
}

/** Pill button for the page header; `iconOnly` gives a round play button for tight spaces. */
export function TourButton({ onClick, className = '', iconOnly = false }: { onClick: () => void; className?: string; iconOnly?: boolean }) {
  if (iconOnly) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={onClick}
        aria-label="Watch the 45-second tour"
        className={`h-9 w-9 rounded-full border-2 p-0 ${className}`}
      >
        <Play className="h-3.5 w-3.5 fill-current" />
      </Button>
    );
  }
  return (
    <Button variant="outline" size="sm" onClick={onClick} className={className}>
      <Play className="mr-1 h-3.5 w-3.5 fill-current" />
      Watch tour
    </Button>
  );
}

/**
 * One-time card for first-time visitors. Appears a moment after the dashboard
 * loads, never autoplays, and stays gone once it has been dismissed or used.
 */
export function TourNudge({ ready, onWatch }: { ready: boolean; onWatch: () => void }) {
  const [seen, setSeen] = useLocalStorage<boolean>('tour-seen', false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!ready || seen) return;
    const id = window.setTimeout(() => setShow(true), 2500);
    return () => window.clearTimeout(id);
  }, [ready, seen]);

  if (!show || seen) return null;

  const dismiss = () => setSeen(true);

  return (
    <div
      role="region"
      aria-label="Product tour"
      className="fixed inset-x-4 bottom-24 z-40 md:bottom-6 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-80 animate-in fade-in slide-in-from-bottom-4 duration-500"
    >
      <div className="relative rounded-2xl border border-border bg-card p-4 shadow-xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss tour suggestion"
          className="absolute right-2.5 top-2.5 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="pr-6 font-semibold leading-snug">New here? See how DevTools works</p>
        <p className="mt-1 text-sm text-muted-foreground">A 45-second tour: the tool catalog, search, and tool details.</p>
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            onClick={() => {
              dismiss();
              onWatch();
            }}
          >
            <Play className="mr-1 h-3.5 w-3.5 fill-current" />
            Watch tour
          </Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}
