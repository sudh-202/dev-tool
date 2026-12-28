import type { CSSProperties } from 'react';
import type { GithubRepoPick, PickCategory } from '../../data/githubPicks';

/** One hue per category, used only as a soft tint (see .gp-tint in index.css). */
export const CATEGORY_HUE: Record<PickCategory, number> = {
  games: 20,
  vfx: 345,
  sound: 208,
  vision: 265,
  agents: 232,
  training: 40,
  simulation: 165,
  control: 188,
  hardware: 95,
  learning: 60,
  design: 315,
  cad: 130,
  other: 290,
};

/** Sets the hue the .gp-tint classes read. */
export const hueOf = (category: PickCategory) => ({ '--gp-hue': CATEGORY_HUE[category] }) as CSSProperties;

export const categoryIcon = (category: PickCategory) => `/github/icons/cat-${category}.webp`;

/** The picture of the repo's job when it has one, else of its category. */
export const pickIcon = (pick: Pick<GithubRepoPick, 'role' | 'category'>) => (pick.role ? `/github/icons/role-${pick.role}.webp` : categoryIcon(pick.category));
