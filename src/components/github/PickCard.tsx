import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, Check, Copy, Star, Terminal } from 'lucide-react';
import { repoUrl } from '@/data/githubPicks';
import { STATUS_LABEL } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { backdropOf, lookOf } from './look';
import { focusRing, jobOf, languageColor, OwnerAvatar, type Pick } from './parts';
import { PickIcon } from './PickIcon';
import { formatStars } from './useLiveStars';

function QuickCopy({ text, label, icon: Icon }: { text: string; label: string; icon: typeof Copy }) {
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
        'relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground',
        copied && 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400',
        focusRing
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

/** Interactive editorial showcase card: real/3D backdrop image with logo, bigger bold title, key capability pointers, highlighted Best For callout, and quick copy/open actions. */
export function PickCard({ pick, stars, index, onOpen }: { pick: Pick; stars?: number; index: number; row?: boolean; onOpen: (card: HTMLElement) => void }) {
  const look = lookOf(pick);
  const backdrop = backdropOf(pick);
  const owner = pick.repo.split('/')[0];
  const url = repoUrl(pick.repo);
  const pointers = pick.useCases?.slice(0, 3) ?? [];

  return (
    <li
      style={{ '--gp-i': index, '--gp-accent': look.color } as CSSProperties}
      className="gp-card gp-card-interactive group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-black/30"
    >
      {/* 16:10 Visual Backdrop (bespoke repo image or category 3D render — never blank) */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border/70 bg-muted">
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
              ? 'bg-gradient-to-t from-black/75 via-black/15 to-black/15'
              : 'bg-gradient-to-t from-black/70 via-black/25 to-black/20'
          )}
          aria-hidden="true"
        />

        {/* Top-left role eyebrow pill */}
        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: look.color }} aria-hidden="true" />
          <span className="max-w-[9.5rem] truncate">{jobOf(pick)}</span>
        </span>

        {/* Top-right frosted star badge */}
        {stars !== undefined && (
          <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-xs font-semibold tabular-nums text-white backdrop-blur-md">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
            {formatStars(stars)}
            <span className="sr-only"> stars</span>
          </span>
        )}

        {/* Repo logo: bottom-left badge on bespoke previews, crisp centered emblem on category backdrops */}
        {backdrop.specific ? (
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2">
            {look.logo ? (
              <span className={cn('grid h-11 min-w-11 place-items-center overflow-hidden rounded-xl border border-white/30 bg-white px-2 shadow-lg', look.square && 'w-11 p-0')}>
                <img src={look.logo} alt="" decoding="async" draggable={false} className={cn('h-7 w-auto max-w-[80px] object-contain', look.square && 'h-full w-full object-cover')} />
              </span>
            ) : (
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/25 bg-black/55 p-1 shadow-lg backdrop-blur-md">
                <OwnerAvatar owner={owner} size={32} lazy={index > 5} />
              </span>
            )}
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-[1.08]" aria-hidden="true">
            <PickIcon pick={pick} size={62} lazy={index > 5} />
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-[20px] font-bold leading-tight tracking-tight text-foreground">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={(e) => onOpen(e.currentTarget)}
                className="block w-full text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                <span className="line-clamp-2">{pick.name}</span>
              </button>
            </h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {pick.repo}
              {pick.mine && <span className="font-semibold text-foreground"> · yours ({STATUS_LABEL[pick.mine]})</span>}
            </p>
          </div>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on GitHub"
            aria-label={`${pick.name} on GitHub (opens in a new tab)`}
            className={cn('relative z-10 -mr-1.5 -mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', focusRing)}
          >
            <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </a>
        </div>

        {/* Highlighted description */}
        <p className="mt-2.5 line-clamp-3 text-[14px] leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">{pick.what}</p>

        {/* Main capability pointers */}
        {pointers.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Key features">
            {pointers.map((point) => (
              <li
                key={point}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border/80 bg-muted/60 px-2 py-0.5 text-[11.5px] font-medium text-foreground/85"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: look.color }} aria-hidden="true" />
                <span className="truncate">{point}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Highlighted, precise Best For callout */}
        <div
          className="mt-3.5 flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[12px] leading-snug"
          style={{
            borderColor: `color-mix(in srgb, ${look.color} 38%, transparent)`,
            backgroundColor: `color-mix(in srgb, ${look.color} 11%, transparent)`,
          }}
        >
          <span
            className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
            style={{ backgroundColor: look.color }}
          >
            Best for
          </span>
          <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{pick.bestFor}</span>
        </div>

        {/* Interactive Footer: language, license & quick copy actions */}
        <div className="mt-auto flex min-w-0 items-center gap-x-2 border-t border-border/70 pt-3 mt-4 text-xs text-muted-foreground">
          {pick.language && (
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: languageColor(pick.language) }} aria-hidden="true" />
              <span className="font-medium text-foreground/85">{pick.language}</span>
            </span>
          )}
          {pick.license && (
            <span className="shrink-0 rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground/75">
              {pick.license}
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-0.5">
            {pick.install && <QuickCopy text={pick.install} label={`Copy install for ${pick.name}`} icon={Terminal} />}
            <QuickCopy text={url} label={`Copy GitHub link for ${pick.name}`} icon={Copy} />
          </div>
        </div>
      </div>
    </li>
  );
}
