import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { useAuth, useUser } from '@clerk/react';
import { neon } from '@/integrations/neon/client';
import { isMissingTable } from '@/services/communityService';
import { addGithubPick, isPublicRepo } from '@/services/githubPicksService';
import { addCustomSkill, isPublicSkill } from '@/services/aiSkillsService';
import {
  AlreadyPublicError,
  COMMUNITY_COLLECTION,
  approve,
  cleanInput,
  toPickInput,
  toSkillInput,
  type SubmissionInput,
  type SubmissionKind,
  type SubmissionStatus,
  type UserSubmission,
} from '@/lib/submissions';

// user_submissions (neon-user-submissions.sql) is not in the generated types.
const db = neon as unknown as PostgrestClient;
const table = () => db.from('user_submissions');

export const NOT_ON_YET = 'Adding your own repos and skills is not switched on yet.';
const PAGE = { repo: 'GitHub picks', skill: 'the AI skills page' } as const;

/** Turns a database error into one plain sentence. */
const friendly = (error: { code?: string; message?: string }): Error => {
  if (isMissingTable(error)) return new Error(NOT_ON_YET);
  if (error.code === '23505') return new Error('You already added this one. Edit it in your list.');
  if (error.code === '23514') return new Error('Something is too long or the link is not a normal https link.');
  if (error.code === '42501') return new Error('Your account is not allowed to do that.');
  return new Error(error.message || 'The database did not answer. Try again.');
};

/* ------------------------------------------------------------------ the signed-in person's own items */

export type MineState = 'signed-out' | 'loading' | 'ready' | 'missing' | 'error';
interface Mine {
  userId: string | null;
  state: MineState;
  rows: UserSubmission[];
}

// One list for the whole app, kept in memory only: these items are private.
const EMPTY: Mine = { userId: null, state: 'signed-out', rows: [] };
let mine: Mine = EMPTY;
const listeners = new Set<() => void>();
const set = (next: Mine) => {
  mine = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const load = async (userId: string): Promise<void> => {
  // The owner can also read rows other people sent, so ask for this person's rows only.
  const { data, error } = await table().select('*').eq('user_id', userId).order('created_at', { ascending: false });
  if (mine.userId !== userId) return; // someone else signed in meanwhile
  if (error) set({ ...mine, state: isMissingTable(error) ? 'missing' : mine.state === 'ready' ? 'ready' : 'error' });
  else set({ userId, state: 'ready', rows: (data as UserSubmission[]) || [] });
};

export const reloadMine = () => (mine.userId ? load(mine.userId) : Promise.resolve());

/** The signed-in person's own repos and skills, newest first. */
export const useMySubmissions = (kind?: SubmissionKind) => {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const snap = useSyncExternalStore(subscribe, () => mine);

  useEffect(() => {
    if (!isLoaded) return;
    const id = isSignedIn && userId ? userId : null;
    if (id === mine.userId) return;
    set(id ? { userId: id, state: 'loading', rows: [] } : EMPTY);
    if (id) void load(id);
  }, [isLoaded, isSignedIn, userId]);

  // Never show the last person's items while the store catches up with a new sign-in.
  const current = !!userId && snap.userId === userId;
  return useMemo(
    () => ({
      state: current ? snap.state : ((isLoaded && !isSignedIn ? 'signed-out' : 'loading') as MineState),
      rows: current ? snap.rows.filter((r) => !kind || r.kind === kind) : [],
    }),
    [snap, current, kind, isLoaded, isSignedIn]
  );
};

export interface Sender {
  name?: string;
  email?: string;
}
export const useSender = (): Sender => {
  const { user } = useUser();
  return { name: user?.fullName || user?.username || undefined, email: user?.primaryEmailAddress?.emailAddress };
};

const alreadyPublic = (kind: SubmissionKind, input: { repo: string | null; url: string }) =>
  kind === 'repo' ? isPublicRepo(input.repo || '') : isPublicSkill(input.url);

const assertCanSend = async (input: { kind: SubmissionKind; repo: string | null; url: string }) => {
  if (await alreadyPublic(input.kind, input)) throw new Error(`Everyone can already see this one on ${PAGE[input.kind]}.`);
};

const who = (s: Sender) => ({ user_name: s.name?.slice(0, 120) ?? null, user_email: s.email?.slice(0, 254) ?? null });

/** Adds a new item, or saves changes to one. `send` also asks the admin to publish it. */
export const saveSubmission = async (input: SubmissionInput, opts: { id?: string; send: boolean; sender: Sender }): Promise<UserSubmission> => {
  const clean = cleanInput(input);
  if (opts.send) await assertCanSend(clean);
  const row = { ...clean, ...who(opts.sender), status: opts.send ? 'pending' : 'private' };
  const { data, error } = opts.id ? await table().update(row).eq('id', opts.id).select('*') : await table().insert(row).select('*');
  if (error) throw friendly(error);
  const saved = (data as UserSubmission[] | null)?.[0];
  if (!saved) throw new Error('This item is gone. Reload the page.');
  await reloadMine();
  return saved;
};

const setMyStatus = async (id: string, status: 'private' | 'pending', extra: object = {}) => {
  const { data, error } = await table().update({ status, ...extra }).eq('id', id).select('id');
  if (error) throw friendly(error);
  await reloadMine();
  if (!data?.length) throw new Error('This item is gone. Reload the page.');
};

export const sendToAdmin = async (s: UserSubmission, sender: Sender) => {
  await assertCanSend(s);
  await setMyStatus(s.id, 'pending', who(sender));
};
export const withdraw = (s: UserSubmission) => setMyStatus(s.id, 'private');

export const deleteSubmission = async (id: string) => {
  const { error } = await table().delete().eq('id', id);
  if (error) throw friendly(error);
  await reloadMine();
};

/* ------------------------------------------------------------------ admin (the database only lets the owner do this) */

/** Everything people have sent. Private items never come back, not even for the owner. */
export const getSentSubmissions = async (): Promise<UserSubmission[]> => {
  const { data, error } = await table().select('*').neq('status', 'private').order('submitted_at', { ascending: false });
  if (error) throw error;
  return (data as UserSubmission[]) || [];
};

const mark = async (s: UserSubmission, status: Extract<SubmissionStatus, 'approved' | 'rejected'>) => {
  let q = table().update({ status }).eq('id', s.id).eq('status', s.status);
  if (s.submitted_at) q = q.eq('submitted_at', s.submitted_at);
  const { data, error } = await q.select('id');
  if (error) throw friendly(error);
  if (!data?.length) throw new Error('The sender changed or took back this item. Look at the new list first.');
};

const unchanged = async (s: UserSubmission): Promise<boolean> => {
  const { data, error } = await table().select('status,submitted_at').eq('id', s.id);
  if (error) throw friendly(error);
  const now = data?.[0] as Pick<UserSubmission, 'status' | 'submitted_at'> | undefined;
  return !!now && now.status === s.status && now.submitted_at === s.submitted_at;
};

/** Owner only: put an item on the public page straight away. */
export const publishInput = async (input: SubmissionInput, collection = 'More picks'): Promise<void> => {
  const clean = cleanInput(input);
  if (await alreadyPublic(clean.kind, clean)) throw new AlreadyPublicError(`That is already on ${PAGE[clean.kind]}.`);
  try {
    if (clean.kind === 'repo') await addGithubPick(toPickInput(clean, collection));
    else await addCustomSkill(toSkillInput(clean));
  } catch (e) {
    throw e instanceof Error ? e : friendly(e as { code?: string; message?: string });
  }
};

/** Copies the item to the public page and marks it as approved. Safe to run again after a failure. */
export const approveSubmission = async (s: UserSubmission, edits: Partial<Pick<SubmissionInput, 'name' | 'what' | 'category' | 'best_for'>> = {}) => {
  const result = await approve(s, edits, {
    unchanged,
    // A private item can only be the owner's own: that one was not sent in by a user.
    publish: (input) => publishInput(input, s.status === 'private' ? undefined : COMMUNITY_COLLECTION),
    markApproved: (x) => mark(x, 'approved'),
  });
  await reloadMine();
  return result;
};

/** The sender keeps the item for themselves. */
export const rejectSubmission = async (s: UserSubmission) => {
  await mark(s, 'rejected');
  await reloadMine();
};
