import { neon } from '@/integrations/neon/client';
import { Tool } from '@/types';
import { Tables, TablesInsert, TablesUpdate } from '@/integrations/neon/types';
import { v4 as uuidv4 } from 'uuid';
import { getUserId } from './authService';

let isDbAvailable = true;

// Every service call used to ask "is the database there?" first, costing a round trip
// (~1 s) each time. Remember a good answer for 10 minutes.
let availableUntil = 0;
export const checkNeonAvailability = async (): Promise<boolean> => {
  if (isDbAvailable && Date.now() < availableUntil) return true;
  const ok = await probeNeonAvailability();
  if (ok) availableUntil = Date.now() + 10 * 60_000;
  return ok;
};

const probeNeonAvailability = async (): Promise<boolean> => {
  try {
    const { error } = await neon.from('tools').select('id').limit(1);
    if (error) {
      if (error.code === '42P01') {
        console.log('Neon: tools table does not exist yet — falling back to localStorage');
        isDbAvailable = false;
      } else {
        console.log('Neon DB error (will still try to use it):', error.message);
      }
    } else {
      isDbAvailable = true;
      console.log('Neon DB: tools table accessible');
    }
    return isDbAvailable;
  } catch (error) {
    console.error('Neon DB availability check failed:', error);
    isDbAvailable = false;
    return false;
  }
};

// Local storage fallback functions
const getLocalTools = (): Tool[] => {
  try {
    const toolsJson = localStorage.getItem('dev-dashboard-tools');
    return toolsJson ? JSON.parse(toolsJson) : [];
  } catch (error) {
    console.error('Error reading tools from localStorage:', error);
    return [];
  }
};

const saveLocalTools = (tools: Tool[]): void => {
  try {
    localStorage.setItem('dev-dashboard-tools', JSON.stringify(tools));
  } catch (error) {
    console.error('Error saving tools to localStorage:', error);
  }
};

// Type for mapping between application Tool and Neon tool
type NeonTool = Tables<'tools'>;

type NeonToolRow = NeonTool & {
  tags?: string[] | null;
  categories?: string[] | string | null;
  notes?: string | null;
  api_key?: string | null;
  email?: string | null;
  last_used?: string | null;
  usage_count?: number | null;
};

// Function to convert Neon tool to application Tool
const mapFromNeon = (tool: NeonToolRow): Tool => {
  // Return a properly formatted Tool with categories as an array
  const categories = (() => {
    const raw = tool.categories;
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [raw];
      }
    }
    return tool.category ? [tool.category] : ['Other'];
  })();

  return {
    id: tool.id,
    name: tool.title,
    url: tool.url || '',
    description: tool.description || '',
    category: tool.category || 'Other', // Maintain category field for backward compatibility
    isPinned: Boolean(tool.is_favorite),
    tags: Array.isArray(tool.tags) ? tool.tags : [],
    createdAt: new Date(tool.created_at),
    updatedAt: new Date(tool.updated_at),
    favicon: tool.logo_url || undefined,
    // Handle multiple categories
    categories,
    isFavorite: Boolean(tool.is_favorite || false),
    notes: tool.notes ?? undefined,
    apiKey: tool.api_key ?? undefined,
    email: tool.email ?? undefined,
    lastUsed: tool.last_used ? new Date(tool.last_used) : undefined,
    usageCount: tool.usage_count || 0,
  };
};

// Function to convert application Tool to Neon format for insert
const mapToNeonInsert = (tool: Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>): TablesInsert<'tools'> => {
  // Base fields that are in the schema
  const baseFields: TablesInsert<'tools'> = {
    title: tool.name,
    url: tool.url,
    description: tool.description,
    category: tool.category || (tool.categories && tool.categories.length > 0 ? tool.categories[0] : undefined),
    is_favorite: tool.isFavorite,
    logo_url: tool.favicon,
    // We need to get the user ID from auth
    user_id: getUserId(),
  };

  // Add any additional fields that may not be in the base schema
  const customFields: Record<string, unknown> = {
    tags: tool.tags,
    email: tool.email,
    api_key: tool.apiKey,
    notes: tool.notes,
    usage_count: tool.usageCount || 0,
  };

  return {
    ...baseFields,
    ...customFields,
  } as TablesInsert<'tools'>;
};

// Function to convert application Tool to Neon format for update
const mapToNeonUpdate = (tool: Tool): TablesInsert<'tools'> & Record<string, unknown> => {
  // Base fields that are in the schema
  const baseFields: TablesInsert<'tools'> = {
    id: tool.id,
    title: tool.name,
    url: tool.url,
    description: tool.description,
    category: tool.category || (tool.categories && tool.categories.length > 0 ? tool.categories[0] : undefined),
    is_favorite: tool.isFavorite,
    logo_url: tool.favicon,
    // User ID should not change on update
    user_id: getUserId(),
  };

  // Add any additional fields that may not be in the base schema
  const customFields: Record<string, unknown> = {
    tags: tool.tags,
    email: tool.email,
    api_key: tool.apiKey,
    notes: tool.notes,
    last_used: tool.lastUsed?.toISOString(),
    usage_count: tool.usageCount || 0,
    updated_at: new Date().toISOString(),
  };

  return {
    ...baseFields,
    ...customFields,
  };
};

// CRUD Functions

// Get all tools
export const getAllTools = async (): Promise<Tool[]> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    return getLocalTools();
  }

  try {
    const { data, error } = await neon
      .from('tools')
      .select('*')
      .eq('user_id', getUserId());

    if (error) {
      console.error('Error fetching tools:', error);
      // Fall back to localStorage
      return getLocalTools();
    }

    return (data || []).map(mapFromNeon);
  } catch (error) {
    console.error('Exception fetching tools:', error);
    // Fall back to localStorage
    return getLocalTools();
  }
};

// Get tool by ID
export const getToolById = async (id: string): Promise<Tool | null> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const tools = getLocalTools();
    return tools.find(tool => tool.id === id) || null;
  }

  try {
    const { data, error } = await neon
      .from('tools')
      .select('*')
      .eq('id', id)
      .eq('user_id', getUserId())
      .single();

    if (error) {
      console.error(`Error fetching tool with ID ${id}:`, error);
      // Fall back to localStorage
      const tools = getLocalTools();
      return tools.find(tool => tool.id === id) || null;
    }

    return data ? mapFromNeon(data) : null;
  } catch (error) {
    console.error(`Exception fetching tool with ID ${id}:`, error);
    // Fall back to localStorage
    const tools = getLocalTools();
    return tools.find(tool => tool.id === id) || null;
  }
};

// Create a new tool
export const createTool = async (tool: Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>): Promise<Tool> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const newTool: Tool = {
      ...tool,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const tools = getLocalTools();
    saveLocalTools([newTool, ...tools]);
    return newTool;
  }

  try {
    const neonTool = mapToNeonInsert(tool);
    
    const { data, error } = await neon
      .from('tools')
      .insert(neonTool)
      .select()
      .single();

    if (error) {
      console.error('Error creating tool:', error);
      // Fall back to localStorage
      const newTool: Tool = {
        ...tool,
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const tools = getLocalTools();
      saveLocalTools([newTool, ...tools]);
      return newTool;
    }

    return mapFromNeon(data);
  } catch (error) {
    console.error('Exception creating tool:', error);
    // Fall back to localStorage
    const newTool: Tool = {
      ...tool,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const tools = getLocalTools();
    saveLocalTools([newTool, ...tools]);
    return newTool;
  }
};

// Create multiple tools at once (for AI generated tools)
export const createMultipleTools = async (
  tools: Array<Omit<Tool, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Tool[]> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const newTools: Tool[] = tools.map(tool => ({
      ...tool,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    const existingTools = getLocalTools();
    saveLocalTools([...newTools, ...existingTools]);
    return newTools;
  }

  try {
    const neonTools = tools.map(mapToNeonInsert);
    
    const { data, error } = await neon
      .from('tools')
      .insert(neonTools)
      .select();

    if (error) {
      console.error('Error creating multiple tools:', error);
      // Fall back to localStorage
      const newTools: Tool[] = tools.map(tool => ({
        ...tool,
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      const existingTools = getLocalTools();
      saveLocalTools([...newTools, ...existingTools]);
      return newTools;
    }

    return (data || []).map(mapFromNeon);
  } catch (error) {
    console.error('Exception creating multiple tools:', error);
    // Fall back to localStorage
    const newTools: Tool[] = tools.map(tool => ({
      ...tool,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    const existingTools = getLocalTools();
    saveLocalTools([...newTools, ...existingTools]);
    return newTools;
  }
};

// Update a tool
export const updateTool = async (tool: Tool): Promise<Tool> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const updatedTool = { ...tool, updatedAt: new Date() };
    const tools = getLocalTools();
    saveLocalTools(tools.map(t => t.id === tool.id ? updatedTool : t));
    return updatedTool;
  }

  try {
    const neonTool = mapToNeonUpdate(tool);
    
    console.log('Updating tool with data:', JSON.stringify(neonTool, null, 2));
    
    const { data, error } = await neon
      .from('tools')
      .update(neonTool)
      .eq('id', tool.id)
      .eq('user_id', getUserId())
      .select()
      .single();

    if (error) {
      console.error(`Error updating tool with ID ${tool.id}:`, error);
      // Fall back to localStorage
      const updatedTool = { ...tool, updatedAt: new Date() };
      const tools = getLocalTools();
      saveLocalTools(tools.map(t => t.id === tool.id ? updatedTool : t));
      return updatedTool;
    }

    return mapFromNeon(data);
  } catch (error) {
    console.error(`Exception updating tool with ID ${tool.id}:`, error);
    // Fall back to localStorage
    const updatedTool = { ...tool, updatedAt: new Date() };
    const tools = getLocalTools();
    saveLocalTools(tools.map(t => t.id === tool.id ? updatedTool : t));
    return updatedTool;
  }
};

// Toggle pin status
export const toggleToolPin = async (id: string, isPinned: boolean): Promise<void> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const tools = getLocalTools();
    saveLocalTools(tools.map(tool => {
      if (tool.id === id) {
        return { ...tool, isPinned, updatedAt: new Date() };
      }
      return tool;
    }));
    return;
  }

  try {
    const { error } = await neon
      .from('tools')
      .update({ is_favorite: isPinned, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', getUserId());

    if (error) {
      console.error(`Error toggling pin status for tool with ID ${id}:`, error);
      // Fall back to localStorage
      const tools = getLocalTools();
      saveLocalTools(tools.map(tool => {
        if (tool.id === id) {
          return { ...tool, isPinned, updatedAt: new Date() };
        }
        return tool;
      }));
    }
  } catch (error) {
    console.error(`Exception toggling pin status for tool with ID ${id}:`, error);
    // Fall back to localStorage
    const tools = getLocalTools();
    saveLocalTools(tools.map(tool => {
      if (tool.id === id) {
        return { ...tool, isPinned, updatedAt: new Date() };
      }
      return tool;
    }));
  }
};

// Update tool usage count
export const updateToolUsage = async (id: string): Promise<void> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const tools = getLocalTools();
    saveLocalTools(tools.map(tool => {
      if (tool.id === id) {
        return { 
          ...tool, 
          lastUsed: new Date(), 
          usageCount: (tool.usageCount || 0) + 1,
          updatedAt: new Date() 
        };
      }
      return tool;
    }));
    return;
  }

  try {
    const nowIso = new Date().toISOString();
    const userId = getUserId();

    // The Data API has no "usage_count = usage_count + 1" expression, so read the
    // stored count first and write back the incremented value. Without this read the
    // count only ever lived in localStorage and reset to 0 on the next load from Neon.
    const { data: current, error: readError } = await neon
      .from('tools')
      .select('usage_count')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (readError) {
      console.error(`Error reading usage count for tool with ID ${id}:`, readError);
    }

    const nextCount = ((current as { usage_count?: number | null } | null)?.usage_count ?? 0) + 1;

    const { error: writeError } = await neon
      .from('tools')
      .update({ usage_count: nextCount, last_used: nowIso, updated_at: nowIso })
      .eq('id', id)
      .eq('user_id', userId);

    if (writeError) {
      console.error(`Error updating usage for tool with ID ${id}:`, writeError);
    }

    const tools = getLocalTools();
    saveLocalTools(tools.map(tool => {
      if (tool.id === id) {
        return { 
          ...tool, 
          lastUsed: new Date(), 
          usageCount: (tool.usageCount || 0) + 1,
          updatedAt: new Date() 
        };
      }
      return tool;
    }));
  } catch (error) {
    console.error(`Exception updating usage for tool with ID ${id}:`, error);
    // Fall back to localStorage
    const tools = getLocalTools();
    saveLocalTools(tools.map(tool => {
      if (tool.id === id) {
        return { 
          ...tool, 
          lastUsed: new Date(), 
          usageCount: (tool.usageCount || 0) + 1,
          updatedAt: new Date() 
        };
      }
      return tool;
    }));
  }
};

// Delete a tool
export const deleteTool = async (id: string): Promise<void> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const tools = getLocalTools();
    saveLocalTools(tools.filter(tool => tool.id !== id));
    return;
  }

  try {
    const { error } = await neon
      .from('tools')
      .delete()
      .eq('id', id)
      .eq('user_id', getUserId());

    if (error) {
      console.error(`Error deleting tool with ID ${id}:`, error);
      // Fall back to localStorage
      const tools = getLocalTools();
      saveLocalTools(tools.filter(tool => tool.id !== id));
    }
  } catch (error) {
    console.error(`Exception deleting tool with ID ${id}:`, error);
    // Fall back to localStorage
    const tools = getLocalTools();
    saveLocalTools(tools.filter(tool => tool.id !== id));
  }
};

// Add a tool to a category directly
export const addToolToCategory = async (toolId: string, category: string): Promise<void> => {
  // First check if Neon is available
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, using localStorage fallback');
    const tools = getLocalTools();
    const tool = tools.find(t => t.id === toolId);
    if (!tool) return;
    
    // Get current categories, ensuring it's an array
    const currentCategories = Array.isArray(tool.categories) ? tool.categories : 
                             (tool.category ? [tool.category] : []);
    
    if (!currentCategories.includes(category)) {
      const updatedCategories = [...currentCategories, category];
      saveLocalTools(tools.map(t => {
        if (t.id === toolId) {
          return { 
            ...t, 
            categories: updatedCategories,
            updatedAt: new Date() 
          };
        }
        return t;
      }));
    }
    return;
  }

  try {
    console.log(`Starting to add tool ${toolId} to category ${category}`);
    
    // First get the current tool to get its categories
    const { data: toolData, error: getError } = await neon
      .from('tools')
      .select('*')
      .eq('id', toolId)
      .eq('user_id', getUserId())
      .single();

    if (getError) {
      console.error(`Error getting tool data for ID ${toolId}:`, getError);
      throw getError;
    }

    const toolRow = toolData as NeonToolRow;
    console.log('Tool data retrieved:', toolRow);

    // Get current categories, ensuring it's an array
    let currentCategories: string[] = [];
    
    if (toolRow.categories === null || toolRow.categories === undefined) {
      // Categories field is null/undefined, initialize with category field or empty array
      currentCategories = toolRow.category ? [toolRow.category] : [];
      console.log('Categories field is null/undefined, initialized with:', currentCategories);
    } else if (Array.isArray(toolRow.categories)) {
      // Categories is already an array
      currentCategories = toolRow.categories;
      console.log('Categories field is already an array:', currentCategories);
    } else if (typeof toolRow.categories === 'string') {
      // Categories is a string, try to parse as JSON
      try {
        const parsed = JSON.parse(toolRow.categories);
        currentCategories = Array.isArray(parsed) ? parsed : [toolRow.categories];
        console.log('Categories field was a string, parsed as:', currentCategories);
      } catch (e) {
        // Not valid JSON, use as a single category
        currentCategories = [toolRow.categories];
        console.log('Categories field was a string but not JSON, using as single category:', currentCategories);
      }
    } else {
      // Unknown format, fallback to category field or empty array
      currentCategories = toolRow.category ? [toolRow.category] : [];
      console.log('Categories field is in unknown format, using fallback:', currentCategories);
    }
    
    console.log('Final current categories:', currentCategories);
    
    // Only add if not already in the category
    if (!currentCategories.includes(category)) {
      const updatedCategories = [...currentCategories, category];
      
      console.log(`Adding tool ${toolId} to category ${category}`, {
        currentCategories,
        updatedCategories
      });
      
      // Create a complete update object with all the required fields
      const updateData = {
        categories: updatedCategories,
        updated_at: new Date().toISOString()
      };
      
      console.log('Update data:', updateData);
      
      const { error } = await neon
        .from('tools')
        .update(updateData as TablesUpdate<'tools'> & Record<string, unknown>)
        .eq('id', toolId)
        .eq('user_id', getUserId());

      if (error) {
        console.error(`Error adding tool to category ${category}:`, error);
        
        // Handle potential JSONB column issues
        if (error.message?.includes('column "categories" is of type')) {
          console.error('This looks like a data type issue with the categories column in the database');
          
          // Try to fix by using JSON string instead
          const stringifyUpdate = {
            categories: JSON.stringify(updatedCategories),
            updated_at: new Date().toISOString()
          };
          
          console.log('Trying with stringified categories:', stringifyUpdate);
          
          const { error: retryError } = await neon
            .from('tools')
            .update(stringifyUpdate as TablesUpdate<'tools'> & Record<string, unknown>)
            .eq('id', toolId)
            .eq('user_id', getUserId());
            
          if (retryError) {
            console.error('Second attempt failed:', retryError);
            throw retryError;
          } else {
            console.log('Second attempt succeeded with stringified categories');
            return;
          }
        }
        
        throw error;
      }
      
      console.log('Successfully added tool to category');
    } else {
      console.log(`Tool already in category ${category}, no update needed`);
    }
  } catch (error) {
    console.error(`Exception adding tool to category ${category}:`, error);
    
    // Check if it's a data type error and provide a clearer message
    if (error.message?.includes('column "categories" is of type')) {
      console.error('Database schema issue: The categories column may not be configured as an array type.');
    }
    
    throw error;
  }
};

// Check and fix categories column type
export const checkAndFixCategoriesColumn = async (): Promise<boolean> => {
  if (!(await checkNeonAvailability())) {
    console.log('Neon unavailable, cannot check/fix categories column');
    return false;
  }

  try {
    console.log('Checking categories column type...');
    
    // First, let's try to get a tool with categories
    const { data: sampleTool, error: sampleError } = await neon
      .from('tools')
      .select('*')
      .limit(1)
      .single();
      
    if (sampleError) {
      console.error('Error getting sample tool:', sampleError);
      return false;
    }
    
    const sampleRow = sampleTool as NeonToolRow;
    console.log('Sample tool categories:', sampleRow?.categories);
    
    // Check if categories is already an array
    if (Array.isArray(sampleRow?.categories)) {
      console.log('Categories column is already an array type, no fix needed');
      return true;
    }
    
    console.log('Categories column needs to be fixed, attempting to update all tools...');
    
    // Get all tools
    const { data: allTools, error: getAllError } = await neon
      .from('tools')
      .select('*')
      .eq('user_id', getUserId());
      
    if (getAllError) {
      console.error('Error getting all tools:', getAllError);
      return false;
    }
    
    console.log(`Found ${allTools?.length || 0} tools to update`);
    
    // Update each tool to ensure categories is an array
    let successCount = 0;
    for (const tool of allTools || []) {
      const toolRow = tool as NeonToolRow;
      // Convert categories to array if needed
      let categoriesArray: string[];
      
      if (Array.isArray(toolRow.categories)) {
        categoriesArray = toolRow.categories;
      } else if (typeof toolRow.categories === 'string') {
        try {
          // Try to parse if it's a JSON string
          categoriesArray = JSON.parse(toolRow.categories);
          if (!Array.isArray(categoriesArray)) {
            categoriesArray = [toolRow.categories];
          }
        } catch {
          categoriesArray = [toolRow.categories];
        }
      } else if (toolRow.category) {
        categoriesArray = [toolRow.category];
      } else {
        categoriesArray = ['Other'];
      }
      
      // Update the tool
      const { error: updateError } = await neon
        .from('tools')
        .update({
          categories: categoriesArray,
          updated_at: new Date().toISOString()
        } as TablesUpdate<'tools'> & Record<string, unknown>)
        .eq('id', tool.id)
        .eq('user_id', getUserId());
        
      if (updateError) {
        console.error(`Error updating tool ${tool.id}:`, updateError);
      } else {
        successCount++;
      }
    }
    
    console.log(`Successfully updated ${successCount} out of ${allTools?.length || 0} tools`);
    return successCount > 0;
    
  } catch (error) {
    console.error('Exception checking/fixing categories column:', error);
    return false;
  }
};

// Recover tools from a possible previous session or ID
export const recoverTools = async (): Promise<boolean> => {
  try {
    console.log('Looking for tools from previous sessions...');
    
    // Get the current user ID
    const currentUserId = getUserId();
    console.log('Current user ID:', currentUserId);
    
    // Check if we have stored previous user IDs
    const previousIds = JSON.parse(localStorage.getItem('dev-dashboard-previous-user-ids') || '[]');
    console.log('Previous user IDs:', previousIds);
    
    // Add current anonymous ID to previous IDs if not there already
    const anonymousId = localStorage.getItem('dev-dashboard-anonymous-id');
    if (anonymousId && !previousIds.includes(anonymousId) && anonymousId !== currentUserId) {
      previousIds.push(anonymousId);
      localStorage.setItem('dev-dashboard-previous-user-ids', JSON.stringify(previousIds));
      console.log('Added anonymous ID to previous IDs:', anonymousId);
    }
    
    // Check if we have any tools for the current user
    const { data: currentTools, error: currentError } = await neon
      .from('tools')
      .select('*')
      .eq('user_id', currentUserId);
      
    if (currentError) {
      console.error('Error checking current user tools:', currentError);
      return false;
    }
    
    // If we already have tools for the current user, no need to recover
    if (currentTools && currentTools.length > 0) {
      console.log(`Found ${currentTools.length} tools for current user ID, no recovery needed.`);
      return false;
    }
    
    console.log('No tools found for current user ID, checking previous IDs...');
    
    // Check if we have any tools in localStorage
    const localTools = getLocalTools();
    if (localTools.length > 0) {
      console.log(`Found ${localTools.length} tools in localStorage, migrating to current user ID...`);
      
      // Map tools to current user ID
      for (const tool of localTools) {
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...toolForInsert } = tool;
        const neonTool = mapToNeonInsert(toolForInsert);
        
        const { error } = await neon
          .from('tools')
          .insert(neonTool);
          
        if (error) {
          console.error('Error migrating localStorage tool:', error);
        }
      }
      
      return true;
    }
    
    // Check if we have tools from previous user IDs
    for (const prevId of previousIds) {
      console.log(`Checking for tools with previous user ID: ${prevId}`);
      
      const { data: prevTools, error: prevError } = await neon
        .from('tools')
        .select('*')
        .eq('user_id', prevId);
        
      if (prevError) {
        console.error(`Error fetching tools for previous ID ${prevId}:`, prevError);
        continue;
      }
      
      if (prevTools && prevTools.length > 0) {
        console.log(`Found ${prevTools.length} tools from previous user ID ${prevId}, migrating...`);
        
        // Migrate tools to current user ID
        for (const prevTool of prevTools) {
          const tool = mapFromNeon(prevTool);
          const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...toolForInsert } = tool;
          const neonTool = mapToNeonInsert(toolForInsert);
          
          const { error: insertError } = await neon
            .from('tools')
            .insert(neonTool);
            
          if (insertError) {
            console.error('Error migrating tool from previous user:', insertError);
          }
        }
        
        return true;
      }
    }
    
    console.log('No tools found from previous sessions.');
    return false;
    
  } catch (error) {
    console.error('Error in recoverTools:', error);
    return false;
  }
};

// Run diagnostics on tools table
export const runToolsDiagnostics = async (): Promise<void> => {
  console.log('==== Running tools table diagnostics ====');
  
  try {
    // Check if table exists
    console.log('Checking if tools table exists...');
    const { error: tableError } = await neon
      .from('tools')
      .select('id', { count: 'exact', head: true });
      
    if (tableError) {
      console.error('Error accessing tools table:', tableError);
      console.log('The tools table may not exist or you may not have access to it.');
      return;
    }
    
    console.log('Tools table exists and is accessible.');
    
    // Check column types by querying a sample row
    const { data: sampleRow, error: sampleError } = await neon
      .from('tools')
      .select('*')
      .limit(1)
      .single();
      
    if (sampleError) {
      console.error('Error getting sample row:', sampleError);
      return;
    }
    
    console.log('Sample row from tools table:', sampleRow);
    
    // Log column types
    console.log('Column types:');
    for (const [column, value] of Object.entries(sampleRow)) {
      console.log(`  - ${column}: ${value === null ? 'null' : typeof value}`);
    }
    
    // Check total number of tools
    const { count: totalCount, error: countError } = await neon
      .from('tools')
      .select('id', { count: 'exact', head: true });
      
    if (countError) {
      console.error('Error counting tools:', countError);
      return;
    }
    
    console.log(`Total tools in database: ${totalCount ?? 0}`);
    
    // Check tools by user
    const { data: userTools, error: userError } = await neon
      .from('tools')
      .select('user_id')
      .limit(10000);
      
    if (userError) {
      console.error('Error getting tools by user:', userError);
      return;
    }
    
    console.log('Tools by user:');
    const toolsByUser = new Map<string, number>();
    for (const row of userTools || []) {
      toolsByUser.set(row.user_id, (toolsByUser.get(row.user_id) ?? 0) + 1);
    }
    for (const [userId, count] of toolsByUser.entries()) {
      console.log(`  - User ${userId}: ${count} tools`);
    }
    
    // Check current user's tools
    const currentUserId = getUserId();
    const { count: currentUserCount, error: currentUserError } = await neon
      .from('tools')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', currentUserId);
      
    if (currentUserError) {
      console.error('Error getting current user tools:', currentUserError);
      return;
    }
    
    console.log(`Current user (${currentUserId}) has ${currentUserCount ?? 0} tools`);
    
    console.log('==== Diagnostics complete ====');
    
  } catch (error) {
    console.error('Error running tools diagnostics:', error);
  }
}; 
