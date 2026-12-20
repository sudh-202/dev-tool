import { LoadingAnimation } from '@/components/ui/LoadingAnimation';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BarChart3, Check, Github, Globe, Inbox, Pencil, Plus, RefreshCw, Table2, Trash2, Users, X } from 'lucide-react';
import { AppUser, ToolSuggestion, getAppUsers, getSuggestions, isMissingTable, reviewSuggestion } from '@/services/communityService';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Button } from '@/components/ui/button';
import { PageHero } from '@/components/PageHero';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { AppLayout, useAppData } from '@/components/AppLayout';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { deleteSharedTool, publishTool, saveSharedTool } from '@/services/publicToolsService';
import { AdminStats, UsageRow, getAdminStats, isMissingFunction } from '@/services/usageService';
import { GithubPickRow, addGithubPick, deleteGithubPick, fetchGithubPicks, lookupRepo, parseRepo } from '@/services/githubPicksService';
import { PICK_CATEGORIES, type PickCategory } from '@/data/githubPicks';
import { AiSkillsAdmin } from '@/components/admin/AiSkillsAdmin';
import { BulkAddTools } from '@/components/admin/BulkAddTools';

const EMPTY = { id: '', title: '', url: '', category: '', tags: '', description: '' };
const PAGE = 10;

/* ------------------------------------------------------------------ usage */

function Bars({ title, rows, empty }: { title: string; rows: { name: string; value: number; sub?: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="rounded-3xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {rows.map((r, i) => (
            <li key={r.name} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  <span className="mr-1.5 tabular-nums text-muted-foreground">{i + 1}.</span>
                  {r.name}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {r.value.toLocaleString()}
                  {r.sub && <span className="ml-1 text-xs">{r.sub}</span>}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted">
                <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(r.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function UsagePanel() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');

  const load = async (force = false) => {
    try {
      setStats(await getAdminStats(force));
      setState('ready');
    } catch (err) {
      setState(isMissingFunction(err) ? 'missing' : 'error');
    }
  };
  useEffect(() => { void load(); }, []);

  if (state === 'loading') return <div className="h-28 animate-pulse rounded-3xl bg-muted/60" />;
  if (state === 'missing') {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card p-5 text-sm">
        <p className="font-semibold">Usage stats are not switched on yet.</p>
        <p className="mt-1 text-muted-foreground">Run <code>neon-admin-extras.sql</code> once in the Neon SQL Editor, then reload.</p>
      </div>
    );
  }
  if (state === 'error' || !stats) {
    return (
      <div className="rounded-3xl border border-destructive/40 bg-card p-5 text-sm">
        Could not load usage stats. <button type="button" className="font-semibold underline" onClick={() => void load(true)}>Try again</button>
      </div>
    );
  }

  const week = (r: UsageRow) => ({ name: r.name, value: r.hits7 ?? 0, sub: `/ ${r.hits30 ?? 0} in 30 days` });
  const tiles = [
    { label: 'People signed up', value: stats.users },
    { label: 'Active this week', value: stats.active7 },
    { label: 'New this week', value: stats.new7 },
    { label: 'Suggestions waiting', value: stats.pending },
  ];

  return (
    <section className="space-y-3" aria-labelledby="usage-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="usage-title" className="flex items-center gap-2 font-display text-2xl">
          <BarChart3 className="h-5 w-5 text-primary" /> Usage
        </h2>
        <Button variant="ghost" size="sm" onClick={() => void load(true)}>
          <RefreshCw className="mr-1 h-4 w-4" /> Refresh
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-3xl border border-border bg-card p-4">
            <div className="font-display text-3xl tabular-nums">{t.value.toLocaleString()}</div>
            <div className="mt-1 text-xs text-muted-foreground">{t.label}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Bars title="Hot categories this week" rows={stats.categories.map(week)} empty="No category visits counted yet." />
        <Bars title="Most opened tools this week" rows={stats.tools.map(week)} empty="No tool opens counted yet." />
        <Bars
          title="What people save, by category"
          rows={stats.saved.map((r) => ({ name: r.name, value: r.tools, sub: `by ${r.people} ${r.people === 1 ? 'person' : 'people'}` }))}
          empty="Nobody has saved their own tools yet."
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Visits are counted in each browser and sent in small batches, so numbers can lag by about 10 minutes.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ GitHub picks */

const EMPTY_PICK = { repo: '', name: '', what: '', bestFor: '', category: 'other' as PickCategory, collection: 'More picks', language: '', tags: '' };

function GithubPicksAdmin() {
  const [rows, setRows] = useState<GithubPickRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [form, setForm] = useState(EMPTY_PICK);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setRows(await fetchGithubPicks(true));
      setState('ready');
    } catch (err) {
      setState(isMissingTable(err) ? 'missing' : 'ready');
    }
  };
  useEffect(() => { void load(); }, []);

  const fail = (err: unknown) =>
    toast({ title: 'Could not save', description: err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err), variant: 'destructive' });

  const fill = async () => {
    const repo = parseRepo(form.repo);
    if (!repo) return toast({ title: 'Enter a repo like owner/name or its GitHub link', variant: 'destructive' });
    setBusy(true);
    try {
      const g = await lookupRepo(repo);
      setForm((f) => ({
        ...f,
        repo,
        name: f.name || g.name,
        what: f.what || g.what,
        language: f.language || g.language || '',
        tags: f.tags || g.tags.join(', '),
      }));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const repo = parseRepo(form.repo);
    if (!repo) return toast({ title: 'Enter a repo like owner/name or its GitHub link', variant: 'destructive' });
    setBusy(true);
    try {
      await addGithubPick({
        repo,
        name: form.name.trim() || repo.split('/')[1],
        what: form.what.trim(),
        best_for: form.bestFor.trim(),
        category: form.category,
        collection: form.collection.trim() || 'More picks',
        language: form.language.trim() || null,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      setForm({ ...EMPTY_PICK, collection: form.collection, category: form.category });
      await load();
      toast({ title: `${repo} added to GitHub picks` });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const collections = [...new Set(['More picks', ...rows.map((r) => r.collection)])];

  return (
    <section className="space-y-3" aria-labelledby="picks-title">
      <h2 id="picks-title" className="flex items-center gap-2 font-display text-2xl">
        <Github className="h-5 w-5 text-primary" /> GitHub picks <span className="text-muted-foreground">({rows.length} added)</span>
      </h2>
      {state === 'missing' ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-5 text-sm">
          <p className="font-semibold">Adding repos is not switched on yet.</p>
          <p className="mt-1 text-muted-foreground">Run <code>neon-admin-extras.sql</code> once in the Neon SQL Editor, then reload.</p>
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="grid gap-3 rounded-3xl border border-border bg-card p-5 sm:grid-cols-2">
            <div className="flex gap-2 sm:col-span-2">
              <Input className="h-11" placeholder="owner/repo or https://github.com/owner/repo" value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} required />
              <Button type="button" variant="outline" className="h-11 shrink-0" disabled={busy} onClick={() => void fill()}>
                Fill from GitHub
              </Button>
            </div>
            <Input className="h-11" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input className="h-11" placeholder="Best for (who it suits)" value={form.bestFor} onChange={(e) => setForm({ ...form, bestFor: e.target.value })} />
            <Textarea className="sm:col-span-2" placeholder="What it does, in one plain line" value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} />
            <label className="text-xs text-muted-foreground">
              Group
              <select
                className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as PickCategory })}
              >
                {(Object.keys(PICK_CATEGORIES) as PickCategory[]).map((k) => (
                  <option key={k} value={k}>{PICK_CATEGORIES[k].label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-muted-foreground">
              Collection (repos with the same name are shown together)
              <Input className="mt-1 h-11" list="pick-collections" value={form.collection} onChange={(e) => setForm({ ...form, collection: e.target.value })} />
              <datalist id="pick-collections">
                {collections.map((c) => <option key={c} value={c} />)}
              </datalist>
            </label>
            <Input className="h-11" placeholder="Language (optional)" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} />
            <Input className="h-11" placeholder="Search words, comma separated" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy} className="h-11 px-6">
                <Plus className="mr-1 h-4 w-4" /> Add to GitHub picks
              </Button>
            </div>
          </form>
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {rows.length === 0 && (
              <li className="p-4 text-sm text-muted-foreground">No repos added yet. The 14 built-in robotics picks are part of the app and always show.</li>
            )}
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 p-3">
                <Github className="h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <a href={`https://github.com/${r.repo}`} target="_blank" rel="noreferrer" className="block truncate text-sm font-semibold hover:underline">{r.name}</a>
                  <div className="truncate text-xs text-muted-foreground">{r.repo} · {r.collection}</div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove ${r.repo}`}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await deleteGithubPick(r.id);
                      await load();
                      toast({ title: `${r.repo} removed` });
                    } catch (err) {
                      fail(err);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}


function AdminPanel() {
  const { isLoaded, isAdmin, userId } = useIsAdmin();
  const { tools, refreshTools } = useAppData();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [shown, setShown] = useState(PAGE);

  const shared = useMemo(
    () => tools.filter((t) => t.isShared && `${t.name} ${t.category} ${t.url}`.toLowerCase().includes(filter.toLowerCase())),
    [tools, filter]
  );
  const sharedCategories = useMemo(
    () => [...new Set(tools.filter((t) => t.isShared).map((t) => t.category).filter(Boolean))].sort(),
    [tools]
  );
  const unpublished = useMemo(() => tools.filter((t) => !t.isShared && !t.isPublished && t.url), [tools]);
  const [people, setPeople] = useState<AppUser[]>([]);
  const [suggestions, setSuggestions] = useState<ToolSuggestion[]>([]);
  const [communityState, setCommunityState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [tab, setTab] = useState<'pending' | 'done'>('pending');

  const loadCommunity = async () => {
    try {
      const [u, s] = await Promise.all([getAppUsers(), getSuggestions()]);
      setPeople(u);
      setSuggestions(s);
      setCommunityState('ready');
    } catch (err) {
      setCommunityState(isMissingTable(err) ? 'missing' : 'error');
    }
  };
  useEffect(() => { if (isAdmin) void loadCommunity(); }, [isAdmin]);

  const pending = suggestions.filter((x) => x.status === 'pending');
  const reviewed = suggestions.filter((x) => x.status !== 'pending');

  if (!isLoaded) return <LoadingAnimation label="Opening the admin panel" />;
  if (!isAdmin) return <Navigate to="/" replace />;

  const run = async (fn: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await fn();
      await refreshTools();
      toast({ title: done });
    } catch (err) {
      toast({ title: 'Could not save', description: err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : String(err), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.url.trim()) return;
    void run(async () => {
      await saveSharedTool({
        id: form.id || undefined,
        title: form.title,
        url: form.url,
        category: form.category,
        description: form.description,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      setForm(EMPTY);
    }, form.id ? 'Shared tool updated' : 'Shared tool added for everyone');
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-6">
      <PageHero
        title="Admin"
        accent="panel"
        back="/"
        subtitle="Tools you add here are shown to every visitor, signed in or not. Tools other people add stay in their own inventory."
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="dt-chip">{shared.length} shared</span>
          <span className="dt-chip">{people.length} people</span>
          {pending.length > 0 && <span className="dt-chip">{pending.length} waiting for review</span>}
          <span className="dt-chip light">Your account ID</span>
          <code className="rounded-full bg-[#0b1424] px-3 py-1 text-[#a9e2ff]">{userId}</code>
          <button
            type="button"
            className="rounded-full bg-white px-3 py-1 font-semibold"
            onClick={() => { void navigator.clipboard.writeText(userId || ''); toast({ title: 'Account ID copied' }); }}
          >
            Copy
          </button>
          <Link to="/sheet" className="inline-flex items-center gap-1.5 rounded-full bg-[#F5B83D] px-3 py-1 font-semibold text-[#0B1424] hover:bg-[#f7c75f]">
            <Table2 className="h-4 w-4" aria-hidden="true" /> Open the tools sheet
          </Link>
        </div>
      </PageHero>

      <UsagePanel />

      {communityState === 'missing' && (
        <div className="rounded-3xl border border-dashed border-border bg-card p-5 text-sm">
          <p className="font-semibold">People and suggestions are not switched on yet.</p>
          <p className="mt-1 text-muted-foreground">Run <code>neon-community.sql</code> once in the Neon SQL Editor, then reload this page.</p>
        </div>
      )}
      {communityState === 'error' && (
        <div className="rounded-3xl border border-destructive/40 bg-card p-5 text-sm">
          Could not load people and suggestions. <button type="button" className="font-semibold underline" onClick={() => void loadCommunity()}>Try again</button>
        </div>
      )}

      {communityState === 'ready' && (
        <section className="space-y-3" aria-labelledby="suggestions-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="suggestions-title" className="flex items-center gap-2 font-display text-2xl">
              <Inbox className="h-5 w-5 text-primary" /> Suggested tools
            </h2>
            <div role="tablist" className="inline-flex rounded-full border border-border bg-card p-1 text-sm font-semibold">
              {(['pending', 'done'] as const).map((k) => (
                <button
                  key={k}
                  role="tab"
                  type="button"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={`rounded-full px-3 py-1 ${tab === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
                >
                  {k === 'pending' ? `Waiting (${pending.length})` : `Reviewed (${reviewed.length})`}
                </button>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {(tab === 'pending' ? pending : reviewed).length === 0 && (
              <li className="p-4 text-sm text-muted-foreground">
                {tab === 'pending' ? 'No suggestions waiting. When someone suggests a tool, it shows up here.' : 'Nothing reviewed yet.'}
              </li>
            )}
            {(tab === 'pending' ? pending : reviewed).map((x) => (
              <li key={x.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <CategoryIcon name={x.category} size={15} tile />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <a href={x.url} target="_blank" rel="noreferrer" className="truncate font-semibold hover:underline">{x.title}</a>
                    <span className="text-xs text-muted-foreground">{x.category}</span>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{x.url}</div>
                  <div className="mt-1 text-xs">
                    From <span className="font-semibold">{x.user_name || x.user_email || 'a user'}</span>
                    {x.user_email && x.user_name ? <span className="text-muted-foreground"> ({x.user_email})</span> : null}
                    <span className="text-muted-foreground"> on {new Date(x.created_at).toLocaleDateString()}</span>
                  </div>
                  {x.note && <p className="mt-1.5 rounded-xl bg-muted/60 px-3 py-2 text-sm">{x.note}</p>}
                </div>
                {x.status === 'pending' ? (
                  <div className="flex shrink-0 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void run(async () => { await reviewSuggestion(x, 'rejected'); await loadCommunity(); }, 'Suggestion rejected')}
                    >
                      <X className="mr-1 h-4 w-4" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void run(async () => { await reviewSuggestion(x, 'approved'); await loadCommunity(); }, `${x.title} added for everyone`)}
                    >
                      <Check className="mr-1 h-4 w-4" /> Approve
                    </Button>
                  </div>
                ) : (
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${x.status === 'approved' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {x.status === 'approved' ? 'Approved' : 'Rejected'}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {communityState === 'ready' && (
        <section className="space-y-3" aria-labelledby="people-title">
          <h2 id="people-title" className="flex items-center gap-2 font-display text-2xl">
            <Users className="h-5 w-5 text-primary" /> People using DevTools <span className="text-muted-foreground">({people.length})</span>
          </h2>
          <div className="overflow-x-auto rounded-3xl border border-border bg-card">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="p-3 font-semibold">Person</th>
                  <th className="p-3 font-semibold">Own tools</th>
                  <th className="p-3 font-semibold">Joined</th>
                  <th className="p-3 font-semibold">Last seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {people.length === 0 && (
                  <tr><td colSpan={4} className="p-4 text-muted-foreground">Nobody yet. People appear here the next time they open the app signed in.</td></tr>
                )}
                {people.map((p) => (
                  <tr key={p.user_id}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" className="h-8 w-8 rounded-full object-cover" loading="lazy" />
                        ) : (
                          <span className="grid h-8 w-8 place-items-center rounded-full bg-muted text-xs font-bold">{(p.name || p.email || '?').charAt(0).toUpperCase()}</span>
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{p.name || p.email || 'Unnamed user'}{p.user_id === userId && <span className="ml-1.5 text-xs font-medium text-primary">you</span>}</div>
                          {p.name && p.email && <div className="truncate text-xs text-muted-foreground">{p.email}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="p-3 tabular-nums">{p.tool_count ?? 0}</td>
                    <td className="p-3 text-muted-foreground">{new Date(p.first_seen).toLocaleDateString()}</td>
                    <td className="p-3 text-muted-foreground">{new Date(p.last_seen).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <GithubPicksAdmin />

      <AiSkillsAdmin />

      <BulkAddTools tools={tools} categories={sharedCategories} onSaved={refreshTools} />

      <form onSubmit={submit} className="grid gap-3 rounded-3xl border border-border bg-card p-5 sm:grid-cols-2">
        <div className="flex items-center justify-between sm:col-span-2">
          <h2 className="font-display text-2xl">{form.id ? 'Edit shared tool' : 'Add a shared tool'}</h2>
          {form.id && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setForm(EMPTY)}>
              <X className="mr-1 h-4 w-4" /> Cancel edit
            </Button>
          )}
        </div>
        <Input className="h-11" placeholder="Name" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <Input className="h-11" placeholder="https://…" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} required />
        <Input className="h-11" placeholder="Category (e.g. Design)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        <Input className="h-11" placeholder="Tags, comma separated" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        <Textarea className="sm:col-span-2" placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy} className="h-11 px-6">
            <Plus className="mr-1 h-4 w-4" /> {form.id ? 'Save changes' : 'Add for everyone'}
          </Button>
        </div>
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Shared catalog <span className="text-muted-foreground">({shared.length})</span></h2>
          <Input className="h-11 max-w-xs" placeholder="Filter" value={filter} onChange={(e) => { setFilter(e.target.value); setShown(PAGE); }} />
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
          {shared.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nothing shared yet.</li>}
          {shared.slice(0, shown).map((t) => (
            <li key={t.id} className="flex items-center gap-3 p-3">
              <Globe className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{t.name}</div>
                <div className="truncate text-xs text-muted-foreground">{t.category} · {t.url}</div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Edit ${t.name}`}
                onClick={() => setForm({ id: t.id, title: t.name, url: t.url, category: t.category, tags: (t.tags || []).join(', '), description: t.description || '' })}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" aria-label={`Remove ${t.name}`} disabled={busy} onClick={() => void run(() => deleteSharedTool(t.id), 'Removed from the shared catalog')}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
        {shared.length > shown && (
          <div className="flex items-center justify-center gap-3">
            <span className="text-xs text-muted-foreground">Showing {shown} of {shared.length}</span>
            <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>Load 10 more</Button>
          </div>
        )}
      </section>

      {unpublished.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl">Your private tools <span className="text-muted-foreground">({unpublished.length})</span></h2>
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {unpublished.map((t) => (
              <li key={t.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{t.url}</div>
                </div>
                <Button size="sm" disabled={busy} onClick={() => void run(() => publishTool(t), `${t.name} is now shared`)}>
                  Share with everyone
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// useAppData needs the shell's data provider, otherwise the catalog always looks empty.
export default function Admin() {
  return (
    <AppLayout>
      <AdminPanel />
    </AppLayout>
  );
}
