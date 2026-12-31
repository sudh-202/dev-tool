import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, Check, Copy, Star, Terminal } from 'lucide-react';
import { repoUrl } from '@/data/githubPicks';
import { STATUS_LABEL } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { backdropOf, lookOf } from './look';
import { focusRing, jobOf, languageColor, OwnerAvatar, type Pick } from './parts';
import { PickIcon } from './PickIcon';
import { formatStars } from './useLiveStars';

/** Enforce compact max-2-word tags on cards so pills stay crisp and never bloat the row. */
const shortTag = (raw: string): string => {
  const words = raw.trim().replace(/[,/&]+/g, ' ').split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join(' ');
};

function DarkActionButton({ text, label, icon: Icon }: { text: string; label: string; icon: typeof Copy }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 1600);
      },
      () => {}
    );
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? 'Copied!' : label}
      aria-label={copied ? `${label} copied` : label}
      className={cn(
        'relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/15 bg-black/60 text-white/85 backdrop-blur-md transition-colors hover:border-white/35 hover:bg-black/80 hover:text-white',
        copied && 'border-emerald-400/60 bg-emerald-500/30 text-emerald-200',
        focusRing
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

/** Compact, single-screen interactive card: 2:1 dark preview with floating logo, stars & quick buttons; bigger title + lang/license top row; 2-line description; max-2-word tags left + Best For right. */
export function PickCard({ pick, stars, index, onOpen }: { pick: Pick; stars?: number; index: number; row?: boolean; onOpen: (card: HTMLElement) => void }) {
  const look = lookOf(pick);
  const backdrop = backdropOf(pick);
  const owner = pick.repo.split('/')[0];
  const url = repoUrl(pick.repo);
  const tags = (pick.useCases?.length ? pick.useCases : pick.tags).map(shortTag).filter(Boolean).slice(0, 2);

  return (
    <li
      style={{ '--gp-i': index, '--gp-accent': look.color } as CSSProperties}
      className="gp-card gp-card-interactive group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-black/30"
    >
      {/* 2:1 Dark Visual Backdrop — all interactive buttons live inside the dark image scrim to save vertical space */}
      <div className="relative aspect-[2/1] w-full overflow-hidden border-b border-border/70 bg-muted">
        <img
          src={backdrop.src}
          alt={backdrop.specific ? `${pick.name} preview` : ''}
          loading={index > 3 ? 'lazy' : undefined}
          decoding="async"
          draggable={false}
          className={cn(
            'h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]',
            !backdrop.specific && 'brightness-90 saturate-110'
          )}
        />
        <div
          className={cn(
            'pointer-events-none absolute inset-0',
            backdrop.specific
              ? 'bg-gradient-to-t from-black/80 via-black/15 to-black/20'
              : 'bg-gradient-to-t from-black/75 via-black/25 to-black/25'
          )}
          aria-hidden="true"
        />

        {/* Top-left role eyebrow pill */}
        <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: look.color }} aria-hidden="true" />
          <span className="max-w-[8.5rem] truncate">{jobOf(pick)}</span>
        </span>

        {/* Top-right frosted star badge */}
        {stars !== undefined && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-white backdrop-blur-md">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
            {formatStars(stars)}
            <span className="sr-only"> stars</span>
          </span>
        )}

        {/* Bottom-left floating repo logo (or centered emblem on category backdrop) */}
        {backdrop.specific ? (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center">
            {look.logo ? (
              <span className={cn('grid h-9 min-w-9 place-items-center overflow-hidden rounded-lg border border-white/30 bg-white px-1.5 shadow-lg', look.square && 'w-9 p-0')}>
                <img src={look.logo} alt="" decoding="async" draggable={false} className={cn('h-5 w-auto max-w-[68px] object-contain', look.square && 'h-full w-full object-cover')} />
              </span>
            ) : (
              <span className="grid h-9 w-9 place-items-center rounded-lg border border-white/25 bg-black/60 p-1 shadow-lg backdrop-blur-md">
                <OwnerAvatar owner={owner} size={26} lazy={index > 5} />
              </span>
            )}
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-[1.08]" aria-hidden="true">
            <PickIcon pick={pick} size={52} lazy={index > 5} />
          </div>
        )}

        {/* Bottom-right dark action bar: copy install, copy link & open GitHub */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1">
          {pick.install && <DarkActionButton text={pick.install} label={`Copy install for ${pick.name}`} icon={Terminal} />}
          <DarkActionButton text={url} label={`Copy GitHub link for ${pick.name}`} icon={Copy} />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on GitHub"
            aria-label={`${pick.name} on GitHub (opens in a new tab)`}
            className={cn(
              'relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/15 bg-black/60 text-white/90 backdrop-blur-md transition-colors hover:border-white/35 hover:bg-black/80 hover:text-white',
              focusRing
            )}
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Compact Card Body: Title + Lang/License -> 2-line description -> Tags LEFT / Best For RIGHT */}
      <div className="flex min-w-0 flex-1 flex-col px-4 pb-3.5 pt-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 flex-1 text-[21px] font-bold leading-tight tracking-tight text-foreground">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={(e) => onOpen(e.currentTarget)}
              className="block w-full text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              <span className="line-clamp-2">{pick.name}</span>
            </button>
          </h3>
          <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5 text-[11px] leading-none">
            {pick.language && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-muted/70 px-1.5 py-1 font-medium text-foreground/90">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: languageColor(pick.language) }} aria-hidden="true" />
                <span>{pick.language}</span>
              </span>
            )}
            {pick.mine && <span className="font-semibold text-foreground">{STATUS_LABEL[pick.mine]}</span>}
          </div>
        </div>

        {/* Strict 2-line description */}
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-foreground/85 [overflow-wrap:anywhere]">{pick.what}</p>

        {/* Bottom split row: concise max-2-word tags LEFT, highlighted Best For RIGHT */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-3">
          {tags.length > 0 && (
            <ul className="flex min-w-0 flex-wrap items-center gap-1" aria-label="Highlights">
              {tags.map((tag) => (
                <li
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[10.5px] font-medium text-foreground/85"
                >
                  <span className="h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: look.color }} aria-hidden="true" />
                  <span className="whitespace-nowrap">{tag}</span>
                </li>
              ))}
            </ul>
          )}
          <span
            className="ml-auto inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] leading-tight"
            style={{
              borderColor: `color-mix(in srgb, ${look.color} 42%, transparent)`,
              backgroundColor: `color-mix(in srgb, ${look.color} 13%, transparent)`,
            }}
            title={`Best for: ${pick.bestFor}`}
          >
            <span className="shrink-0 text-[9px] font-extrabold uppercase tracking-wider text-white px-1 py-px rounded-sm" style={{ backgroundColor: look.color }}>
              Best
            </span>
            <span className="truncate font-semibold text-foreground">{pick.bestFor}</span>
          </span>
        </div>
      </div>
    </li>
  );
}
