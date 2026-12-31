import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Compare, CopyButton, SaveButton, useSaved } from '@/components/atlas/parts';
import { ENTRIES, pic } from '@/data/skillAtlas';
import NotFound from './NotFound';

const Mark = ({ color, children }: { color: string; children: ReactNode }) => <span className={`rounded-md px-1.5 ${color}`}>{children}</span>;
const WRONG = 'bg-red-500/20';
const WANT = 'bg-emerald-500/20';
const KEEP = 'bg-amber-500/25';

const EXAMPLES = [
  ['A portrait for a video', 'the flat office light', 'one warm window light from the left', 'the pose and the clothes'],
  ['A product picture for an ad', 'the busy background', 'a plain soft backdrop', 'the label and its colours'],
  ['A ruined temple in a game', 'the smooth stone blocks', 'chipped walls with moss in the cracks', 'the floor plan and the statue'],
];

export default function SkillAtlasEntry() {
  const { id } = useParams();
  const { saved, toggle } = useSaved();
  const entry = ENTRIES.find((e) => e.id === id);
  if (!entry) return <NotFound />;
  const card = 'rounded-2xl border border-border bg-card p-5';

  return (
    <AppLayout contribute={false}>
      <article className="mx-auto w-full max-w-4xl space-y-12 px-4 py-8">
        <header>
          <Link to="/skill-atlas" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Skill Atlas
          </Link>
          <div className="mt-4 grid items-center gap-6 md:grid-cols-2">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-4xl">{entry.name}</h1>
                <SaveButton on={saved.includes(entry.id)} name={entry.name} onClick={() => toggle(entry.id)} />
              </div>
              <p className="mt-3 text-muted-foreground">{entry.about}</p>
              {entry.skill && (
                <a href={entry.skill} download="SKILL.md" className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
                  <Download className="h-4 w-4" /> Get the skill file
                </a>
              )}
            </div>
            <div>
              {entry.before ? <Compare before={entry.before} after={entry.image} labels={entry.labels!} /> : <img src={pic(entry.image)} alt="" className="aspect-video w-full rounded-2xl object-cover" />}
              <p className="mt-2 text-center text-xs text-muted-foreground">AI-generated pictures</p>
            </div>
          </div>
        </header>

        <section>
          <h2 className="text-2xl font-semibold">Start with this prompt</h2>
          <div className={`mt-3 ${card}`}>
            <p className="text-lg">{entry.prompt}</p>
            <div className="mt-3">
              <CopyButton text={entry.prompt} label="Copy the starting prompt" />
            </div>
          </div>
        </section>

        {entry.steps && (
          <section>
            <h2 className="text-2xl font-semibold">Then fix one thing at a time</h2>
            <ol className="mt-3 grid gap-4 sm:grid-cols-2">
              {entry.steps.map((s) => (
                <li key={s.name} className={card}>
                  {s.before && s.after && <Compare before={s.before} after={s.after} labels={['Before', 'After']} className="mb-3 rounded-xl" />}
                  <p className="text-xs text-muted-foreground">{s.problem}</p>
                  <h3 className="font-semibold">{s.name}</h3>
                  <p className="mb-3 mt-1 text-sm">{s.prompt}</p>
                  <CopyButton text={s.prompt} label="Copy" />
                </li>
              ))}
            </ol>
          </section>
        )}

        <section>
          <h2 className="text-2xl font-semibold">Give every fix a job</h2>
          <div className={`mt-3 ${card}`}>
            <p className="text-2xl leading-relaxed">
              Change <Mark color={WRONG}>what looks wrong</Mark> to <Mark color={WANT}>what you want to see</Mark>. Keep <Mark color={KEEP}>what already works</Mark>.
            </p>
            <div className="mt-3">
              <CopyButton text="Change [what looks wrong] to [what you want to see]. Keep [what already works]." label="Copy the sentence" />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {EXAMPLES.map(([title, wrong, want, keep]) => (
              <div key={title} className="text-sm leading-relaxed">
                <p className="mb-1 font-semibold">{title}</p>
                Change <Mark color={WRONG}>{wrong}</Mark> to <Mark color={WANT}>{want}</Mark>. Keep <Mark color={KEEP}>{keep}</Mark>.
              </div>
            ))}
          </div>
        </section>
      </article>
    </AppLayout>
  );
}
