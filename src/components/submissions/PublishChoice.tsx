import { Lock, Send } from 'lucide-react';

export type Choice = 'private' | 'public';

/** The one question every add form asks: keep it, or also offer it to everyone. */
export function PublishChoice({ value, onChange, isAdmin, name }: { value: Choice; onChange: (v: Choice) => void; isAdmin: boolean; name: string }) {
  const options = [
    { id: 'private' as const, icon: Lock, label: 'Only for me', hint: 'Nobody else can see it, not even the admin.' },
    isAdmin
      ? { id: 'public' as const, icon: Send, label: 'Publish for everyone now', hint: 'It shows on the page straight away.' }
      : { id: 'public' as const, icon: Send, label: 'Send to the admin to publish for everyone', hint: 'The admin checks it first. You keep your own copy either way.' },
  ];
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">Who should see it?</legend>
      {options.map(({ id, icon: Icon, label, hint }) => (
        <label
          key={id}
          className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-border bg-card p-3 has-[:checked]:border-[#00A8E8] has-[:checked]:bg-[#00A8E8]/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
        >
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="mt-1 h-4 w-4 shrink-0 accent-[#00A8E8]" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-xs text-muted-foreground">{hint}</span>
          </span>
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </label>
      ))}
    </fieldset>
  );
}
