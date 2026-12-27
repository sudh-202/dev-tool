import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Scale, Star, Terminal } from 'lucide-react';
import { PICK_CATEGORIES, repoUrl, type GithubRepoPick } from '@/data/githubPicks';
import { STATUS_LABEL, type SubmissionStatus } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { useReveal } from './motion';
import { formatStars } from './useLiveStars';

/** A repo on this page. `mine` is set on repos the signed-in person added themselves. */
export type Pick = GithubRepoPick & { added: string; mine?: SubmissionStatus };

const LANGUAGE_DOTS: Record<string, string> = {
  Python: '#3572A5',
  TypeScript: '#3178C6',
  JavaScript: '#D4B830',
  'C++': '#F34B7D',
  C: '#777777',
  Rust: '#C9713F',
  Go: '#00ADD8',
  Swift: '#F05138',
  Java: '#B07219',
  HTML: '#E34C26',
  CSS: '#663399',
};

export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function OwnerAvatar({ owner }: { owner: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-sm font-bold text-foreground" aria-hidden="true">
      {failed ? (
        owner.charAt(0).toUpperCase()
      ) : (
        <img src={`https://github.com/${owner}.png?size=80`} alt="" width={40} height={40} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

function CopyButton({ label, text, icon: Icon }: { label: string; text: string; icon: typeof Copy }) {
  const [state, setState] = useState<'' | 'Copied' | 'Could not copy'>('');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = () => {
    const done = (s: 'Copied' | 'Could not copy') => {
      setState(s);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState(''), 1800);
    };
    if (!navigator.clipboard) return done('Could not copy');
    navigator.clipboard.writeText(text).then(
      () => done('Copied'),
      () => done('Could not copy')
    );
  };
  return (
    // Above the card's own link, which covers the whole card.
    <button
      type="button"
      onClick={copy}
      title={text}
      className={cn('relative z-10 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3 text-[13px] font-semibold text-foreground hover:bg-muted', focusRing)}
    >
      {state === 'Copied' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}

export function PickCard({ pick, stars }: { pick: Pick; stars?: number }) {
  const reveal = useReveal<HTMLLIElement>();
  const owner = pick.repo.split('/')[0];
  return (
    <li ref={reveal} className="flex min-w-0">
      <article className="gp-card gp-tilt group relative flex w-full min-w-0 flex-col rounded-3xl border border-border bg-card p-4 [overflow-wrap:anywhere] focus-within:border-[#00A8E8] hover:border-[#00A8E8] sm:p-5">
        <div className="flex items-start gap-3">
          <OwnerAvatar owner={owner} />
          <div className="min-w-0 flex-1">
            <h3 className="text-[17px] font-semibold leading-snug text-foreground">
              <a
                href={repoUrl(pick.repo)}
                target="_blank"
                rel="noopener noreferrer"
                className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#00A8E8]"
              >
                {pick.name}
                <span className="sr-only"> on GitHub (opens in a new tab)</span>
              </a>
            </h3>
            <p className="text-[13px] text-muted-foreground">{pick.repo}</p>
          </div>
          <img
            src={`/github/cat-${pick.category}.webp`}
            alt=""
            title={PICK_CATEGORIES[pick.category].label}
            width={40}
            height={40}
            loading="lazy"
            decoding="async"
            className="h-10 w-10 shrink-0 transition-transform duration-300 group-hover:scale-125 motion-reduce:transform-none"
          />
        </div>

        <p className="mt-3 text-[15px] leading-relaxed text-foreground">{pick.what}</p>
        {pick.bestFor && (
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">For</span> {pick.bestFor}
          </p>
        )}

        <div className="mt-auto pt-3">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {pick.language && (
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: LANGUAGE_DOTS[pick.language] ?? '#00A8E8' }} />
                <span className="sr-only">Language: </span>
                {pick.language}
              </li>
            )}
            {stars !== undefined && (
              <li className="flex items-center gap-1 font-semibold tabular-nums text-foreground">
                <Star className="h-3.5 w-3.5 fill-[#FFD166] text-[#E0A800]" aria-hidden="true" />
                {formatStars(stars)}
                <span className="sr-only"> stars</span>
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">Licence: </span>
              {pick.license || 'Licence not stated'}
            </li>
            {pick.mine && (
              <li className="rounded-full bg-[#F5B83D] px-2.5 py-0.5 text-xs font-semibold text-[#0B1424]">Yours · {STATUS_LABEL[pick.mine]}</li>
            )}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <CopyButton label="Copy link" text={repoUrl(pick.repo)} icon={Copy} />
            {pick.install && <CopyButton label="Copy install" text={pick.install} icon={Terminal} />}
            <span aria-hidden="true" className="ml-auto inline-flex items-center gap-1 text-[13px] font-semibold text-foreground">
              GitHub
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </article>
    </li>
  );
}
