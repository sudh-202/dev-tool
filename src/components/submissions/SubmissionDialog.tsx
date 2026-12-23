import { useId, useState } from 'react';
import { Download } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { AGENT_LABEL, AgentMark, type Agent } from '@/components/skills/AgentMarks';
import { PICK_CATEGORIES } from '@/data/githubPicks';
import { SKILL_CATEGORIES } from '@/data/aiSkills';
import { parseRepo, repoFromLink } from '@/lib/links';
import { LIMITS, type SubmissionInput, type SubmissionKind, type UserSubmission } from '@/lib/submissions';
import { lookupRepo } from '@/services/githubPicksService';
import { NOT_ON_YET, approveSubmission, publishInput, saveSubmission, useMySubmissions, useSender } from '@/services/submissionsService';
import { PublishChoice, type Choice } from './PublishChoice';

const AGENTS: Agent[] = ['claude', 'codex', 'gemini'];

const COPY = {
  repo: { noun: 'repo', add: 'Add a repo', page: 'GitHub picks', link: 'GitHub link or owner/name', placeholder: 'https://github.com/owner/repo' },
  skill: { noun: 'skill', add: 'Add a skill', page: 'AI skills', link: 'Skill link', placeholder: 'https://github.com/owner/repo/tree/main/skills/name' },
} as const;

const blank = (kind: SubmissionKind, url: string): SubmissionInput => ({
  kind,
  url,
  repo: null,
  name: '',
  what: '',
  best_for: '',
  category: kind === 'repo' ? 'other' : 'development',
  language: null,
  tags: [],
  agents: kind === 'skill' ? ['claude'] : [],
  publisher: '',
  install: null,
  note: null,
});

interface Props {
  kind: SubmissionKind;
  onClose: () => void;
  /** Change this item instead of adding a new one. */
  editing?: UserSubmission;
  /** Fills the link field, e.g. from a search that found nothing. */
  initialLink?: string;
}

/** Add or change one of your own repos or skills. Mount it to open it. */
export function SubmissionDialog({ kind, onClose, editing, initialLink = '' }: Props) {
  const copy = COPY[kind];
  const id = useId();
  const { isAdmin } = useIsAdmin();
  const sender = useSender();
  const { state } = useMySubmissions(kind);
  const [form, setForm] = useState<SubmissionInput>(() => (editing ? { ...editing } : blank(kind, initialLink)));
  const [choice, setChoice] = useState<Choice>(editing?.status === 'pending' ? 'public' : 'private');
  const [busy, setBusy] = useState<'' | 'fill' | 'save'>('');
  const [error, setError] = useState('');

  const change = (patch: Partial<SubmissionInput>) => setForm((f) => ({ ...f, ...patch }));
  const repo = kind === 'repo' ? parseRepo(form.url) : repoFromLink(form.url);
  // The admin can publish without the table for people's own items; everyone else needs it.
  const off = state === 'missing' && !(isAdmin && choice === 'public' && !editing);

  const fill = async () => {
    if (!repo) return setError(kind === 'repo' ? 'Enter a repo like owner/name or its GitHub link.' : 'This only works for GitHub links.');
    setBusy('fill');
    setError('');
    try {
      const g = await lookupRepo(repo);
      // A link to a folder inside a repo is one skill: use the folder's name.
      const folder = kind === 'skill' ? form.url.match(/\/(?:tree|blob)\/[^/]+\/(?:.*\/)?([^/?#]+?)(?:\.md)?\/?$/)?.[1] : undefined;
      setForm((f) => ({
        ...f,
        url: kind === 'repo' ? `https://github.com/${repo}` : f.url,
        name: f.name || (folder ?? g.name).slice(0, LIMITS.name),
        what: f.what || g.what.slice(0, LIMITS.what),
        language: f.language || g.language,
        tags: f.tags.length ? f.tags : g.tags,
      }));
    } catch (e) {
      setError(e instanceof TypeError ? 'GitHub did not answer. Fill the fields by hand.' : (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save');
    setError('');
    // The repo always follows the link, also when an existing item gets a new one.
    const input: SubmissionInput = { ...form, repo: null, publisher: editing && form.url === editing.url ? form.publisher : '' };
    try {
      const publish = choice === 'public';
      let alreadyPublic = false;
      if (publish && isAdmin && !editing) {
        await publishInput(input);
      } else {
        const saved = await saveSubmission(input, { id: editing?.id, send: publish && !isAdmin, sender });
        if (publish && isAdmin) alreadyPublic = (await approveSubmission(saved)).alreadyPublic;
      }
      toast(
        alreadyPublic
          ? { title: `Already on ${copy.page}`, description: 'The public copy was not changed.' }
          : !publish
          ? { title: 'Saved for you', description: `Only you can see it, in your list on ${copy.page}.` }
          : isAdmin
            ? { title: 'Published for everyone', description: `It is on ${copy.page} now.` }
            : { title: 'Sent to the admin', description: 'Your list shows when it is published. Until then only you and the admin can see it.' }
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
    } finally {
      setBusy('');
    }
  };

  const categories: Record<string, { label: string }> = kind === 'repo' ? PICK_CATEGORIES : SKILL_CATEGORIES;
  const label = 'mb-1.5 block text-sm font-semibold';
  const optional = <span className="font-normal text-muted-foreground">(optional)</span>;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-3xl p-5 sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="font-display text-2xl">{editing ? `Edit ${editing.name}` : copy.add}</DialogTitle>
          <DialogDescription>
            {editing?.status === 'approved'
              ? `This one is published. The public copy stays as it is: your changes are only for you.`
              : `Keep it for yourself, or offer it to everyone on ${copy.page}.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={save} className="min-w-0 space-y-4">
          <div>
            <label htmlFor={`${id}-url`} className={label}>{copy.link}</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id={`${id}-url`}
                className="h-11"
                value={form.url}
                onChange={(e) => change({ url: e.target.value })}
                placeholder={copy.placeholder}
                inputMode="url"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                maxLength={LIMITS.url}
                required
              />
              {(kind === 'repo' || repo) && (
                <Button type="button" variant="outline" className="h-11 shrink-0" disabled={!!busy} onClick={() => void fill()}>
                  <Download aria-hidden="true" /> {busy === 'fill' ? 'Asking GitHub…' : 'Fill from GitHub'}
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-name`} className={label}>Name</label>
              <Input id={`${id}-name`} className="h-11" value={form.name} onChange={(e) => change({ name: e.target.value })} maxLength={LIMITS.name} required />
            </div>
            <div>
              <label htmlFor={`${id}-category`} className={label}>Category</label>
              <select
                id={`${id}-category`}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={form.category in categories ? form.category : kind === 'repo' ? 'other' : 'development'}
                onChange={(e) => change({ category: e.target.value })}
              >
                {Object.entries(categories).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={`${id}-what`} className={label}>What it does</label>
            <Textarea id={`${id}-what`} rows={2} value={form.what} onChange={(e) => change({ what: e.target.value })} maxLength={LIMITS.what} placeholder="One plain line" required />
          </div>
          <div>
            <label htmlFor={`${id}-best`} className={label}>Best for {optional}</label>
            <Input id={`${id}-best`} className="h-11" value={form.best_for} onChange={(e) => change({ best_for: e.target.value })} maxLength={LIMITS.best_for} placeholder="Who it suits" />
          </div>

          {kind === 'skill' && (
            <>
              <fieldset>
                <legend className={label}>Works with</legend>
                <div className="flex flex-wrap gap-2">
                  {AGENTS.map((a) => (
                    <label
                      key={a}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold has-[:checked]:border-[#00A8E8] has-[:checked]:bg-[#00A8E8]/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#00A8E8]"
                        checked={form.agents.includes(a)}
                        onChange={() => change({ agents: form.agents.includes(a) ? form.agents.filter((x) => x !== a) : [...form.agents, a] })}
                      />
                      <AgentMark agent={a} size={16} /> {AGENT_LABEL[a]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor={`${id}-install`} className={label}>Install command {optional}</label>
                <Textarea
                  id={`${id}-install`}
                  rows={2}
                  className="font-mono text-xs"
                  value={form.install ?? ''}
                  onChange={(e) => change({ install: e.target.value })}
                  maxLength={LIMITS.install}
                  placeholder="npx skills add owner/repo --skill name"
                />
              </div>
            </>
          )}

          {editing?.status !== 'approved' && <PublishChoice value={choice} onChange={setChoice} isAdmin={isAdmin} name={`${id}-choice`} />}

          {choice === 'public' && !isAdmin && (
            <div>
              <label htmlFor={`${id}-note`} className={label}>Note for the admin {optional}</label>
              <Input id={`${id}-note`} className="h-11" value={form.note ?? ''} onChange={(e) => change({ note: e.target.value })} maxLength={LIMITS.note} placeholder="Why is it useful?" />
            </div>
          )}

          <p role="alert" className="text-sm font-medium text-destructive empty:hidden">{off ? NOT_ON_YET : error}</p>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" className="h-11" onClick={onClose} disabled={!!busy}>Cancel</Button>
            <Button type="submit" className="h-11 px-6" disabled={!!busy || off}>
              {busy === 'save' ? 'Saving…' : choice === 'private' ? 'Save for me' : isAdmin ? 'Publish for everyone' : 'Send to the admin'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
