import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon } from '@/integrations/neon/client';
import { isMissingTable } from '@/services/communityService';
import type { NotebookEntry, NotebookKind } from '@/lib/notebook';

// notebook_entries (neon-notebook.sql) is not in the generated types.
const db = neon as unknown as PostgrestClient;

interface NotebookRow {
  id: string;
  kind: string;
  title: string | null;
  body: string | null;
  tags: string[] | null;
  tool_ids: string[] | null;
  tool_note_for: string | null;
  pinned: boolean | null;
  created_at: string;
  updated_at: string;
}

export { isMissingTable };

const fromRow = (r: NotebookRow): NotebookEntry => ({
  id: r.id,
  kind: (['note', 'prompt', 'idea'].includes(r.kind) ? r.kind : 'note') as NotebookKind,
  title: r.title ?? '',
  body: r.body ?? '',
  tags: r.tags ?? [],
  toolIds: r.tool_ids ?? [],
  toolNoteFor: r.tool_note_for ?? undefined,
  pinned: !!r.pinned,
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

const toRow = (e: NotebookEntry) => ({
  id: e.id,
  kind: e.kind,
  title: e.title,
  body: e.body,
  tags: e.tags,
  tool_ids: e.toolIds,
  tool_note_for: e.toolNoteFor ?? null,
  pinned: e.pinned,
  created_at: e.createdAt,
  updated_at: e.updatedAt,
});

/** All of the signed-in user's entries. Throws on any error (check `isMissingTable`). */
export const fetchEntries = async (): Promise<NotebookEntry[]> => {
  const { data, error } = await db.from('notebook_entries').select('*').order('updated_at', { ascending: false });
  if (error) throw error;
  return ((data as NotebookRow[]) || []).map(fromRow);
};

/** Insert or update entries by id. The database fills in the owner. */
export const pushEntries = async (entries: NotebookEntry[]) => {
  if (!entries.length) return;
  const { error } = await db.from('notebook_entries').upsert(entries.map(toRow), { onConflict: 'id' });
  if (error) throw error;
};

export const deleteEntries = async (ids: string[]) => {
  if (!ids.length) return;
  const { error } = await db.from('notebook_entries').delete().in('id', ids);
  if (error) throw error;
};
