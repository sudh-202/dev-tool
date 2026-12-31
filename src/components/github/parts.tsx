import { useState } from 'react';
import { Star } from 'lucide-react';
import { PICK_CATEGORIES, PICK_ROLES, type GithubRepoPick } from '@/data/githubPicks';
import type { SubmissionStatus } from '@/lib/submissions';
import { formatStars } from './useLiveStars';

/** A repo on this page. `mine` is set on repos the signed-in person added themselves. */
export type Pick = GithubRepoPick & { added: string; mine?: SubmissionStatus };

export const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** What the repo is for, in a word or two: its job, else its category. */
export const jobOf = (pick: Pick) => (pick.role ? PICK_ROLES[pick.role] : PICK_CATEGORIES[pick.category].label);

export function OwnerAvatar({ owner, size = 16, lazy }: { owner: string; size?: number; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-[10px] font-semibold leading-none text-foreground"
      aria-hidden="true"
    >
      {failed ? (
        owner.charAt(0).toUpperCase()
      ) : (
        <img src={`https://github.com/${owner}.png?size=${Math.max(40, size * 2)}`} alt="" width={size} height={size} loading={lazy ? 'lazy' : undefined} decoding="async" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Python: '#3572A5',
  Rust: '#DEA584',
  'C++': '#F34B7D',
  C: '#8892A0',
  'C#': '#178600',
  Go: '#00ADD8',
  GDScript: '#355570',
  GLSL: '#5686A5',
  HTML: '#E34C26',
  CSS: '#663399',
  Shell: '#89E051',
  Jupyter: '#DA5B0B',
};

export const languageColor = (lang: string): string => LANG_COLORS[lang] ?? '#7C8798';

export const Stars = ({ n }: { n?: number }) =>
  n === undefined ? null : (
    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
      <Star className="h-3.5 w-3.5" aria-hidden="true" />
      {formatStars(n)}
      <span className="sr-only"> stars</span>
    </span>
  );
