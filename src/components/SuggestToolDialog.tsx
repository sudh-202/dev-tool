import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { useUser } from '@clerk/react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Tool } from '@/types';
import { suggestTool } from '@/services/communityService';
import { CategoryIcon } from '@/components/CategoryIcon';

interface SuggestToolDialogProps {
  tool: Tool | null;
  onClose: () => void;
}

/** A signed-in user asks the admin to add one of their own tools to the public catalog. */
export function SuggestToolDialog({ tool, onClose }: SuggestToolDialogProps) {
  const { user } = useUser();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (tool) setNote(''); }, [tool]);

  if (!tool) return null;
  const category = tool.categories?.[0] || tool.category || 'Other';

  const send = async () => {
    setBusy(true);
    try {
      await suggestTool(
        tool,
        { email: user?.primaryEmailAddress?.emailAddress, name: user?.fullName || user?.username || undefined },
        note
      );
      toast({ title: 'Suggestion sent', description: `The admin will review ${tool.name}. If approved, everyone will see it.` });
      onClose();
    } catch (err) {
      toast({ title: 'Could not send suggestion', description: err instanceof Error ? err.message : String(err), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle>Suggest {tool.name} for everyone</DialogTitle>
          <DialogDescription>
            The admin reviews each suggestion. Once approved, the tool appears in the public catalog for every user. It stays in your own list either way.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-3">
          <CategoryIcon name={category} size={16} tile />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{tool.name}</div>
            <div className="truncate text-xs text-muted-foreground">{category} · {tool.url}</div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Why is it useful? <span className="font-normal text-muted-foreground">(optional)</span></span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="One or two lines for the admin" />
        </label>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={send} disabled={busy}>
            <Send className="mr-1.5 h-4 w-4" /> {busy ? 'Sending…' : 'Send suggestion'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
