import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';
import { Tool } from '@/types';

// The shared catalog: tools the owner publishes for everyone. Readable without signing in.
// The table is not in the generated Database types, so query it loosely.
const db = neon as unknown as PostgrestClient;
const dbRead = neonPublic as unknown as PostgrestClient;

export const SHARED_PREFIX = 'shared:';
export const isSharedId = (id: string) => id.startsWith(SHARED_PREFIX);
export const OWNER_USER_ID = (import.meta.env.VITE_OWNER_USER_ID as string | undefined) || '';

const CACHE_KEY = 'shared-tools-cache';

export const normalizeUrl = (url?: string) =>
  (url || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');

interface PublicToolRow {
  id: string;
  title: string;
  url: string | null;
  description: string | null;
  category: string | null;
  tags: string[] | null;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

const fromRow = (r: PublicToolRow): Tool => ({
  id: `${SHARED_PREFIX}${r.id}`,
  name: r.title,
  url: r.url || '',
  description: r.description || '',
  category: r.category || 'Other',
  categories: [r.category || 'Other'],
  tags: r.tags || [],
  favicon: r.logo_url || undefined,
  isPinned: false,
  isFavorite: false,
  isShared: true,
  createdAt: new Date(r.created_at),
  updatedAt: new Date(r.updated_at),
});

/** The last shared catalog this browser saw, for an instant first paint. */
export const readCachedPublicTools = (): Tool[] => {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || '[]') as Tool[];
    return cached.map((t) => ({ ...t, createdAt: new Date(t.createdAt), updatedAt: new Date(t.updatedAt) }));
  } catch {
    return [];
  }
};

// One request at a time: several hooks asking at once share it.
let inflight: Promise<Tool[]> | null = null;
export const getPublicTools = (): Promise<Tool[]> => {
  if (!inflight) inflight = fetchPublicTools().finally(() => { inflight = null; });
  return inflight;
};

const fetchPublicTools = async (): Promise<Tool[]> => {
  try {
    const { data, error } = await dbRead
      .from('public_tools')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('title', { ascending: true });
    if (error) throw error;
    const tools = ((data as PublicToolRow[]) || []).map(fromRow);
    localStorage.setItem(CACHE_KEY, JSON.stringify(tools));
    return tools;
  } catch (err) {
    // Not set up yet, offline, or blocked: fall back to the last copy we saw.
    console.warn('Could not load shared tools:', err instanceof Error ? err.message : err);
    return readCachedPublicTools();
  }
};

/** Owner only (enforced by the database): put a copy of a tool in the shared catalog. */
export const publishTool = async (tool: Tool): Promise<void> => {
  const { error } = await db.from('public_tools').upsert(
    {
      title: tool.name,
      url: tool.url,
      description: tool.description || null,
      category: tool.category || tool.categories?.[0] || 'Other',
      tags: tool.tags || [],
      logo_url: tool.favicon || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'url' }
  );
  if (error) throw error;
};

/** Owner only (enforced by the database): remove a tool from the shared catalog. */
export const unpublishTool = async (url: string): Promise<void> => {
  const { error } = await db.from('public_tools').delete().eq('url', url);
  if (error) throw error;
};

/**
 * Own tools first. A shared tool the user already has (same URL) is dropped so nothing shows twice,
 * and the owner's copy is flagged as published.
 */
export const mergeTools = (own: Tool[], shared: Tool[]): Tool[] => {
  const sharedUrls = new Set(shared.map((t) => normalizeUrl(t.url)));
  const ownUrls = new Set(own.map((t) => normalizeUrl(t.url)));
  const ownWithFlag = own.map((t) => ({ ...t, isPublished: sharedUrls.has(normalizeUrl(t.url)) }));
  return [...ownWithFlag, ...shared.filter((t) => !ownUrls.has(normalizeUrl(t.url)))];
};

/** Owner only (enforced by the database): create or edit a shared tool directly. `id` is the shared id. */
export const saveSharedTool = async (input: {
  id?: string;
  title: string;
  url: string;
  description?: string;
  category?: string;
  tags?: string[];
}): Promise<void> => {
  const row = {
    title: input.title.trim(),
    url: input.url.trim(),
    description: input.description?.trim() || null,
    category: input.category?.trim() || 'Other',
    tags: input.tags || [],
    updated_at: new Date().toISOString(),
  };
  const rawId = input.id?.startsWith(SHARED_PREFIX) ? input.id.slice(SHARED_PREFIX.length) : input.id;
  const { error } = rawId
    ? await db.from('public_tools').update(row).eq('id', rawId)
    : await db.from('public_tools').upsert(row, { onConflict: 'url' });
  if (error) throw error;
};

/** Owner only (enforced by the database): delete a shared tool by its shared id. */
export const deleteSharedTool = async (id: string): Promise<void> => {
  const rawId = id.startsWith(SHARED_PREFIX) ? id.slice(SHARED_PREFIX.length) : id;
  const { error } = await db.from('public_tools').delete().eq('id', rawId);
  if (error) throw error;
};
