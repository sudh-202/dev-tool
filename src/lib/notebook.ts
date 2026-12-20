// Shared types and small helpers for the Notebook (notes, prompts and ideas).

export type NotebookKind = 'note' | 'prompt' | 'idea';

export interface NotebookEntry {
  id: string;
  kind: NotebookKind;
  title: string;
  body: string;
  tags: string[];
  /** Ids of the tools this entry is about (from the user's visible tools, shared catalog included). */
  toolIds: string[];
  /** Set on the single "My notes" entry that belongs to one tool (the tool's id). */
  toolNoteFor?: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export const KINDS: { value: NotebookKind; label: string; plural: string; hint: string; placeholder: string }[] = [
  { value: 'note', label: 'Note', plural: 'Notes', hint: 'Something you learned or want to remember.', placeholder: 'Write a note…' },
  { value: 'prompt', label: 'Prompt', plural: 'Prompts', hint: 'Text you paste into an AI tool again and again.', placeholder: 'Paste or write a prompt…' },
  { value: 'idea', label: 'Idea', plural: 'Ideas', hint: 'A thing you might build or try later.', placeholder: 'Jot down an idea…' },
];

export const kindMeta = (kind: NotebookKind) => KINDS.find((k) => k.value === kind) ?? KINDS[0];

/** Entries not touched for this many days get a "Review" chip. */
export const STALE_DAYS = 30;
const DAY = 86_400_000;

export const isStale = (e: Pick<NotebookEntry, 'updatedAt'>, now = Date.now()) => {
  const t = new Date(e.updatedAt).getTime();
  return Number.isFinite(t) && now - t > STALE_DAYS * DAY;
};

export const normalizeTag = (raw: string) => raw.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-').slice(0, 32);

export const parseTags = (raw: string): string[] =>
  Array.from(new Set(raw.split(/[,\n]/).map(normalizeTag).filter(Boolean)));

export const timeAgo = (iso: string, now = Date.now()) => {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const mins = Math.floor((now - t) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? 'yesterday' : `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? '1 month ago' : `${months} months ago`;
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
