// What a person's own repo or skill looks like, and how approving one works.
// No "@/" imports, so tests/*.test.mjs can load this file directly.
import { linkKey, parseRepo, repoFromLink, safeHttps, withHttps } from './links.ts';

export type SubmissionKind = 'repo' | 'skill';
export type SubmissionStatus = 'private' | 'pending' | 'approved' | 'rejected';

/** A row of user_submissions (neon-user-submissions.sql). */
export interface UserSubmission {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string | null;
  kind: SubmissionKind;
  url: string;
  repo: string | null;
  name: string;
  what: string;
  best_for: string;
  category: string;
  language: string | null;
  tags: string[];
  agents: string[];
  publisher: string;
  install: string | null;
  note: string | null;
  status: SubmissionStatus;
  created_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
}

/** The part a person fills in. */
export type SubmissionInput = Pick<
  UserSubmission,
  'kind' | 'url' | 'repo' | 'name' | 'what' | 'best_for' | 'category' | 'language' | 'tags' | 'agents' | 'publisher' | 'install' | 'note'
>;

export const STATUS_LABEL: Record<SubmissionStatus, string> = {
  private: 'Only you',
  pending: 'Waiting for review',
  approved: 'Published',
  rejected: 'Not accepted',
};

/** Longest text the database takes, per field. */
export const LIMITS = { url: 500, name: 80, what: 400, best_for: 200, category: 40, language: 40, publisher: 80, install: 600, note: 400 } as const;

/** Trims everything, fixes the link and the repo name. Throws a message a person can act on. */
export const cleanInput = (p: SubmissionInput): SubmissionInput => {
  const text = (v: string | null | undefined, max: number) => [...(v ?? '').trim()].slice(0, max).join('').trim();
  const repo = p.kind === 'repo' ? parseRepo(p.repo || p.url) : repoFromLink(p.url);
  if (p.kind === 'repo' && !repo) throw new Error('Enter a repo like owner/name or its GitHub link.');
  const url = p.kind === 'repo' ? `https://github.com/${repo}` : safeHttps(withHttps(p.url));
  if (!url || url.length > LIMITS.url) throw new Error('Enter the full link, starting with https://');
  const agents = ['claude', 'codex', 'gemini'].filter((a) => p.agents.includes(a));
  if (p.kind === 'skill' && !agents.length) throw new Error('Pick at least one agent.');
  const name = text(p.name, LIMITS.name) || (p.kind === 'repo' ? repo!.split('/')[1].slice(0, LIMITS.name) : '');
  if (!name) throw new Error('Give it a name.');
  const tags: string[] = [];
  for (const t of p.tags.map((x) => x.trim().slice(0, 30)).filter(Boolean)) if (tags.length < 12 && !tags.includes(t)) tags.push(t);
  return {
    kind: p.kind,
    url,
    repo,
    name,
    what: text(p.what, LIMITS.what),
    best_for: text(p.best_for, LIMITS.best_for),
    category: text(p.category, LIMITS.category) || (p.kind === 'repo' ? 'other' : 'development'),
    language: text(p.language, LIMITS.language) || null,
    tags,
    agents: p.kind === 'skill' ? agents : [],
    publisher: text(p.publisher, LIMITS.publisher) || repo?.split('/')[0] || new URL(url).hostname.replace(/^www\./, '').slice(0, LIMITS.publisher),
    install: text(p.install, LIMITS.install) || null,
    note: text(p.note, LIMITS.note) || null,
  };
};

export const COMMUNITY_COLLECTION = 'Sent in by users';

/** The public copies. Nothing about the sender goes along, and a user's skill is never "official". */
export const toPickInput = (s: SubmissionInput, collection: string = COMMUNITY_COLLECTION) => ({
  repo: s.repo!,
  name: s.name,
  what: s.what,
  best_for: s.best_for,
  category: s.category,
  collection,
  language: s.language,
  tags: s.tags,
});
export const toSkillInput = (s: SubmissionInput) => ({
  url: s.url,
  name: s.name,
  category: s.category,
  agents: s.agents,
  publisher: s.publisher,
  repo: s.repo,
  install: s.install,
  what: s.what,
  best_for: s.best_for,
  official: false,
});

/** Thrown when the public list already has the item: approving still goes through. */
export class AlreadyPublicError extends Error {
  readonly alreadyPublic = true;
}
const isAlreadyPublic = (e: unknown) => !!(e as { alreadyPublic?: boolean } | null)?.alreadyPublic;

export const samePublicItem = (kind: SubmissionKind, a: { repo?: string | null; url: string }, b: { repo?: string | null; url: string }) =>
  kind === 'repo' ? !!a.repo && a.repo.toLowerCase() === b.repo?.toLowerCase() : linkKey(a.url) === linkKey(b.url);

/**
 * Publish, then mark as approved. The steps can fail one by one: when only the second one fails,
 * running it again finds the item already public and just marks it.
 */
export const approve = async <T extends SubmissionInput>(
  item: T,
  edits: Partial<Pick<SubmissionInput, 'name' | 'what' | 'category' | 'best_for'>>,
  steps: {
    /** False when the sender changed or withdrew it since the list was loaded. */
    unchanged: (item: T) => Promise<boolean>;
    publish: (input: SubmissionInput) => Promise<void>;
    markApproved: (item: T) => Promise<void>;
  }
): Promise<{ alreadyPublic: boolean }> => {
  const input = cleanInput({ ...item, ...edits });
  if (!(await steps.unchanged(item))) throw new Error('The sender changed or took back this item. Look at the new list first.');
  let alreadyPublic = false;
  try {
    await steps.publish(input);
  } catch (e) {
    if (!isAlreadyPublic(e)) throw e;
    alreadyPublic = true;
  }
  try {
    await steps.markApproved(item);
  } catch (e) {
    throw new Error(`It is public now, but could not be marked as approved. Press Approve again. (${(e as Error)?.message || 'no answer from the database'})`);
  }
  return { alreadyPublic };
};
