import { categoryColor } from '@/lib/categoryColors';
import { ToolDetailDialog } from '@/components/ToolDetailDialog';
import { useState } from 'react';
import { Tool } from '@/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Clock, TrendingUp, ExternalLink,
  Pencil, Trash2, Heart, FolderPlus, Bookmark, BookmarkCheck, MoreHorizontal
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

interface ToolCardProps {
  tool: Tool;
  onEdit: (tool: Tool) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToolClick: (tool: Tool) => void;
  onAddToCategory?: (toolId: string, categoryName: string) => void;
  availableCategories?: string[];
  isBookmarked?: boolean;
  onToggleBookmark?: (id: string) => void;
}

export function ToolCard({ tool, onEdit, onDelete, onTogglePin, onToggleFavorite, onToolClick, onAddToCategory, availableCategories, isBookmarked, onToggleBookmark }: ToolCardProps) {
  const [imageError, setImageError] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  // Open the big view when the card itself is clicked, not its buttons or portalled menus.
  const openDetail = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (!e.currentTarget.contains(el) || el.closest('button, a, [role="menuitem"]')) return;
    setDetailOpen(true);
  };
  
  const hostOf = (url: string) => {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
  };
  const hostname = hostOf(tool.url);
  const faviconUrl = hostname ? `https://www.google.com/s2/favicons?domain=${hostname}&sz=64` : null;

  // Pinned + Favorites are merged into a single "saved" concept (the heart).
  const isSaved = tool.isFavorite || tool.isPinned;
  const allCategories = tool.categories?.length ? tool.categories : [tool.category || 'Other'];
  const mainCategory = allCategories[0];
  const accent = categoryColor(mainCategory);
  const daysSinceLastUsed = tool.lastUsed
    ? Math.floor((new Date().getTime() - new Date(tool.lastUsed).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <Card
      onClick={openDetail}
      style={{ ['--accent' as string]: accent.bg }}
      className="group relative flex h-full cursor-pointer flex-col rounded-xl border border-border bg-card p-4 shadow-none transition-[border-color,box-shadow] duration-150 hover:border-[var(--accent)] hover:shadow-[0_0_0_1px_var(--accent)] focus-within:border-[var(--accent)]"
    >
      <div className="flex items-start gap-3">
        {faviconUrl && !imageError ? (
          <img
            src={faviconUrl}
            alt=""
            width={40}
            height={40}
            loading="lazy"
            className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white p-2"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
            <span className="text-sm font-bold text-foreground/60">{tool.name.charAt(0).toUpperCase()}</span>
          </div>
        )}
        <div className={cn("min-w-0 flex-1", isSaved && "pr-6")}>
          <h3 className="truncate text-[0.95rem] font-semibold leading-tight text-foreground">{tool.name}</h3>
          <p className="mt-0.5 truncate text-xs font-medium text-foreground/60">{hostname}</p>
        </div>
        <div className={cn("absolute right-2 top-2 flex items-center gap-0.5 rounded-md bg-card/95", !isSaved && !isBookmarked && "dt-reveal")}>
          {onToggleBookmark && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onToggleBookmark(tool.id)}
              title={isBookmarked ? 'Remove from bookmarks bar' : 'Add to bookmarks bar'}
              aria-label={isBookmarked ? 'Remove from bookmarks bar' : 'Add to bookmarks bar'}
              className="h-7 w-7 p-0"
            >
              {isBookmarked ? <BookmarkCheck className="h-4 w-4 text-foreground" aria-hidden="true" /> : <Bookmark className="h-4 w-4 text-foreground/60" aria-hidden="true" />}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleFavorite(tool.id)}
            title={isSaved ? 'Remove from favorites' : 'Add to favorites'}
            aria-label={isSaved ? 'Remove from favorites' : 'Add to favorites'}
            className="h-7 w-7 p-0"
          >
            <Heart className={cn('h-4 w-4', isSaved ? 'fill-rose-500 text-rose-500' : 'text-foreground/60')} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[2.6rem] text-[0.8125rem] font-medium leading-[1.3rem] text-foreground/75">
        {tool.description || 'No description yet.'}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: accent.bg }} aria-hidden="true" />
          <span className="truncate">{mainCategory}</span>
          {allCategories.length > 1 && <span className="shrink-0 font-medium text-foreground/60">+{allCategories.length - 1}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-2 font-medium tabular-nums text-foreground/60">
          {!!tool.usageCount && (
            <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" aria-hidden="true" />{tool.usageCount}</span>
          )}
          {daysSinceLastUsed !== null && (
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{daysSinceLastUsed === 0 ? 'Today' : `${daysSinceLastUsed}d`}</span>
          )}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-1 border-t border-border pt-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onToolClick(tool)}
          className="h-8 min-w-0 flex-1 rounded-lg border-border bg-transparent text-xs font-semibold text-foreground hover:border-primary hover:bg-primary hover:text-primary-foreground"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Visit site</span>
        </Button>
          <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" title="More actions" aria-label="More actions" className="h-8 w-8 shrink-0 p-0 hover:bg-accent">
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => onEdit(tool)}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden="true" /> Edit
            </DropdownMenuItem>
            {onAddToCategory && availableCategories && availableCategories.length > 0 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <FolderPlus className="mr-2 h-4 w-4" aria-hidden="true" /> Add to category
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-64 overflow-auto">
                  {availableCategories.filter((c) => !tool.categories.includes(c)).map((c) => (
                    <DropdownMenuItem key={c} onClick={() => onAddToCategory(tool.id, c)}>{c}</DropdownMenuItem>
                  ))}
                  {availableCategories.filter((c) => !tool.categories.includes(c)).length === 0 && (
                    <DropdownMenuItem disabled>No more categories</DropdownMenuItem>
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onDelete(tool.id)} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ToolDetailDialog tool={tool} open={detailOpen} onOpenChange={setDetailOpen} onVisit={onToolClick} onEdit={onEdit} />
    </Card>
  );
}
