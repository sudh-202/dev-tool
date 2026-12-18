import { categoryColor } from '@/lib/categoryColors';
import { ToolDetailDialog } from '@/components/ToolDetailDialog';
import { useState } from 'react';
import { Tool } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, TrendingUp, ExternalLink, Pencil, Trash2, MoreVertical, Heart, FolderPlus } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/components/ui/dropdown-menu';

interface ToolListItemProps {
  tool: Tool;
  onEdit: (tool: Tool) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToolClick: (tool: Tool) => void;
  onAddToCategory?: (toolId: string, categoryName: string) => void;
  availableCategories?: string[];
}

export function ToolListItem({ tool, onEdit, onDelete, onTogglePin, onToggleFavorite, onToolClick, onAddToCategory, availableCategories }: ToolListItemProps) {
  const [imageError, setImageError] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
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
  const daysSinceLastUsed = tool.lastUsed
    ? Math.floor((new Date().getTime() - new Date(tool.lastUsed).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div onClick={openDetail} className="group flex cursor-pointer items-center bg-card border border-border hover:border-primary transition-all duration-200 rounded-2xl p-2.5 sm:p-3.5 animate-fade-in border-l-[6px]" style={{ borderLeftColor: categoryColor(tool.categories?.[0] || tool.category).bg }}>
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
        {faviconUrl && !imageError ? (
          <img
            src={faviconUrl}
            alt=""
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white p-1.5 border border-border flex-shrink-0"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-6 h-6 sm:w-8 sm:h-8 bg-muted rounded-sm flex items-center justify-center flex-shrink-0">
            <div className="w-3 h-3 sm:w-4 sm:h-4 bg-muted-foreground/30 rounded-sm" />
          </div>
        )}
        
        <div className="min-w-0 flex-1">
          <div className="flex items-center">
            <h3 className="font-semibold text-sm sm:text-base text-foreground truncate group-hover:text-primary transition-colors">
              {tool.name}
{tool.isShared && (<span className="ml-2 align-middle rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">Shared</span>)}
            </h3>
            {isSaved && (
              <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-rose-500 fill-rose-500 ml-1 sm:ml-2 flex-shrink-0" />
            )}
          </div>
          
          <div className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm text-foreground/75 font-medium">
            <span className="truncate">{new URL(tool.url).hostname}</span>
            {tool.categories && tool.categories.length > 0 && (
              <Badge variant="outline" className="text-xs bg-muted/50 border-0 hidden sm:inline-flex px-1.5 py-0">
                {tool.categories[0]}
              </Badge>
            )}
            {!tool.categories && tool.category && (
              <Badge variant="outline" className="text-xs bg-muted/50 border-0 hidden sm:inline-flex px-1.5 py-0">
                {tool.category}
              </Badge>
            )}
          </div>
        </div>
        
        {tool.description && (
          <p className="hidden md:block text-xs sm:text-sm text-foreground/75 font-medium max-w-md truncate">
            {tool.description}
          </p>
        )}
      </div>
      
      {/* Mobile actions */}
      <div className="flex sm:hidden items-center gap-1 ml-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onToolClick(tool)}
          className="h-7 w-7"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <MoreVertical className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onToggleFavorite(tool.id)}>
              <Heart className={`h-3.5 w-3.5 mr-2 ${isSaved ? "text-rose-500 fill-rose-500" : ""}`} />
              {isSaved ? "Remove from Favorites" : "Add to Favorites"}
            </DropdownMenuItem>
            
            {/* Add to Category submenu for mobile */}
            {onAddToCategory && availableCategories && availableCategories.length > 0 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <FolderPlus className="h-3.5 w-3.5 mr-2" /> Add to category
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {availableCategories
                    .filter(category => !tool.categories.includes(category))
                    .map(category => (
                      <DropdownMenuItem 
                        key={category} 
                        onClick={(e) => {
                          e.stopPropagation();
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
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            
            <DropdownMenuItem onClick={() => onEdit(tool)}>
              <Pencil className="h-3.5 w-3.5 mr-2" /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => onDelete(tool.id)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      
      {/* Tablet and desktop actions */}
      <div className="hidden sm:flex items-center gap-2 ml-4">
        {(tool.usageCount || daysSinceLastUsed !== null) && (
          <div className="hidden lg:flex items-center gap-2 text-xs text-foreground/75 font-medium border-l border-border/50 pl-2">
            {tool.usageCount && tool.usageCount > 0 && (
              <div className="flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                {tool.usageCount}
              </div>
            )}
            {daysSinceLastUsed !== null && (
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {daysSinceLastUsed === 0 ? 'Today' : `${daysSinceLastUsed}d ago`}
              </div>
            )}
          </div>
        )}
        
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToolClick(tool)}
            className="h-8 px-2"
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleFavorite(tool.id)}
            className="h-8 px-2"
          >
            <Heart className={`h-4 w-4 ${isSaved ? "text-rose-500 fill-rose-500" : "text-foreground/75 font-medium"}`} />
          </Button>

          {/* Add to Category dropdown for desktop */}
          {onAddToCategory && availableCategories && availableCategories.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2"
                  onClick={(e) => {
                    // Prevent event bubbling
                    e.stopPropagation();
                  }}
                >
                  <FolderPlus className="h-4 w-4 text-foreground/75 font-medium" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-64 overflow-auto">
                {availableCategories
                  .filter(category => !tool.categories.includes(category))
                  .map(category => (
                    <DropdownMenuItem
                      key={category}
                      onClick={(e) => {
                        e.stopPropagation();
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
            onClick={() => onEdit(tool)}
            className="h-8 px-2"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(tool.id)}
            className="h-8 px-2 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <ToolDetailDialog tool={tool} open={detailOpen} onOpenChange={setDetailOpen} onVisit={onToolClick} onEdit={onEdit} />
    </div>
  );
}