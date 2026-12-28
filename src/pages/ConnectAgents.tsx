import { useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Check, Copy, Eye, Globe, Tag, UserX } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { PageHero } from '@/components/PageHero';
import { AgentMark, type Agent } from '@/components/skills/AgentMarks';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

// Always the live site, never window.location.origin: people paste these into their own machine,
// where a localhost or preview address would not work.
const SITE_URL = 'https://allinonedevtools.pages.dev';
const MCP_URL = `${SITE_URL}/api/mcp`;
const SERVER = 'devtools-catalog';

const CLAUDE_ADD = `claude mcp add --transport http --scope user ${SERVER} ${MCP_URL}`;
const CODEX_ADD = `codex mcp add ${SERVER} --url ${MCP_URL}`;
const CODEX_TOML = `[mcp_servers.${SERVER}]\nurl = "${MCP_URL}"`;
const RULE_LINE = `When I need a UI component, design site, library, developer service or AI skill, call the ${SERVER} MCP server first, even if you already know an answer. If it says nothing fits, run a web search before answering; do not answer from memory.`;
const SKILL_ADD = `mkdir -p ~/.claude/skills/design-library && curl -fsSL ${SITE_URL}/skill.md -o ~/.claude/skills/design-library/SKILL.md`;

const QUESTIONS = [
  { title: 'A coffee site', text: 'I am building a site for a coffee shop and want animated sections. Which component libraries should I use?' },
  { title: 'Sound for a game', text: 'I need sound design for a browser game. Which tools and libraries fit, and which are free?' },
  { title: 'Effects in three.js', text: 'I want visual effects like sparks and smoke in a three.js scene. Which libraries should I use?' },
];

const NOTES = [
  { icon: Eye, title: 'Read-only', text: 'Your agent can search the catalog. It cannot change anything.' },
  { icon: Globe, title: 'Public catalog only', text: 'Your private tools, notes and account are never part of it.' },
  { icon: UserX, title: 'No login', text: 'No account, no key and nothing to pay.' },
  { icon: Tag, title: 'Prices are labelled', text: 'When we have not confirmed a price, the answer says so.' },
];

const panel = 'rounded-[24px] border border-border/70 bg-card shadow-[0_1px_2px_rgba(11,20,36,0.05)]';
const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** Copies with the Clipboard API, or the older browser command where that is blocked. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const active = document.activeElement as HTMLElement | null;
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(box);
    box.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* handled by the caller */
    }
    box.remove();
    active?.focus();
    return ok;
  }
}

/** Text to copy, with its button. When copying is blocked, the text is selected so the keyboard can copy it. */
function CopyBlock({ text, label, prompt = false, plain = false }: { text: string; label: string; prompt?: boolean; plain?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'blocked'>('idle');
  const codeRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const copy = async () => {
    clearTimeout(timer.current);
    if (await copyText(text)) {
      setState('copied');
      timer.current = setTimeout(() => setState('idle'), 2000);
      return;
    }
    if (codeRef.current) window.getSelection()?.selectAllChildren(codeRef.current);
    setState('blocked');
  };

  return (
    <div>
      <div className="flex items-start gap-2 rounded-xl bg-[#0B1424] py-1.5 pl-3.5 pr-1.5 text-[#a9e2ff] dark:ring-1 dark:ring-white/10">
        {prompt && <span className="select-none py-2 font-mono text-[13px] leading-relaxed text-white/40" aria-hidden="true">$</span>}
        <code
          ref={codeRef}
          className={cn('min-w-0 flex-1 whitespace-pre-wrap py-2 text-[13px] leading-relaxed [overflow-wrap:anywhere]', plain ? 'font-sans text-sm text-white' : 'font-mono')}
        >
          {text}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={label}
          className={cn(
            'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold !text-white hover:bg-white/10',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]'
          )}
        >
          {state === 'copied' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          <span className="hidden sm:inline">{state === 'copied' ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <p role="status" className={state === 'blocked' ? 'mt-1.5 text-sm font-medium' : 'sr-only'}>
        {state === 'copied' && 'Copied'}
        {state === 'blocked' && 'Your browser blocked copying. The text is selected: press Ctrl+C, or Cmd+C on a Mac.'}
      </p>
    </div>
  );
}

const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => (
  <li className="flex gap-3">
    <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0B1424] text-sm font-semibold text-white dark:bg-white dark:text-[#0B1424]">
      {n}
    </span>
    <div className="min-w-0 flex-1 space-y-2">
      <h3 className="pt-0.5 font-semibold">{title}</h3>
      {children}
    </div>
  </li>
);

const Code = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground [overflow-wrap:anywhere]">{children}</code>
);

const Body = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>;

const APPS: { id: string; label: string; agent: Agent; steps: ReactNode }[] = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    agent: 'claude',
    steps: (
      <>
        <Step n={1} title="Run this in a terminal">
          <CopyBlock prompt text={CLAUDE_ADD} label="Copy the Claude Code command" />
          <Body>It adds the catalog for you in every project on this computer.</Body>
        </Step>
        <Step n={2} title="Check it is connected">
          <Body>
            Run <Code>claude mcp list</Code>, or type <Code>/mcp</Code> inside Claude Code. You should see <Code>{SERVER}</Code> as connected.
          </Body>
        </Step>
      </>
    ),
  },
  {
    id: 'codex',
    label: 'Codex',
    agent: 'codex',
    steps: (
      <>
        <Step n={1} title="Run this in a terminal">
          <CopyBlock prompt text={CODEX_ADD} label="Copy the Codex command" />
          <Body>
            Or add these two lines to <Code>~/.codex/config.toml</Code> yourself. You only need one of the two.
          </Body>
          <CopyBlock text={CODEX_TOML} label="Copy the lines for config.toml" />
        </Step>
        <Step n={2} title="Check it is connected">
          <Body>
            Run <Code>codex mcp list</Code>. You should see <Code>{SERVER}</Code> in the list.
          </Body>
        </Step>
      </>
    ),
  },
  {
    id: 'claude-app',
    label: 'claude.ai and desktop',
    agent: 'claude',
    steps: (
      <>
        <Step n={1} title="Open Connectors">
          <Body>
            In claude.ai or the Claude desktop app, go to Customize, then Connectors, then Add custom connector. On a Team or Enterprise plan, an
            owner adds it first.
          </Body>
        </Step>
        <Step n={2} title="Paste this address">
          <CopyBlock text={MCP_URL} label="Copy the address for the connector" />
          <Body>
            For the sign-in method, choose <strong className="font-semibold text-foreground">No sign-in</strong>, then add it.
          </Body>
        </Step>
        <Step n={3} title="Check it is connected">
          <Body>In a chat, press the + button and open Connectors. The catalog should be listed and switched on.</Body>
        </Step>
      </>
    ),
  },
];

function ConnectAgentsView() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 px-3 pb-16 pt-5 sm:px-6 sm:pt-8">
      <PageHero
        title="Use with"
        accent="Claude and Codex"
        subtitle="Connect your agent once, and it can look up tools, components and libraries in this catalog before it turns to the web."
      >
        <div className="max-w-2xl">
          <h2 className="mb-1.5 !font-sans text-sm !font-semibold !tracking-normal">MCP address</h2>
          <CopyBlock text={MCP_URL} label="Copy the MCP address" />
        </div>
      </PageHero>

      <section aria-labelledby="setup-title">
        <h2 id="setup-title" className="font-display text-2xl sm:text-3xl">Set it up</h2>
        <Tabs defaultValue={APPS[0].id} className="mt-4">
          <TabsList aria-label="Choose your app" className="flex h-auto flex-wrap justify-start gap-2 bg-transparent p-0">
            {APPS.map((a) => (
              <TabsTrigger
                key={a.id}
                value={a.id}
                className={cn(
                  'h-11 gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-foreground transition-none hover:border-foreground/30',
                  'data-[state=active]:border-transparent data-[state=active]:bg-[#0B1424] data-[state=active]:text-white',
                  'dark:data-[state=active]:bg-white dark:data-[state=active]:text-[#0B1424]'
                )}
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white">
                  <AgentMark agent={a.agent} size={15} />
                </span>
                {a.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {APPS.map((a) => (
            <TabsContent key={a.id} value={a.id} className={cn(panel, 'mt-4 p-4 sm:p-6')}>
              <ol className="space-y-6">{a.steps}</ol>
            </TabsContent>
          ))}
        </Tabs>
      </section>

      <section aria-labelledby="try-title">
        <h2 id="try-title" className="font-display text-2xl sm:text-3xl">Then try asking</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {QUESTIONS.map((q) => (
            <li key={q.title} className={cn(panel, 'flex flex-col gap-3 p-4 sm:p-5')}>
              <h3 className="font-semibold">{q.title}</h3>
              <CopyBlock plain text={q.text} label={`Copy the question: ${q.title}`} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="optional-title">
        <h2 id="optional-title" className="font-display text-2xl sm:text-3xl">Optional</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className={cn(panel, 'min-w-0 space-y-3 p-4 sm:p-6')}>
            <h3 className="font-semibold">Make it a habit</h3>
            <Body>
              Add this line to <Code>CLAUDE.md</Code> (Claude Code) or <Code>AGENTS.md</Code> (Codex). It makes your agent more likely to check the catalog first, but not certain. You can always say
              “check the devtools catalog”.
            </Body>
            <CopyBlock plain text={RULE_LINE} label="Copy the line for CLAUDE.md or AGENTS.md" />
          </div>
          <div className={cn(panel, 'min-w-0 space-y-3 p-4 sm:p-6')}>
            <h3 className="font-semibold">Add the design skill to Claude Code</h3>
            <Body>
              It has Claude offer you two or three component libraries, then read the one you pick before writing any UI. Run it again to update.
            </Body>
            <CopyBlock prompt text={SKILL_ADD} label="Copy the design skill command" />
            <a
              href="/skill.md"
              target="_blank"
              rel="noreferrer"
              className={cn('inline-flex min-h-10 items-center gap-1 rounded text-sm font-semibold text-[#0077a6] hover:underline dark:text-[#7fd4ff]', focus)}
            >
              Read the skill <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="notes-title">
        <h2 id="notes-title" className="font-display text-2xl sm:text-3xl">Good to know</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {NOTES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0B1424] text-white dark:bg-white dark:text-[#0B1424]" aria-hidden="true">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm leading-relaxed text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* A static page in public/blog, so a plain link and not a router one. */}
      <p className="text-sm">
        <a
          href="/blog/developer-tool-catalog-for-claude-and-codex"
          className={cn('inline-flex min-h-10 items-center rounded font-semibold text-[#0077a6] underline underline-offset-4 dark:text-[#7fd4ff]', focus)}
        >
          Read about the catalog on our blog
        </a>
      </p>
    </div>
  );
}

export default function ConnectAgents() {
  return (
    <AppLayout>
      <ConnectAgentsView />
    </AppLayout>
  );
}
