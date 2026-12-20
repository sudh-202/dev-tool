import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { NotebookPen, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useNotebook } from '@/hooks/useNotebook';
import { isStale, timeAgo } from '@/lib/notebook';

interface ToolNotesProps {
  toolId: string;
  /** Called just before leaving for the Notebook (to close a dialog). */
  onNavigate?: () => void;
}

/** "My notes" for one tool: autosaves to the Notebook, works for shared-catalog tools too. */
export function ToolNotes({ toolId, onNavigate }: ToolNotesProps) {
  const { entries, update, setToolNote } = useNotebook();
  const { isSignedIn } = useAuth();
  const navigate = useNavigate();
  const entry = entries.find((e) => e.toolNoteFor === toolId);
  const [text, setText] = useState(entry?.body ?? '');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const latest = useRef(text);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // Pick up changes made elsewhere (another tab, a sync) while the user is not typing.
  useEffect(() => {
    if (!dirty.current) {
      setText(entry?.body ?? '');
      latest.current = entry?.body ?? '';
    }
  }, [entry?.body]);

  const flush = () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    setToolNote(toolId, latest.current);
    setStatus('saved');
  };

  // Save whatever is typed when the box goes away (dialog closed).
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => flushRef.current(), []);

  const stale = entry ? isStale(entry) : false;

  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground/60">My notes</h3>
        <span className="text-xs font-medium text-foreground/60" aria-live="polite">
          {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : entry ? `Updated ${timeAgo(entry.updatedAt)}` : ''}
        </span>
      </div>
      <Textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          latest.current = e.target.value;
          dirty.current = true;
          setStatus('saving');
          clearTimeout(timer.current);
          timer.current = setTimeout(flush, 600);
        }}
        onBlur={flush}
        placeholder="Tips, settings, gotchas, what you use it for…"
        aria-label="My notes"
        rows={4}
        className="min-h-[104px] text-base"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {entry && stale && (
          <Button type="button" variant="outline" className="min-h-11 rounded-full border-amber-400" onClick={() => update(entry.id, {})}>
            <RefreshCw className="h-3.5 w-3.5" /> Still up to date
          </Button>
        )}
        {isSignedIn ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={() => {
              flush();
              onNavigate?.();
              navigate(`/notebook?tool=${encodeURIComponent(toolId)}`);
            }}
          >
            <NotebookPen className="h-4 w-4" /> Open in Notebook
          </Button>
        ) : (
          <p className="text-xs font-medium text-foreground/60">Saved on this device. Sign in to keep notes across devices.</p>
        )}
      </div>
    </section>
  );
}
