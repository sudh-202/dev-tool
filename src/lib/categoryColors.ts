// Every category gets its own colour from the DevTools blue family. Each entry pairs a fill with
// a text colour that stays readable on it, so chips and tiles look right on light or dark pages.
export const CATEGORY_PALETTE = [
  { bg: '#00A8E8', fg: '#0B1424' }, // sky
  { bg: '#0B6FB8', fg: '#FFFFFF' }, // deep blue
  { bg: '#48CAE4', fg: '#0B1424' }, // cyan
  { bg: '#5B7CFA', fg: '#FFFFFF' }, // periwinkle
  { bg: '#7A5CFA', fg: '#FFFFFF' }, // indigo
  { bg: '#14B8A6', fg: '#0B1424' }, // teal
  { bg: '#A9E2FF', fg: '#0B1424' }, // light
  { bg: '#1D4ED8', fg: '#FFFFFF' }, // royal
  { bg: '#6FB1FC', fg: '#0B1424' }, // azure
  { bg: '#3D5A80', fg: '#FFFFFF' }, // slate blue
] as const;

export type CategoryColor = { bg: string; fg: string };

const FIXED: Record<string, number> = {
  frontend: 0, backend: 1, design: 4, devops: 5, productivity: 8, learning: 2, 'ai tools': 3, other: 6,
};

export const categoryColor = (name?: string): CategoryColor => {
  const key = (name || 'other').trim().toLowerCase();
  if (key in FIXED) return CATEGORY_PALETTE[FIXED[key]];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return CATEGORY_PALETTE[hash % CATEGORY_PALETTE.length];
};
