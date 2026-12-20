import { useEffect, useSyncExternalStore } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { getUserId } from '@/services/authService';
import { getClerk, waitForClerk } from '@/lib/clerkToken';
import { deleteEntries, fetchEntries, isMissingTable, pushEntries } from '@/services/notebookService';
import { NotebookEntry, NotebookKind, normalizeTag } from '@/lib/notebook';

// One shared Notebook store for the whole app (the Notebook page, the sidebar's Quick Notes and
// the "My notes" box on each tool). It always renders from localStorage first and syncs with the
// Neon table in the background; if the table is not there yet everything simply stays local and
// is pushed as soon as the table exists. The UI never waits on the network.

type Local = NotebookEntry & {
  /** Changed on this device and not yet pushed. */
  dirty?: boolean;
  /** The server has (or had) this entry. A synced entry that vanishes remotely was deleted elsewhere. */
  synced?: boolean;
  /** Deleted here, waiting to be deleted on the server too. */
  deleted?: boolean;
  /** Bumped on every local change, so a push never marks newer edits as saved. */
  rev: number;
};

export type NotebookSync = 'local' | 'syncing' | 'synced' | 'error';

interface Snapshot {
  entries: NotebookEntry[];
  sync: NotebookSync;
}

const KEY = (uid: string) => `dt-notebook-v1:${uid}`;
const IMPORTED = (uid: string) => `dt-notebook-imported:${uid}`;
const LEGACY_KEY = 'dev-dashboard-notes';
const PUSH_DELAY = 1200;
const RETRY_MISSING_MS = 5 * 60_000;

let userId = '';
let records: Local[] = [];
let snap: Snapshot = { entries: [], sync: 'local' };
let started = false;
const listeners = new Set<() => void>();

let syncing = false;
let syncAgain = false;
let missingUntil = 0;
let lastSyncAt = 0;
let pushTimer: ReturnType<typeof setTimeout> | undefined;

const nowIso = () => new Date().toISOString();

const emit = (sync?: NotebookSync) => {
  snap = { entries: records.filter((r) => !r.deleted), sync: sync ?? snap.sync };
  listeners.forEach((l) => l());
};

const persist = () => {
  if (!userId) return;
  try {
    localStorage.setItem(KEY(userId), JSON.stringify(records));
  } catch (e) {
    console.warn('Could not save the notebook on this device:', e);
  }
};

/** Old Quick Notes (localStorage `dev-dashboard-notes`) become notebook notes, once per user. The old list is left alone. */
const importLegacy = (uid: string) => {
  if (localStorage.getItem(IMPORTED(uid))) return;
  try {
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) || '[]');
    if (Array.isArray(raw)) {
      for (const n of raw) {
        const body = typeof n?.content === 'string' ? n.content.trim() : '';
        if (!body) continue;
        const t = new Date(n.createdAt).getTime();
        const created = Number.isFinite(t) ? new Date(t).toISOString() : nowIso();
        records.push({
          id: uuidv4(),
          kind: 'note',
          title: '',
          body,
          tags: Array.isArray(n.tags) ? n.tags.map(String).map(normalizeTag).filter(Boolean) : [],
          toolIds: Array.isArray(n.linkedTools) ? n.linkedTools.map(String) : [],
          pinned: false,
          createdAt: created,
          updatedAt: created,
          dirty: true,
          rev: 1,
        });
      }
    }
  } catch {
    /* unreadable old list: nothing to import */
  }
  localStorage.setItem(IMPORTED(uid), '1');
};

const load = (uid: string) => {
  userId = uid;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY(uid)) || '[]');
    records = Array.isArray(parsed) ? parsed : [];
  } catch {
    records = [];
  }
  importLegacy(uid);
  persist();
};

/** Switches to the signed-in user's data when the user changes. Returns true when it did. */
const ensureUser = () => {
  const uid = getUserId();
  if (uid === userId) return false;
  load(uid);
  return true;
};

const ensureStarted = () => {
  if (started) return;
  started = true;
  ensureUser();
  snap = { entries: records.filter((r) => !r.deleted), sync: 'local' };
};

// --- Sync ---------------------------------------------------------------------------------

const mergeRemote = (remote: NotebookEntry[]) => {
  const remoteById = new Map(remote.map((r) => [r.id, r]));

  // The same tool's "My notes" made on two devices: keep one entry, under the server's id.
  for (const r of remote) {
    if (!r.toolNoteFor) continue;
    const dup = records.find((l) => l.toolNoteFor === r.toolNoteFor && l.id !== r.id && !l.synced && !l.deleted);
    if (!dup) continue;
    const localNewer = new Date(dup.updatedAt) > new Date(r.updatedAt);
    records = records.filter((l) => l !== dup);
    records.push(
      localNewer
        ? { ...dup, id: r.id, createdAt: r.createdAt, dirty: true, synced: true, rev: dup.rev + 1 }
        : { ...r, synced: true, rev: 1 }
    );
  }

  const next: Local[] = [];
  const seen = new Set<string>();
  for (const l of records) {
    const r = remoteById.get(l.id);
    if (r) seen.add(l.id);
    if (l.deleted) {
      next.push(l);
    } else if (r) {
      if (l.dirty && new Date(l.updatedAt) >= new Date(r.updatedAt)) next.push({ ...l, synced: true });
      else next.push({ ...r, synced: true, rev: l.rev + 1 });
    } else if (l.synced && !l.dirty) {
      // Deleted on another device.
    } else {
      next.push(l);
    }
  }
  for (const r of remote) if (!seen.has(r.id) && !next.some((l) => l.id === r.id)) next.push({ ...r, synced: true, rev: 1 });
  records = next;
};

const stripFlags = ({ dirty, synced, deleted, rev, ...entry }: Local): NotebookEntry => {
  void dirty; void synced; void deleted; void rev;
  return entry;
};

const sync = async (force = false) => {
  if (syncing) {
    syncAgain = true;
    return;
  }
  if (!force && Date.now() < missingUntil) return;
  syncing = true;
  try {
    const clerk = await waitForClerk();
    if (ensureUser()) emit();
    if (!clerk?.user?.id || clerk.user.id !== userId) {
      emit('local');
      return;
    }
    emit('syncing');
    const remote = await fetchEntries();
    mergeRemote(remote);

    const toPush = records.filter((r) => r.dirty && !r.deleted).map((r) => ({ id: r.id, rev: r.rev, entry: stripFlags(r) }));
    const toDelete = records.filter((r) => r.deleted);
    await pushEntries(toPush.map((p) => p.entry));
    await deleteEntries(toDelete.map((r) => r.id));

    const pushed = new Map(toPush.map((p) => [p.id, p.rev]));
    records = records
      .filter((r) => !(r.deleted && toDelete.some((d) => d.id === r.id)))
      .map((r) => (pushed.get(r.id) === r.rev ? { ...r, dirty: false, synced: true } : r));
    missingUntil = 0;
    lastSyncAt = Date.now();
    persist();
    emit('synced');
  } catch (e) {
    if (isMissingTable(e)) {
      missingUntil = Date.now() + RETRY_MISSING_MS;
      persist();
      emit('local');
    } else {
      console.warn('Notebook sync failed, will retry:', (e as { message?: string })?.message ?? e);
      persist();
      emit('error');
    }
  } finally {
    syncing = false;
    if (syncAgain) {
      syncAgain = false;
      void sync();
    }
  }
};

const schedulePush = () => {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void sync(), PUSH_DELAY);
};

/** Pull and push now (called when a screen using the notebook opens). */
const refresh = (force = false) => {
  ensureStarted();
  if (!force && Date.now() - lastSyncAt < 20_000) return;
  void sync(force);
};

// --- Changes made on this device ----------------------------------------------------------

const commit = () => {
  persist();
  emit();
  schedulePush();
};

export interface NewEntry {
  kind?: NotebookKind;
  title?: string;
  body?: string;
  tags?: string[];
  toolIds?: string[];
  toolNoteFor?: string;
  pinned?: boolean;
}

const add = (input: NewEntry): NotebookEntry => {
  ensureStarted();
  ensureUser();
  const t = nowIso();
  const entry: NotebookEntry = {
    id: uuidv4(),
    kind: input.kind ?? 'note',
    title: (input.title ?? '').trim(),
    body: input.body ?? '',
    tags: input.tags ?? [],
    toolIds: Array.from(new Set([...(input.toolIds ?? []), ...(input.toolNoteFor ? [input.toolNoteFor] : [])])),
    toolNoteFor: input.toolNoteFor,
    pinned: !!input.pinned,
    createdAt: t,
    updatedAt: t,
  };
  records = [{ ...entry, dirty: true, rev: 1 }, ...records];
  commit();
  return entry;
};

/** Edits an entry. `touch: false` (pinning) leaves the "last updated" time alone. */
const update = (id: string, patch: Partial<Omit<NotebookEntry, 'id' | 'createdAt'>>, touch = true) => {
  records = records.map((r) => {
    if (r.id !== id) return r;
    const merged = { ...r, ...patch };
    if (merged.toolNoteFor) merged.toolIds = Array.from(new Set([...merged.toolIds, merged.toolNoteFor]));
    return { ...merged, updatedAt: touch ? nowIso() : r.updatedAt, dirty: true, rev: r.rev + 1 };
  });
  commit();
};

const remove = (id: string) => {
  records = records.flatMap((r): Local[] => {
    if (r.id !== id) return [r];
    // Never reached the server: just forget it. Otherwise remember to delete it there.
    return r.synced ? [{ ...r, deleted: true, dirty: false, rev: r.rev + 1 }] : [];
  });
  commit();
};

/** Puts back an entry deleted a moment ago (undo). */
const restore = (entry: NotebookEntry) => {
  const existing = records.find((r) => r.id === entry.id);
  if (existing) {
    records = records.map((r) => (r.id === entry.id ? { ...r, deleted: false, dirty: true, rev: r.rev + 1 } : r));
  } else {
    records = [{ ...entry, dirty: true, rev: 1 }, ...records];
  }
  commit();
};

/** The one "My notes" entry for a tool (kept for every tool, shared-catalog tools included). */
const toolNote = (toolId: string) => snap.entries.find((e) => e.toolNoteFor === toolId);

const setToolNote = (toolId: string, body: string) => {
  ensureStarted();
  const existing = toolNote(toolId);
  if (!existing) {
    if (body.trim()) add({ kind: 'note', body, toolNoteFor: toolId, toolIds: [toolId] });
    return;
  }
  if (existing.body === body) return;
  if (!body.trim() && !existing.title && existing.tags.length === 0) remove(existing.id);
  else update(existing.id, { body });
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

const getSnapshot = () => {
  ensureStarted();
  return snap;
};

export const notebookActions = { add, update, remove, restore, refresh, toolNote, setToolNote };

/** The shared Notebook store. Renders from the device cache instantly and syncs in the background. */
export function useNotebook() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    refresh();
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // A signed-in user may differ from the one the cache was opened for (first sign-in on a device).
  useEffect(() => {
    void waitForClerk().then(() => {
      if (getClerk()?.user?.id && ensureUser()) emit();
    });
  }, []);

  return { entries: state.entries, sync: state.sync, ...notebookActions };
}
