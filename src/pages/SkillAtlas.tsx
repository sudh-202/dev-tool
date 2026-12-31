import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Maximize2, Search } from 'lucide-react';
import { Compare, CopyButton, SaveButton, useSaved } from '@/components/atlas/parts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ENTRIES, FIELDS, pic, type AtlasEntry } from '@/data/skillAtlas';
import { cn } from '@/lib/utils';

export default function SkillAtlas() {
  const [params, setParams] = useSearchParams();
  const field = params.get('field') ?? '';
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<AtlasEntry | null>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const { saved, toggle } = useSaved();

  const words = query.trim().toLowerCase();
  const shown = ENTRIES.filter(
    (e) => (!field || e.field === field) && (!onlySaved || saved.includes(e.id)) && (!words || `${e.name} ${e.line} ${e.field} ${e.about}`.toLowerCase().includes(words))
  );
  const chip = (on: boolean) => cn('h-9 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-medium', on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:bg-muted');

  return (
    <>
      <section id="visual-examples" className="scroll-mt-20" aria-labelledby="atlas-title">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0077a6] dark:text-[#7fd4ff]">Visual guides</p><h2 id="atlas-title" className="mt-1 font-display text-2xl sm:text-3xl">See skills in action</h2></div><span className="text-sm text-muted-foreground">{ENTRIES.length} examples</span></div>
        <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-lg font-semibold">See what a skill or a prompt word changes, then copy it.</p>
            <p className="mt-1 text-sm text-muted-foreground">For AI video, game scenes and pictures. Example pictures are AI-generated.</p>
          </div>
          <div className="hidden gap-2 sm:flex" aria-hidden="true">
            {['frame', 'room', 'volumetric-light', 'cel-shading'].map((n) => (
              <img key={n} src={pic(n)} alt="" className="h-16 w-24 rounded-lg object-cover" />
            ))}
          </div>
        </div>

        <label className="relative mt-4 block">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Search visual guides" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a skill or describe an effect" className="h-11 w-full rounded-full border border-border bg-card pl-11 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </label>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] [scrollbar-color:hsl(var(--border))_transparent]">
          {['', ...FIELDS].map((f) => (
            <button key={f} type="button" aria-pressed={field === f} onClick={() => setParams(f ? { field: f } : {})} className={chip(field === f)}>
              {f || 'All'}
            </button>
          ))}
          <button type="button" aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)} className={chip(onlySaved)}>
            Saved {saved.length}
          </button>
        </div>

        {FIELDS.map((f) => {
          const list = shown.filter((e) => e.field === f);
          if (!list.length) return null;
          return (
            <section key={f} className="mt-8">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-semibold">{f}</h2>
                {!field && (
                  <button type="button" onClick={() => setParams({ field: f })} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
                    See all {list.length} <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {list.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => setOpen(e)} className="group block w-full overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Open ${e.name}`}>
                      <img src={pic(e.image)} alt="" loading="lazy" className="aspect-video w-full object-cover transition-transform group-hover:scale-[1.03]" />
                    </button>
                    <div className="mt-2 flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{e.name}</h3>
                      <SaveButton on={saved.includes(e.id)} name={e.name} onClick={() => toggle(e.id)} />
                    </div>
                    <p className="text-sm text-muted-foreground">{e.line}</p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!shown.length && <p className="mt-8 text-muted-foreground">Nothing matches. Try another word.</p>}
      </section>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        {open && (
          <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto rounded-2xl">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-primary">{open.field}</span> › {open.skill ? 'Skill' : 'Prompt word'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <DialogTitle className="font-display text-3xl">{open.name}</DialogTitle>
              <Link to={`/skill-atlas/${open.id}`} aria-label="Open the full page" className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                <Maximize2 className="h-4 w-4" />
              </Link>
              <SaveButton on={saved.includes(open.id)} name={open.name} onClick={() => toggle(open.id)} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                {open.before ? <Compare key={open.id} before={open.before} after={open.image} labels={open.labels!} /> : <img src={pic(open.image)} alt="" className="aspect-video w-full rounded-2xl object-cover" />}
                <p className="mt-2 text-center text-xs text-muted-foreground">{open.before ? 'Drag to compare · AI-generated pictures' : 'AI-generated picture'}</p>
              </div>
              <div className="space-y-3">
                <DialogDescription className="text-[15px]">{open.about}</DialogDescription>
                <div className="rounded-xl bg-muted p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">Example prompt</p>
                    <CopyButton text={open.prompt} />
                  </div>
                  <p className="mt-2 text-sm">{open.prompt}</p>
                </div>
              </div>
            </div>
            <div>
              <p className="font-semibold">Keep exploring</p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[...ENTRIES.filter((e) => e.field === open.field && e !== open), ...ENTRIES.filter((e) => e.field !== open.field)].slice(0, 4).map((e) => (
                  <button key={e.id} type="button" onClick={() => setOpen(e)} className="text-left">
                    <img src={pic(e.image)} alt="" loading="lazy" className="aspect-video w-full rounded-lg object-cover" />
                    <span className="mt-1 block text-sm font-medium">{e.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
