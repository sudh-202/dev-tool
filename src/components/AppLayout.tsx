import { pathForCategory } from '@/lib/categoryRoutes';
import { MobileTabBar } from '@/components/MobileTabBar';
import { ContributeBar } from '@/components/submissions/ContributeBar';
import { createContext, useContext, useMemo, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tool, Category } from '@/types';
import { Sidebar } from '@/components/Sidebar';
import { useNeonTools } from '@/hooks/useNeonTools';
import { useBookmarks, resolveBookmarkView } from '@/hooks/useBookmarks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { webLink } from '@/lib/links';
import { cn } from '@/lib/utils';

const defaultCategories = [
  'Frontend',
  'Backend',
  'AI Tools',
  'Design',
  'DevOps',
  'Productivity',
  'Learning',
  'Other',
];

interface AppData {
  tools: Tool[];
  loading: boolean;
  addTool: (tool: Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>) => Promise<unknown>;
  updateTool: (tool: Tool) => Promise<unknown>;
  removeTool: (id: string, scope?: 'mine' | 'everyone') => Promise<unknown>;
  refreshTools: () => Promise<unknown>;
}

const noop = async () => undefined;
const AppDataContext = createContext<AppData>({
  tools: [],
  loading: false,
  addTool: noop,
  updateTool: noop,
  removeTool: noop,
  refreshTools: noop,
});

/** Access the tools loaded by the surrounding AppLayout (avoids a second fetch). */
export const useAppData = () => useContext(AppDataContext);

/**
 * Shared shell for secondary pages (Bookmarks, Settings, …) that renders the
 * same left sidebar as the dashboard. Category actions navigate back to the
 * dashboard via a `?cat=` query param, which Index reads on mount.
 */
export function AppLayout({
  children,
  contribute = true,
  contentClassName,
}: {
  children: ReactNode;
  /** The "Add your own" bar on top. A page with its own add button can leave it out. */
  contribute?: boolean;
  contentClassName?: string;
}) {
  const navigate = useNavigate();
  const { tools, loading, addTool, updateTool, removeTool, refreshTools } = useNeonTools();
  const { bookmarkIds, toggleBookmark, groups } = useBookmarks();
  const [customCategories, setCustomCategories] = useLocalStorage<string[]>('custom-categories', []);
  const [deletedCategories] = useLocalStorage<string[]>('deleted-categories', []);

  const allCategoryNames = useMemo(
    () =>
      [...defaultCategories, ...customCategories].filter(
        (c) => !deletedCategories.includes(c)
      ),
    [customCategories, deletedCategories]
  );

  const categories: Category[] = useMemo(() => {
    const map = new Map<string, number>();
    allCategoryNames.forEach((c) => map.set(c, 0));
    tools.forEach((tool) => {
      const cats = tool.categories || (tool.category ? [tool.category] : []);
      cats.forEach((c) => map.set(c, (map.get(c) || 0) + 1));
    });
    return Array.from(map.entries()).map(([name, toolCount]) => ({
      id: name.toLowerCase().replace(/\s+/g, '-'),
      name,
      icon: '📁',
      toolCount,
    }));
  }, [tools, allCategoryNames]);

  const favoritesCount = tools.filter((t) => t.isFavorite || t.isPinned).length;

  const categoriesCount = useMemo(() => {
    const set = new Set<string>();
    tools.forEach((tool) => {
      const cats = tool.categories?.length
        ? tool.categories
        : tool.category
          ? [tool.category]
          : ['Uncategorized'];
      cats.forEach((c) => set.add(c));
    });
    return set.size;
  }, [tools]);

  const { resolvedGroups, ungrouped } = useMemo(
    () => resolveBookmarkView(tools, bookmarkIds, groups),
    [tools, bookmarkIds, groups]
  );

  const goToCategory = (category: string) =>
    navigate(pathForCategory(category));

  const handleCreateCategory = (name: string) => {
    if (name && !allCategoryNames.includes(name)) {
      setCustomCategories((prev) => [...prev, name]);
    }
    goToCategory(name);
  };

  return (
    <AppDataContext.Provider value={{ tools, loading, addTool, updateTool, removeTool, refreshTools }}>
      <div className="dt-page min-h-screen bg-background flex w-full">
        <Sidebar
          categories={categories}
          selectedCategory=""
          onCategorySelect={goToCategory}
          favoritesCount={favoritesCount}
          allToolsCount={tools.length}
          categoriesCount={categoriesCount}
          onAIPrompt={() => navigate('/')}
          onCreateCategory={handleCreateCategory}
          customCategories={customCategories}
          bookmarkGroups={resolvedGroups}
          ungroupedBookmarks={ungrouped}
          onBookmarkClick={(tool) => { const url = webLink(tool.url); if (url) window.open(url, '_blank'); }}
          onRemoveBookmark={toggleBookmark}
        />
        <div className={cn('flex-1 min-w-0 flex flex-col pb-24 md:ml-60 md:pb-0', contentClassName)}>
          {contribute && <ContributeBar />}
          {children}
        </div>
        <MobileTabBar />
      </div>
    </AppDataContext.Provider>
  );
}
