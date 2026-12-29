import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { deleteToolRequest, getToolRequests, type ToolRequest } from '@/services/requestService';

/** What visitors asked for on /suggest. */
export function ToolRequests() {
  const [rows, setRows] = useState<ToolRequest[] | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    getToolRequests().then(setRows, (e: Error) => setProblem(e.message));
  }, []);
  const remove = (id: string) =>
    deleteToolRequest(id).then(
      () => setRows((now) => now?.filter((r) => r.id !== id) ?? null),
      (e: Error) => setProblem(e.message)
    );

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold text-foreground">Tool requests{rows ? ` (${rows.length})` : ''}</h2>
      {problem && <p role="alert" className="mt-2 text-sm text-destructive">{problem}</p>}
      {rows?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No requests yet.</p>}
      <ul className="mt-2 divide-y divide-border">
        {rows?.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="whitespace-pre-wrap text-sm text-foreground">{r.request}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {[r.name, r.contact, new Date(r.created_at).toLocaleString()].filter(Boolean).join(', ')}
              </p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Delete request" onClick={() => remove(r.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
