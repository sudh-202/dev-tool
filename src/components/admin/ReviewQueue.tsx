import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Check, ChevronDown, Github, Inbox, RefreshCw, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CategoryIcon } from '@/components/CategoryIcon';
import { toast } from '@/hooks/use-toast';
import { PICK_CATEGORIES } from '@/data/githubPicks';
import { SKILL_CATEGORIES } from '@/data/aiSkills';
import { safeHttps } from '@/lib/links';
import { LIMITS, type UserSubmission } from '@/lib/submissions';
import { getSuggestions, isMissingTable, reviewSuggestion, type ToolSuggestion } from '@/services/communityService';
import { approveSubmission, getSentSubmissions, rejectSubmission } from '@/services/submissionsService';

type Fields = { name: string; what: string; category: string; best_for: string };

/** One waiting or reviewed thing, whatever it is. */
interface Item extends Fields {
  key: string;
  type: 'tool' | 'repo' | 'skill';
  url: string;
  sender: string;
  email: string | null;
  sentAt: string;
  note: string | null;
  extra: string[];
  status: 'pending' | 'approved' | 'rejected';
  approve: (edits: Fields) => Promise<{ alreadyPublic: boolean }>;
  reject: () => Promise<unknown>;
}

const TYPE = {
  tool: { label: 'Tool', page: 'All Tools' },
  repo: { label: 'GitHub repo', page: 'GitHub picks' },
  skill: { label: 'AI skill', page: 'the AI skills page' },
} as const;

const fromTool = (s: ToolSuggestion): Item => ({
  key: `tool-${s.id}`,
  type: 'tool',
  name: s.title,
  what: s.description || '',
  category: s.category,
  best_for: '',
  url: s.url,
  sender: s.user_name || s.user_email || 'a user',
  email: s.user_name ? s.user_email : null,
  sentAt: s.created_at,
  note: s.note,
  extra: s.tags?.length ? [`Tags: ${s.tags.join(', ')}`] : [],
  status: s.status,
  approve: (e) => reviewSuggestion({ ...s, title: e.name.trim() || s.title, description: e.what.trim() || null, category: e.category.trim() || s.category }, 'approved'),
  reject: () => reviewSuggestion(s, 'rejected'),
});

const fromSubmission = (s: UserSubmission): Item => ({
  key: `${s.kind}-${s.id}`,
  type: s.kind,
  name: s.name,
  what: s.what,
  category: s.category,
  best_for: s.best_for,
  url: s.url,
  sender: s.user_name || s.user_email || 'a user',
  email: s.user_name ? s.user_email : null,
  sentAt: s.submitted_at || s.created_at,
  note: s.note,
  // Everything else that would be published, so nothing goes public unseen.
  extra: [
    s.kind === 'skill' && `Works with: ${s.agents.join(', ')}`,
    s.kind === 'skill' && s.publisher && `Publisher: ${s.publisher}`,
    s.kind === 'skill' && s.install && `Install command: ${s.install}`,
    s.language && s.kind === 'repo' && `Language: ${s.language}`,
    s.tags.length > 0 && s.kind === 'repo' && `Search words: ${s.tags.join(', ')}`,
  ].filter(Boolean) as string[],
  status: s.status as Item['status'],
  approve: (e) => approveSubmission(s, e),
  reject: () => rejectSubmission(s),
});

const message = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string })?.message || 'Try again.');

function Row({ item, busy, onReview }: { item: Item; busy: boolean; onReview: (item: Item, decision: 'approve' | 'reject', edits: Fields) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [edits, setEdits] = useState<Fields>({ name: item.name, what: item.what, category: item.category, best_for: item.best_for });
  const set = (patch: Partial<Fields>) => setEdits((e) => ({ ...e, ...patch }));
  const href = safeHttps(item.url);
  const pending = item.status === 'pending';
  const categories: Record<string, { label: string }> | null = item.type === 'repo' ? PICK_CATEGORIES : item.type === 'skill' ? SKILL_CATEGORIES : null;
  const categoryName = categories?.[item.category]?.label ?? item.category;
  const field = 'text-xs text-muted-foreground';

  return (
    <li className="p-4" data-review={item.key}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        {item.type === 'tool' ? (
          <CategoryIcon name={item.category} size={15} tile />
        ) : (
          <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-muted">
            {item.type === 'repo' ? <Github className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold">{TYPE[item.type].label}</span>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline [overflow-wrap:anywhere]">{item.name}</a>
            ) : (
              <span className="font-semibold [overflow-wrap:anywhere]">{item.name}</span>
            )}
            <span className="text-xs text-muted-foreground">{categoryName}</span>
          </div>
          <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {item.url}
            {!href && <span className="font-semibold text-destructive"> (not a normal https link, so it cannot be opened or published)</span>}
          </div>
          {item.what && <p className="mt-1 text-sm [overflow-wrap:anywhere]">{item.what}</p>}
          {item.best_for && <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">Best for: {item.best_for}</p>}
          {item.extra.map((x) => (
            <p key={x} className="mt-1 whitespace-pre-line text-xs text-muted-foreground [overflow-wrap:anywhere]">{x}</p>
          ))}
          <div className="mt-1 text-xs [overflow-wrap:anywhere]">
            From <span className="font-semibold">{item.sender}</span>
            {item.email && <span className="text-muted-foreground"> ({item.email})</span>}
            <span className="text-muted-foreground"> on {new Date(item.sentAt).toLocaleDateString()}</span>
          </div>
          {item.note && <p className="mt-1.5 rounded-xl bg-muted/60 px-3 py-2 text-sm [overflow-wrap:anywhere]">{item.note}</p>}
        </div>
        {pending ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="ghost" className="h-11 px-3" aria-expanded={open} aria-controls={`${id}-edit`} onClick={() => setOpen(!open)}>
              Edit <ChevronDown className={open ? 'rotate-180' : ''} aria-hidden="true" />
            </Button>
            <Button variant="outline" className="h-11" disabled={busy} aria-label={`Reject ${item.name}`} onClick={() => onReview(item, 'reject', edits)}>
              <X aria-hidden="true" /> Reject
            </Button>
            <Button className="h-11" disabled={busy || !href} aria-label={`Approve ${item.name}`} onClick={() => onReview(item, 'approve', edits)}>
              <Check aria-hidden="true" /> Approve
            </Button>
          </div>
        ) : (
          <span className={`shrink-0 self-start rounded-full px-3 py-1 text-xs font-semibold ${item.status === 'approved' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
            {item.status === 'approved' ? 'Approved' : 'Rejected'}
          </span>
        )}
      </div>
      {pending && open && (
        <div id={`${id}-edit`} className="mt-3 grid gap-3 rounded-2xl bg-muted/40 p-3 sm:grid-cols-2">
          <p className="text-xs text-muted-foreground sm:col-span-2">Changes here go into the public copy only. The sender's own item stays as they wrote it.</p>
          <label className={field}>
            Name
            <Input className="mt-1 h-11 text-foreground" value={edits.name} maxLength={LIMITS.name} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label className={field}>
            Category
            {categories ? (
              <select
                className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={edits.category in categories ? edits.category : item.type === 'repo' ? 'other' : 'development'}
                onChange={(e) => set({ category: e.target.value })}
              >
                {Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            ) : (
              <Input className="mt-1 h-11 text-foreground" value={edits.category} maxLength={LIMITS.category} onChange={(e) => set({ category: e.target.value })} />
            )}
          </label>
          <label className={`${field} sm:col-span-2`}>
            Description
            <Textarea className="mt-1 text-foreground" value={edits.what} maxLength={LIMITS.what} onChange={(e) => set({ what: e.target.value })} />
          </label>
          {item.type !== 'tool' && (
            <label className={`${field} sm:col-span-2`}>
              Best for
              <Input className="mt-1 h-11 text-foreground" value={edits.best_for} maxLength={LIMITS.best_for} onChange={(e) => set({ best_for: e.target.value })} />
            </label>
          )}
        </div>
      )}
    </li>
  );
}

type Source = 'ready' | 'missing' | 'error';

/** Everything people sent in: tools, repos and skills in one list. */
export function ReviewQueue({ onWaiting, onPublished }: { onWaiting: (n: number) => void; onPublished: () => Promise<unknown> }) {
  const [tools, setTools] = useState<ToolSuggestion[]>([]);
  const [sent, setSent] = useState<UserSubmission[]>([]);
  const [state, setState] = useState<{ tools: Source; sent: Source } | null>(null);
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const why = (e: unknown): Source => (isMissingTable(e) ? 'missing' : 'error');
    // One list failing must not hide the other.
    const [t, s] = await Promise.all([
      getSuggestions().then((rows) => { setTools(rows); return 'ready' as Source; }, why),
      getSentSubmissions().then((rows) => { setSent(rows); return 'ready' as Source; }, why),
    ]);
    setState({ tools: t, sent: s });
  }, []);
  useEffect(() => { void load(); }, [load]);

  const { pending, done } = useMemo(() => {
    const all = [...tools.map(fromTool), ...sent.map(fromSubmission)].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
    return { pending: all.filter((x) => x.status === 'pending'), done: all.filter((x) => x.status !== 'pending') };
  }, [tools, sent]);
  useEffect(() => { if (state) onWaiting(pending.length); }, [state, pending.length, onWaiting]);

  const review = async (item: Item, decision: 'approve' | 'reject', edits: Fields) => {
    setBusy(true);
    try {
      if (decision === 'reject') {
        await item.reject();
        toast({ title: `${item.name} was not accepted`, description: 'The sender keeps it for themselves.' });
      } else {
        const { alreadyPublic } = await item.approve(edits);
        toast(
          alreadyPublic
            ? { title: 'Marked as approved', description: `It was already on ${TYPE[item.type].page}, so the public copy was not changed.` }
            : { title: `${edits.name || item.name} is public now`, description: `Everyone can see it on ${TYPE[item.type].page}.` }
        );
        await onPublished();
      }
    } catch (e) {
      toast({ title: 'That did not work', description: message(e), variant: 'destructive' });
    } finally {
      await load();
      setBusy(false);
    }
  };

  const list = tab === 'pending' ? pending : done;
  const setup = [state?.tools === 'missing' && 'neon-community.sql', state?.sent === 'missing' && 'neon-user-submissions.sql'].filter(Boolean) as string[];

  return (
    <section className="space-y-3" aria-labelledby="review-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="review-title" className="flex items-center gap-2 font-display text-2xl">
          <Inbox className="h-5 w-5 text-primary" /> Sent in by people
        </h2>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Refresh the list" onClick={() => void load()}>
            <RefreshCw aria-hidden="true" />
          </Button>
          <div role="group" aria-label="Which items to show" className="inline-flex rounded-full border border-border bg-card p-1 text-sm font-semibold">
            {(['pending', 'done'] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => setTab(k)}
                className={`min-h-9 rounded-full px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tab === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
              >
                {k === 'pending' ? `Waiting (${pending.length})` : `Reviewed (${done.length})`}
              </button>
            ))}
          </div>
        </div>
      </div>
      {setup.length > 0 && (
        <div className="rounded-3xl border border-dashed border-border bg-card p-5 text-sm">
          <p className="font-semibold">{state?.sent === 'missing' ? 'People cannot send repos and skills yet.' : 'People cannot send tools yet.'}</p>
          <p className="mt-1 text-muted-foreground">
            Run {setup.map((f, i) => <span key={f}>{i > 0 && ' and '}<code>{f}</code></span>)} once in the Neon SQL Editor, then reload this page.
          </p>
        </div>
      )}
      {(state?.tools === 'error' || state?.sent === 'error') && (
        <div className="rounded-3xl border border-destructive/40 bg-card p-5 text-sm">
          Could not load everything people sent. <button type="button" className="font-semibold underline" onClick={() => void load()}>Try again</button>
        </div>
      )}
      {!state ? (
        <div className="h-20 animate-pulse rounded-3xl bg-muted/60" />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
          {list.length === 0 && (
            <li className="p-4 text-sm text-muted-foreground">
              {tab === 'pending' ? 'Nothing is waiting. Tools, repos and skills people send show up here.' : 'Nothing reviewed yet.'}
            </li>
          )}
          {/* A changed item gets a fresh row, so old edits are not kept. */}
          {list.map((x) => <Row key={`${x.key}-${x.sentAt}`} item={x} busy={busy} onReview={(i, d, e) => void review(i, d, e)} />)}
        </ul>
      )}
    </section>
  );
}
