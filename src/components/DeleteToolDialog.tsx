import { useEffect, useState } from 'react';
import { Globe2, Trash2, User, EyeOff } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Tool } from '@/types';
import type { RemoveScope } from '@/hooks/useNeonTools';

interface DeleteToolDialogProps {
  tool: Tool | null;
  isAdmin: boolean;
  onCancel: () => void;
  onConfirm: (tool: Tool, scope: RemoveScope) => Promise<void> | void;
}

/**
 * Mandatory confirmation before a tool is removed. It only closes through its buttons.
 * - Admin: choose between removing it from your own list or from the public catalog for everyone.
 * - Everyone else: removal only ever touches their own list (shared tools are just hidden for them).
 */
export function DeleteToolDialog({ tool, isAdmin, onCancel, onConfirm }: DeleteToolDialogProps) {
  const [scope, setScope] = useState<RemoveScope>('mine');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (tool) { setScope('mine'); setBusy(false); }
  }, [tool]);

  if (!tool) return null;

  const shared = !!tool.isShared;
  const publicToo = !shared && !!tool.isPublished;
  const showChoice = isAdmin && (shared || publicToo);

  const title = showChoice
    ? `Remove ${tool.name}?`
    : shared
      ? `Hide ${tool.name}?`
      : `Remove ${tool.name} from your tools?`;

  const description = showChoice
    ? 'This tool is in the public catalog. Choose where to remove it from.'
    : shared
      ? 'It comes from the shared catalog, so it stays available to everyone else. It will only disappear from your dashboard.'
      : 'It will be removed from your own list. Nobody else is affected.';

  const confirmLabel = scope === 'everyone' ? 'Remove for everyone' : shared && !showChoice ? 'Hide tool' : 'Remove';

  const run = async () => {
    setBusy(true);
    try {
      await onConfirm(tool, showChoice ? scope : 'mine');
    } finally {
      setBusy(false);
    }
  };

  const Option = ({ value, icon: Icon, label, hint }: { value: RemoveScope; icon: typeof User; label: string; hint: string }) => (
    <button
      type="button"
      role="radio"
      aria-checked={scope === value}
      onClick={() => setScope(value)}
      className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
        scope === value
          ? value === 'everyone'
            ? 'border-destructive bg-destructive/5'
            : 'border-primary bg-primary/5'
          : 'border-border hover:border-muted-foreground/40'
      }`}
    >
      <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${value === 'everyone' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
      </span>
    </button>
  );

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !busy) onCancel(); }}>
      <AlertDialogContent className="max-w-md rounded-3xl">
        <AlertDialogHeader>
          <div className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            {shared && !showChoice ? <EyeOff className="h-5 w-5" /> : <Trash2 className="h-5 w-5" />}
          </div>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {showChoice && (
          <div role="radiogroup" aria-label="Where to remove it from" className="space-y-2">
            <Option
              value="mine"
              icon={User}
              label={shared ? 'Hide it from my dashboard' : 'Only from my inventory'}
              hint={shared ? 'Everyone else keeps seeing it.' : 'It stays in the public catalog, so it still shows for everyone (and for you as a shared tool).'}
            />
            <Option
              value="everyone"
              icon={Globe2}
              label="From the public catalog too"
              hint="Every user loses it. This cannot be undone."
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={run} disabled={busy}>
            {busy ? 'Removing…' : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
