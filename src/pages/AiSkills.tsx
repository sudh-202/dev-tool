import { useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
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
import SkillAtlas from './SkillAtlas';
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
const ink = 'bg-[#0B1424] text-white dark:bg-white dark:text-[#0B1424]';
const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={done ? 'Copied' : label}
      onClick={() => {
        void navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1600);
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

function SkillCard({ skill }: { skill: SkillItem }) {
  return (
    <article className="flex min-w-0 flex-col rounded-[24px] border border-border/70 bg-card p-5 shadow-[0_1px_2px_rgba(11,20,36,0.05)]">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <PublisherAvatar skill={skill} />
        <span className="min-w-0 truncate font-semibold text-foreground">{skill.publisher}</span>
        {skill.official && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#00A8E8]/12 px-2 py-0.5 font-semibold text-[#0077a6] dark:text-[#7fd4ff]">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Official
          </span>
        )}
        <span className="ml-auto flex items-center gap-1" aria-label={`Works with ${skill.agents.map((a) => AGENT_LABEL[a]).join(', ')}`}>
          {skill.agents.map((a) => (
            <span key={a} title={AGENT_LABEL[a]} className="grid h-6 w-6 place-items-center rounded-full bg-muted/70">
              <AgentMark agent={a} size={14} />
            </span>
          ))}
        </span>
      </div>

      {skill.mine && (
        <span className="mt-3 self-start rounded-full bg-[#F5B83D] px-2.5 py-1 text-xs font-semibold text-[#0B1424]">Yours · {STATUS_LABEL[skill.mine]}</span>
      )}
      <h3 className="mt-3 text-lg font-bold leading-snug [overflow-wrap:anywhere]">
        <a href={skill.url} target="_blank" rel="noreferrer" className={cn('rounded hover:underline', focus)}>
          {skill.name}
        </a>
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-foreground/80 [overflow-wrap:anywhere]">{skill.what}</p>
      <p className="mt-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">Best for {skill.bestFor.charAt(0).toLowerCase() + skill.bestFor.slice(1)}</p>

      <div className="mt-auto pt-4">
        {skill.install ? (
          <div className="flex items-start gap-2 rounded-xl bg-[#0B1424] py-1 pl-3 pr-1 font-mono text-[12px] leading-relaxed text-[#a9e2ff]">
            <code className="min-w-0 flex-1 py-1.5 [overflow-wrap:anywhere]">
              {skill.install.split('\n').filter(Boolean).map((line, i) => (
                <span key={i} className="block">
                  <span className="select-none text-white/40" aria-hidden="true">$ </span>
                  {line}
                </span>
              ))}
            </code>
            <CopyButton text={skill.install} label={`Copy the install command for ${skill.name}`} />
          </div>
        ) : (
          <a
            href={skill.url}
            target="_blank"
            rel="noreferrer"
            className={cn('inline-flex items-center gap-1 text-sm font-semibold text-[#0077a6] hover:underline dark:text-[#7fd4ff]', focus)}
          >
            Open the source <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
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

function AiSkillsView() {
  const [query, setQuery] = useState('');
  const [agent, setAgent] = useState<Agent | ''>('');
  const [category, setCategory] = useState<SkillCategory | ''>('');
  const [postOnly, setPostOnly] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const custom = useCustomSkills();
  const topSkills = useSkillsSh();
  const { rows: own } = useMySubmissions('skill');
  const [adding, setAdding] = useState(false);
  const gate = useAddGate();
  useOpenOnAddParam(() => setAdding(true));

  // Built-in list first, then skills the owner added from the admin page (skipping any link
  // that is already in the built-in list), then your own.
  const shared = useMemo(() => {
    const known = new Set(AI_SKILLS.map((s) => linkKey(s.url)));
    return [...AI_SKILLS, ...custom.filter((s) => !known.has(linkKey(s.url)))];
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

  const categories = useMemo(
    () =>
      (Object.keys(SKILL_CATEGORIES) as SkillCategory[])
        .map((id) => ({ id, count: skills.filter((s) => s.category === id).length }))
        .filter((c) => c.count > 0),
    [skills]
  );

  const visible = useMemo(
    () =>
      searchItems(
        query,
        skills.filter((s) => (!agent || s.agents.includes(agent)) && (!category || s.category === category) && (!postOnly || s.fromPost)),
        (s) => ({ repo: s.repo, names: [s.name], text: [s.what, s.bestFor, s.publisher, SKILL_CATEGORIES[s.category].label] })
      ),
    [skills, query, agent, category, postOnly]
  );

  const filtered = !!(query.trim() || agent || category || postOnly);
  const postCount = skills.filter((s) => s.fromPost).length;
  const clear = () => {
    setQuery('');
    setAgent('');
    setCategory('');
    setPostOnly(false);
  };
  const jump = () => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-16 pt-6 sm:px-6 sm:pt-10">
      {/* Hero: a greeting and a composer, the way the assistants greet you. */}
      <section className="mx-auto max-w-3xl text-center" aria-labelledby="skills-title">
        <AgentCycle size={60} className="mx-auto rounded-2xl" />
        <h1 id="skills-title" className="mt-4 font-display text-4xl leading-[1.05] sm:text-5xl">AI Skills</h1>
        <p className="mx-auto mt-3 max-w-xl text-[15px] text-muted-foreground">
          Explore {shared.length} skills, plugins and extensions for your agents, plus visual guides that show ideas in action.
        </p>

        <form
          className="mt-7 rounded-[28px] border border-border bg-card p-3 text-left shadow-[0_12px_40px_-18px_rgba(11,20,36,0.35)] focus-within:border-[#00A8E8]"
          onSubmit={(e) => {
            e.preventDefault();
            jump();
          }}
          role="search"
        >
          <label htmlFor="skill-search" className="sr-only">Search skills</label>
          <input
            id="skill-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search skills, like “PDF”, “code review” or “SEO”"
            className="h-12 w-full bg-transparent px-3 text-[17px] placeholder:text-muted-foreground/80 focus:outline-none"
            autoComplete="off"
          />
          <div className="flex items-center gap-2 pt-1">
            <div role="group" aria-label="Agent" className="flex min-w-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={!agent}
                onClick={() => setAgent('')}
                className={cn('h-9 rounded-full px-3 text-sm font-semibold', !agent ? ink : 'bg-muted/70 text-foreground hover:bg-muted', focus)}
              >
                All agents
              </button>
              {AGENTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={agent === a}
                  onClick={() => setAgent(agent === a ? '' : a)}
                  className={cn(
                    'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold',
                    agent === a ? ink : 'bg-muted/70 text-foreground hover:bg-muted',
                    focus
                  )}
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-white">
                    <AgentMark agent={a} size={13} />
                  </span>
                  {AGENT_LABEL[a]}
                </button>
              ))}
            </div>
            <button type="submit" aria-label="Show results" className={cn('ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full', ink, focus)}>
              <ArrowUp className="h-5 w-5" />
            </button>
          </div>
        </form>

        <button
          type="button"
          onClick={() => gate(ADD_PATH.skill, () => setAdding(true))}
          className={cn('mt-4 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold', ink, focus)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a skill
        </button>

        {/* Starter chips, one per category. */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] [scrollbar-color:hsl(var(--border))_transparent] sm:justify-center sm:flex-wrap">
          {postCount > 0 && (
            <button
              type="button"
              aria-pressed={postOnly}
              onClick={() => { setPostOnly(!postOnly); jump(); }}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium',
                postOnly ? `${ink} border-transparent` : 'border-border bg-card hover:border-foreground/30',
                focus
              )}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Designer's {postCount}
            </button>
          )}
          {categories.map(({ id, count }) => {
            const Icon = CATEGORY_ICONS[id];
            const on = category === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => { setCategory(on ? '' : id); jump(); }}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium',
                  on ? `${ink} border-transparent` : 'border-border bg-card hover:border-foreground/30',
                  focus
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {SKILL_CATEGORIES[id].label}
                <span className="tabular-nums opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      <nav aria-label="Explore skills" className="mt-8 flex flex-wrap justify-center gap-2 border-b border-border pb-5 text-sm font-semibold">
        <a href="#visual-examples" className="rounded-full bg-muted px-4 py-2 hover:bg-muted/70">Visual guides</a>
        <a href="#skill-catalog" className="rounded-full bg-muted px-4 py-2 hover:bg-muted/70">Skill catalog</a>
        <a href="#install-title" className="rounded-full bg-muted px-4 py-2 hover:bg-muted/70">How to install</a>
      </nav>

      <div className="mt-10"><SkillAtlas /></div>

      {!filtered && <MySubmissionsSection title="Your skills" items={own} className="mt-10" />}

      <div id="skill-catalog" ref={resultsRef} className="scroll-mt-20" />

      {filtered ? (
        <section className="mt-14" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl sm:text-3xl">
              {visible.length} {visible.length === 1 ? 'skill' : 'skills'}
              {category && <span className="text-muted-foreground"> in {SKILL_CATEGORIES[category].label}</span>}
              {agent && <span className="text-muted-foreground"> for {AGENT_LABEL[agent]}</span>}
            </h2>
            <button type="button" onClick={clear} className={cn('inline-flex items-center gap-1 text-sm font-semibold hover:underline', focus)}>
              <X className="h-4 w-4" aria-hidden="true" /> Clear filters
            </button>
          </div>
          {visible.length === 0 ? (
            <p className="mt-6 rounded-[24px] border border-dashed border-border p-6 text-sm text-muted-foreground">
              No skills match. Try another word, or show all agents.
            </p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((s) => <SkillCard key={s.url + s.name} skill={s} />)}
            </div>
          )}
        </section>
      ) : (
        categories.map(({ id }) => {
          const Icon = CATEGORY_ICONS[id];
          const list = skills.filter((s) => s.category === id);
          return (
            <section key={id} className="mt-14" aria-labelledby={`cat-${id}`}>
              <div className="flex items-end gap-3">
                <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', ink)}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 id={`cat-${id}`} className="font-display text-2xl leading-none sm:text-3xl">
                    {SKILL_CATEGORIES[id].label} <span className="text-muted-foreground">{list.length}</span>
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{SKILL_CATEGORIES[id].blurb}</p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((s) => <SkillCard key={s.url + s.name} skill={s} />)}
              </div>
            </section>
          );
        })
      )}

      {/* Install, terminal style: one card per agent. */}
      {SKILL_HOWTO.length > 0 && (
        <section className="mt-14" aria-labelledby="install-title">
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

      {!filtered && topSkills && topSkills.length > 0 && <SkillsShTop skills={topSkills} />}

      {SKILL_SOURCES.length > 0 && (
        <section className="mt-16 rounded-[28px] border border-border bg-card p-6" aria-labelledby="more-title">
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
