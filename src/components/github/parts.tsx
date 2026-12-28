import { useState } from 'react';
import { Star } from 'lucide-react';
import { PICK_CATEGORIES, PICK_ROLES, type GithubRepoPick } from '@/data/githubPicks';
import type { SubmissionStatus } from '@/lib/submissions';
import { cn } from '@/lib/utils';
import { hueOf, pickIcon } from './look';
import { formatStars } from './useLiveStars';

/** A repo on this page. `mine` is set on repos the signed-in person added themselves. */
export type Pick = GithubRepoPick & { added: string; mine?: SubmissionStatus };

export const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The 3D picture of a pick on its soft tint. `size` is the picture's, the square's comes from the class. */
export function PickPicture({ pick, size, lazy, className }: { pick: Pick; size: number; lazy?: boolean; className?: string }) {
  return (
    <span style={hueOf(pick.category)} className={cn('gp-tint grid shrink-0 place-items-center', className)}>
      <img src={pickIcon(pick)} alt="" width={size} height={size} loading={lazy ? 'lazy' : undefined} decoding="async" draggable={false} className="gp-icon" />
    </span>
  );
}

/** What the repo is for, in a word or two: its job, else its category. */
export function RoleChip({ pick }: { pick: Pick }) {
  return (
    <span style={hueOf(pick.category)} className="gp-tint gp-tint-text inline-block rounded-full px-2.5 py-0.5 text-xs font-medium leading-5">
      {pick.role ? PICK_ROLES[pick.role] : PICK_CATEGORIES[pick.category].label}
    </span>
  );
}

export function OwnerAvatar({ owner, lazy }: { owner: string; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid h-4 w-4 shrink-0 place-items-center overflow-hidden rounded bg-muted text-[10px] font-semibold leading-none text-foreground" aria-hidden="true">
      {failed ? (
        owner.charAt(0).toUpperCase()
      ) : (
        <img src={`https://github.com/${owner}.png?size=40`} alt="" width={16} height={16} loading={lazy ? 'lazy' : undefined} decoding="async" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

export const Stars = ({ n }: { n?: number }) =>
  n === undefined ? null : (
    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
      <Star className="h-3.5 w-3.5" aria-hidden="true" />
      {formatStars(n)}
      <span className="sr-only"> stars</span>
    </span>
  );
