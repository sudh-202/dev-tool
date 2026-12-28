import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowUpRight, Check, Copy, Terminal } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { PICK_CATEGORIES, repoUrl } from '@/data/githubPicks';
import { STATUS_LABEL } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { focusRing, OwnerAvatar, PickPicture, RoleChip, type Pick } from './parts';
import { formatStars } from './useLiveStars';

const action = cn('inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted', focusRing);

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

/** Everything about one repo: from the right on a wide screen, from the bottom on a phone. */
export function PickDetails({ pick, stars, open, phone, onClose, returnTo }: { pick: Pick; stars?: number; open: boolean; phone: boolean; onClose: () => void; returnTo: RefObject<HTMLElement> }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const url = repoUrl(pick.repo);
  const facts: [string, string | null | undefined][] = [
    ['Good for', pick.bestFor],
    ['Use it to', pick.useCases?.join(', ')],
    ['Language', pick.language],
    ['Licence', pick.license || 'Not stated'],
    ['Stars', stars === undefined ? null : formatStars(stars)],
    ['Category', PICK_CATEGORIES[pick.category].label],
  ];
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={phone ? 'bottom' : 'right'}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          titleRef.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnTo.current?.focus({ preventScroll: true });
        }}
        className={cn(
          // The panel is drawn outside the page, so it takes the page's colours itself. The last rules size its close button.
          'gp-page flex flex-col gap-0 overflow-hidden bg-card p-0 text-foreground data-[state=closed]:duration-200 data-[state=open]:duration-300 motion-reduce:!animate-none motion-reduce:!transition-none [&>button]:right-2 [&>button]:top-2 [&>button]:grid [&>button]:h-11 [&>button]:w-11 [&>button]:place-items-center [&>button]:rounded-xl [&>button]:bg-card [&>button]:opacity-100',
          phone ? 'max-h-[85dvh] rounded-t-2xl' : 'w-[440px] max-w-full sm:max-w-[440px]'
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-5 [overflow-wrap:anywhere] sm:px-6 sm:pt-6">
          <PickPicture pick={pick} size={96} className="h-32 w-32 rounded-2xl" />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <RoleChip pick={pick} />
            {pick.mine && <span className="text-xs font-medium">Yours ({STATUS_LABEL[pick.mine]})</span>}
          </div>
          <SheetTitle ref={titleRef} tabIndex={-1} className="mt-2.5 text-[1.375rem] leading-tight tracking-tight focus:outline-none">
            {pick.name}
          </SheetTitle>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <OwnerAvatar owner={pick.repo.split('/')[0]} />
            <span className="min-w-0">{pick.repo}</span>
          </p>
          <SheetDescription className="mt-4 text-[15px] leading-relaxed text-foreground">{pick.what}</SheetDescription>
          <dl className="mt-5 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 border-t border-border pt-5 text-sm">
            {facts.map(
              ([name, value]) =>
                value && (
                  <div key={name} className="contents">
                    <dt className="text-muted-foreground">{name}</dt>
                    <dd className="text-foreground">{value}</dd>
                  </div>
                )
            )}
          </dl>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-border px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-foreground px-3.5 text-sm font-medium text-background transition-opacity hover:opacity-90', focusRing)}
          >
            Open on GitHub <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <CopyButton label="Copy link" text={url} icon={Copy} />
          {pick.install && <CopyButton label="Copy install" text={pick.install} icon={Terminal} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
