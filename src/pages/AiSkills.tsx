import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  BarChart3,
  Bot,
  Check,
  Code2,
  Copy,
  FileText,
  Megaphone,
  Palette,
  Plug,
  ShieldCheck,
  Sparkles,
  Wallet,
  Wand2,
  X,
  type LucideIcon,
  ListChecks,
  Plus,
} from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { AtlasPreview } from '@/components/atlas/AtlasPreview';
import { SaveButton, useSaved } from '@/components/atlas/parts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ENTRIES, FIELDS, pic, type AtlasEntry } from '@/data/skillAtlas';
import { AGENT_LABEL, AgentCycle, AgentMark, type Agent } from '@/components/skills/AgentMarks';
import {
  AI_SKILLS,
  SKILL_CATEGORIES,
  SKILL_HOWTO,
  SKILL_SOURCES,
  type AiSkill,
  type SkillCategory,
} from '@/data/aiSkills';
import { cn } from '@/lib/utils';
import { toAiSkill, useCustomSkills, useSkillsSh, type SkillsShSkill } from '@/services/aiSkillsService';
import { useMySubmissions } from '@/services/submissionsService';
import { SubmissionDialog } from '@/components/submissions/SubmissionDialog';
import { MySubmissionsSection } from '@/components/submissions/MySubmissions';
import { useAddGate, useOpenOnAddParam } from '@/components/submissions/useAdd';
import { linkKey } from '@/lib/links';
import { ADD_PATH } from '@/lib/loginReturn';
import { searchItems } from '@/lib/search';
import { STATUS_LABEL, type SubmissionStatus } from '@/lib/submissions';

/** A card on this page. `mine` is set on skills the signed-in person added themselves. */
type SkillItem = AiSkill & { mine?: SubmissionStatus };

const CATEGORY_ICONS: Record<SkillCategory, LucideIcon> = {
  design: Palette,
  creative: Wand2,
  documents: FileText,
  development: Code2,
  security: ShieldCheck,
  data: BarChart3,
  finance: Wallet,
  marketing: Megaphone,
  productivity: ListChecks,
  plugins: Plug,
  robotics: Bot,
};

const AGENTS: Agent[] = ['claude', 'codex', 'gemini'];
const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={done ? 'Copied' : label}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }).catch(() => setDone(false));
      }}
      className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white', focus)}
    >
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

function PublisherAvatar({ skill }: { skill: AiSkill }) {
  const owner = skill.repo?.split('/')[0];
  const [failed, setFailed] = useState(!owner);
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-bold" aria-hidden="true">
      {failed ? (
        skill.publisher.charAt(0).toUpperCase()
      ) : (
        <img src={`https://github.com/${owner}.png?size=56`} alt="" width={28} height={28} loading="lazy" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

const installsFmt = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function SkillsShRow({ skill, rank }: { skill: SkillsShSkill; rank: number }) {
  const owner = skill.source.split('/')[0];
  const [failed, setFailed] = useState(false);
  const install = `npx skills add ${skill.source} --skill ${skill.skill}`;
  return (
    <li className="flex items-center gap-3 border-b border-border/60 py-3 last:border-b-0">
      <span className="w-6 shrink-0 text-right font-mono text-sm tabular-nums text-muted-foreground">{rank}</span>
      <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-bold" aria-hidden="true">
        {failed ? owner.charAt(0).toUpperCase() : (
          <img src={`https://github.com/${owner}.png?size=64`} alt="" width={32} height={32} loading="lazy" onError={() => setFailed(true)} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <a href={skill.url} target="_blank" rel="noreferrer" className={cn('block truncate font-semibold hover:underline', focus)}>
          {skill.name}
        </a>
        <span className="block truncate text-xs text-muted-foreground">{skill.source}</span>
      </span>
      <span className="shrink-0 text-right text-sm font-semibold tabular-nums" title={`${skill.installs.toLocaleString('en')} installs`}>
        {installsFmt.format(skill.installs)}
        <span className="block text-[11px] font-normal text-muted-foreground">installs</span>
      </span>
      <span className="shrink-0 rounded-lg bg-[#0B1424]">
        <CopyButton text={install} label={`Copy the install command for ${skill.name}`} />
      </span>
    </li>
  );
}

/** The most installed skills on skills.sh, refreshed every 6 hours. */
function SkillsShTop({ skills }: { skills: SkillsShSkill[] }) {
  const half = Math.ceil(skills.length / 2);
  return (
    <section className="mt-14" aria-labelledby="skills-sh-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="skills-sh-title" className="font-display text-2xl sm:text-3xl">Most installed on skills.sh</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The top {skills.length} across every agent, updated a few times a day. The copy button gives you the{' '}
            <code className="rounded bg-muted px-1 font-mono text-[12px]">npx skills</code> command.
          </p>
        </div>
        <a
          href="https://skills.sh"
          target="_blank"
          rel="noreferrer"
          className={cn('inline-flex items-center gap-1 text-sm font-semibold text-[#0077a6] hover:underline dark:text-[#7fd4ff]', focus)}
        >
          Full leaderboard <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
      <div className="mt-5 grid gap-x-8 rounded-[24px] border border-border/70 bg-card px-5 py-1 md:grid-cols-2">
        <ol>{skills.slice(0, half).map((s, i) => <SkillsShRow key={s.id} skill={s} rank={i + 1} />)}</ol>
        <ol className="border-t border-border/60 md:border-t-0">
          {skills.slice(half).map((s, i) => <SkillsShRow key={s.id} skill={s} rank={half + i + 1} />)}
        </ol>
      </div>
    </section>
  );
}

type LibraryItem = { kind: 'skill'; value: SkillItem } | { kind: 'guide'; value: AtlasEntry };

const SKILL_COVERS: Record<SkillCategory, string> = {
  design: 'design',
  creative: 'vfx',
  documents: 'learning',
  development: 'webgames',
  security: 'control',
  data: 'simulation',
  finance: 'training',
  marketing: 'vision',
  productivity: 'other',
  plugins: 'agents',
  robotics: 'hardware',
};
const VIEWS = [
  { id: 'all', label: 'All' },
  { id: 'skill', label: 'Skills' },
  { id: 'guide', label: 'Visual guides' },
  { id: 'saved', label: 'Saved' },
] as const;
const PAGE_SIZE = 8;
const control = cn('h-10 rounded-xl border border-border bg-card px-3 text-sm hover:bg-muted', focus);
const action = cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#0B1424]/90 text-white hover:bg-[#0B1424]', focus);

function LibraryCard({ item, saved, onSave, onOpen }: {
  item: LibraryItem;
  saved: boolean;
  onSave: () => void;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const { value } = item;
  const guide = item.kind === 'guide' ? item.value : null;
  const skill = item.kind === 'skill' ? item.value : null;
  const category = item.kind === 'guide' ? item.value.field : SKILL_CATEGORIES[item.value.category].label;
  const cover = item.kind === 'guide' ? pic(item.value.image) : `/github/previews/cat-${SKILL_COVERS[item.value.category]}.webp`;
  const Icon = skill ? CATEGORY_ICONS[skill.category] : null;

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/60 focus-within:border-primary">
      <div className="relative aspect-[2/1] overflow-hidden bg-[#0B1424]">
        <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/30" aria-hidden="true" />
        {Icon && <Icon className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-md sm:h-10 sm:w-10" aria-hidden="true" />}
        <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-[#0B1424]/90 px-2 py-1 text-[11px] font-semibold text-white sm:left-3 sm:top-3">
          {guide ? 'Visual guide' : 'Skill'}
        </span>
        <div className="absolute bottom-2 right-2 z-10 flex gap-1">
          {guide && <SaveButton className="h-9 w-9 rounded-lg bg-[#0B1424]/90 text-white hover:bg-[#0B1424] hover:text-white" on={saved} name={value.name} onClick={onSave} />}
          {skill?.install && <span className="grid place-items-center rounded-lg bg-[#0B1424]/90"><CopyButton text={skill.install} label={`Copy the install command for ${value.name}`} /></span>}
          {skill && (
            <a href={skill.url} target="_blank" rel="noreferrer" aria-label={`Open the source for ${value.name}`} className={action}>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <h3 className="text-[15px] font-bold leading-tight sm:text-lg">
          <button type="button" aria-label={`Open ${value.name}`} onClick={(e) => onOpen(e.currentTarget)}
            className={cn('line-clamp-2 text-left [overflow-wrap:anywhere] after:absolute after:inset-0 group-hover:underline', focus)}>{value.name}</button>
        </h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">{item.kind === 'guide' ? item.value.line : item.value.what}</p>
        <div className="mt-auto flex min-w-0 items-center justify-between gap-1 border-t border-border/60 pt-2">
          <span className="truncate text-[11px] font-medium text-muted-foreground" title={category}>{category}</span>
          {skill && <AgentBadges agents={skill.agents} />}
          {guide?.before && <span className="shrink-0 text-[11px] font-medium text-primary">Compare</span>}
        </div>
      </div>
    </article>
  );
}

function AgentBadges({ agents }: { agents: Agent[] }) {
  return (
    <span className="flex shrink-0 gap-0.5" aria-label={`Works with ${agents.map((agent) => AGENT_LABEL[agent]).join(', ')}`}>
      {agents.map((agent) => (
        <span key={agent} title={AGENT_LABEL[agent]} className="grid h-5 w-5 place-items-center rounded-full bg-white">
          <AgentMark agent={agent} size={13} />
        </span>
      ))}
    </span>
  );
}

function AiSkillsView() {
  const [params, setParams] = useSearchParams();
  const legacyField = params.get('field');
  const view = VIEWS.find(({ id }) => id === params.get('view'))?.id ?? (legacyField ? 'guide' : 'all');
  const query = params.get('q') ?? '';
  const topic = params.get('topic') ?? (legacyField ? `guide:${legacyField}` : '');
  const agent = params.get('agent') as Agent | null;
  const [openGuide, setOpenGuide] = useState<AtlasEntry | null>(null);
  const [openSkill, setOpenSkill] = useState<SkillItem | null>(null);
  const { saved, toggle } = useSaved();
  const searchRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const openedFrom = useRef<HTMLButtonElement | null>(null);
  const custom = useCustomSkills();
  const topSkills = useSkillsSh();
  const { rows: own } = useMySubmissions('skill');
  const [adding, setAdding] = useState(false);
  const gate = useAddGate();
  useOpenOnAddParam(() => setAdding(true));

  // Recently published skills are easy to find. Built-in skills keep their original data on duplicate links.
  const shared = useMemo(() => {
    const known = new Set(AI_SKILLS.map((s) => linkKey(s.url)));
    return [...custom.filter((s) => !known.has(linkKey(s.url))), ...AI_SKILLS];
  }, [custom]);
  const skills = useMemo<SkillItem[]>(() => {
    if (!own.length) return shared;
    const known = new Set(shared.map((s) => linkKey(s.url)));
    const status = new Map(own.map((s) => [linkKey(s.url), s.status]));
    return [
      ...shared.map((s) => ({ ...s, mine: status.get(linkKey(s.url)) })),
      ...own.filter((s) => !known.has(linkKey(s.url))).map((s) => ({ ...toAiSkill(s), mine: s.status })),
    ];
  }, [shared, own]);
  const set = (changes: Record<string, string>, replace = false) => {
    const next = new URLSearchParams(params);
    next.delete('field');
    for (const [key, value] of Object.entries({ page: '', topic, ...changes })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace, preventScrollReset: true });
  };

  const pickView = (id: typeof view) => set({
    view: id === 'all' ? '' : id,
    topic: '',
    agent: '',
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (target?.isContentEditable || target?.closest('input, textarea, select, [role="dialog"]')) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [topicKind, topicName] = topic.split(':');
  const showSkills = view !== 'guide' && view !== 'saved' && topicKind !== 'guide';
  const showGuides = view !== 'skill' && topicKind !== 'skill' && !agent;
  const skillItems: Extract<LibraryItem, { kind: 'skill' }>[] = showSkills
    ? [...skills].sort((a, b) => Number(!!b.mine) - Number(!!a.mine))
        .filter((skill) => (!agent || skill.agents.includes(agent)) &&
          (topicKind !== 'skill' || (topicName === 'designers' ? skill.fromPost : skill.category === topicName)))
        .map((value) => ({ kind: 'skill', value }))
    : [];
  const guideItems: LibraryItem[] = showGuides
    ? ENTRIES.filter((guide) => (view !== 'saved' || saved.includes(guide.id)) &&
        (topicKind !== 'guide' || guide.field === topicName))
        .map((value) => ({ kind: 'guide', value }))
    : [];
  // Lead with a variety of categories when browsing the whole library.
  const seen = new Set<string>();
  const firstSkills: LibraryItem[] = [];
  const otherSkills: LibraryItem[] = [];
  for (const item of skillItems) {
    const category = item.value.category;
    const list = !topic && !query && !item.value.mine && seen.has(category) ? otherSkills : firstSkills;
    list.push(item);
    seen.add(category);
  }
  const orderedSkills = [...firstSkills, ...otherSkills];
  const mixedCount = Math.min(orderedSkills.length, guideItems.length);
  const items = [
    ...orderedSkills.slice(0, mixedCount).flatMap((skill, index) => [guideItems[index], skill]),
    ...guideItems.slice(mixedCount),
    ...orderedSkills.slice(mixedCount),
  ];
  const results = searchItems(query, items, (item) => item.kind === 'guide'
    ? { names: [item.value.name], text: [item.value.field, item.value.line, item.value.about, item.value.prompt] }
    : { repo: item.value.repo, names: [item.value.name], text: [item.value.what, item.value.bestFor, item.value.publisher, SKILL_CATEGORIES[item.value.category].label] });

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1));
  const goTo = (next: number) => {
    set({ page: String(next) });
    headerRef.current?.scrollIntoView({ block: 'start' });
  };
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    if (openedFrom.current?.isConnected) openedFrom.current.focus();
    else searchRef.current?.focus();
  };
  const showItem = (item: LibraryItem, trigger: HTMLButtonElement) => {
    openedFrom.current = trigger;
    if (item.kind === 'guide') setOpenGuide(item.value);
    else setOpenSkill(item.value);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-5 sm:px-8 sm:pt-7">
      <header ref={headerRef} className="flex flex-wrap items-center gap-3 sm:gap-4">
        <div className="mr-auto flex items-center gap-2.5">
          <AgentCycle size={38} />
          <h1 className="text-[1.65rem] font-bold leading-tight tracking-tight sm:text-[1.85rem]">AI Skills</h1>
        </div>
        <form role="search" onSubmit={(e) => e.preventDefault()} className="order-last flex h-10 w-full items-center gap-2 rounded-xl border border-border bg-card px-3 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring sm:order-none sm:w-64">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <label className="sr-only" htmlFor="skill-search">Search skills and visual guides</label>
          <input id="skill-search" ref={searchRef} type="search" autoComplete="off" value={query} placeholder="Search skills and guides"
            className="min-w-0 flex-1 appearance-none bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
            onChange={(e) => set({ q: e.target.value }, true)} />
          {query ? (
            <button type="button" aria-label="Clear search" className={cn('grid h-7 w-7 place-items-center rounded-md hover:bg-muted', focus)} onClick={() => {
              set({ q: '' }, true);
              searchRef.current?.focus();
            }}><X className="h-4 w-4" aria-hidden="true" /></button>
          ) : <kbd aria-hidden="true" className="hidden rounded border border-border px-1.5 font-sans text-xs text-muted-foreground md:block">/</kbd>}
        </form>
        <button type="button" onClick={() => gate(ADD_PATH.skill, () => setAdding(true))}
          className={cn('inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-foreground px-3 text-xs font-semibold text-background hover:opacity-90 sm:text-sm', focus)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a skill
        </button>
      </header>

      <section aria-label="Browse skills and guides" className="mt-4 sm:mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border pb-3">
          <div role="group" aria-label="Entry type" className="flex max-w-full items-center gap-0.5 rounded-xl border border-border bg-muted/55 p-0.5">
            {VIEWS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={id === view} onClick={() => pickView(id)}
                className={cn('inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-semibold sm:px-3 sm:text-sm',
                  id === view ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-card hover:text-foreground', focus)}>
                {id === 'saved' && <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
                {label}
              </button>
            ))}
          </div>

          <div className="flex min-w-0 max-w-full items-center gap-2">
            <label className="relative min-w-0">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">Topic</span>
              <select value={topic} className={cn(control, 'max-w-full pl-9 sm:max-w-52')} onChange={(e) => set({
                topic: e.target.value,
                ...(e.target.value.startsWith('guide:') ? { agent: '' } : {}),
              })}>
                <option value="">All topics</option>
                {(view === 'all' || view === 'skill') && (
                  <optgroup label="Skills">
                    <option value="skill:designers">Designer’s picks</option>
                    {Object.entries(SKILL_CATEGORIES).map(([key, { label }]) => <option key={key} value={`skill:${key}`}>{label}</option>)}
                  </optgroup>
                )}
                {view !== 'skill' && (
                  <optgroup label="Visual guides">
                    {FIELDS.map((field) => <option key={field} value={`guide:${field}`}>{field}</option>)}
                  </optgroup>
                )}
              </select>
            </label>
            {showSkills && (
              <label className="shrink-0">
                <span className="sr-only">Agent</span>
                <select value={agent ?? ''} className={control} onChange={(e) => set({ agent: e.target.value })}>
                  <option value="">All agents</option>
                  {AGENTS.map((a) => <option key={a} value={a}>{AGENT_LABEL[a]}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>

        <div className="flex min-h-9 items-center justify-between gap-3 text-xs text-muted-foreground">
          <p role="status">{results.length} {results.length === 1 ? 'result' : 'results'}</p>
          {(query || agent || topic) && (
            <button type="button" onClick={() => set({ q: '', topic: '', agent: '' })} className={cn('rounded-md px-2 py-1 font-semibold hover:bg-muted hover:text-foreground', focus)}>Clear filters</button>
          )}
        </div>

        {results.length ? (
          <div className="grid grid-cols-2 gap-2.5 min-[850px]:grid-cols-3 min-[1200px]:grid-cols-4 sm:gap-4">
            {results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((item) => (
              <LibraryCard key={item.kind === 'guide' ? `guide:${item.value.id}` : `skill:${item.value.url}:${item.value.name}`}
                item={item} saved={item.kind === 'guide' && saved.includes(item.value.id)}
                onSave={() => { if (item.kind === 'guide') toggle(item.value.id); }}
                onOpen={(trigger) => showItem(item, trigger)} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            {view === 'saved' && !saved.length ? 'Save a visual guide to find it here later.' : 'No results. Try another search or clear the filters.'}
          </p>
        )}

        {totalPages > 1 && (
          <nav aria-label="Results pages" className="mt-4 flex items-center justify-center gap-3">
            <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => goTo(page - 1)} className={cn(control, 'disabled:opacity-40')}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-sm tabular-nums text-muted-foreground">{page} of {totalPages}</span>
            <button type="button" aria-label="Next page" disabled={page === totalPages} onClick={() => goTo(page + 1)} className={cn(control, 'disabled:opacity-40')}>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </section>

      <MySubmissionsSection title="Your skills" items={own} className="mt-6" />

      <details className="mt-6 rounded-xl border border-border bg-card px-4 pb-1">
        <summary className={cn('cursor-pointer rounded-md py-3 text-sm font-semibold', focus)}>Installation help and skill sources</summary>
        {/* Install, terminal style: one card per agent. */}
        {SKILL_HOWTO.length > 0 && (
          <section className="mt-6" aria-labelledby="install-title">
            <h2 id="install-title" className="font-display text-2xl sm:text-3xl">Install a skill</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {SKILL_HOWTO.map((h) => (
                <div key={h.agent} className="flex flex-col rounded-[24px] bg-[#0B1424] p-5 text-white">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-white">
                      <AgentMark agent={h.agent} size={18} />
                    </span>
                    <h3 className="font-semibold">{h.title}</h3>
                  </div>
                  <ol className="mt-4 space-y-2 font-mono text-[12.5px] leading-relaxed text-[#a9e2ff]">
                    {h.steps.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="select-none text-white/35">{i + 1}</span>
                        <span className="min-w-0 break-words">{s}</span>
                      </li>
                    ))}
                  </ol>
                  <a
                    href={h.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={cn('mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-white hover:underline', focus)}
                  >
                    Official docs <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        {topSkills && topSkills.length > 0 && <SkillsShTop skills={topSkills} />}

        {SKILL_SOURCES.length > 0 && (
          <section className="mt-6 rounded-[28px] border border-border bg-card p-6" aria-labelledby="more-title">
            <h2 id="more-title" className="font-display text-2xl">Where to find more</h2>
            <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {SKILL_SOURCES.map((s) => (
                <li key={s.url} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted">
                    {s.agent === 'all' ? <Sparkles className="h-4 w-4" aria-hidden="true" /> : <AgentMark agent={s.agent} size={15} />}
                  </span>
                  <span className="min-w-0">
                    <a href={s.url} target="_blank" rel="noreferrer" className={cn('font-semibold hover:underline', focus)}>{s.name}</a>
                    <span className="block text-sm text-muted-foreground">{s.what}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </details>

      <AtlasPreview open={openGuide} saved={saved} toggle={toggle} onSelect={setOpenGuide} onClose={() => setOpenGuide(null)} onCloseAutoFocus={restoreFocus} />
      <Dialog open={!!openSkill} onOpenChange={(shown) => { if (!shown) setOpenSkill(null); }}>
        {openSkill && (
          <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl" onCloseAutoFocus={restoreFocus}>
            <div className="flex items-center gap-2 pr-8 text-sm text-muted-foreground">
              <PublisherAvatar skill={openSkill} />
              <span>{openSkill.publisher}{openSkill.official ? ' · Official' : ''}{openSkill.mine ? ` · Yours: ${STATUS_LABEL[openSkill.mine]}` : ''}</span>
              <AgentBadges agents={openSkill.agents} />
            </div>
            <DialogTitle className="pr-6 text-2xl font-bold [overflow-wrap:anywhere]">{openSkill.name}</DialogTitle>
            <DialogDescription className="text-sm [overflow-wrap:anywhere]">{openSkill.what}</DialogDescription>
            {openSkill.bestFor && <p className="text-sm [overflow-wrap:anywhere]"><strong>Best for</strong> {openSkill.bestFor}</p>}
            {openSkill.install && (
              <div className="flex items-start gap-2 rounded-xl bg-[#0B1424] p-3 text-white">
                <code className="min-w-0 flex-1 whitespace-pre-wrap text-xs [overflow-wrap:anywhere]">{openSkill.install}</code>
                <CopyButton text={openSkill.install} label={`Copy the install command for ${openSkill.name}`} />
              </div>
            )}
            <a href={openSkill.url} target="_blank" rel="noreferrer" className={cn('inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary hover:underline', focus)}>
              Open the source <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </DialogContent>
        )}
      </Dialog>
      {adding && <SubmissionDialog kind="skill" onClose={() => setAdding(false)} />}
    </div>
  );
}

export default function AiSkills() {
  return (
    <AppLayout contribute={false}>
      <AiSkillsView />
    </AppLayout>
  );
}
