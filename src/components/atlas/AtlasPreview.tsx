import { Link } from 'react-router-dom';
import { Maximize2 } from 'lucide-react';
import { Compare, CopyButton, SaveButton } from '@/components/atlas/parts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ENTRIES, pic, type AtlasEntry } from '@/data/skillAtlas';

export function AtlasPreview({ open, saved, toggle, onSelect, onClose, onCloseAutoFocus }: {
  open: AtlasEntry | null;
  saved: string[];
  toggle: (id: string) => void;
  onSelect: (entry: AtlasEntry) => void;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <Dialog open={!!open} onOpenChange={(shown) => { if (!shown) onClose(); }}>
      {open && (
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto rounded-2xl [scrollbar-width:thin]" onCloseAutoFocus={onCloseAutoFocus}>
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
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                <button key={e.id} type="button" onClick={() => onSelect(e)} className="text-left">
                  <img src={pic(e.image)} alt="" loading="lazy" className="aspect-video w-full rounded-lg object-cover" />
                  <span className="mt-1 block text-sm font-medium">{e.name}</span>
                </button>
              ))}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
