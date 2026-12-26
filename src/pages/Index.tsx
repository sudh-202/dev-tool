import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { pathForCategory, viewForPath } from "@/lib/categoryRoutes";
import { Tool, Category } from "@/types";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useBookmarks, resolveBookmarkView } from "@/hooks/useBookmarks";
import { useNeonTools } from "@/hooks/useNeonTools";
import { Sidebar } from "@/components/Sidebar";
import { SearchBar } from "@/components/SearchBar";
import { ToolCard } from "@/components/ToolCard";
import { ToolListItem } from "@/components/ToolListItem";
import { AddToolModal } from "@/components/AddToolModal";
import { AIPromptInput } from "@/components/AIPromptInput";
import { ThemeToggle } from "@/components/ThemeToggle";
// import { Logo } from '@/components/Logo';
import { QuickNotes } from "@/components/QuickNotes";
import { Button } from "@/components/ui/button";
import { MostUsedTools } from "@/components/MostUsedTools";
import { CategoryLegend } from "@/components/CategoryLegend";
import { MIN_PUBLIC_USERS, trackUsage, usePublicUserCount } from "@/services/usageService";
import { CategoryHero } from "@/components/CategoryHero";
import { TourDialog, TourButton, TourNudge } from "@/components/ProductTour";
import { DeleteToolDialog } from "@/components/DeleteToolDialog";
import { Mascot } from "@/components/Mascot";
import { Logo } from "@/components/Logo";
import { MobileTabBar, ADD_TOOL_EVENT } from "@/components/MobileTabBar";
import { SuggestToolDialog } from "@/components/SuggestToolDialog";
import { ContributeBar } from "@/components/submissions/ContributeBar";
import { suggestTool } from "@/services/communityService";
import { CategoryIcon } from "@/components/CategoryIcon";
import { OWNER_USER_ID, publishTool } from "@/services/publicToolsService";
import { useAuth as useClerkAuth, useUser } from "@clerk/react";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import type { RemoveScope } from "@/hooks/useNeonTools";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import {
  Sparkles,
  Clock,
  TrendingUp,
  Grid,
  List,
  Loader2,
  Download,
  Upload,
  MoreHorizontal,
  Users,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  recoverTools,
  checkAndFixCategoriesColumn,
} from "@/services/neonService";
import { exportToolsAsCSV, exportToolsAsJSON } from "@/utils/exportUtils";
import { importToolsFromCSV, importToolsFromJSON } from "@/utils/importUtils";
import { webLink } from "@/lib/links";

const defaultCategories = [
  "Frontend",
  "Backend",
  "AI Tools",
  "Design",
  "DevOps",
  "Productivity",
  "Learning",
  "Other",
];

const sampleTools: Tool[] = [
  {
    id: "1",
    name: "React",
    url: "https://reactjs.org",
    description: "A JavaScript library for building user interfaces",
    tags: ["frontend", "javascript", "ui"],
    categories: ["Frontend"],
    category: "Frontend",
    isPinned: true,
    isFavorite: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "2",
    name: "Vercel",
    url: "https://vercel.com",
    description: "Deploy web projects with zero configuration",
    tags: ["deployment", "hosting", "frontend"],
    categories: ["DevOps", "Frontend"],
    category: "DevOps",
    isPinned: false,
    isFavorite: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "3",
    name: "Figma",
    url: "https://figma.com",
    description: "Collaborative interface design tool",
    tags: ["design", "ui", "collaboration"],
    categories: ["Design"],
    category: "Design",
    isPinned: true,
    isFavorite: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const Index = () => {
  const {
    tools,
    loading,
    error,
    addTool,
    addMultipleTools,
    updateTool,
    togglePin,
    toggleFavorite,
    addToolToCategory,
    removeToolFromCategory,
    removeTool,
    trackToolUsage,
    refreshTools,
    runDiagnostics,
  } = useNeonTools();

  // The view comes from the address: /, /favorites, /recent, /categories or /category/<name>.
  const location = useLocation();
  const navigate = useNavigate();
  const categoryNames = useMemo(
    () => Array.from(new Set(tools.flatMap((t) => (t.categories?.length ? t.categories : [t.category || "Other"])))),
    [tools]
  );
  const selectedCategory = viewForPath(location.pathname, categoryNames);
  const setSelectedCategory = useCallback(
    (view: string) => {
      const path = pathForCategory(view);
      if (path !== location.pathname) navigate(path);
      window.scrollTo({ top: 0 });
    },
    [navigate, location.pathname]
  );

  const heroTitle =
    selectedCategory === "all" ? "All Tools"
    : selectedCategory === "favorites" || selectedCategory === "pinned" ? "Favorites"
    : selectedCategory === "categories" ? "Categories"
    : selectedCategory === "recently-used" ? "Recently Used"
    : selectedCategory;
  const heroMascot = selectedCategory === "all" || selectedCategory === "categories" ? "All" : heroTitle;

  // Count category page views for the admin's "hot categories" (batched, see usageService).
  useEffect(() => {
    if (!["all", "categories", "favorites", "pinned", "recently-used"].includes(selectedCategory)) {
      trackUsage("category", selectedCategory);
    }
  }, [selectedCategory]);

  // Old links used `?cat=<name>`: move them to the category's own address.
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const cat = searchParams.get("cat");
    if (cat) navigate(pathForCategory(cat), { replace: true });
    if (searchParams.get("add")) {
      setIsAddModalOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [searchParams, navigate]);

  // Reset category filter when switching away from categories view
  useEffect(() => {
    if (selectedCategory !== "categories") {
      setSelectedCategoryFilter("all");
    }
  }, [selectedCategory]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  // The bottom bar's + button (and `/?add=1` from other pages) opens the add form.
  useEffect(() => {
    const open = () => setIsAddModalOpen(true);
    window.addEventListener(ADD_TOOL_EVENT, open);
    return () => window.removeEventListener(ADD_TOOL_EVENT, open);
  }, []);
  const [isAIPromptOpen, setIsAIPromptOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Tool | null>(null);
  const { isAdmin } = useIsAdmin();
  const { isSignedIn } = useClerkAuth();
  const { user } = useUser();
  const [suggesting, setSuggesting] = useState<Tool | null>(null);

  // The admin publishes straight away; everyone else sends a suggestion for review.
  const handleSuggest = async (tool: Tool) => {
    if (!isAdmin) { setSuggesting(tool); return; }
    try {
      await publishTool(tool);
      await refreshTools();
      toast({ title: "Shared with everyone", description: `${tool.name} is now in the public catalog.` });
    } catch (err) {
      toast({ title: "Could not share", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };
  const [editingTool, setEditingTool] = useState<Tool | null>(null);
  const [sortBy, setSortBy] = useState<"recent" | "usage">("recent");
  const userCount = usePublicUserCount();
  const [viewMode, setViewMode] = useLocalStorage<"grid" | "list">(
    "view-mode",
    "grid"
  );
  const [customCategories, setCustomCategories] = useLocalStorage<string[]>(
    "custom-categories",
    []
  );
  const [deletedCategories, setDeletedCategories] = useLocalStorage<string[]>(
    "deleted-categories",
    []
  );

  // Bookmarks: a quick-launch list of tool IDs, optionally organised into groups.
  const { bookmarkIds, toggleBookmark, groups: bookmarkGroupDefs } = useBookmarks();

  // Resolve bookmarks + groups into the render-ready view the sidebar expects.
  const { resolvedGroups: bookmarkGroups, ungrouped: ungroupedBookmarks } = useMemo(
    () => resolveBookmarkView(tools, bookmarkIds, bookmarkGroupDefs),
    [tools, bookmarkIds, bookmarkGroupDefs]
  );

  // Pinned and Favorites are merged into a single "Saved" concept (the heart).
  // A tool counts as saved if either flag is set, and toggling sets both.
  const isSaved = (tool: Tool) => tool.isFavorite || tool.isPinned;

  const allCategoryNames = useMemo(() => {
    return [...defaultCategories, ...customCategories].filter(
      (category) => !deletedCategories.includes(category) // Filter out deleted categories
    );
  }, [customCategories, deletedCategories]);

  // Import functionality
  const [importType, setImportType] = useState<'csv' | 'json' | null>(null);

  const handleImportClick = (type: 'csv' | 'json') => {
    setImportType(type);
    const fileInput = document.getElementById('import-file-input') as HTMLInputElement | null;
    if (fileInput) {
      // Set on the element itself: the picker opens now, before React would render the new value.
      fileInput.accept = type === 'csv' ? '.csv,text/csv' : '.json,application/json';
      fileInput.value = '';
      fileInput.click();
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !importType) return;

    try {
      let importedTools: any[] = [];

      if (importType === 'csv') {
        importedTools = await importToolsFromCSV(file);
      } else {
        importedTools = await importToolsFromJSON(file);
      }

      if (importedTools.length === 0) {
        toast({
          title: "No tools found",
          description: "No valid tools were found in the imported file.",
          variant: "destructive",
        });
        return;
      }

      // Add imported tools
      await addMultipleTools(importedTools);

      toast({
        title: "Import Successful",
        description: `Successfully imported ${importedTools.length} tools.`,
      });

      // Reset input
      event.target.value = '';
      setImportType(null);
    } catch (err) {
      console.error("Import failed:", err);
      toast({
        title: "Import Failed",
        description: err instanceof Error ? err.message : "Failed to import tools.",
        variant: "destructive",
      });
      event.target.value = '';
      setImportType(null);
    }
  };

  const categories: Category[] = useMemo(() => {
    const categoryMap = new Map<string, number>();

    allCategoryNames.forEach((cat) => categoryMap.set(cat, 0));

    tools.forEach((tool) => {
      // Handle compatibility with older data format
      const toolCategories =
        tool.categories || (tool.category ? [tool.category] : []);

      toolCategories.forEach((category) => {
        const count = categoryMap.get(category) || 0;
        categoryMap.set(category, count + 1);
      });
    });

    return Array.from(categoryMap.entries()).map(([name, toolCount]) => ({
      id: name.toLowerCase().replace(/\s+/g, "-"),
      name,
      icon: "📁",
      toolCount,
    }));
  }, [tools, customCategories, allCategoryNames]);

  // The add form offers every category the site has, not only the built-in ones.
  const categoryOptions = useMemo(
    () => categories.map((c) => c.name).filter(Boolean).sort((a, b) => a.localeCompare(b)),
    [categories]
  );

  const filteredTools = useMemo(() => {
    let filtered = tools;

    // Filter by category
    if (selectedCategory === "favorites" || selectedCategory === "pinned") {
      filtered = filtered.filter((tool) => isSaved(tool));
    } else if (selectedCategory === "recently-used") {
      filtered = filtered.filter((tool) => tool.lastUsed);
    } else if (selectedCategory === "categories") {
      // For categories view, show all tools (they will be grouped by category later)
    } else if (selectedCategory !== "all") {
      filtered = filtered.filter((tool) => {
        // Handle compatibility with older data format
        const toolCategories =
          tool.categories || (tool.category ? [tool.category] : []);
        return toolCategories.includes(selectedCategory);
      });
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (tool) =>
          tool.name.toLowerCase().includes(query) ||
          tool.description?.toLowerCase().includes(query) ||
          tool.tags.some((tag) => tag.toLowerCase().includes(query)) ||
          tool.url.toLowerCase().includes(query) ||
          tool.notes?.toLowerCase().includes(query)
      );
    }

    // Sort tools
    return filtered.sort((a, b) => {
      if (sortBy === "usage") {
        return (b.usageCount || 0) - (a.usageCount || 0);
      } else {
        // Default: saved (favorite/pinned) first, then by creation date
        const aSaved = isSaved(a);
        const bSaved = isSaved(b);
        if (aSaved !== bSaved) {
          return aSaved ? -1 : 1;
        }
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
    });
  }, [tools, selectedCategory, searchQuery, sortBy]);

  // Group tools by category for "pinned", "favorites", and "categories" views, show flat list for "all"
  const groupedTools = useMemo(() => {
    if (selectedCategory === "all") {
      // For "all" view, show tools in a flat list without grouping by category
      return { "All Tools": filteredTools };
    } else if (
      selectedCategory === "favorites" ||
      selectedCategory === "categories"
    ) {
      // Group tools by category for "favorites" and "categories" views
      const grouped: Record<string, Tool[]> = {};

      filteredTools.forEach((tool) => {
        // Handle compatibility with older data format
        const toolCategories = tool.categories?.length
          ? tool.categories
          : tool.category
            ? [tool.category]
            : ["Uncategorized"];

        // Add the tool to each of its categories
        toolCategories.forEach((category) => {
          if (!grouped[category]) {
            grouped[category] = [];
          }
          grouped[category].push(tool);
        });
      });

      // Sort categories by number of tools (most first)
      const sortedCategories = Object.keys(grouped).sort(
        (a, b) => grouped[b].length - grouped[a].length
      );

      // Create new object with sorted keys
      const result: Record<string, Tool[]> = {};
      sortedCategories.forEach((category) => {
        result[category] = grouped[category];
      });

      return result;
    } else {
      // For specific category views
      return { [selectedCategory]: filteredTools };
    }
  }, [filteredTools, selectedCategory]);

  // Category filter state for Categories view
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("all");

  // Get unique categories from tools for filtering
  const availableCategoriesForFilter = useMemo(() => {
    const categorySet = new Set<string>();
    tools.forEach((tool) => {
      const toolCategories = tool.categories?.length
        ? tool.categories
        : tool.category
          ? [tool.category]
          : ["Uncategorized"];
      toolCategories.forEach((category) => categorySet.add(category));
    });
    return Array.from(categorySet).sort();
  }, [tools]);

  // Filter grouped tools by selected category filter
  const filteredGroupedTools = useMemo(() => {
    if (selectedCategory === "categories" && selectedCategoryFilter !== "all") {
      // Filter to show only the selected category
      const filtered = Object.entries(groupedTools).filter(
        ([category]) => category === selectedCategoryFilter
      );
      return Object.fromEntries(filtered);
    }
    return groupedTools;
  }, [groupedTools, selectedCategory, selectedCategoryFilter]);

  const favoritesCount = tools.filter((tool) => isSaved(tool)).length;
  const allToolsCount = tools.length; // Total unique tools

  // Calculate number of unique categories
  const categoriesCount = useMemo(() => {
    const categorySet = new Set<string>();
    tools.forEach((tool) => {
      const toolCategories = tool.categories?.length
        ? tool.categories
        : tool.category
          ? [tool.category]
          : ["Uncategorized"];
      toolCategories.forEach((category) => categorySet.add(category));
    });
    return categorySet.size;
  }, [tools]);

  const recentlyUsedCount = tools.filter(
    (tool) =>
      tool.lastUsed &&
      new Date().getTime() - new Date(tool.lastUsed).getTime() <
      7 * 24 * 60 * 60 * 1000
  ).length;

  const handleSaveTool = async (
    toolData: Omit<Tool, "id" | "createdAt" | "updatedAt">,
    sendToAdmin = false
  ) => {
    try {
      if (editingTool) {
        // Update existing tool
        await updateTool({
          ...editingTool,
          ...toolData,
        });
        toast({
          title: "Tool updated",
          description: `${toolData.name} has been updated successfully.`,
        });
      } else {
        // Add new tool
        const saved = await addTool(toolData);
        if (!saved) return; // signed out: they were asked to sign in
        if (sendToAdmin) {
          // The tool is already saved: a failed suggestion must not look like a failed save.
          try {
            await suggestTool(saved, {
              email: user?.primaryEmailAddress?.emailAddress,
              name: user?.fullName || user?.username || undefined,
            });
            toast({
              title: "Saved and sent to the admin",
              description: `${toolData.name} is in your tools. If the admin approves it, everyone will see it.`,
            });
          } catch (err) {
            toast({
              title: "Saved, but not sent to the admin",
              description: `${toolData.name} is in your tools. ${err instanceof Error ? err.message : ""} You can try again with "Suggest for everyone" on its card.`,
              variant: "destructive",
            });
          }
        }
      }
      setEditingTool(null);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to save tool. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to save tool:", err);
    }
  };

  const handleAIToolsGenerated = async (
    aiTools: Omit<Tool, "id" | "createdAt" | "updatedAt" | "isPinned">[]
  ) => {
    try {
      const toolsWithIsPinned = aiTools.map((tool) => ({
        ...tool,
        isPinned: false,
      }));

      await addMultipleTools(toolsWithIsPinned);

      toast({
        title: "AI Tools Generated",
        description: `${aiTools.length} tools have been added to your dashboard.`,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to generate AI tools. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to generate AI tools:", err);
    }
  };

  // Every delete goes through the confirmation dialog first.
  const handleDeleteTool = (id: string) => {
    const tool = tools.find((t) => t.id === id);
    if (tool) setPendingDelete(tool);
  };

  const confirmDeleteTool = async (tool: Tool, scope: RemoveScope) => {
    try {
      await removeTool(tool.id, scope);
      setPendingDelete(null);
      toast({
        title: scope === "everyone" ? "Removed for everyone" : tool.isShared ? "Tool hidden" : "Tool removed",
        description:
          scope === "everyone"
            ? `${tool.name} is no longer in the public catalog.`
            : tool.isShared
              ? `${tool.name} is hidden from your dashboard.`
              : `${tool.name} has been removed from your tools.`,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to delete tool. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to delete tool:", err);
    }
  };

  const handleTogglePin = async (id: string) => {
    try {
      await togglePin(id);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to toggle pin status. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to toggle pin:", err);
    }
  };

  // Pinned + Favorites are merged: toggling sets both flags to the same value
  // so the single heart is the one source of truth.
  const handleToggleFavorite = async (id: string) => {
    const tool = tools.find((t) => t.id === id);
    if (!tool) return;
    const next = !isSaved(tool);
    try {
      await updateTool({ ...tool, isFavorite: next, isPinned: next });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to update favorites. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to toggle favorite:", err);
    }
  };

  const handleEditTool = (tool: Tool) => {
    setEditingTool(tool);
    setIsAddModalOpen(true);
  };

  const handleToolClick = async (tool: Tool) => {
    // Never opens a script or data link, even one saved before imports were checked.
    const url = webLink(tool.url);
    // Counted in this browser and sent in a batch later (see usageService).
    trackUsage("tool", tool.name);
    // Update usage tracking
    try {
      await trackToolUsage(tool.id);
      if (url) window.open(url, "_blank");
    } catch (err) {
      // Just open the URL even if tracking fails
      if (url) window.open(url, "_blank");
      console.error("Failed to track tool usage:", err);
    }
  };

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    setEditingTool(null);
  };

  const handleAddAITool = async (
    toolData: Omit<Tool, "id" | "createdAt" | "updatedAt" | "isPinned">
  ) => {
    try {
      await addTool({
        ...toolData,
        isPinned: false,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to add tool. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to add AI tool:", err);
    }
  };

  const handleNavigateToTool = (tool: Tool) => {
    // First, update the lastUsed and usageCount
    handleToolClick(tool);

    // Then, select the category of the tool
    setSelectedCategory(tool.category);

    // Optionally, you could scroll to the tool card
    // This would require adding an id to the tool card and using scrollIntoView
  };

  // Handle creating a new custom category
  const handleCreateCategory = (categoryName: string) => {
    if (categoryName) {
      // Check if it was previously deleted default category
      if (
        defaultCategories.includes(categoryName) &&
        deletedCategories.includes(categoryName)
      ) {
        // Remove from deleted categories to restore it
        setDeletedCategories((prev) =>
          prev.filter((cat) => cat !== categoryName)
        );

        // Optionally switch to the restored category
        setSelectedCategory(categoryName);

        toast({
          title: "Category restored",
          description: `"${categoryName}" category has been restored.`,
        });
      }
      // Check if it's a new custom category
      else if (!allCategoryNames.includes(categoryName)) {
        setCustomCategories((prev) => [...prev, categoryName]);

        // Optionally switch to the new category
        setSelectedCategory(categoryName);

        toast({
          title: "Category created",
          description: `"${categoryName}" has been added to your categories.`,
        });
      }
    }
  };

  // Handle deleting a category and moving its tools to "Other"
  const handleDeleteCategory = async (categoryName: string) => {
    // Don't allow deleting the "Other" category
    if (categoryName === "Other") {
      toast({
        title: "Cannot delete Other category",
        description:
          "The 'Other' category cannot be deleted as it's used as a fallback for uncategorized tools.",
        variant: "destructive",
      });
      return;
    }

    try {
      // Find all tools in this category
      const toolsInCategory = tools.filter((tool) =>
        tool.categories.includes(categoryName)
      );

      // Update each tool to move from this category to "Other"
      for (const tool of toolsInCategory) {
        const updatedCategories = tool.categories
          .filter((cat) => cat !== categoryName)
          .concat(tool.categories.includes("Other") ? [] : ["Other"]);

        await updateTool({
          ...tool,
          categories: updatedCategories,
        });
      }

      // If it's a custom category, remove it from custom categories
      if (customCategories.includes(categoryName)) {
        setCustomCategories((prev) =>
          prev.filter((cat) => cat !== categoryName)
        );
      }
      // If it's a default category, add it to deleted categories
      else if (defaultCategories.includes(categoryName)) {
        setDeletedCategories((prev) => [...prev, categoryName]);
      }

      // If we're currently viewing the deleted category, switch to "all"
      if (selectedCategory === categoryName) {
        setSelectedCategory("all");
      }

      toast({
        title: "Category deleted",
        description: `Category "${categoryName}" has been deleted and its tools moved to "Other".`,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to delete category. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to delete category:", err);
    }
  };

  // Helper function to add a tool to a new category
  const handleAddToolToCategory = async (
    toolId: string,
    categoryName: string
  ) => {
    try {
      const tool = tools.find((t) => t.id === toolId);
      if (!tool) {
        toast({
          title: "Error",
          description: "Tool not found.",
          variant: "destructive",
        });
        return;
      }

      // Check if tool already has this category
      if (tool.categories.includes(categoryName)) {
        toast({
          title: "Category exists",
          description: `Tool is already in the "${categoryName}" category.`,
        });
        return;
      }

      // Add the tool to the new category using the addToolToCategory function
      await addToolToCategory(toolId, categoryName);

      toast({
        title: "Category added",
        description: `Tool has been added to the "${categoryName}" category.`,
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to add tool to category. Please try again.",
        variant: "destructive",
      });
      console.error("Failed to add tool to category:", err);
    }
  };

  return (
    <div className="dt-page min-h-screen bg-background flex w-full overflow-x-clip">
      <Sidebar
        categories={[
          ...categories,
          {
            id: "recently-used",
            name: "Recently Used",
            icon: "🕒",
            toolCount: recentlyUsedCount,
          },
        ]}
        selectedCategory={selectedCategory}
        onCategorySelect={setSelectedCategory}
        favoritesCount={favoritesCount}
        allToolsCount={allToolsCount}
        categoriesCount={categoriesCount}
        onAIPrompt={() => setIsAIPromptOpen(true)}
        onCreateCategory={handleCreateCategory}
        onDeleteCategory={handleDeleteCategory}
        customCategories={customCategories}
        bookmarkGroups={bookmarkGroups}
        ungroupedBookmarks={ungroupedBookmarks}
        onBookmarkClick={handleToolClick}
        onRemoveBookmark={toggleBookmark}
      />

      <div className="flex min-w-0 flex-1 flex-col md:ml-60">
        {/* Phones: a compact app bar; the rest of the navigation sits in the bottom tab bar. */}
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/60 bg-background/85 px-4 backdrop-blur-xl md:hidden">
          <Logo size={26} />
          <div className="flex items-center gap-2">
            <TourButton iconOnly onClick={() => setIsTourOpen(true)} />
            <ThemeToggle />
          </div>
        </div>

        <header className="dt-hero mx-3 mt-3 sm:mx-6 md:mt-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <Mascot
                category={heroMascot}
                size={68}
                play="always"
                className="-my-2 -ml-1 sm:h-[76px] sm:w-[76px]"
              />
              <div className="min-w-0">
                <h2 className="truncate text-[1.85rem] leading-none sm:text-4xl">{heroTitle}</h2>
                <p className="mt-1.5 text-sm font-semibold">
                  {filteredTools.length} {filteredTools.length === 1 ? "tool" : "tools"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:flex-wrap sm:gap-3">
              {userCount && userCount.users >= MIN_PUBLIC_USERS && (
                <span
                  className="hidden h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#0B1424] lg:inline-flex"
                  title={`${userCount.users.toLocaleString()} ${userCount.users === 1 ? "person uses" : "people use"} DevTools, ${userCount.active7} active this week`}
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <strong>{userCount.users.toLocaleString()}</strong> {userCount.users === 1 ? "user" : "users"}
                  {userCount.active7 > 0 && <span className="font-medium text-[#0B1424]/65">· {userCount.active7} this week</span>}
                </span>
              )}
              <div className="hidden items-center gap-3 sm:flex">
                <ThemeToggle />
                <TourButton onClick={() => setIsTourOpen(true)} />
              </div>

              <div role="group" aria-label="Sort tools" className="dt-seg min-w-0">
                <button type="button" aria-pressed={sortBy === "recent"} onClick={() => setSortBy("recent")}>
                  <Clock className="hidden h-4 w-4 sm:block" aria-hidden="true" /> Recent
                </button>
                <button type="button" aria-pressed={sortBy === "usage"} onClick={() => setSortBy("usage")}>
                  <TrendingUp className="hidden h-4 w-4 sm:block" aria-hidden="true" /> Popular
                </button>
              </div>

              <div className="ml-auto flex items-center gap-2 sm:ml-0 sm:gap-3">
                <div role="group" aria-label="Layout" className="dt-seg">
                  <button type="button" aria-pressed={viewMode === "grid"} aria-label="Grid view" onClick={() => setViewMode("grid")}>
                    <Grid className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" aria-pressed={viewMode === "list"} aria-label="List view" onClick={() => setViewMode("list")}>
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="dt-round" aria-label="Import, export and AI">
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Manage</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onClick={() => setIsAIPromptOpen(true)}>
                      <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" /> Generate tools with AI
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => exportToolsAsCSV(tools)}>
                      <Download className="mr-2 h-4 w-4" aria-hidden="true" /> Export as CSV
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => exportToolsAsJSON(tools)}>
                      <Download className="mr-2 h-4 w-4" aria-hidden="true" /> Export as JSON
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => handleImportClick("csv")}>
                      <Upload className="mr-2 h-4 w-4" aria-hidden="true" /> Import CSV
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleImportClick("json")}>
                      <Upload className="mr-2 h-4 w-4" aria-hidden="true" /> Import JSON
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        </header>

        <ContributeBar onDashboard />

        <main className="flex-1 px-3 pb-28 pt-4 sm:p-6 md:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-6">
            <div className="lg:col-span-3">
              <SearchBar
                onSearch={setSearchQuery}
                onAddTool={() => setIsAddModalOpen(true)}
                onAddAITool={handleAddAITool}
                onNavigateToTool={handleNavigateToTool}
                tools={tools}
              />

              {!["all", "categories", "favorites", "pinned", "recently-used"].includes(selectedCategory) && (
                <CategoryHero
                  name={selectedCategory}
                  count={filteredTools.length}
                  related={categories
                    .filter((c) => c.toolCount > 0 || c.name === selectedCategory)
                    .sort((a, b) => b.toolCount - a.toolCount)}
                  onSelect={setSelectedCategory}
                />
              )}

              {!loading && !error && !searchQuery && ["all", "categories"].includes(selectedCategory) && (
                <CategoryLegend categories={categories} selected={selectedCategory} onSelect={setSelectedCategory} />
              )}

              {/* Most Used Tools Section */}
              {!loading && !error && !searchQuery && selectedCategory === 'all' && (
                <MostUsedTools
                  tools={tools}
                  onToolClick={handleToolClick}
                  onEdit={handleEditTool}
                  onDelete={handleDeleteTool}
                  onTogglePin={handleTogglePin}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToCategory={handleAddToolToCategory}
                  availableCategories={allCategoryNames}
                />
              )}

              {/* Category filter (only on the Categories view) */}
              {selectedCategory === "categories" && (
                <div className="mb-4">
                  <div className="flex flex-col gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-2">
                        Filter by Category
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {selectedCategoryFilter === "all"
                          ? `Showing all categories (${filteredTools.length} tools)`
                          : `Showing ${selectedCategoryFilter} (${filteredGroupedTools[selectedCategoryFilter]
                            ?.length || 0
                          } tools)`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant={
                          selectedCategoryFilter === "all" ? "default" : "outline"
                        }
                        size="sm"
                        onClick={() => setSelectedCategoryFilter("all")}
                        className="h-8 px-3 text-xs"
                      >
                        All Categories
                      </Button>
                      {availableCategoriesForFilter.map((category) => (
                        <Button
                          key={category}
                          variant={
                            selectedCategoryFilter === category
                              ? "default"
                              : "outline"
                          }
                          size="sm"
                          onClick={() => setSelectedCategoryFilter(category)}
                          className="h-8 px-3 text-xs"
                        >
                          {category}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="text-center py-12">
                  <div className="mx-auto w-24 h-24 bg-muted rounded-full flex items-center justify-center mb-4">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    Loading tools...
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    Please wait while we fetch your tools.
                  </p>
                </div>
              ) : error ? (
                <div className="text-center py-12">
                  <div className="mx-auto w-24 h-24 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
                    <span className="text-3xl">⚠️</span>
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    Error Loading Tools
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    {error.message ||
                      "There was a problem loading your tools. Please try again later."}
                  </p>
                  <Button onClick={() => window.location.reload()}>
                    Try Again
                  </Button>
                </div>
              ) : filteredTools.length === 0 ? (
                <div className="text-center py-12">
                  <div className="mx-auto w-24 h-24 bg-muted rounded-full flex items-center justify-center mb-4">
                    <div className="w-8 h-8 bg-muted-foreground/30 rounded" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    {searchQuery ? "No tools found" : "No tools yet"}
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    {searchQuery
                      ? "Try adjusting your search terms or browse different categories."
                      : "Start building your developer toolkit by adding your first tool or use AI to generate suggestions."}
                  </p>
                  <div className="flex gap-2 justify-center">
                    {!searchQuery && (
                      <>
                        <Button
                          onClick={() => setIsAddModalOpen(true)}
                          className="bg-primary hover:bg-primary/90 text-primary-foreground"
                        >
                          Add Your First Tool
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setIsAIPromptOpen(true)}
                          className="flex items-center gap-2"
                        >
                          <Sparkles className="h-4 w-4" />
                          Generate with AI
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ) : viewMode === "grid" ? (
                <div className="mt-4 space-y-8 sm:mt-6">
                  {Object.entries(filteredGroupedTools).map(
                    ([category, tools]) => (
                      <div key={category}>
                        {category !== selectedCategory && Object.keys(filteredGroupedTools).length > 1 && (
                        <h3 className="ci-host mb-4 flex items-center gap-2.5 border-b pb-2 text-lg font-semibold">
                          <CategoryIcon name={category} size={14} tile />
                          {category}
                          <span className="text-sm font-medium tabular-nums text-muted-foreground">{tools.length}</span>
                        </h3>
                        )}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                          {tools.map((tool) => (
                            <ToolCard
                              key={tool.id}
                              tool={tool}
                              onEdit={handleEditTool}
                              onDelete={handleDeleteTool}
                              onTogglePin={handleTogglePin}
                              onToggleFavorite={handleToggleFavorite}
                              onToolClick={handleToolClick}
                              onAddToCategory={handleAddToolToCategory}
                              availableCategories={allCategoryNames}
                              isBookmarked={bookmarkIds.includes(tool.id)}
                              onToggleBookmark={toggleBookmark}
                              onSuggest={isSignedIn ? handleSuggest : undefined}
                              suggestLabel={isAdmin ? "Share with everyone" : "Suggest for everyone"}
                            />
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="space-y-6 mt-6">
                  {Object.entries(filteredGroupedTools).map(
                    ([category, tools]) => (
                      <div key={category}>
                        <h3 className="text-lg font-medium mb-3 pb-1 border-b">
                          {category}{" "}
                          <span className="text-muted-foreground text-sm font-normal">
                            ({tools.length})
                          </span>
                        </h3>
                        <div className="flex flex-col gap-2">
                          {tools.map((tool) => (
                            <ToolListItem
                              key={tool.id}
                              tool={tool}
                              onEdit={handleEditTool}
                              onDelete={handleDeleteTool}
                              onTogglePin={handleTogglePin}
                              onToggleFavorite={handleToggleFavorite}
                              onToolClick={handleToolClick}
                              onAddToCategory={handleAddToolToCategory}
                              availableCategories={allCategoryNames}
                            />
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <AddToolModal
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        onSave={handleSaveTool}
        categories={categoryOptions}
        editingTool={editingTool}
        canSendToAdmin={!!isSignedIn && !isAdmin}
        publishesToEveryone={!!OWNER_USER_ID && user?.id === OWNER_USER_ID}
      />

      <Dialog open={isAIPromptOpen} onOpenChange={setIsAIPromptOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <AIPromptInput
            onToolsGenerated={handleAIToolsGenerated}
            onClose={() => setIsAIPromptOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <TourDialog open={isTourOpen} onOpenChange={setIsTourOpen} />
      <MobileTabBar />
      <SuggestToolDialog tool={suggesting} onClose={() => setSuggesting(null)} />
      <DeleteToolDialog
        tool={pendingDelete}
        isAdmin={isAdmin}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteTool}
      />
      <TourNudge ready={!loading && tools.length > 0} onWatch={() => setIsTourOpen(true)} />

      {/* Hidden file input for imports */}
      <input
        type="file"
        id="import-file-input"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
};

export default Index;
