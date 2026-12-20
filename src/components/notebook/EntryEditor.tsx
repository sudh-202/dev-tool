import { useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { KINDS, NotebookKind, kindMeta, normalizeTag } from '@/lib/notebook';
import type { Tool } from '@/types';
import { ToolPicker } from './ToolPicker';
import { chip, focusRing } from './styles';

export interface EntryDraft {
  kind: NotebookKind;
  title: string;
  body: string;
  tags: string[];
  toolIds: string[];
}

interface EntryEditorProps {
  tools: Tool[];
  initial?: Partial<EntryDraft>;
  /** capture: body first, extras tucked away, clears after saving. edit: everything visible. */
  mode: 'capture' | 'edit';
  submitLabel: string;
  onSubmit: (draft: EntryDraft) => void;
  onCancel?: () => void;
  onKindChange?: (kind: NotebookKind) => void;
  /** Added to whatever the user picks (for example the tool or tag currently filtered). */
  autoToolIds?: string[];
  autoTags?: string[];
  autoFocus?: boolean;
}

const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));

export function EntryEditor({ tools, initial, mode, submitLabel, onSubmit, onCancel, onKindChange, autoToolIds = [], autoTags = [], autoFocus }: EntryEditorProps) {
  const [kind, setKind] = useState<NotebookKind>(initial?.kind ?? 'note');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagText, setTagText] = useState('');
  const [toolIds, setToolIds] = useState<string[]>(initial?.toolIds ?? []);
  const [more, setMore] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const showExtras = mode === 'edit' || more;
  const toolName = (id: string) => tools.find((t) => t.id === id)?.name ?? 'Unknown tool';

  const commitTag = (raw = tagText) => {
    const next = raw.split(',').map(normalizeTag).filter(Boolean);
    if (next.length) setTags((prev) => union(prev, next));
    setTagText('');
    return next;
  };

  const submit = () => {
    if (!body.trim() && !title.trim()) return;
    const pending = tagText.split(',').map(normalizeTag).filter(Boolean);
    onSubmit({
      kind,
      title: title.trim(),
      body: body.trim() ? body.replace(/\s+$/, '') : '',
      tags: union(union(tags, pending), mode === 'capture' ? autoTags : []),
      toolIds: union(toolIds, mode === 'capture' ? autoToolIds : []),
    });
    if (mode === 'capture') {
      setTitle('');
      setBody('');
      setTags([]);
      setTagText('');
      setToolIds([]);
      setMore(false);
      bodyRef.current?.focus();
    }
  };

  const pickKind = (k: NotebookKind) => {
    setKind(k);
    onKindChange?.(k);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What are you adding?">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            role="radio"
            aria-checked={kind === k.value}
            className={chip(kind === k.value)}
            onClick={() => pickKind(k.value)}
          >
            {k.label}
          </button>
        ))}
      </div>

      {showExtras && (
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          aria-label="Title"
          className="h-11 font-semibold"
        />
      )}

      <Textarea
        ref={bodyRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={kindMeta(kind).placeholder}
        aria-label="Body"
        rows={mode === 'capture' ? 3 : 6}
        autoFocus={autoFocus}
        className={cn('min-h-[88px] text-base', kind === 'prompt' && 'font-mono text-sm')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
      />

      {showExtras && (
        <div className="space-y-3">
          <div>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted py-1 pl-3 pr-1 text-xs font-semibold text-foreground">
                  #{t}
                  <button
                    type="button"
                    aria-label={`Remove tag ${t}`}
                    className={cn('relative grid h-7 w-7 place-items-center rounded-full before:absolute before:-inset-2 hover:bg-background', focusRing)}
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <Input
              value={tagText}
              onChange={(e) => {
                const v = e.target.value;
                if (v.includes(',')) commitTag(v);
                else setTagText(v);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (tagText.trim()) commitTag();
                }
              }}
              onBlur={() => tagText.trim() && commitTag()}
              placeholder="Add tags, press Enter"
              aria-label="Add a tag"
              className={cn('h-11', tags.length > 0 && 'mt-2')}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ToolPicker tools={tools} value={toolIds} onChange={setToolIds} />
            {toolIds.map((id) => (
              <span key={id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#00A8E8]/15 py-1 pl-3 pr-1 text-xs font-semibold text-foreground">
                <span className="truncate">{toolName(id)}</span>
                <button
                  type="button"
                  aria-label={`Unlink ${toolName(id)}`}
                  className={cn('relative grid h-7 w-7 shrink-0 place-items-center rounded-full before:absolute before:-inset-2 hover:bg-background', focusRing)}
                  onClick={() => setToolIds(toolIds.filter((x) => x !== id))}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {mode === 'capture' && (autoToolIds.length > 0 || autoTags.length > 0) && (
        <p className="text-xs font-medium text-muted-foreground">
          Will be saved with {[...autoToolIds.map(toolName), ...autoTags.map((t) => `#${t}`)].join(', ')}.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="lg" className="min-h-11 flex-1 rounded-full sm:flex-none sm:px-8" onClick={submit} disabled={!body.trim() && !title.trim()}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" size="lg" variant="outline" className="min-h-11 rounded-full" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {mode === 'capture' && (
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((m) => !m)}
            className={cn('ml-auto inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-foreground/70 hover:text-foreground', focusRing)}
          >
            {more ? 'Fewer options' : 'Title, tags, tools'}
            <ChevronDown className={cn('h-4 w-4 transition-transform', more && 'rotate-180')} />
          </button>
        )}
      </div>
    </div>
  );
}
