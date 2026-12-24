import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileUp, Lightbulb, NotebookPen, Search, Sparkles, StickyNote, X } from 'lucide-react';
import { PageHero } from '@/components/PageHero';
import { AppLayout, useAppData } from '@/components/AppLayout';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EntryCard } from '@/components/notebook/EntryCard';
import { EntryEditor } from '@/components/notebook/EntryEditor';
import { chip } from '@/components/notebook/styles';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { notebookActions, useNotebook } from '@/hooks/useNotebook';
import { KINDS, NotebookKind, importProblem, isStale, noteFromFile } from '@/lib/notebook';
import { toast } from '@/hooks/use-toast';
import type { Tool } from '@/types';

const KIND_ICON = { note: StickyNote, prompt: Sparkles, idea: Lightbulb } as const;

const SYNC_TEXT = {
  local: 'Saved on this device. Syncing is not switched on yet.',
  syncing: 'Syncing…',
  synced: 'Synced to your account.',
  error: 'Could not sync. Saved on this device, will try again.',
} as const;

const NotebookContent = () => {
  const { tools } = useAppData();
  const { entries, sync } = useNotebook();
  const [params, setParams] = useSearchParams();
  const toolFilter = params.get('tool') || '';
  const [kind, setKind] = useState<'all' | NotebookKind>('all');
  const [tag, setTag] = useState('');
  const [query, setQuery] = useState('');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [captureKind, setCaptureKind] = useLocalStorage<NotebookKind>('dt-notebook-capture-kind', 'note');

  const toolsById = useMemo(() => new Map<string, Tool>(tools.map((t) => [t.id, t])), [tools]);
  const setToolFilter = (id: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set('tool', id);
    else next.delete('tool');
    setParams(next, { replace: true });
  };

  const now = Date.now();
  const staleCount = useMemo(() => entries.filter((e) => isStale(e)).length, [entries]);
  const kindCounts = useMemo(() => {
    const c: Record<string, number> = { all: entries.length, note: 0, prompt: 0, idea: 0 };
    entries.forEach((e) => (c[e.kind] += 1));
    return c;
  }, [entries]);

  const tagList = useMemo(() => {
    const c = new Map<string, number>();
    entries.forEach((e) => e.tags.forEach((t) => c.set(t, (c.get(t) || 0) + 1)));
    return Array.from(c.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [entries]);

  const toolOptions = useMemo(() => {
    const ids = new Set<string>();
    entries.forEach((e) => e.toolIds.forEach((id) => ids.add(id)));
    if (toolFilter) ids.add(toolFilter);
    return Array.from(ids)
      .map((id) => ({ id, name: toolsById.get(id)?.name ?? 'Unknown tool' }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [entries, toolFilter, toolsById]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => (kind === 'all' || e.kind === kind) && (!tag || e.tags.includes(tag)) && (!toolFilter || e.toolIds.includes(toolFilter)))
      .filter((e) => !reviewOnly || isStale(e, now))
      .filter((e) => {
        if (!q) return true;
        const hay = [e.title, e.body, e.tags.join(' '), e.toolIds.map((id) => toolsById.get(id)?.name ?? '').join(' ')].join('\n').toLowerCase();
        return q.split(/\s+/).every((w) => hay.includes(w));
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [entries, kind, tag, toolFilter, reviewOnly, query, toolsById, now]);

  const filtering = kind !== 'all' || !!tag || !!toolFilter || reviewOnly || !!query.trim();
  const clearFilters = () => {
    setKind('all');
    setTag('');
    setQuery('');
    setReviewOnly(false);
    setToolFilter('');
  };

  const fileRef = useRef<HTMLInputElement>(null);
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that choosing the same file again is noticed.
    e.target.value = '';
    if (!file) return;
    const refuse = (why: string) => toast({ title: 'Could not import', description: why, variant: 'destructive' });
    const problem = importProblem(file.name, file.size);
    if (problem) return void refuse(problem);
    try {
      const note = noteFromFile(file.name, await file.text());
      notebookActions.add({ ...note, kind: 'note', tags: tag ? [tag] : [], toolIds: toolFilter ? [toolFilter] : [] });
      // Drop the filters that would hide the new note.
      setKind('all');
      setQuery('');
      setReviewOnly(false);
      toast({ title: 'Imported as a note', description: file.name });
    } catch (err) {
      refuse(err instanceof Error ? err.message : 'The file could not be read.');
    }
  };

  return (
    <div className="flex-1">
      <div className="mx-3 mt-4 sm:mx-6 md:mt-5">
        <PageHero
          title="My"
          accent="notebook"
          back="/"
          subtitle="Notes, prompts and ideas in one place. Link them to your tools and keep them up to date."
        />
      </div>

      <main className="mx-auto max-w-4xl space-y-6 p-4 pb-28 sm:p-8 sm:pb-28 md:pb-10">
        <section aria-label="Add an entry" className="rounded-3xl border border-border bg-card p-4 sm:p-5">
          <EntryEditor
            mode="capture"
            tools={tools}
            initial={{ kind: captureKind }}
            submitLabel="Save"
            onKindChange={setCaptureKind}
            autoToolIds={toolFilter ? [toolFilter] : []}
            autoTags={tag ? [tag] : []}
            onSubmit={(d) => notebookActions.add(d)}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border pt-3">
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => fileRef.current?.click()}>
              <FileUp className="h-4 w-4" aria-hidden="true" /> Import file
            </Button>
            <p className="text-xs font-medium text-muted-foreground">A .txt or .md file, up to 200 KB, saved as a note.</p>
            <input ref={fileRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="hidden" onChange={(e) => void importFile(e)} />
          </div>
        </section>

        {entries.length === 0 ? (
          <section className="rounded-3xl border border-dashed border-border bg-card/60 p-6 text-center sm:p-8">
            <NotebookPen className="mx-auto h-8 w-8 text-[#00A8E8]" />
            <h2 className="mt-3 font-display text-2xl text-foreground">Nothing here yet</h2>
            <p className="mt-1 text-sm font-medium text-muted-foreground">Type in the box above. Pick one of three kinds:</p>
            <ul className="mx-auto mt-4 grid max-w-xl gap-3 text-left sm:grid-cols-3">
              {KINDS.map((k) => {
                const Icon = KIND_ICON[k.value];
                return (
                  <li key={k.value} className="rounded-2xl border border-border bg-background p-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <Icon className="h-4 w-4 text-[#00A8E8]" /> {k.label}
                    </div>
                    <p className="mt-1 text-sm font-medium text-muted-foreground">{k.hint}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : (
          <>
            <section aria-label="Filters" className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search titles, text, tags and tools"
                  aria-label="Search the notebook"
                  className="h-11 pl-10"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {([['all', 'All'], ...KINDS.map((k) => [k.value, k.plural])] as [string, string][]).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={kind === value} className={chip(kind === value)} onClick={() => setKind(value as 'all' | NotebookKind)}>
                    {label} <span className="text-xs opacity-70">{kindCounts[value]}</span>
                  </button>
                ))}
                {staleCount > 0 && (
                  <button type="button" aria-pressed={reviewOnly} className={chip(reviewOnly)} onClick={() => setReviewOnly((v) => !v)}>
                    Review <span className="text-xs opacity-70">{staleCount}</span>
                  </button>
                )}
              </div>

              {toolOptions.length > 0 && (
                <Select value={toolFilter || 'all'} onValueChange={(v) => setToolFilter(v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-11 w-full sm:w-72" aria-label="Filter by tool">
                    <SelectValue placeholder="All tools" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All tools</SelectItem>
                    {toolOptions.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {tagList.length > 0 && (
                <div className="flex flex-wrap gap-2" aria-label="Tags">
                  {tagList.slice(0, 24).map(([t, n]) => (
                    <button key={t} type="button" aria-pressed={tag === t} className={chip(tag === t)} onClick={() => setTag(tag === t ? '' : t)}>
                      #{t} <span className="text-xs opacity-70">{n}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {visible.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border p-8 text-center">
                <p className="text-sm font-semibold text-foreground">Nothing matches these filters.</p>
                {filtering && (
                  <Button variant="outline" className="mt-3 min-h-11 rounded-full" onClick={clearFilters}>
                    <X className="h-4 w-4" /> Clear filters
                  </Button>
                )}
              </div>
            ) : (
              <ul className="space-y-3">
                {visible.map((e) => (
                  <li key={e.id}>
                    <EntryCard entry={e} tools={tools} toolsById={toolsById} onTag={setTag} onTool={setToolFilter} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <p className="text-center text-xs font-medium text-muted-foreground" aria-live="polite">
          {SYNC_TEXT[sync]}
        </p>
      </main>
    </div>
  );
};

const Notebook = () => (
  <AppLayout>
    <NotebookContent />
  </AppLayout>
);

export default Notebook;
