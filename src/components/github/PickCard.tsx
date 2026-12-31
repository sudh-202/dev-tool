import type { CSSProperties } from 'react';
import { ArrowUpRight, Star } from 'lucide-react';
import { repoUrl } from '@/data/githubPicks';
import { STATUS_LABEL } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { lookOf, previewOf } from './look';
import { focusRing, jobOf, languageColor, OwnerAvatar, type Pick } from './parts';
import { PickIcon } from './PickIcon';
import { formatStars } from './useLiveStars';

/** Tall editorial showcase card: 16:10 preview/art banner with logo & stars, full readable summary, audience line and clean repo metadata. */
export function PickCard({ pick, stars, index, onOpen }: { pick: Pick; stars?: number; index: number; row?: boolean; onOpen: (card: HTMLElement) => void }) {
  const look = lookOf(pick);
  const preview = previewOf(pick.repo);
  const owner = pick.repo.split('/')[0];

  return (
    <li
      style={{ '--gp-i': index, '--gp-accent': look.color } as CSSProperties}
      className="gp-card group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/25 hover:shadow-xl hover:shadow-black/20"
    >
      {/* 16:10 Visual Showcase Banner */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border/70 bg-muted">
        {preview ? (
          <>
            <img
              src={preview}
              alt={`${pick.name} preview`}
              loading={index > 3 ? 'lazy' : undefined}
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/10" aria-hidden="true" />
          </>
        ) : (
          <div
            className="gp-art relative flex h-full w-full items-center justify-center overflow-hidden"
            style={{
              background: `radial-gradient(circle at 24% 18%, color-mix(in srgb, ${look.color} 32%, transparent), transparent 62%), radial-gradient(circle at 82% 84%, color-mix(in srgb, ${look.color} 18%, transparent), transparent 60%), linear-gradient(155deg, hsl(var(--card)) 0%, hsl(var(--muted)) 100%)`,
            }}
            aria-hidden="true"
          >
            <div className="gp-dot-grid pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative transition-transform duration-300 ease-out group-hover:scale-[1.06]">
              <PickIcon pick={pick} size={64} lazy={index > 5} />
            </div>
          </div>
        )}

        {/* Top-right frosted star badge */}
        {stars !== undefined && (
          <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-md">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
            {formatStars(stars)}
            <span className="sr-only"> stars</span>
          </span>
        )}

        {/* Bottom-left floating repo logo / icon badge on real preview cards */}
        {preview && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2.5">
            {look.logo ? (
              <span className={cn('grid h-11 min-w-11 place-items-center overflow-hidden rounded-xl border border-white/25 bg-white px-2 shadow-lg', look.square && 'w-11 p-0')}>
                <img src={look.logo} alt="" decoding="async" draggable={false} className={cn('h-7 w-auto max-w-[78px] object-contain', look.square && 'h-full w-full object-cover')} />
              </span>
            ) : (
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 bg-black/45 p-1 shadow-lg backdrop-blur-md">
                <OwnerAvatar owner={owner} size={32} lazy={index > 5} />
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Body: generous vertical room, crisp scannable hierarchy */}
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: look.color }} aria-hidden="true" />
              <span className="truncate">{jobOf(pick)}</span>
              {pick.mine && <span className="font-semibold text-foreground">· yours ({STATUS_LABEL[pick.mine]})</span>}
            </p>
            <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-tight text-foreground">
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
          </div>
          <a
            href={repoUrl(pick.repo)}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on GitHub"
            aria-label={`${pick.name} on GitHub (opens in a new tab)`}
            className={cn('relative z-10 -mr-1.5 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', focusRing)}
          >
            <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </a>
        </div>

        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-foreground/85 [overflow-wrap:anywhere]">{pick.what}</p>

        <p className="mt-3 line-clamp-2 text-[13px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
          <span className="font-medium text-foreground/75">Best for:</span> {pick.bestFor}
        </p>

        <div className="mt-auto flex min-w-0 items-center gap-x-2.5 border-t border-border/70 pt-3.5 text-xs text-muted-foreground">
          {pick.language && (
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: languageColor(pick.language) }} aria-hidden="true" />
              <span className="text-foreground/80">{pick.language}</span>
            </span>
          )}
          {pick.license && (
            <span className="shrink-0 rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground/75">
              {pick.license}
            </span>
          )}
          <span className="ml-auto min-w-0 truncate text-right">{pick.repo}</span>
        </div>
      </div>
    </li>
  );
}
