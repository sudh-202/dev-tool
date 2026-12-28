import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { repoUrl } from '@/data/githubPicks';
import { STATUS_LABEL } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { focusRing, jobOf, Stars, type Pick } from './parts';
import { PickIcon } from './PickIcon';

/** One repo. A click anywhere on the card opens its details; the arrow goes straight to GitHub. `row` puts the icon beside the text. */
export function PickCard({ pick, stars, index, row, onOpen }: { pick: Pick; stars?: number; index: number; row: boolean; onOpen: (card: HTMLElement) => void }) {
  return (
    <li
      style={{ '--gp-i': index } as CSSProperties}
      className={cn('gp-card relative flex h-full rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/30', row ? 'gap-x-5' : 'flex-col min-[640px]:p-[18px]')}
    >
      <PickIcon pick={pick} size={row ? 48 : 56} lazy={index > 5} />
      <div className={cn('flex min-w-0 flex-1 flex-col', !row && 'mt-[18px]')}>
        <h3 className={cn('text-base font-semibold leading-snug text-foreground', row && 'pr-9')}>
          {/* The button covers the whole card; the GitHub link lies above it. */}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(e) => onOpen(e.currentTarget)}
            className="block w-full text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            <span className="line-clamp-2">{pick.name}</span>
          </button>
        </h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {jobOf(pick)}
          {pick.mine && <span className="font-medium text-foreground">, yours ({STATUS_LABEL[pick.mine]})</span>}
        </p>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground/80 [overflow-wrap:anywhere]">{pick.what}</p>
        <div className="mt-auto flex min-w-0 items-center gap-x-3 pt-3.5 text-[13px] text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">{pick.repo}</span>
          <Stars n={stars} />
        </div>
      </div>
      <a
        href={repoUrl(pick.repo)}
        target="_blank"
        rel="noopener noreferrer"
        title="Open on GitHub"
        aria-label={`${pick.name} on GitHub (opens in a new tab)`}
        className={cn('absolute right-1.5 top-1.5 z-10 grid h-11 w-11 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', focusRing)}
      >
        <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
      </a>
    </li>
  );
}
