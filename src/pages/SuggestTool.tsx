import { useState, type FormEvent } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { sendToolRequest } from '@/services/requestService';

export default function SuggestTool() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (field: string) => String(form.get(field) ?? '');
    // People never see this field; only a form-filling bot fills it.
    if (text('website')) return setState('sent');
    setState('sending');
    try {
      await sendToolRequest(text('request'), text('name'), text('contact'));
      setState('sent');
    } catch {
      setState('failed');
    }
  };

  return (
    <AppLayout contribute={false}>
      <div className="mx-auto w-full max-w-xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Suggest a tool</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Ask for a tool, or a kind of tool, that you miss here. No sign-in needed.
        </p>
        {state === 'sent' ? (
          <div role="status" className="mt-6 rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-foreground">Thank you. Your request has been sent.</p>
            <Button variant="outline" className="mt-3" onClick={() => setState('idle')}>Ask for another</Button>
          </div>
        ) : (
          <form onSubmit={send} className="mt-6 space-y-4">
            <label className="block space-y-1.5 text-sm font-medium text-foreground">
              <span>What do you need?</span>
              <Textarea name="request" required minLength={5} maxLength={1000} rows={5} placeholder="For example: a tool that compares two JSON files" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-foreground">
              <span>Your name (optional)</span>
              <Input name="name" maxLength={80} autoComplete="name" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-foreground">
              <span>How to reach you (optional)</span>
              <Input name="contact" maxLength={120} placeholder="Email or profile link" />
            </label>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
            {state === 'failed' && <p role="alert" className="text-sm text-destructive">It could not be sent. Try again in a while.</p>}
            <Button type="submit" disabled={state === 'sending'} className="w-full sm:w-auto">
              {state === 'sending' ? 'Sending…' : 'Send request'}
            </Button>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
