import { useState, useEffect, useCallback, useMemo } from 'react';
import { applyVisits, recordVisit } from '@/lib/visits';
import { Tool } from '@/types';
import {
  getAllTools,
  createTool,
  updateTool,
  deleteTool,
  toggleToolPin,
  updateToolUsage,
  createMultipleTools,
  checkNeonAvailability,
  addToolToCategory as neonAddToolToCategory,
  checkAndFixCategoriesColumn,
  recoverTools,
  runToolsDiagnostics
} from '@/services/neonService';
import { useLocalStorage } from './useLocalStorage';
import { toast } from '@/hooks/use-toast';
import { useAuth, useUser } from '@clerk/react';
import { touchUser } from '@/services/communityService';
import { getPublicTools, readCachedPublicTools, mergeTools, isSharedId, publishTool, unpublishTool, deleteSharedTool, normalizeUrl, OWNER_USER_ID } from '@/services/publicToolsService';
import { neon } from '@/integrations/neon/client';

// Last full list this browser showed (own + shared), so a reload paints instantly and then
// refreshes in the background instead of showing a spinner for several seconds.
const SNAPSHOT_KEY = 'tools-snapshot-v1';
type Snapshot = { uid: string; tools: Tool[] };

const reviveTool = (t: Tool): Tool => ({
  ...t,
  createdAt: new Date(t.createdAt),
  updatedAt: new Date(t.updatedAt),
  lastUsed: t.lastUsed ? new Date(t.lastUsed) : undefined,
});

const readSnapshot = (): Snapshot | null => {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as Snapshot;
    return { uid: snap.uid, tools: (snap.tools || []).map(reviveTool) };
  } catch {
    return null;
  }
};

const writeSnapshot = (uid: string, tools: Tool[]) => {
  try { localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ uid, tools })); } catch { /* quota */ }
};

// Shared tools this user chose to hide from their own dashboard.
const HIDDEN_KEY = 'hidden-shared-tools';
const readHidden = (): string[] => {
  try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'); } catch { return []; }
};

export type RemoveScope = 'mine' | 'everyone';

export function useNeonTools() {
  const [initial] = useState(() => {
    const snap = readSnapshot();
    if (snap?.tools.length) return snap.tools;
    const shared = readCachedPublicTools();
    return shared.length ? shared : null;
  });
  const [tools, setTools] = useState<Tool[]>(initial ?? []);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<Error | null>(null);
  const [isNeonConnected, setIsNeonConnected] = useState(false);
  const [visitTick, setVisitTick] = useState(0);
  const [hiddenShared, setHiddenShared] = useState<string[]>(readHidden);

  // Keep tools in localStorage as a fallback/cache
  const [cachedTools, setCachedTools] = useLocalStorage<Tool[]>('dev-dashboard-tools-cache', []);

  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const signedIn = !!isSignedIn;

  // Start fetching the shared catalog immediately: it does not depend on who is signed in.
  useEffect(() => {
    let cancelled = false;
    getPublicTools().then((shared) => {
      if (cancelled || !shared.length) return;
      // First visit with nothing cached: show the catalog as soon as it arrives.
      setLoading((wasLoading) => {
        if (wasLoading) setTools(shared);
        return false;
      });
    });
    return () => { cancelled = true; };
  }, []);

  // Own tools (signed in only) merged with the shared catalog everyone can see.
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;

    async function loadTools() {
      try {
        setError(null);

        const loadOwn = async (): Promise<Tool[]> => {
          if (!signedIn) return [];
          const neonAvailable = await checkNeonAvailability();
          if (cancelled) return [];
          setIsNeonConnected(neonAvailable);
          let own = await getAllTools();
          // Nothing under this account: try to recover tools saved under an older id.
          if (own.length === 0 && neonAvailable) {
            const recovered = await recoverTools();
            if (recovered) {
              own = await getAllTools();
              toast({ title: "Tools recovered", description: "Your previous tools have been restored." });
            }
          }
          return own;
        };

        if (!signedIn) setIsNeonConnected(false);
        const [ownTools, shared] = await Promise.all([loadOwn(), getPublicTools()]);
        if (cancelled) return;

        const merged = mergeTools(ownTools, shared);
        setTools(merged);
        setCachedTools(ownTools);
        writeSnapshot(userId || 'anon', merged);

        // Lets the admin see who uses the app (once per session, in the background).
        if (signedIn) {
          void touchUser({
            email: user?.primaryEmailAddress?.emailAddress,
            name: user?.fullName || user?.username || undefined,
            imageUrl: user?.imageUrl,
            toolCount: ownTools.length,
          }).catch(() => undefined);
        }

        // One-off repair of an old column format; no need to pay for it on every load.
        if (signedIn && !localStorage.getItem('categories-column-checked')) {
          checkAndFixCategoriesColumn()
            .then(() => localStorage.setItem('categories-column-checked', '1'))
            .catch(() => undefined);
        }
      } catch (err) {
        console.error('Failed to load tools:', err);
        if (cancelled) return;
        setError(err instanceof Error ? err : new Error('Failed to load tools'));
        toast({
          title: "Error loading tools",
          description: err instanceof Error ? err.message : "Failed to load tools",
          variant: "destructive",
        });
        if (cachedTools.length > 0) setTools(cachedTools);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTools();
    return () => { cancelled = true; };
  }, [isLoaded, signedIn, userId]);

  // Keep the snapshot in step with edits made during this visit.
  useEffect(() => {
    if (!isLoaded || loading) return;
    writeSnapshot(userId || 'anon', tools);
  }, [tools, isLoaded, loading, userId]);

  // Shared tools are read-only. Saving one (pin / favourite / edit) copies it into the user's own
  // tools; signed-out visitors are asked to sign in first.
  const requireSignIn = () => {
    toast({ title: "Sign in to save tools", description: "Create a free account to keep your own list." });
  };
  const saveCopyOfShared = async (tool: Tool, patch: Partial<Tool> = {}) => {
    if (!signedIn) { requireSignIn(); return undefined; }
    const { id: _id, createdAt: _c, updatedAt: _u, isShared: _s, ...rest } = tool;
    void _id; void _c; void _u; void _s;
    return addTool({ ...rest, ...patch, isPinned: patch.isPinned ?? tool.isPinned, isFavorite: patch.isFavorite ?? tool.isFavorite });
  };

  // Add a new tool
  const addTool = useCallback(async (tool: Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>) => {
    console.log("Adding new tool:", tool);
    try {
      // Make sure the tool has a categories array
      const toolWithCategories = {
        ...tool,
        categories: tool.categories || (tool.category ? [tool.category] : [])
      };

      const newTool = await createTool(toolWithCategories);
      console.log("Tool added successfully:", newTool);
      
      setTools(prev => [newTool, ...prev]);
      setCachedTools(prev => [newTool, ...prev]);

      // The admin's tools go to everyone; everyone else's stay in their own inventory.
      const isOwner = !!OWNER_USER_ID && userId === OWNER_USER_ID;
      let sharedNow = false;
      if (isOwner && newTool.url) {
        try {
          await publishTool(newTool);
          sharedNow = true;
          const shared = await getPublicTools();
          setTools(prev => mergeTools(prev.filter(t => !t.isShared), shared));
        } catch (err) {
          console.warn('Could not share the new tool:', err instanceof Error ? err.message : err);
        }
      }

      toast({
        title: "Tool added",
        description: sharedNow
          ? `${tool.name} is now visible to everyone`
          : `${tool.name} has been added to your dashboard`,
      });
      
      return newTool;
    } catch (err) {
      console.error('Failed to add tool:', err);
      setError(err instanceof Error ? err : new Error('Failed to add tool'));
      
      toast({
        title: "Error adding tool",
        description: err instanceof Error ? err.message : "Failed to add tool",
        variant: "destructive",
      });
      
      throw err;
    }
  }, [userId]);

  // Add multiple tools (for AI generation)
  const addMultipleTools = useCallback(async (newTools: Array<Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>>) => {
    try {
      // Make sure each tool has a categories array
      const toolsWithCategories = newTools.map(tool => ({
        ...tool,
        categories: tool.categories || (tool.category ? [tool.category] : [])
      }));
      
      const addedTools = await createMultipleTools(toolsWithCategories);
      setTools(prev => [...addedTools, ...prev]);
      setCachedTools(prev => [...addedTools, ...prev]);
      return addedTools;
    } catch (err) {
      console.error('Failed to add multiple tools:', err);
      setError(err instanceof Error ? err : new Error('Failed to add multiple tools'));
      throw err;
    }
  }, []);

  // Update a tool
  const updateToolData = useCallback(async (tool: Tool) => {
    try {
      const updatedTool = await updateTool(tool);
      setTools(prev => prev.map(t => t.id === tool.id ? updatedTool : t));
      setCachedTools(prev => prev.map(t => t.id === tool.id ? updatedTool : t));
      return updatedTool;
    } catch (err) {
      console.error('Failed to update tool:', err);
      setError(err instanceof Error ? err : new Error('Failed to update tool'));
      throw err;
    }
  }, []);

  // Toggle pin status
  const togglePin = useCallback(async (id: string) => {
    const tool = tools.find(t => t.id === id);
    if (!tool) {
      console.error(`Cannot toggle pin: Tool with ID ${id} not found`);
      return;
    }

    const updatedIsPinned = !tool.isPinned;

    try {
      await toggleToolPin(id, updatedIsPinned);
      
      // Update local state optimistically
      const updatedTool = { ...tool, isPinned: updatedIsPinned, updatedAt: new Date() };
      setTools(prev => prev.map(t => t.id === id ? updatedTool : t));
      setCachedTools(prev => prev.map(t => t.id === id ? updatedTool : t));
    } catch (err) {
      console.error('Failed to toggle pin status:', err);
      setError(err instanceof Error ? err : new Error('Failed to toggle pin status'));
      throw err;
    }
  }, [tools]);

  // Delete a tool
  const removeTool = useCallback(async (id: string) => {
    try {
      await deleteTool(id);
      setTools(prev => prev.filter(tool => tool.id !== id));
      setCachedTools(prev => prev.filter(tool => tool.id !== id));
    } catch (err) {
      console.error('Failed to delete tool:', err);
      setError(err instanceof Error ? err : new Error('Failed to delete tool'));
      throw err;
    }
  }, []);

  // Track usage when a tool is clicked
  const trackToolUsage = useCallback(async (id: string) => {
    try {
      await updateToolUsage(id);
      
      // Update local state optimistically
      setTools(prev => prev.map(tool => {
        if (tool.id === id) {
          return {
            ...tool,
            lastUsed: new Date(),
            usageCount: (tool.usageCount || 0) + 1,
            updatedAt: new Date(),
          };
        }
        return tool;
      }));

      setCachedTools(prev => prev.map(tool => {
        if (tool.id === id) {
          return {
            ...tool,
            lastUsed: new Date(),
            usageCount: (tool.usageCount || 0) + 1,
            updatedAt: new Date(),
          };
        }
        return tool;
      }));
    } catch (err) {
      console.error('Failed to track tool usage:', err);
      // Don't throw error here as this is not critical
    }
  }, []);

  // Update to handle multiple categories and favorites
  const toggleFavorite = async (id: string) => {
    try {
      const tool = tools.find(t => t.id === id);
      if (!tool) return;
      
      const updatedTool = { 
        ...tool, 
        isFavorite: !tool.isFavorite,
        updatedAt: new Date() 
      };
      
      // If using Neon
      if (isNeonConnected) {
        const { error } = await neon
          .from('tools')
          .update({ 
            is_favorite: updatedTool.isFavorite,
            updated_at: updatedTool.updatedAt
          })
          .eq('id', id);
          
        if (error) throw error;
      } 
      // If using localStorage
      else {
        const updatedTools = tools.map(t => 
          t.id === id ? updatedTool : t
        );
        localStorage.setItem('dev-dashboard-tools', JSON.stringify(updatedTools));
      }
      
      // Update local state
      setTools(prevTools => 
        prevTools.map(t => t.id === id ? updatedTool : t)
      );
      
      // Also update cached tools
      setCachedTools(prevTools => 
        prevTools.map(t => t.id === id ? updatedTool : t)
      );
      
    } catch (error) {
      console.error('Error toggling favorite:', error);
      throw error;
    }
  };

  // Add a tool to a category
  const addToolToCategory = async (toolId: string, category: string) => {
    try {
      console.log(`Hook: Adding tool ${toolId} to category "${category}"`);
      
      const tool = tools.find(t => t.id === toolId);
      if (!tool) {
        console.error(`Tool with ID ${toolId} not found`);
        toast({
          title: "Error",
          description: "Could not find the tool in your collection.",
          variant: "destructive"
        });
        throw new Error(`Tool with ID ${toolId} not found`);
      }
      
      // Make sure categories is initialized and is an array
      const currentCategories = Array.isArray(tool.categories) ? tool.categories : 
                               (tool.category ? [tool.category] : []);
      
      // Make sure we don't add duplicate categories
      if (currentCategories.includes(category)) {
        console.log(`Tool already in category: ${category}`);
        toast({
          title: "Tool already in category",
          description: `This tool is already in the "${category}" category.`
        });
        return;
      }
      
      const updatedCategories = [...currentCategories, category];
      console.log(`Adding tool to category: ${category}`, updatedCategories);
      
      const updatedTool = { 
        ...tool, 
        categories: updatedCategories,
        updatedAt: new Date() 
      };
      
      // Optimistically update the UI first
      setTools(prevTools => 
        prevTools.map(t => t.id === toolId ? updatedTool : t)
      );
      setCachedTools(prevTools => 
        prevTools.map(t => t.id === toolId ? updatedTool : t)
      );
      
      // If using Neon
      if (isNeonConnected) {
        try {
          await neonAddToolToCategory(toolId, category);
          
          // Successful operation
          toast({
            title: "Category added",
            description: `Tool added to the "${category}" category.`
          });
        } catch (error) {
          console.error("Neon error adding tool to category:", error);
          
          // Revert the optimistic UI update
          setTools(prevTools => 
            prevTools.map(t => t.id === toolId ? tool : t)
          );
          setCachedTools(prevTools => 
            prevTools.map(t => t.id === toolId ? tool : t)
          );
          
          toast({
            title: "Error",
            description: `Failed to add tool to "${category}" category. ${error.message || 'Please try again.'}`,
            variant: "destructive"
          });
          
          throw error;
        }
      } 
      // If using localStorage
      else {
        try {
          const updatedTools = tools.map(t => 
            t.id === toolId ? updatedTool : t
          );
          localStorage.setItem('dev-dashboard-tools', JSON.stringify(updatedTools));
          
          toast({
            title: "Category added",
            description: `Tool added to the "${category}" category.`
          });
        } catch (localError) {
          console.error("localStorage error:", localError);
          
          // Revert the optimistic UI update
          setTools(prevTools => 
            prevTools.map(t => t.id === toolId ? tool : t)
          );
          setCachedTools(prevTools => 
            prevTools.map(t => t.id === toolId ? tool : t)
          );
          
          toast({
            title: "Error",
            description: "Failed to add tool to category in local storage. Please try again.",
            variant: "destructive"
          });
          
          throw localError;
        }
      }
      
    } catch (error) {
      console.error('Error adding tool to category:', error);
      // Toast is already shown in the specific error handling sections
      throw error;
    }
  };

  // Remove a tool from a category
  const removeToolFromCategory = async (toolId: string, category: string) => {
    try {
      const tool = tools.find(t => t.id === toolId);
      if (!tool) return;
      
      const updatedCategories = tool.categories.filter(c => c !== category);
      const updatedTool = { 
        ...tool, 
        categories: updatedCategories,
        updatedAt: new Date() 
      };
      
      // If using Neon
      if (isNeonConnected) {
        const { error } = await neon
          .from('tools')
          .update({ 
            categories: updatedCategories,
            updated_at: updatedTool.updatedAt
          })
          .eq('id', toolId);
          
        if (error) throw error;
      } 
      // If using localStorage
      else {
        const updatedTools = tools.map(t => 
          t.id === toolId ? updatedTool : t
        );
        localStorage.setItem('dev-dashboard-tools', JSON.stringify(updatedTools));
      }
      
      // Update local state
      setTools(prevTools => 
        prevTools.map(t => t.id === toolId ? updatedTool : t)
      );
      
      // Also update cached tools
      setCachedTools(prevTools => 
        prevTools.map(t => t.id === toolId ? updatedTool : t)
      );
      
    } catch (error) {
      console.error('Error removing tool from category:', error);
      throw error;
    }
  };

  const isOwner = !!OWNER_USER_ID && userId === OWNER_USER_ID;

  /**
   * 'mine' removes the tool from this user's own list only (a shared one is just hidden here).
   * 'everyone' (admin only) also takes it out of the public catalog.
   */
  const removeWithScope = async (id: string, scope: RemoveScope = 'mine') => {
    const tool = tools.find((t) => t.id === id);
    if (!tool) return;
    // The UI only offers 'everyone' to the admin; the database rejects it for anyone else.
    const everyone = scope === 'everyone';
    const key = normalizeUrl(tool.url);

    if (isSharedId(id)) {
      if (everyone) {
        await deleteSharedTool(id);
      } else {
        const next = Array.from(new Set([...hiddenShared, key]));
        localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
        setHiddenShared(next);
        return;
      }
    } else {
      if (everyone && tool.url) await unpublishTool(tool.url);
      await removeTool(id);
    }

    if (everyone) {
      setTools((prev) => prev.filter((t) => normalizeUrl(t.url) !== key));
    } else {
      // Own copy gone: if it is still in the shared catalog it shows again as a shared tool.
      const shared = await getPublicTools();
      setTools((prev) => mergeTools(prev.filter((t) => !t.isShared && t.id !== id), shared));
    }
  };

  const toolsWithVisits = useMemo(() => {
    const hidden = new Set(hiddenShared);
    const visible = hidden.size ? tools.filter((t) => !(t.isShared && hidden.has(normalizeUrl(t.url)))) : tools;
    return applyVisits(visible, isSharedId);
  }, [tools, visitTick, hiddenShared]);

  return {
    tools: toolsWithVisits,
    loading,
    error,
    addTool: async (tool: Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>) => {
      if (!signedIn) { requireSignIn(); return undefined as unknown as Tool; }
      return addTool(tool);
    },
    addMultipleTools: async (newTools: Array<Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>>) => {
      if (!signedIn) { requireSignIn(); return []; }
      return addMultipleTools(newTools);
    },
    updateTool: async (tool: Tool) => {
      if (isSharedId(tool.id)) return (await saveCopyOfShared(tool)) as Tool;
      return updateToolData(tool);
    },
    removeTool: removeWithScope,
    isOwner,
    togglePin: async (id: string) => {
      const shared = tools.find(t => t.id === id && isSharedId(id));
      if (shared) { await saveCopyOfShared(shared, { isPinned: true }); return; }
      return togglePin(id);
    },
    toggleFavorite: async (id: string) => {
      const shared = tools.find(t => t.id === id && isSharedId(id));
      if (shared) { await saveCopyOfShared(shared, { isFavorite: true, isPinned: true }); return; }
      return toggleFavorite(id);
    },
    addToolToCategory: async (toolId: string, category: string) => {
      if (isSharedId(toolId)) { toast({ title: "Shared tool", description: "Save it to your tools first to change its categories." }); return; }
      return addToolToCategory(toolId, category);
    },
    removeToolFromCategory: async (toolId: string, category: string) => {
      if (isSharedId(toolId)) return;
      return removeToolFromCategory(toolId, category);
    },
    trackToolUsage: async (id: string) => {
      if (isSharedId(id)) { recordVisit(id); setVisitTick((n) => n + 1); return; }
      return trackToolUsage(id);
    },
    refreshTools: async () => {
      try {
        setLoading(true);
        const own = signedIn ? await getAllTools() : [];
        const merged = mergeTools(own, await getPublicTools());
        setTools(merged);
        setCachedTools(own);
        setLoading(false);
      } catch (err) {
        console.error('Failed to refresh tools:', err);
        setError(err instanceof Error ? err : new Error('Failed to refresh tools'));
        setLoading(false);
        throw err;
      }
    },
    runDiagnostics: async () => {
      try {
        await runToolsDiagnostics(); 
        toast({
          title: "Diagnostics complete",
          description: "Check the browser console (F12) for detailed information.",
        });
        return true;
      } catch (err) {
        console.error('Failed to run diagnostics:', err);
        toast({
          title: "Diagnostics failed",
          description: "Check the browser console for details.",
          variant: "destructive"
        });
        return false;
      }
    }
  };
} 