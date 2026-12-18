import { categoryColor } from '@/lib/categoryColors';
import { ToolDetailDialog } from '@/components/ToolDetailDialog';
import { useState } from 'react';
import { Tool } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Clock, TrendingUp, ExternalLink,
  Pencil, Trash2, Heart, FolderPlus, Bookmark, BookmarkCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
  
  const getFaviconUrl = (url: string) => {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    } catch {
      return null;
    }
  };

  // Pinned + Favorites are merged into a single "saved" concept (the heart).
  const isSaved = tool.isFavorite || tool.isPinned;
  const faviconUrl = getFaviconUrl(tool.url);
  const mainCategory = tool.categories?.[0] || tool.category || 'Other';
  const accent = categoryColor(mainCategory);
  const daysSinceLastUsed = tool.lastUsed
    ? Math.floor((new Date().getTime() - new Date(tool.lastUsed).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <Card onClick={openDetail} className="group h-full cursor-pointer rounded-2xl bg-card border-border hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(0,168,232,0.9)] transition-all duration-200 animate-fade-in overflow-hidden">
      <div className="h-1.5 w-full" style={{ background: accent.bg }} />
      <CardContent className="p-3 sm:p-4">
        <div className="flex items-start justify-between mb-1 sm:mb-2">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
            {faviconUrl && !imageError ? (
              <img
                src={faviconUrl}
                alt=""
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white p-1.5 border border-border flex-shrink-0"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="w-8 h-8 sm:w-9 sm:h-9 bg-muted rounded-xl flex items-center justify-center flex-shrink-0">
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-muted-foreground/30 rounded-sm" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-sm sm:text-[0.95rem] text-foreground truncate transition-colors">
                {tool.name}
              </h3>
              <p className="text-xs font-semibold text-foreground/70 truncate">
                {tool.isShared && <span className="mr-1.5 rounded-full bg-primary px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-primary-foreground">Shared</span>}
                {new URL(tool.url).hostname}
              </p>
            </div>
          </div>
          <div className="flex gap-1">
            {onToggleBookmark && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onToggleBookmark(tool.id)}
                title={isBookmarked ? "Remove from bookmarks bar" : "Add to bookmarks bar"}
                className={cn(
                  "p-0.5 h-auto w-auto",
                  isBookmarked ? "opacity-100" : "opacity-0 group-hover:opacity-100 transition-opacity"
                )}
              >
                {isBookmarked ? (
                  <BookmarkCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-foreground" />
                ) : (
                  <Bookmark className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground" />
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onToggleFavorite(tool.id)}
              title={isSaved ? "Remove from favorites" : "Add to favorites"}
              className={cn(
                "p-0.5 h-auto w-auto",
                isSaved ? "opacity-100" : "opacity-0 group-hover:opacity-100 transition-opacity"
              )}
            >
              <Heart
                className={cn(
                  "h-3 w-3 sm:h-3.5 sm:w-3.5",
                  isSaved ? "text-rose-500 fill-rose-500" : "text-muted-foreground"
                )}
              />
            </Button>
          </div>
        </div>

        {tool.description && (
          <p className="text-[0.8rem] font-medium leading-snug text-foreground/80 mb-2 line-clamp-2">
            {tool.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {(tool.categories?.length ? tool.categories : [mainCategory]).slice(0, 2).map((c) => {
            const col = categoryColor(c);
            return (
              <span key={c} className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: col.bg, color: col.fg }}>{c}</span>
            );
          })}
        </div>

        <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
          {tool.usageCount && tool.usageCount > 0 && (
            <div className="flex items-center gap-1 text-xs font-semibold text-foreground/70">
              <TrendingUp className="h-2.5 w-2.5" />
              {tool.usageCount}
            </div>
          )}
          {daysSinceLastUsed !== null && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-2.5 w-2.5" />
              {daysSinceLastUsed === 0 ? 'Today' : `${daysSinceLastUsed}d ago`}
            </div>
          )}
        </div>

        {/* Action Buttons - One compact row for all screen sizes */}
        <div className="flex items-center gap-1">
          <Button
            variant="default"
            size="sm"
            onClick={() => onToolClick(tool)}
            style={{ background: accent.bg, color: accent.fg }}
            className="flex-1 h-7 text-[11px] sm:text-xs px-2 min-w-0 inline-flex items-center justify-center hover:opacity-90"
          >
            <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="truncate">Visit</span>
          </Button>
          
          {/* Add to Category dropdown */}
          {onAddToCategory && availableCategories && availableCategories.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 shrink-0 hover:bg-accent"
                  onClick={(e) => {
                    // Prevent event bubbling that might trigger other actions
                    e.stopPropagation();
                  }}
                >
                  <FolderPlus className="h-3.5 w-3.5 flex-shrink-0" />
                  
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-64 overflow-auto">
                {availableCategories
                  .filter(category => !tool.categories.includes(category))
                  .map(category => (
                    <DropdownMenuItem
                      key={category}
                      onClick={(e) => {
                        // Prevent event bubbling
                        e.stopPropagation();
                        // Add to category with error handling
                        try {
                          onAddToCategory(tool.id, category);
                        } catch (err) {
                          console.error("Error adding to category:", err);
                        }
                      }}
                    >
                      {category}
                    </DropdownMenuItem>
                  ))}
                {availableCategories.filter(category => !tool.categories.includes(category)).length === 0 && (
                  <DropdownMenuItem disabled>
                    No more categories available
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          
          <Button
            variant="ghost"
            size="sm"
            title="Edit" aria-label="Edit" onClick={() => onEdit(tool)}
            className="h-7 w-7 p-0 shrink-0 hover:bg-accent"
          >
            <Pencil className="h-3.5 w-3.5 flex-shrink-0" />
            
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Delete" aria-label="Delete" onClick={() => onDelete(tool.id)}
            className="h-7 w-7 p-0 shrink-0 hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5 flex-shrink-0" />
            
          </Button>
        </div>
      </CardContent>
      <ToolDetailDialog tool={tool} open={detailOpen} onOpenChange={setDetailOpen} onVisit={onToolClick} onEdit={onEdit} />
    </Card>
  );
}
