import type { CSSProperties } from 'react';
import type { GithubRepoPick, PickCategory } from '../../data/githubPicks';

/** One hue per category, used only as a soft tint (see .gp-tint in index.css). */
export const CATEGORY_HUE: Record<PickCategory, number> = {
  games: 24,
  vfx: 350,
  sound: 200,
  vision: 265,
  agents: 215,
  training: 38,
  simulation: 175,
  control: 190,
  hardware: 145,
  learning: 48,
  design: 330,
  cad: 160,
  other: 220,
};

/** Sets the hue the .gp-tint classes read. */
export const hueOf = (category: PickCategory) => ({ '--gp-hue': CATEGORY_HUE[category] }) as CSSProperties;

export const categoryIcon = (category: PickCategory) => `/github/icons/cat-${category}.webp`;

/** The picture of the repo's job when it has one, else of its category. */
export const pickIcon = (pick: Pick<GithubRepoPick, 'role' | 'category'>) => (pick.role ? `/github/icons/role-${pick.role}.webp` : categoryIcon(pick.category));
