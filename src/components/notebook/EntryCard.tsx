import { useState } from 'react';
import { Check, Copy, Pencil, Pin, PinOff, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToastAction } from '@/components/ui/toast';
import { toast } from '@/hooks/use-toast';
import { notebookActions } from '@/hooks/useNotebook';
import { NotebookEntry, isStale, kindMeta, timeAgo } from '@/lib/notebook';
import { cn } from '@/lib/utils';
import type { Tool } from '@/types';
import { EntryEditor } from './EntryEditor';
import { focusRing } from './styles';

interface EntryCardProps {
  entry: NotebookEntry;
  tools: Tool[];
  toolsById: Map<string, Tool>;
  onTag: (tag: string) => void;
  onTool: (id: string) => void;
}

const iconBtn = 'h-11 w-11 rounded-full text-foreground/70 hover:text-foreground sm:h-9 sm:w-9';

export function EntryCard({ entry, tools, toolsById, onTag, onTool }: EntryCardProps) {
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const stale = isStale(entry);
  const meta = kindMeta(entry.kind);
  const long = entry.body.length > 320 || entry.body.split('\n').length > 7;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(entry.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      toast({ title: 'Prompt copied' });
    } catch {
      toast({ title: 'Could not copy', variant: 'destructive' });
    }
  };

  const del = () => {
    notebookActions.remove(entry.id);
    toast({
      title: 'Entry deleted',
      action: (
        <ToastAction altText="Undo delete" onClick={() => notebookActions.restore(entry)}>
          Undo
        </ToastAction>
      ),
    });
  };

  if (editing) {
    return (
      <article className="rounded-3xl border border-border bg-card p-4 sm:p-5">
        <EntryEditor
          mode="edit"
          tools={tools}
          initial={entry}
          submitLabel="Save changes"
          autoFocus
          onCancel={() => setEditing(false)}
          onSubmit={(d) => {
            notebookActions.update(entry.id, d);
            setEditing(false);
          }}
        />
      </article>
    );
  }

  return (
    <article className={cn('rounded-3xl border bg-card p-4 sm:p-5', entry.pinned ? 'border-[#00A8E8]' : 'border-border')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#0B1424] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white dark:bg-[#00A8E8] dark:text-[#0B1424]">
              {meta.label}
            </span>
            {entry.pinned && <Pin className="h-3.5 w-3.5 text-[#00A8E8]" aria-label="Pinned" />}
            {stale && (
              <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-950">Review</span>
            )}
          </div>
          {entry.title && <h3 className="break-words font-display text-xl leading-snug text-foreground">{entry.title}</h3>}
        </div>
        <div className="-mr-2 -mt-2 flex shrink-0 flex-wrap justify-end">
          <Button variant="ghost" size="icon" className={iconBtn} aria-label={entry.pinned ? 'Unpin' : 'Pin to top'} onClick={() => notebookActions.update(entry.id, { pinned: !entry.pinned }, false)}>
            {entry.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
          </Button>
          {entry.kind === 'prompt' && (
            <Button variant="ghost" size="icon" className={iconBtn} aria-label="Copy prompt" onClick={copy}>
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          )}
          <Button variant="ghost" size="icon" className={iconBtn} aria-label="Edit" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className={cn(iconBtn, 'hover:text-destructive')} aria-label="Delete" onClick={del}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {entry.body && (
        <div className="mt-2">
          <p
            className={cn(
              'whitespace-pre-wrap break-words text-sm font-medium leading-relaxed text-foreground',
              entry.kind === 'prompt' && 'rounded-2xl bg-muted p-3 font-mono text-[13px]',
              long && !expanded && 'line-clamp-6'
            )}
          >
            {entry.body}
          </p>
          {long && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className={cn('mt-1 inline-flex min-h-11 items-center rounded-full px-1 text-sm font-semibold text-[#0B6FB8] underline-offset-4 hover:underline dark:text-[#48CAE4] sm:min-h-8', focusRing)}
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
      )}

      {(entry.tags.length > 0 || entry.toolIds.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {entry.toolIds.map((id) => {
            const t = toolsById.get(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTool(id)}
                className={cn('inline-flex min-h-11 max-w-full items-center truncate rounded-full bg-[#00A8E8]/15 px-3.5 text-xs sm:min-h-8 font-semibold text-foreground hover:bg-[#00A8E8]/30', focusRing)}
              >
                {t?.name ?? 'Unknown tool'}
              </button>
            );
          })}
          {entry.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTag(tag)}
              className={cn('inline-flex min-h-11 items-center rounded-full border border-border bg-muted px-3.5 text-xs sm:min-h-8 font-semibold text-foreground hover:bg-background', focusRing)}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {entry.updatedAt === entry.createdAt ? 'Added' : 'Updated'} {timeAgo(entry.updatedAt)}
        </p>
        {stale && (
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 rounded-full border-amber-400 text-foreground sm:min-h-9"
            onClick={() => {
              notebookActions.update(entry.id, {});
              toast({ title: 'Marked as up to date' });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Still up to date
          </Button>
        )}
      </div>
    </article>
  );
}
