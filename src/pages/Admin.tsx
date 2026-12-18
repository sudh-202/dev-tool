import { LoadingAnimation } from '@/components/ui/LoadingAnimation';
import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Globe, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHero } from '@/components/PageHero';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { AppLayout, useAppData } from '@/components/AppLayout';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { deleteSharedTool, publishTool, saveSharedTool } from '@/services/publicToolsService';

const EMPTY = { id: '', title: '', url: '', category: '', tags: '', description: '' };

function AdminPanel() {
  const { isLoaded, isAdmin, userId } = useIsAdmin();
  const { tools, refreshTools } = useAppData();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');

  const shared = useMemo(
    () => tools.filter((t) => t.isShared && `${t.name} ${t.category} ${t.url}`.toLowerCase().includes(filter.toLowerCase())),
    [tools, filter]
  );
  const unpublished = useMemo(() => tools.filter((t) => !t.isShared && !t.isPublished && t.url), [tools]);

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
    <div className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-6 mt-12 md:mt-0">
      <PageHero
        title="Admin"
        accent="panel"
        back="/"
        subtitle="Tools you add here are shown to every visitor, signed in or not. Tools other people add stay in their own inventory."
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="dt-chip">{shared.length} shared</span>
          <span className="dt-chip light">Your account ID</span>
          <code className="rounded-full bg-[#0b1424] px-3 py-1 text-[#a9e2ff]">{userId}</code>
          <button
            type="button"
            className="rounded-full bg-white px-3 py-1 font-semibold"
            onClick={() => { void navigator.clipboard.writeText(userId || ''); toast({ title: 'Account ID copied' }); }}
          >
            Copy
          </button>
        </div>
      </PageHero>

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
          <Input className="h-11 max-w-xs" placeholder="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
          {shared.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nothing shared yet.</li>}
          {shared.map((t) => (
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
