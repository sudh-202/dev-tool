export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A filter / kind chip: 44px tall on phones, selected one is sky blue. */
export const chip = (active: boolean) =>
  [
    'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors sm:min-h-9 sm:px-3.5',
    focusRing,
    active
      ? 'border-[#00A8E8] bg-[#00A8E8] text-[#0B1424]'
      : 'border-border bg-card text-foreground hover:bg-muted',
  ].join(' ');
