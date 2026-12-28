import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { repoUrl } from '@/data/githubPicks';
import { STATUS_LABEL } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { focusRing, OwnerAvatar, PickPicture, RoleChip, Stars, type Pick } from './parts';

/** One repo. A click anywhere on the card opens its details; the arrow goes straight to GitHub. */
export function PickCard({ pick, stars, index, onOpen }: { pick: Pick; stars?: number; index: number; onOpen: (card: HTMLElement) => void }) {
  const lazy = index > 3;
  return (
    <li
      style={{ '--gp-i': index } as CSSProperties}
      className="gp-card relative grid h-full grid-cols-[56px_minmax(0,1fr)_44px] grid-rows-[auto_1fr_auto] gap-x-3.5 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/25"
    >
      <PickPicture pick={pick} size={44} lazy={lazy} className="col-start-1 row-start-1 h-14 w-14 self-start rounded-xl sm:row-span-3 sm:row-start-1" />
      <div className="col-start-2 row-start-1 min-w-0">
        <h3 className="text-base font-semibold leading-snug text-foreground">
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
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <RoleChip pick={pick} />
          {pick.mine && <span className="text-xs font-medium text-foreground">Yours ({STATUS_LABEL[pick.mine]})</span>}
        </div>
      </div>
      <a
        href={repoUrl(pick.repo)}
        target="_blank"
        rel="noopener noreferrer"
        title="Open on GitHub"
        aria-label={`${pick.name} on GitHub (opens in a new tab)`}
        className={cn('relative z-10 col-start-3 row-start-1 -mt-2 ml-2 grid h-11 w-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', focusRing)}
      >
        <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
      </a>
      <p className="col-span-3 row-start-2 mt-3 line-clamp-2 self-start text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere] sm:col-span-2 sm:col-start-2 sm:mt-2">{pick.what}</p>
      <div className="col-span-3 row-start-3 mt-3 flex min-w-0 items-center gap-x-3 text-[13px] text-muted-foreground sm:col-span-2 sm:col-start-2">
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <OwnerAvatar owner={pick.repo.split('/')[0]} lazy={lazy} />
          <span className="truncate">{pick.repo}</span>
        </span>
        {pick.language && <span className="shrink-0">{pick.language}</span>}
        <Stars n={stars} />
      </div>
    </li>
  );
}
