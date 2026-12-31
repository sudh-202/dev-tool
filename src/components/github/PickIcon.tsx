import type { CSSProperties } from 'react';
import type { PickCategory } from '@/data/githubPicks';
import { cn } from '@/lib/utils';
import { GLYPHS, type Glyph } from './glyphs';
import { lookOf } from './look';
import type { Pick } from './parts';

const Symbol = ({ glyph, color, className }: { glyph: Glyph; color: string; className?: string }) => (
  <span className={cn('gp-symbol', className)} style={{ backgroundColor: color }}>
    {/* Fixed drawings from glyphs.ts, never text from a repo. */}
    <svg viewBox="0 0 256 256" dangerouslySetInnerHTML={{ __html: GLYPHS[glyph] }} />
  </span>
);

const Logo = ({ src, square, lazy, className }: { src: string; square: boolean; lazy?: boolean; className?: string }) => (
  <span className={cn('gp-logo', square && 'gp-logo-square', className)}>
    <img src={src} alt="" loading={lazy ? 'lazy' : undefined} decoding="async" draggable={false} />
  </span>
);

/** The project's logo with a small symbol for its job, or the other way round. `size` is in pixels. */
export function PickIcon({ pick, size, lazy }: { pick: Pick; size: number; lazy?: boolean }) {
  const { glyph, color, logo, square, symbolFirst, badge } = lookOf(pick);
  return (
    <span className="gp-mark" style={{ '--gp-size': `${size}px` } as CSSProperties} aria-hidden="true">
      {symbolFirst || !logo ? <Symbol glyph={glyph} color={color} className="gp-main" /> : <Logo src={logo} square={square} lazy={lazy} className="gp-main" />}
      {badge && logo && (symbolFirst ? <Logo src={logo} square={square} lazy={lazy} className="gp-badge" /> : <Symbol glyph={glyph} color={color} className="gp-badge" />)}
    </span>
  );
}

export function CategoryIcon({ id }: { id: PickCategory }) {
  return (
    <span className="gp-mark gp-mark-small" aria-hidden="true">
      <span className="gp-logo gp-logo-square gp-main">
        <img src={`/github/categories/${id}.webp`} alt="" decoding="async" draggable={false} />
      </span>
    </span>
  );
}
