import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Star, Terminal } from 'lucide-react';
import { PICK_CATEGORIES, repoUrl, type GithubRepoPick } from '@/data/githubPicks';
import { STATUS_LABEL, type SubmissionStatus } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { formatStars } from './useLiveStars';

/** A repo on this page. `mine` is set on repos the signed-in person added themselves. */
export type Pick = GithubRepoPick & { added: string; mine?: SubmissionStatus };

const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const action = cn('inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted', ring);

function OwnerAvatar({ owner }: { owner: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center self-start overflow-hidden rounded-lg bg-muted text-sm font-semibold text-foreground lg:self-center" aria-hidden="true">
      {failed ? (
        owner.charAt(0).toUpperCase()
      ) : (
        <img src={`https://github.com/${owner}.png?size=72`} alt="" width={36} height={36} loading="lazy" decoding="async" onError={() => setFailed(true)} />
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
    <button type="button" onClick={copy} title={text} className={action}>
      {state === 'Copied' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}

const Stars = ({ n, className }: { n?: number; className?: string }) => (
  <span className={cn('items-center gap-1 text-[13px] tabular-nums text-muted-foreground', className)}>
    {n !== undefined && (
      <>
        <Star className="h-3.5 w-3.5" aria-hidden="true" />
        {formatStars(n)}
        <span className="sr-only"> stars</span>
      </>
    )}
  </span>
);

/** One line per repo. A click anywhere on it opens the details underneath. */
export function PickRow({ pick, stars, open, onToggle }: { pick: Pick; stars?: number; open: boolean; onToggle: () => void }) {
  const detailsId = useId();
  const url = repoUrl(pick.repo);
  // `true`: the wide row already shows this one.
  const facts: [string, string | null | undefined, true?][] = [
    ['Good for', pick.bestFor],
    ['Use it to', pick.useCases?.join(', ')],
    ['Repo', pick.repo, true],
    ['Language', pick.language, true],
    ['Licence', pick.license || 'Not stated'],
    ['Category', PICK_CATEGORIES[pick.category].label],
  ];
  return (
    <li className="border-b border-border">
      <div
        className={cn(
          'relative grid grid-cols-[36px_minmax(0,1fr)_44px] items-center gap-x-3 py-3 transition-colors sm:px-2 lg:grid-cols-[36px_minmax(0,13rem)_minmax(0,1fr)_5.5rem_3.75rem_44px] lg:gap-x-4',
          open ? 'bg-muted/70' : 'hover:bg-muted/70'
        )}
      >
        <OwnerAvatar owner={pick.repo.split('/')[0]} />
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h3 className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-foreground">
              {/* The button covers the whole row; the GitHub link lies above it. */}
              <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? detailsId : undefined}
                onClick={onToggle}
                className="block w-full truncate text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
              >
                {pick.name}
              </button>
            </h3>
            <Stars n={stars} className="flex shrink-0 lg:hidden" />
          </div>
          <p className={cn('hidden text-[13px] text-muted-foreground lg:block', open ? '[overflow-wrap:anywhere]' : 'truncate')}>{pick.repo}</p>
          {pick.mine && <p className="text-[13px] font-medium text-foreground">Yours ({STATUS_LABEL[pick.mine]})</p>}
          <p className={cn('text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere] lg:hidden', !open && 'line-clamp-2')}>{pick.what}</p>
        </div>
        <p className={cn('hidden text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]', open ? 'lg:block' : 'lg:line-clamp-2')}>{pick.what}</p>
        <span className="hidden truncate text-[13px] text-muted-foreground lg:block">{pick.language}</span>
        <Stars n={stars} className="hidden lg:flex" />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title="Open on GitHub"
          aria-label={`${pick.name} on GitHub (opens in a new tab)`}
          className={cn('relative z-10 grid h-11 w-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground', ring)}
        >
          <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
        </a>
      </div>

      {open && (
        <div id={detailsId} className="gp-open bg-muted/70">
          <div className="min-h-0 overflow-hidden">
            <div className="space-y-4 px-1 pb-5 pt-1 [overflow-wrap:anywhere] sm:px-2 lg:pl-[60px]">
              <dl className="grid max-w-[68ch] grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                {facts.map(
                  ([name, value, inRow]) =>
                    value && (
                      <div key={name} className={cn('contents', inRow && 'lg:hidden')}>
                        <dt className="text-muted-foreground">{name}</dt>
                        <dd className="text-foreground">{value}</dd>
                      </div>
                    )
                )}
              </dl>
              {/* p-0.5 leaves room for the focus rings inside the clipped box. */}
              <div className="-ml-0.5 flex flex-wrap gap-2 p-0.5">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg bg-foreground px-3.5 text-sm font-medium text-background transition-opacity hover:opacity-90', ring)}
                >
                  Open on GitHub
                </a>
                <CopyButton label="Copy link" text={url} icon={Copy} />
                {pick.install && <CopyButton label="Copy install" text={pick.install} icon={Terminal} />}
              </div>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}
