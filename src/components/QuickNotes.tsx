import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { FileText, NotebookPen, Plus, StickyNote, Tag, X } from 'lucide-react';
import { useNotebook } from '@/hooks/useNotebook';
import { kindMeta, normalizeTag } from '@/lib/notebook';

/** Small tag box for one entry, with its own text so tags typed on one card never leak into another. */
function TagAdder({ onAdd }: { onAdd: (tag: string) => void }) {
  const [text, setText] = useState('');
  const commit = () => {
    const t = normalizeTag(text);
    if (t) onAdd(t);
    setText('');
  };
  return (
    <div className="flex gap-2 items-center">
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add tag..."
        aria-label="Add a tag"
        className="text-xs h-8 flex-1"
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
      <Button variant="ghost" size="sm" aria-label="Add tag" onClick={commit} className="h-8 w-8 p-0">
        <Tag className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

/** The sidebar's quick notes. Same store as the Notebook page, so nothing is kept twice. */
export function QuickNotes({ onOpenPromptDocs }: { onOpenPromptDocs?: () => void }) {
  const { entries, add, update, remove } = useNotebook();
  const navigate = useNavigate();
  const [newNote, setNewNote] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Newest first; the tool-specific "My notes" live in the Notebook and each tool's page.
  const notes = [...entries].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

  const addNote = () => {
    if (!newNote.trim()) return;
    add({ kind: 'note', body: newNote.trim() });
    setNewNote('');
    setIsAdding(false);
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between pb-3 border-b mb-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <StickyNote className="h-6 w-6" />
          Quick Notes & Scratchpad
        </h2>
        <div className="flex items-center gap-2">
          {onOpenPromptDocs && (
            <Button variant="outline" size="sm" onClick={onOpenPromptDocs}>
              <FileText className="h-4 w-4 mr-1" />
              Prompt / Docs
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate('/notebook')}>
            <NotebookPen className="h-4 w-4 mr-1" />
            Notebook
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsAdding(!isAdding)}>
            <Plus className="h-4 w-4 mr-1" />
            {isAdding ? 'Cancel' : 'Add Note'}
          </Button>
        </div>
      </div>
      <div className="space-y-4">
        {isAdding && (
          <div className="space-y-2 p-3 border rounded-lg bg-muted/50">
            <Textarea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Write your note here..."
              rows={3}
              autoFocus
            />
            <div className="flex gap-2">
              <Button onClick={addNote} size="sm">
                Save Note
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsAdding(false);
                  setNewNote('');
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3">
          {notes.map((note) => (
            <div key={note.id} className="p-3 border rounded-lg bg-card">
              <div className="flex justify-between items-start mb-2 gap-2">
                <div className="min-w-0 flex-1">
                  {note.kind !== 'note' && (
                    <span className="mb-1 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {kindMeta(note.kind).label}
                    </span>
                  )}
                  {note.title && <p className="text-sm font-semibold text-foreground break-words">{note.title}</p>}
                  <p className="text-sm text-foreground whitespace-pre-wrap break-words line-clamp-6">{note.body}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Delete note"
                  onClick={() => remove(note.id)}
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>

              {note.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {note.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-xs flex items-center gap-1">
                      {tag}
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        onClick={() => update(note.id, { tags: note.tags.filter((t) => t !== tag) })}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              <TagAdder onAdd={(tag) => update(note.id, { tags: Array.from(new Set([...note.tags, tag])) })} />

              <p className="text-xs text-muted-foreground mt-2">{new Date(note.updatedAt).toLocaleDateString()}</p>
            </div>
          ))}

          {notes.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No notes yet. Click the + button to add your first note.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
