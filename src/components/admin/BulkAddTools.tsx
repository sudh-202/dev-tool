import { useMemo, useState } from 'react';
import { ListPlus, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { saveSharedTool } from '@/services/publicToolsService';
import type { Tool } from '@/types';

// Owner-only helper for the admin page: paste a list of links, get a draft entry for each new site,
// fix the wording, then save them all to the shared catalog in one go.

interface Draft {
  key: string;
  url: string;
  title: string;
  description: string;
  category: string;
  tags: string;
  state: 'loading' | 'ready' | 'saved' | 'failed';
  error?: string;
}

const hostOf = (url: string) => url.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0];

/** Pulls links out of free text (one per line, or separated by spaces and commas) and adds https:// when missing. */
export const parseUrls = (text: string): string[] => {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const raw of text.split(/[\s,]+/)) {
    const token = raw.trim().replace(/[)\]>.,;]+$/, '');
    if (!token || !/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]\S*)?$/i.test(token)) continue;
    const url = /^https?:\/\//i.test(token) ? token : `https://${token}`;
    const host = hostOf(url);
    if (seen.has(host)) continue;
    seen.add(host);
    urls.push(url);
  }
  return urls;
};

/** The site's own name is usually one part of its page title ("Gallery | on.design", "Name – tagline"). */
const nameFrom = (title: string | undefined, url: string) => {
  const host = hostOf(url);
  const root = host.split('.')[0];
  const parts = (title || '').split(/\s[|–—-]\s|:\s/).map((p) => p.trim()).filter(Boolean);
  const hit = parts.find((p) => p.toLowerCase().includes(root.toLowerCase()));
  const name = hit || parts[0] || root;
  return name.length > 40 ? root : name;
};

/** Reads a page's title and summary through the public r.jina.ai reader, because browsers cannot fetch other sites directly. */
const lookup = async (url: string): Promise<{ title?: string; description?: string }> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const res = await fetch(`https://r.jina.ai/${url}`, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`lookup failed (${res.status})`);
    const json = (await res.json()) as { data?: { title?: string; description?: string } };
    return { title: json.data?.title, description: json.data?.description };
  } finally {
    clearTimeout(timer);
  }
};

interface Props {
  /** Every tool currently in the app, used to skip sites the shared catalog already has. */
  tools: Tool[];
  categories: string[];
  onSaved: () => Promise<unknown>;
}

export function BulkAddTools({ tools, categories, onSaved }: Props) {
  const [text, setText] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('Design');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [skipped, setSkipped] = useState<{ url: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const sharedByHost = useMemo(() => {
    const map = new Map<string, string>();
    tools.filter((t) => t.isShared).forEach((t) => map.set(hostOf(t.url), t.name));
    return map;
  }, [tools]);

  const patch = (key: string, change: Partial<Draft>) =>
    setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...change } : d)));

  const prepare = async () => {
    const urls = parseUrls(text);
    if (urls.length === 0) return toast({ title: 'Paste at least one link', variant: 'destructive' });
    const old = urls.filter((u) => sharedByHost.has(hostOf(u)));
    const fresh = urls.filter((u) => !sharedByHost.has(hostOf(u)));
    setSkipped(old.map((u) => ({ url: u, name: sharedByHost.get(hostOf(u)) || hostOf(u) })));
    const list: Draft[] = fresh.map((url) => ({
      key: hostOf(url), url, title: nameFrom(undefined, url), description: '', category: defaultCategory.trim() || 'Design', tags: '', state: 'loading',
    }));
    setDrafts(list);
    setBusy(true);
    // Three at a time keeps us under the reader's free rate limit.
    const queue = [...list];
    const worker = async () => {
      for (let d = queue.shift(); d; d = queue.shift()) {
        try {
          const info = await lookup(d.url);
          patch(d.key, {
            state: 'ready',
            title: nameFrom(info.title, d.url),
            description: (info.description || '').replace(/\s+/g, ' ').trim().slice(0, 220),
          });
        } catch {
          patch(d.key, { state: 'ready', error: 'Could not read this site. Fill in the details by hand.' });
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setBusy(false);
  };

  const saveAll = async () => {
    const todo = drafts.filter((d) => d.state !== 'saved' && d.state !== 'loading' && d.title.trim());
    if (todo.length === 0) return;
    setBusy(true);
    let ok = 0;
    for (const d of todo) {
      try {
        await saveSharedTool({
          title: d.title,
          url: d.url,
          description: d.description,
          category: d.category,
          tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean),
        });
        patch(d.key, { state: 'saved', error: undefined });
        ok += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
        patch(d.key, { state: 'failed', error: message });
      }
    }
    await onSaved();
    setBusy(false);
    toast({
      title: ok === todo.length ? `${ok} added for everyone` : `${ok} of ${todo.length} added`,
      variant: ok === todo.length ? undefined : 'destructive',
    });
  };

  const waiting = drafts.filter((d) => d.state !== 'saved');
  const reading = drafts.some((d) => d.state === 'loading');

  return (
    <section className="space-y-3 rounded-3xl border border-border bg-card p-5" aria-labelledby="bulk-title">
      <h2 id="bulk-title" className="flex items-center gap-2 font-display text-2xl">
        <ListPlus className="h-5 w-5 text-primary" /> Add many
      </h2>
      <p className="text-sm text-muted-foreground">
        Paste links, one per line. Sites already in the shared catalog are skipped. For the rest we read the page and draft a name and description. Check them, then save.
      </p>
      <Textarea className="min-h-[110px]" placeholder={'https://example.com\nanother-site.design'} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">
          Category for all
          <Input className="mt-1 h-11 w-48" list="bulk-categories" value={defaultCategory} onChange={(e) => setDefaultCategory(e.target.value)} />
        </label>
        <datalist id="bulk-categories">
          {categories.map((c) => <option key={c} value={c} />)}
        </datalist>
        <Button type="button" className="h-11 px-6" disabled={busy || !text.trim()} onClick={() => void prepare()}>
          {reading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <ListPlus className="mr-1 h-4 w-4" />} Draft entries
        </Button>
      </div>

      {skipped.length > 0 && (
        <p className="rounded-2xl bg-muted/60 px-3 py-2 text-sm">
          Already in the catalog, skipped: {skipped.map((s) => s.name).join(', ')}.
        </p>
      )}

      {drafts.length > 0 && (
        <ul className="space-y-3">
          {drafts.map((d) => (
            <li key={d.key} className={`grid gap-2 rounded-2xl border border-border p-3 sm:grid-cols-2 ${d.state === 'saved' ? 'opacity-60' : ''}`}>
              <div className="flex items-center justify-between gap-2 sm:col-span-2">
                <a href={d.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-xs text-muted-foreground hover:underline">{d.url}</a>
                {d.state === 'loading' && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Reading</span>}
                {d.state === 'saved' && <span className="text-xs font-semibold text-primary">Saved</span>}
                {d.state !== 'saved' && d.state !== 'loading' && (
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label={`Remove ${d.url}`} onClick={() => setDrafts((l) => l.filter((x) => x.key !== d.key))}>
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Input className="h-11" placeholder="Name" aria-label="Name" value={d.title} disabled={d.state === 'saved'} onChange={(e) => patch(d.key, { title: e.target.value })} />
              <Input className="h-11" placeholder="Category" aria-label="Category" list="bulk-categories" value={d.category} disabled={d.state === 'saved'} onChange={(e) => patch(d.key, { category: e.target.value })} />
              <Textarea className="sm:col-span-2" placeholder="Short description, in your own words" aria-label="Description" value={d.description} disabled={d.state === 'saved'} onChange={(e) => patch(d.key, { description: e.target.value })} />
              <Input className="h-11 sm:col-span-2" placeholder="Tags, comma separated" aria-label="Tags" value={d.tags} disabled={d.state === 'saved'} onChange={(e) => patch(d.key, { tags: e.target.value })} />
              {d.error && <p className="text-xs text-destructive sm:col-span-2">{d.error}</p>}
            </li>
          ))}
          <li className="list-none">
            <Button type="button" className="h-11 px-6" disabled={busy || reading || waiting.length === 0} onClick={() => void saveAll()}>
              <Plus className="mr-1 h-4 w-4" /> Add {waiting.length} for everyone
            </Button>
          </li>
        </ul>
      )}
    </section>
  );
}
