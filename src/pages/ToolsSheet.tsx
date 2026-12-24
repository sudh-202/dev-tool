import { Navigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeleteToolDialog } from '@/components/DeleteToolDialog';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import type { RemoveScope } from '@/hooks/useNeonTools';
import { AppLayout, useAppData } from '@/components/AppLayout';
import { Tool } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  Download,
  Loader2,
  Plus,
  Search,
  Star,
  Pin,
  Globe,
  Trash2,
} from 'lucide-react';
import { exportToolsAsCSV } from '@/utils/exportUtils';
import { useAuth } from '@clerk/react';
import { webLink } from '@/lib/links';
import { OWNER_USER_ID, publishTool, unpublishTool } from '@/services/publicToolsService';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type ColumnKey =
  | 'name'
  | 'url'
  | 'category'
  | 'tags'
  | 'description'
  | 'notes'
  | 'isPinned'
  | 'isFavorite'
  | 'isPublished'
  | 'usageCount'
  | 'lastUsed'
  | 'createdAt';

interface Column {
  key: ColumnKey;
  label: string;
  width: number;
  editable: boolean;
  kind: 'text' | 'list' | 'bool' | 'number' | 'date';
}

const COLUMNS: Column[] = [
  { key: 'name', label: 'Name', width: 200, editable: true, kind: 'text' },
  { key: 'url', label: 'URL', width: 260, editable: true, kind: 'text' },
  { key: 'category', label: 'Category', width: 140, editable: true, kind: 'text' },
  { key: 'tags', label: 'Tags', width: 200, editable: true, kind: 'list' },
  { key: 'description', label: 'Description', width: 320, editable: true, kind: 'text' },
  { key: 'notes', label: 'Notes', width: 240, editable: true, kind: 'text' },
  { key: 'isPinned', label: 'Pinned', width: 80, editable: true, kind: 'bool' },
  { key: 'isFavorite', label: 'Favorite', width: 90, editable: true, kind: 'bool' },
  { key: 'isPublished', label: 'Public', width: 80, editable: true, kind: 'bool' },
  { key: 'usageCount', label: 'Uses', width: 80, editable: false, kind: 'number' },
  { key: 'lastUsed', label: 'Last used', width: 130, editable: false, kind: 'date' },
  { key: 'createdAt', label: 'Created', width: 130, editable: false, kind: 'date' },
];

const toDate = (v: unknown): Date | null => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatDate = (v: unknown) => {
  const d = toDate(v);
  return d ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
};

const primaryCategory = (t: Tool) => t.category || t.categories?.[0] || '';

/** The plain-text value of a cell, used for display, sorting, filtering and editing. */
const cellText = (t: Tool, key: ColumnKey): string => {
  switch (key) {
    case 'category':
      return primaryCategory(t);
    case 'tags':
      return (t.tags ?? []).join(', ');
    case 'isPinned':
      return t.isPinned ? 'Yes' : 'No';
    case 'isFavorite':
      return t.isFavorite ? 'Yes' : 'No';
    case 'isPublished':
      return t.isPublished || t.isShared ? 'Yes' : 'No';
    case 'usageCount':
      return String(t.usageCount ?? 0);
    case 'lastUsed':
      return formatDate(t.lastUsed);
    case 'createdAt':
      return formatDate(t.createdAt);
    default:
      return String((t[key] as string | undefined) ?? '');
  }
};

const sortValue = (t: Tool, key: ColumnKey): string | number => {
  switch (key) {
    case 'usageCount':
      return t.usageCount ?? 0;
    case 'isPinned':
      return t.isPinned ? 1 : 0;
    case 'isFavorite':
      return t.isFavorite ? 1 : 0;
    case 'isPublished':
      return t.isPublished || t.isShared ? 1 : 0;
    case 'lastUsed':
      return toDate(t.lastUsed)?.getTime() ?? 0;
    case 'createdAt':
      return toDate(t.createdAt)?.getTime() ?? 0;
    default:
      return cellText(t, key).toLowerCase();
  }
};

const columnLetter = (i: number) => String.fromCharCode(65 + i);

interface CellRef {
  row: number;
  col: number;
}

function SheetGrid() {
  const { tools, loading, addTool, updateTool, removeTool, refreshTools } = useAppData();
  const { isSignedIn, userId } = useAuth();
  const isOwner = !!OWNER_USER_ID && userId === OWNER_USER_ID;

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: ColumnKey; dir: 'asc' | 'desc' } | null>(null);
  const [hidden, setHidden] = useState<Set<ColumnKey>>(new Set());
  const [selected, setSelected] = useState<CellRef | null>(null);
  const [editing, setEditing] = useState<CellRef | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const columns = useMemo(
    () => COLUMNS.filter((c) => !hidden.has(c.key) && (c.key !== 'isPublished' || isOwner)),
    [hidden, isOwner]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = tools;
    if (q) {
      list = list.filter((t) =>
        COLUMNS.some((c) => cellText(t, c.key).toLowerCase().includes(q))
      );
    }
    if (sort) {
      const dir = sort.dir === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        const av = sortValue(a, sort.key);
        const bv = sortValue(b, sort.key);
        return av < bv ? -dir : av > bv ? dir : 0;
      });
    }
    return list;
  }, [tools, query, sort]);

  // Keep the selection inside the grid when rows or columns shrink.
  useEffect(() => {
    setSelected((s) =>
      s ? { row: Math.min(s.row, Math.max(rows.length - 1, 0)), col: Math.min(s.col, columns.length - 1) } : s
    );
  }, [rows.length, columns.length]);

  const save = useCallback(
    async (tool: Tool, patch: Partial<Tool>) => {
      setSaving(tool.id);
      try {
        await updateTool({ ...tool, ...patch, updatedAt: new Date() });
      } catch (err) {
        toast({
          title: 'Could not save',
          description: err instanceof Error ? err.message : String(err),
          variant: 'destructive',
        });
      } finally {
        setSaving(null);
      }
    },
    [updateTool]
  );

  const commit = useCallback(
    async (cell: CellRef, value: string) => {
      const tool = rows[cell.row];
      const column = columns[cell.col];
      if (!tool || !column) return;
      if (value === cellText(tool, column.key)) return;

      if (column.key === 'tags') {
        const tags = value.split(',').map((t) => t.trim()).filter(Boolean);
        await save(tool, { tags });
      } else if (column.key === 'category') {
        const category = value.trim();
        await save(tool, { category, categories: category ? [category] : [] });
      } else if (column.key === 'name' && !value.trim()) {
        toast({ title: 'Name cannot be empty', variant: 'destructive' });
      } else if (column.key === 'url' && value.trim()) {
        const url = webLink(value);
        if (url) await save(tool, { url });
        else toast({ title: 'Enter a web address, like example.com or https://example.com', variant: 'destructive' });
      } else {
        await save(tool, { [column.key]: value } as Partial<Tool>);
      }
    },
    [rows, columns, save]
  );

  const startEdit = (cell: CellRef, initial?: string) => {
    const tool = rows[cell.row];
    const column = columns[cell.col];
    if (!tool || !column?.editable) return;

    if (column.key === 'isPublished') {
      if (tool.isShared) return;
      void (async () => {
        try {
          if (tool.isPublished) await unpublishTool(tool.url);
          else await publishTool(tool);
          await refreshTools();
          toast({ title: tool.isPublished ? 'Removed from shared catalog' : 'Published to everyone' });
        } catch (err) {
          toast({ title: 'Could not change sharing', description: err instanceof Error ? err.message : String(err), variant: 'destructive' });
        }
      })();
      return;
    }

    if (tool.isShared || !isSignedIn) {
      toast({
        title: isSignedIn ? 'Shared tool' : 'Sign in to edit',
        description: isSignedIn
          ? 'Shared tools are read-only. Star or pin it on the dashboard to copy it into your tools.'
          : 'Create a free account to keep and edit your own tools.',
      });
      return;
    }

    if (column.kind === 'bool') {
      void save(tool, { [column.key]: !tool[column.key as 'isPinned' | 'isFavorite'] } as Partial<Tool>);
      return;
    }
    setEditing(cell);
    setDraft(initial ?? cellText(tool, column.key));
  };

  const finishEdit = (apply: boolean) => {
    const cell = editing;
    setEditing(null);
    if (cell && apply) void commit(cell, draft);
    gridRef.current?.focus();
  };

  const move = (dRow: number, dCol: number) => {
    setSelected((s) => {
      const base = s ?? { row: 0, col: 0 };
      return {
        row: Math.min(Math.max(base.row + dRow, 0), Math.max(rows.length - 1, 0)),
        col: Math.min(Math.max(base.col + dCol, 0), columns.length - 1),
      };
    });
  };

  const onGridKeyDown = (e: React.KeyboardEvent) => {
    if (editing || !selected) return;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); move(1, 0); break;
      case 'ArrowUp': e.preventDefault(); move(-1, 0); break;
      case 'ArrowLeft': e.preventDefault(); move(0, -1); break;
      case 'ArrowRight': e.preventDefault(); move(0, 1); break;
      case 'Tab': e.preventDefault(); move(0, e.shiftKey ? -1 : 1); break;
      case 'Enter':
      case 'F2': e.preventDefault(); startEdit(selected); break;
      case 'Delete':
      case 'Backspace': {
        const column = columns[selected.col];
        if (column?.editable && column.kind !== 'bool') {
          e.preventDefault();
          void commit(selected, '');
        }
        break;
      }
      default:
        // Typing on a selected cell replaces its content, like a spreadsheet.
        if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          startEdit(selected, e.key);
        }
    }
  };

  const toggleSort = (key: ColumnKey) =>
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));

  const addRow = async () => {
    try {
      await addTool({
        name: 'Untitled tool',
        url: 'https://',
        tags: [],
        categories: [],
        category: '',
        isPinned: false,
        isFavorite: false,
      });
      setQuery('');
      setSort(null);
      toast({ title: 'Row added', description: 'Click a cell to start editing.' });
    } catch (err) {
      toast({
        title: 'Could not add row',
        description: err instanceof Error ? err.message : String(err),
        variant: 'destructive',
      });
    }
  };

  const [pendingDelete, setPendingDelete] = useState<Tool | null>(null);
  const { isAdmin: canRemoveForEveryone } = useIsAdmin();

  const deleteRow = () => {
    const tool = selected ? rows[selected.row] : null;
    if (tool) setPendingDelete(tool);
  };

  const confirmDeleteRow = async (tool: Tool, scope: RemoveScope) => {
    try {
      await removeTool(tool.id, scope);
      setPendingDelete(null);
      setSelected(null);
    } catch (err) {
      toast({
        title: 'Could not delete',
        description: err instanceof Error ? err.message : String(err),
        variant: 'destructive',
      });
    }
  };

  const selectedTool = selected ? rows[selected.row] : null;
  const selectedColumn = selected ? columns[selected.col] : null;

  // The sheet scrolls inside itself, so leave room for the "Add your own" bar above it.
  return (
    <div className="mt-3 flex h-[calc(100dvh-8rem)] min-h-[24rem] flex-col lg:h-[calc(100dvh-5.5rem)]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <h1 className="font-display text-3xl leading-none mr-3">Tools <em className="text-primary">Sheet</em></h1>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter rows…"
            className="h-9 w-56 pl-8"
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" disabled={!isSignedIn} onClick={() => void addRow()}>
            <Plus className="h-4 w-4 mr-1.5" /> Add row
          </Button>
          <Button size="sm" variant="outline" disabled={!selectedTool || !!selectedTool.isShared || !isSignedIn} onClick={() => void deleteRow()}>
            <Trash2 className="h-4 w-4 mr-1.5" /> Delete row
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <Columns3 className="h-4 w-4 mr-1.5" /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Show columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {COLUMNS.map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.key}
                  checked={!hidden.has(c.key)}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(on) =>
                    setHidden((h) => {
                      const next = new Set(h);
                      if (on) next.delete(c.key);
                      else next.add(c.key);
                      return next;
                    })
                  }
                >
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="outline" onClick={() => exportToolsAsCSV(rows)}>
            <Download className="h-4 w-4 mr-1.5" /> CSV
          </Button>
        </div>
      </div>

      {/* Formula-bar style readout of the selected cell */}
      <div className="flex items-center gap-3 border-b bg-muted/40 px-4 py-1.5 text-xs">
        <span className="w-14 rounded border bg-background px-2 py-0.5 text-center font-mono text-muted-foreground">
          {selected && selectedColumn ? `${columnLetter(selected.col)}${selected.row + 1}` : '—'}
        </span>
        <span className="truncate text-muted-foreground">
          {selectedTool && selectedColumn ? cellText(selectedTool, selectedColumn.key) || ' ' : 'Select a cell. Enter edits, Esc cancels, Tab/arrows move, type to replace.'}
        </span>
      </div>

      {/* Grid */}
      <div
        ref={gridRef}
        tabIndex={0}
        onKeyDown={onGridKeyDown}
        className="flex-1 overflow-auto outline-none"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading tools…
          </div>
        ) : (
          <table className="border-separate border-spacing-0 text-sm" style={{ minWidth: '100%' }}>
            <thead className="sticky top-0 z-20">
              <tr>
                <th className="sticky left-0 z-30 w-12 border-b border-r bg-muted px-2 py-1.5" />
                {columns.map((c, i) => (
                  <th
                    key={c.key}
                    style={{ width: c.width, minWidth: c.width }}
                    className={cn(
                      'border-b border-r bg-muted px-2 py-1.5 text-left font-medium select-none cursor-pointer hover:bg-accent',
                      selected?.col === i && 'bg-accent'
                    )}
                    onClick={() => toggleSort(c.key)}
                    title="Click to sort"
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-muted-foreground">{columnLetter(i)}</span>
                      {c.label}
                      {sort?.key === c.key &&
                        (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((tool, r) => (
                <tr key={tool.id}>
                  <td
                    className={cn(
                      'sticky left-0 z-10 border-b border-r bg-muted px-2 py-1 text-center font-mono text-xs text-muted-foreground',
                      selected?.row === r && 'bg-accent text-foreground'
                    )}
                  >
                    {saving === tool.id ? <Loader2 className="mx-auto h-3 w-3 animate-spin" /> : r + 1}
                  </td>
                  {columns.map((c, i) => {
                    const isSelected = selected?.row === r && selected.col === i;
                    const isEditing = editing?.row === r && editing.col === i;
                    return (
                      <td
                        key={c.key}
                        style={{ width: c.width, minWidth: c.width, maxWidth: c.width }}
                        className={cn(
                          'border-b border-r px-0 py-0 align-middle',
                          !c.editable && 'bg-muted/20 text-muted-foreground',
                          isSelected && 'outline outline-2 -outline-offset-2 outline-primary'
                        )}
                        onClick={() => {
                          setSelected({ row: r, col: i });
                          gridRef.current?.focus();
                        }}
                        onDoubleClick={() => startEdit({ row: r, col: i })}
                      >
                        {isEditing ? (
                          <input
                            autoFocus
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onFocus={(e) => e.currentTarget.setSelectionRange(draft.length, draft.length)}
                            onBlur={() => finishEdit(true)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') { e.preventDefault(); finishEdit(true); move(1, 0); }
                              else if (e.key === 'Tab') { e.preventDefault(); finishEdit(true); move(0, e.shiftKey ? -1 : 1); }
                              else if (e.key === 'Escape') { e.preventDefault(); finishEdit(false); }
                            }}
                            className="h-8 w-full bg-background px-2 text-sm outline-none"
                          />
                        ) : c.kind === 'bool' ? (
                          <span className="flex h-8 items-center justify-center">
                            {c.key === 'isPublished' ? (
                              <Globe className={cn('h-4 w-4', tool.isPublished || tool.isShared ? 'text-primary' : 'text-muted-foreground/40')} />
                            ) : c.key === 'isFavorite' ? (
                              <Star className={cn('h-4 w-4', tool.isFavorite ? 'fill-yellow-400 text-yellow-500' : 'text-muted-foreground/40')} />
                            ) : (
                              <Pin className={cn('h-4 w-4', tool.isPinned ? 'fill-primary text-primary' : 'text-muted-foreground/40')} />
                            )}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              'block h-8 truncate px-2 leading-8',
                              c.kind === 'number' && 'text-right tabular-nums'
                            )}
                            title={cellText(tool, c.key)}
                          >
                            {cellText(tool, c.key)}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-muted-foreground">
                    {query ? 'No rows match this filter.' : 'No tools yet. Use “Add row” to create one.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <DeleteToolDialog
        tool={pendingDelete}
        isAdmin={canRemoveForEveryone}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteRow}
      />
      <div className="border-t px-4 py-1.5 text-xs text-muted-foreground">
        {rows.length} of {tools.length} tools
      </div>
    </div>
  );
}

// Admin only: the sheet is opened from the admin panel and is not linked for other people.
export default function ToolsSheet() {
  const { isLoaded, isAdmin } = useIsAdmin();
  if (!isLoaded) return null;
  if (!isAdmin) return <Navigate to="/" replace />;
  return (
    <AppLayout>
      <SheetGrid />
    </AppLayout>
  );
}
