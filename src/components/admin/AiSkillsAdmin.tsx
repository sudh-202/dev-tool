import { useEffect, useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { isMissingTable } from '@/services/communityService';
import { AiSkillRow, SKILLS_CHANGED_EVENT, addCustomSkill, deleteCustomSkill, fetchCustomSkills } from '@/services/aiSkillsService';
import { addGithubPick, isPublicRepo } from '@/services/githubPicksService';
import { parseRepo, repoFromLink, safeHttps, withHttps } from '@/lib/links';
import { AI_SKILLS, SKILL_CATEGORIES, type SkillCategory } from '@/data/aiSkills';
import { AGENT_LABEL, AgentMark, type Agent } from '@/components/skills/AgentMarks';

const AGENTS: Agent[] = ['claude', 'codex', 'gemini'];
const EMPTY = {
  url: '',
  name: '',
  category: 'development' as SkillCategory,
  agents: ['claude'] as Agent[],
  publisher: '',
  repo: '',
  install: '',
  what: '',
  bestFor: '',
  official: false,
  alsoPick: true,
};

/** Add a skill the built-in AI skills list is missing. It shows on /ai-skills for everyone. */
export function AiSkillsAdmin() {
  const [rows, setRows] = useState<AiSkillRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setRows(await fetchCustomSkills(true));
      setState('ready');
    } catch (err) {
      setState(isMissingTable(err) ? 'missing' : 'ready');
    }
  };
  // Also when a skill someone sent in is approved on this page.
  useEffect(() => {
    void load();
    const reload = () => void load();
    window.addEventListener(SKILLS_CHANGED_EVENT, reload);
    return () => window.removeEventListener(SKILLS_CHANGED_EVENT, reload);
  }, []);

  const fail = (err: unknown) =>
    toast({ title: 'Could not save', description: err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err), variant: 'destructive' });

  const setUrl = (url: string) =>
    setForm((f) => {
      // Follow the link while it is being typed, but leave alone what was filled in by hand.
      const before = repoFromLink(f.url) ?? '';
      const repo = repoFromLink(url) ?? '';
      return {
        ...f,
        url,
        repo: !f.repo || f.repo === before ? repo : f.repo,
        publisher: !f.publisher || f.publisher === before.split('/')[0] ? repo.split('/')[0] : f.publisher,
      };
    });
  const linkRepo = repoFromLink(form.url);

  const toggleAgent = (a: Agent) =>
    setForm((f) => ({ ...f, agents: f.agents.includes(a) ? f.agents.filter((x) => x !== a) : [...f.agents, a] }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = safeHttps(withHttps(form.url));
    if (!url) return toast({ title: 'Enter the skill link, starting with https://', variant: 'destructive' });
    if (!form.agents.length) return toast({ title: 'Pick at least one agent', variant: 'destructive' });
    if (AI_SKILLS.some((s) => s.url === url)) return toast({ title: 'That skill is already in the built-in list', variant: 'destructive' });
    const repo = form.repo.trim() ? parseRepo(form.repo) : linkRepo;
    if (form.repo.trim() && !repo) return toast({ title: 'The GitHub repo should look like owner/name', variant: 'destructive' });
    const name = form.name.trim();
    setBusy(true);
    try {
      await addCustomSkill({
        url,
        name,
        category: form.category,
        agents: form.agents,
        publisher: form.publisher.trim() || repo?.split('/')[0] || '',
        repo,
        install: form.install.trim() || null,
        what: form.what.trim(),
        best_for: form.bestFor.trim(),
        official: form.official,
      });
      setForm({ ...EMPTY, category: form.category, agents: form.agents });
      await load();
      let where = 'It shows on the AI skills page.';
      if (form.alsoPick && linkRepo) {
        // The skill is saved by now, so a problem here is told apart from "could not save".
        try {
          if (await isPublicRepo(linkRepo)) where = 'It shows on the AI skills page. The repo was already on GitHub picks.';
          else {
            await addGithubPick({
              repo: linkRepo,
              name,
              what: form.what.trim(),
              best_for: form.bestFor.trim(),
              category: form.category === 'design' ? 'design' : 'other',
              collection: 'More picks',
              language: null,
              tags: [],
            });
            where = 'It shows on the AI skills page and on GitHub picks.';
          }
        } catch (err) {
          where = `It shows on the AI skills page, but not on GitHub picks: ${(err as { message?: string })?.message || 'the database did not answer'}. Add it there with the GitHub picks form.`;
        }
      }
      toast({ title: `${name} added`, description: where });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3" aria-labelledby="ai-skills-admin-title">
      <h2 id="ai-skills-admin-title" className="flex items-center gap-2 font-display text-2xl">
        <Sparkles className="h-5 w-5 text-primary" /> AI skills <span className="text-muted-foreground">({rows.length} added)</span>
      </h2>
      {state === 'missing' ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-5 text-sm">
          <p className="font-semibold">Adding skills is not switched on yet.</p>
          <p className="mt-1 text-muted-foreground">Run <code>neon-ai-skills.sql</code> once in the Neon SQL Editor, then reload.</p>
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="grid gap-3 rounded-3xl border border-border bg-card p-5 sm:grid-cols-2">
            <Input
              className="h-11 sm:col-span-2"
              placeholder="Skill link, e.g. https://github.com/owner/repo/tree/main/skills/name"
              value={form.url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            <Input className="h-11" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <label className="text-xs text-muted-foreground">
              Category
              <select
                className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as SkillCategory })}
              >
                {(Object.keys(SKILL_CATEGORIES) as SkillCategory[]).map((k) => (
                  <option key={k} value={k}>{SKILL_CATEGORIES[k].label}</option>
                ))}
              </select>
            </label>
            <Textarea className="sm:col-span-2" placeholder="What it does, in one plain line" value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} required />
            <Input className="h-11" placeholder="Best for (who it suits)" value={form.bestFor} onChange={(e) => setForm({ ...form, bestFor: e.target.value })} />
            <Input className="h-11" placeholder="Publisher, e.g. Anthropic" value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} />
            <Input className="h-11" placeholder="GitHub repo (owner/name), for the avatar" value={form.repo} onChange={(e) => setForm({ ...form, repo: e.target.value })} />
            <Textarea
              className="font-mono text-xs"
              placeholder={'Install command (optional, one per line)\nnpx skills add owner/repo --skill name'}
              value={form.install}
              onChange={(e) => setForm({ ...form, install: e.target.value })}
            />
            <fieldset className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <legend className="sr-only">Works with</legend>
              <span className="text-xs text-muted-foreground">Works with</span>
              {AGENTS.map((a) => (
                <label
                  key={a}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border px-3 text-sm has-[:checked]:border-foreground has-[:checked]:bg-muted"
                >
                  <input type="checkbox" className="sr-only" checked={form.agents.includes(a)} onChange={() => toggleAgent(a)} />
                  <AgentMark agent={a} size={16} /> {AGENT_LABEL[a]}
                </label>
              ))}
              <label className="ml-auto inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.official} onChange={(e) => setForm({ ...form, official: e.target.checked })} />
                Published by the agent's maker
              </label>
            </fieldset>
            {linkRepo && (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-border px-4 py-2 text-sm sm:col-span-2">
                <input type="checkbox" className="h-4 w-4" checked={form.alsoPick} onChange={(e) => setForm({ ...form, alsoPick: e.target.checked })} />
                <span>
                  <span className="font-semibold">Also show on GitHub picks</span>
                  <span className="block text-xs text-muted-foreground">Adds {linkRepo} there too. This form alone only adds to the AI skills page.</span>
                </span>
              </label>
            )}
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy} className="h-11 px-6">
                <Plus className="mr-1 h-4 w-4" /> Add to AI skills
              </Button>
            </div>
          </form>
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {rows.length === 0 && (
              <li className="p-4 text-sm text-muted-foreground">
                No skills added yet. The {AI_SKILLS.length} built-in skills and the skills.sh top 20 always show.
              </li>
            )}
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 p-3">
                <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <a href={r.url} target="_blank" rel="noreferrer" className="block truncate text-sm font-semibold hover:underline">{r.name}</a>
                  <div className="truncate text-xs text-muted-foreground">
                    {SKILL_CATEGORIES[r.category as SkillCategory]?.label ?? r.category} · {r.agents.map((a) => AGENT_LABEL[a as Agent] ?? a).join(', ')}
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove ${r.name}`}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await deleteCustomSkill(r.id);
                      await load();
                      toast({ title: `${r.name} removed` });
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
