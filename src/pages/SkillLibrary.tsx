import { PageHero } from '@/components/PageHero';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout, useAppData } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Check, Copy, ExternalLink, Loader2, Plug, Plus, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface Source {
  id: string;
  name: string;
  url: string;
  kind: string;
  description: string;
  tags: string[];
  frameworks: string[];
  install: string;
  llmsTxt: string | null;
  registryIndex: string | null;
  bestFor: string;
  avoid: string;
}

interface Catalog {
  updated: string;
  sources: Source[];
}

const KIND_LABELS: Record<string, string> = {
  'component-library': 'Component libraries',
  'animated-components': 'Animated',
  'css-framework': 'CSS frameworks',
  blocks: 'Page blocks',
  'community-marketplace': 'Marketplaces',
  directory: 'Directories',
};

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
      {label ?? (done ? 'Copied' : 'Copy')}
    </Button>
  );
}

/** Setup steps live on /connect; this only points there. */
function ConnectPointer() {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Use this library with Claude and Codex</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect your agent once, and it can look things up in this catalog before it turns to the web. No login needed.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link to="/connect">
            <Plug className="mr-1.5 h-4 w-4" aria-hidden="true" /> Connect your agent
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function Library() {
  const { tools, addTool } = useAppData();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [tag, setTag] = useState('');

  useEffect(() => {
    fetch('/library/index.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setCatalog)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const kinds = useMemo(() => Array.from(new Set(catalog?.sources.map((s) => s.kind) ?? [])), [catalog]);
  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    catalog?.sources.forEach((s) => s.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t);
  }, [catalog]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (catalog?.sources ?? []).filter(
      (s) =>
        (!kind || s.kind === kind) &&
        (!tag || s.tags.includes(tag)) &&
        (!q || [s.name, s.description, s.bestFor, ...s.tags].join(' ').toLowerCase().includes(q))
    );
  }, [catalog, query, kind, tag]);

  const inMyTools = (s: Source) => tools.some((t) => t.url.replace(/\/$/, '') === s.url.replace(/\/$/, ''));

  const addToMyTools = async (s: Source) => {
    try {
      await addTool({
        name: s.name,
        url: s.url,
        description: s.description,
        tags: s.tags,
        categories: ['Design'],
        category: 'Design',
        isPinned: false,
        isFavorite: false,
      });
      toast({ title: `${s.name} added to your tools` });
    } catch (err) {
      toast({ title: 'Could not add', description: err instanceof Error ? err.message : String(err), variant: 'destructive' });
    }
  };

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6">
      <PageHero title="Design" accent="Library" back="/" subtitle="Real UI and component sources your agent can choose from, so pages are built from shipped components instead of generic markup." />

      <ConnectPointer />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search libraries…" className="h-9 w-64 pl-8" />
          </div>
          <Button size="sm" variant={kind === '' ? 'default' : 'outline'} onClick={() => setKind('')}>All</Button>
          {kinds.map((k) => (
            <Button key={k} size="sm" variant={kind === k ? 'default' : 'outline'} onClick={() => setKind(kind === k ? '' : k)}>
              {KIND_LABELS[k] ?? k}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <Badge
              key={t}
              variant={tag === t ? 'default' : 'secondary'}
              className={cn('cursor-pointer', tag === t && 'ring-1 ring-primary')}
              onClick={() => setTag(tag === t ? '' : t)}
            >
              {t}
            </Badge>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-destructive">Could not load the catalog: {error}</p>}
      {!catalog && !error && (
        <div className="flex items-center text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading…</div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
        {visible.map((s) => (
          <Card key={s.id} className="flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base">{s.name}</CardTitle>
                <Badge variant="outline" className="shrink-0 text-[10px]">{KIND_LABELS[s.kind] ?? s.kind}</Badge>
              </div>
              <CardDescription>{s.description}</CardDescription>
            </CardHeader>
            <CardContent className="mt-auto space-y-3 text-sm">
              <div className="space-y-1 text-xs">
                <p><span className="font-medium">Best for:</span> {s.bestFor}</p>
                <p className="text-muted-foreground"><span className="font-medium">Watch out:</span> {s.avoid}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {s.tags.slice(0, 5).map((t) => <Badge key={t} variant="secondary" className="text-[10px]">{t}</Badge>)}
              </div>
              <code className="block truncate rounded bg-muted px-2 py-1 text-[11px]" title={s.install}>{s.install}</code>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <a href={s.url} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Site</a>
                </Button>
                {s.llmsTxt && (
                  <Button asChild size="sm" variant="outline">
                    <a href={s.llmsTxt} target="_blank" rel="noreferrer">llms.txt</a>
                  </Button>
                )}
                <CopyButton text={s.install} label="Install" />
                <Button size="sm" variant="ghost" disabled={inMyTools(s)} onClick={() => void addToMyTools(s)}>
                  {inMyTools(s) ? <><Check className="h-3.5 w-3.5 mr-1.5" /> In my tools</> : <><Plus className="h-3.5 w-3.5 mr-1.5" /> Add to my tools</>}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {catalog && visible.length === 0 && <p className="text-sm text-muted-foreground">No sources match these filters.</p>}
    </div>
  );
}

export default function SkillLibrary() {
  return (
    <AppLayout>
      <Library />
    </AppLayout>
  );
}
