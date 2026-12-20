import { Tool } from '@/types';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { categoryColor } from '@/lib/categoryColors';
import { ExternalLink, Copy, Pencil, Clock, TrendingUp, CalendarDays, Link2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { ToolNotes } from '@/components/notebook/ToolNotes';

interface ToolDetailDialogProps {
  tool: Tool;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVisit: (tool: Tool) => void;
  onEdit?: (tool: Tool) => void;
}

const fmt = (d?: Date | string) => {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

const host = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
};

/** Big view of one tool with everything we know about it, opened by clicking its card. */
export function ToolDetailDialog({ tool, open, onOpenChange, onVisit, onEdit }: ToolDetailDialogProps) {
  const categories = tool.categories?.length ? tool.categories : [tool.category || 'Other'];
  const accent = categoryColor(categories[0]);
  const hostname = host(tool.url);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl border-border bg-card p-0 sm:rounded-3xl">
        <div className="dt-dots relative p-6 sm:p-8" style={{ background: accent.bg, color: accent.fg }}>
          <div className="flex items-center gap-4">
            <img
              src={`https://www.google.com/s2/favicons?domain=${hostname}&sz=64`}
              alt=""
              className="h-16 w-16 shrink-0 rounded-2xl border border-black/10 bg-white p-2.5"
            />
            <div className="min-w-0">
              <DialogTitle className="font-display text-3xl font-normal leading-tight sm:text-4xl" style={{ color: accent.fg }}>
                {tool.name}
              </DialogTitle>
              <DialogDescription className="mt-1 flex items-center gap-1.5 truncate text-sm font-semibold" style={{ color: accent.fg }}>
                <Link2 className="h-3.5 w-3.5 shrink-0" /> {hostname}
              </DialogDescription>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {tool.isShared && <span className="rounded-full bg-[#0b1424] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Shared</span>}
            {categories.map((c) => (
              <span key={c} className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0b1424]">{c}</span>
            ))}
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <section>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-foreground/60">What it's for</h3>
            <p className="whitespace-pre-line text-base font-medium leading-relaxed text-foreground">
              {tool.description || 'No description added yet.'}
            </p>
          </section>

          {tool.tags?.length > 0 && (
            <section>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-foreground/60">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {tool.tags.map((t) => (
                  <span key={t} className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-foreground">#{t}</span>
                ))}
              </div>
            </section>
          )}

          {tool.notes && (
            <section>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-foreground/60">Notes</h3>
              <p className="whitespace-pre-line rounded-2xl bg-muted p-3 text-sm font-medium text-foreground">{tool.notes}</p>
            </section>
          )}

          <ToolNotes toolId={tool.id} onNavigate={() => onOpenChange(false)} />

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { icon: TrendingUp, label: 'Visits', value: String(tool.usageCount || 0) },
              { icon: Clock, label: 'Last opened', value: fmt(tool.lastUsed) },
              { icon: CalendarDays, label: 'Added', value: fmt(tool.createdAt) },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-2xl border border-border bg-muted/60 p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-foreground/60">
                  <Icon className="h-3.5 w-3.5" /> {label}
                </div>
                <div className="text-sm font-bold text-foreground">{value}</div>
              </div>
            ))}
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="lg" className="flex-1 sm:flex-none" style={{ background: accent.bg, color: accent.fg }} onClick={() => onVisit(tool)}>
              <ExternalLink className="h-4 w-4" /> Visit site
            </Button>
            <Button size="lg" variant="outline" onClick={() => { void navigator.clipboard.writeText(tool.url); toast({ title: 'Link copied' }); }}>
              <Copy className="h-4 w-4" /> Copy link
            </Button>
            {onEdit && (
              <Button size="lg" variant="outline" onClick={() => { onOpenChange(false); onEdit(tool); }}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            )}
          </div>
          <p className="break-all text-xs font-medium text-foreground/60">{tool.url}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
