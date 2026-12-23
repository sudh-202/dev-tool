import { useState } from 'react';
import { ArrowUpRight, Pencil, Send, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { cn } from '@/lib/utils';
import { safeHttps } from '@/lib/links';
import { STATUS_LABEL, type SubmissionStatus, type UserSubmission } from '@/lib/submissions';
import { approveSubmission, deleteSubmission, sendToAdmin, useSender, withdraw } from '@/services/submissionsService';
import { SubmissionDialog } from './SubmissionDialog';

const TONE: Record<SubmissionStatus, string> = {
  private: 'bg-muted text-foreground',
  pending: 'bg-[#F5B83D]/25 text-foreground',
  approved: 'bg-[#00A8E8]/15 text-[#00618a] dark:text-[#7fd4ff]',
  rejected: 'bg-destructive/10 text-foreground',
};

export function StatusChip({ status, className }: { status: SubmissionStatus; className?: string }) {
  return <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', TONE[status], className)}>{STATUS_LABEL[status]}</span>;
}

/** Your own repos or skills with what you can do with each one. */
export function MySubmissionsList({ items, showKind = false }: { items: UserSubmission[]; showKind?: boolean }) {
  const { isAdmin } = useIsAdmin();
  const sender = useSender();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<UserSubmission | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast({ title: done });
    } catch (e) {
      toast({ title: 'That did not work', description: e instanceof Error ? e.message : 'Try again.', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
        {items.map((s) => {
          const href = safeHttps(s.url);
          return (
            <li key={s.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 rounded font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="truncate">{s.name}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="font-semibold">{s.name}</span>
                  )}
                  <StatusChip status={s.status} />
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {showKind && (s.kind === 'repo' ? 'GitHub repo · ' : 'AI skill · ')}
                  {s.repo ?? s.url.replace(/^https:\/\//, '')}
                </p>
              </div>
              {deleting === s.id ? (
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Delete ${s.name}?`}>
                  <span className="text-sm font-medium">{s.status === 'approved' ? 'Delete your copy? The public one stays.' : 'Delete it for good?'}</span>
                  <Button variant="outline" className="h-11" onClick={() => setDeleting(null)} disabled={busy}>Keep</Button>
                  <Button
                    variant="destructive"
                    className="h-11"
                    disabled={busy}
                    autoFocus
                    onClick={() => void run(() => deleteSubmission(s.id), `${s.name} deleted`).then(() => setDeleting(null))}
                  >
                    Delete
                  </Button>
                </div>
              ) : (
                <div className="-ml-2 flex flex-wrap items-center gap-1 sm:ml-0">
                  {(s.status === 'private' || s.status === 'rejected') && (
                    <Button
                      variant="ghost"
                      className="h-11 px-3"
                      disabled={busy}
                      onClick={() =>
                        void run(() => (isAdmin ? approveSubmission(s) : sendToAdmin(s, sender)), isAdmin ? `${s.name} is public now` : `${s.name} was sent to the admin`)
                      }
                    >
                      <Send aria-hidden="true" /> {isAdmin ? 'Publish for everyone' : s.status === 'rejected' ? 'Send again' : 'Send to the admin'}
                    </Button>
                  )}
                  {s.status === 'pending' && (
                    <Button variant="ghost" className="h-11 px-3" disabled={busy} onClick={() => void run(() => withdraw(s), `${s.name} is only for you again`)}>
                      <Undo2 aria-hidden="true" /> Take back
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Edit ${s.name}`} disabled={busy} onClick={() => setEditing(s)}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Delete ${s.name}`} disabled={busy} onClick={() => setDeleting(s.id)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {editing && <SubmissionDialog key={editing.id} kind={editing.kind} editing={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const FIRST = 3;

/** "Your repos" / "Your skills" on the page they belong to. Nothing is shown until there is one. */
export function MySubmissionsSection({ title, items, className }: { title: string; items: UserSubmission[]; className?: string }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <section aria-label={title} className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title} <span className="font-normal text-muted-foreground">{items.length}</span>
        </h2>
        {items.length > FIRST && (
          <Button variant="ghost" className="h-11" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : `Show all ${items.length}`}
          </Button>
        )}
      </div>
      <MySubmissionsList items={all ? items : items.slice(0, FIRST)} />
    </section>
  );
}
