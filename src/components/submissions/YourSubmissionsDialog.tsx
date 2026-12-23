import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getMySuggestions, type ToolSuggestion } from '@/services/communityService';
import { NOT_ON_YET, reloadMine, useMySubmissions } from '@/services/submissionsService';
import { MySubmissionsList, StatusChip } from './MySubmissions';

/** Everything you added or sent, in one place: tools, repos and skills. */
export function YourSubmissionsDialog({ onClose }: { onClose: () => void }) {
  const { userId } = useAuth();
  const { rows, state } = useMySubmissions();
  const [tools, setTools] = useState<ToolSuggestion[] | null>(null);
  const [toolsFailed, setToolsFailed] = useState(false);

  useEffect(() => {
    void reloadMine(); // the admin may have reviewed something since this page was opened
    if (!userId) return;
    let live = true;
    getMySuggestions(userId)
      .then((t) => live && setTools(t))
      .catch(() => live && setToolsFailed(true));
    return () => {
      live = false;
    };
  }, [userId]);

  const loading = state === 'loading' || (!tools && !toolsFailed);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl p-5 sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="font-display text-2xl">Your submissions</DialogTitle>
          <DialogDescription>Repos and skills you added, and everything you sent to the admin.</DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-6">
          <section aria-label="Repos and skills" className="space-y-2">
            <h3 className="text-sm font-semibold">Repos and AI skills</h3>
            {rows.length > 0 && <MySubmissionsList items={rows} showKind />}
            {rows.length === 0 && !loading && (
              <p className="rounded-3xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                {state === 'missing' ? NOT_ON_YET : state === 'error' ? 'Could not load your repos and skills. Close this and try again.' : 'Nothing yet. Add a GitHub repo or an AI skill to start.'}
              </p>
            )}
          </section>

          <section aria-label="Tools you sent" className="space-y-2">
            <h3 className="text-sm font-semibold">Tools you sent to the admin</h3>
            {tools && tools.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                {tools.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 p-3 sm:px-4">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{t.title}</div>
                      <div className="truncate text-xs text-muted-foreground">{t.category} · {t.url.replace(/^https?:\/\//, '')}</div>
                    </div>
                    <StatusChip status={t.status} />
                  </li>
                ))}
              </ul>
            )}
            {tools?.length === 0 && (
              <p className="rounded-3xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                None yet. Tools you keep for yourself are on your dashboard.
              </p>
            )}
            {toolsFailed && <p className="text-sm text-muted-foreground">Could not load the tools you sent. Close this and try again.</p>}
          </section>
          {loading && <p role="status" className="text-sm text-muted-foreground">Loading…</p>}
        </div>

        <Button variant="outline" className="h-11 w-full sm:w-auto sm:justify-self-end" onClick={onClose}>Close</Button>
      </DialogContent>
    </Dialog>
  );
}
