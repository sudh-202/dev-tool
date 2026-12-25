import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';
import { Tool, ToolDetails, ToolPricing } from '@/types';
import { webLink } from '@/lib/links';

// The shared catalog: tools the owner publishes for everyone. Readable without signing in.
// The table is not in the generated Database types, so query it loosely.
const db = neon as unknown as PostgrestClient;
const dbRead = neonPublic as unknown as PostgrestClient;

export const SHARED_PREFIX = 'shared:';
export const isSharedId = (id: string) => id.startsWith(SHARED_PREFIX);
export const OWNER_USER_ID = (import.meta.env.VITE_OWNER_USER_ID as string | undefined) || '';

const CACHE_KEY = 'shared-tools-cache';

/** True when a query named a column the table does not have yet. */
export const isMissingColumn = (err: { code?: string } | null) => err?.code === '42703' || err?.code === 'PGRST204';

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
  // From neon-agent-catalog.sql: missing from every row until that file has been run.
  use_cases?: string[] | null;
  component_types?: string[] | null;
  pricing?: ToolPricing;
  pricing_note?: string | null;
  license?: string | null;
  install?: string | null;
  source_url?: string | null;
  checked_at?: string | null;
}

const detailsFromRow = (r: PublicToolRow): ToolDetails | undefined =>
  'pricing' in r
    ? {
        useCases: r.use_cases || [],
        componentTypes: r.component_types || [],
        pricing: r.pricing || 'unknown',
        pricingNote: r.pricing_note || null,
        license: r.license || null,
        install: r.install || null,
        sourceUrl: r.source_url || null,
        checkedAt: r.checked_at || null,
      }
    : undefined;

/** Only the given keys become columns, so a save never overwrites a detail the owner did not change. */
const detailsToRow = (d: Partial<ToolDetails>): Partial<PublicToolRow> => {
  const row: Partial<PublicToolRow> = {};
  if (d.useCases !== undefined) row.use_cases = d.useCases;
  if (d.componentTypes !== undefined) row.component_types = d.componentTypes;
  if (d.pricing !== undefined) row.pricing = d.pricing;
  if (d.pricingNote !== undefined) row.pricing_note = d.pricingNote;
  if (d.license !== undefined) row.license = d.license;
  if (d.install !== undefined) row.install = d.install;
  if (d.sourceUrl !== undefined) row.source_url = d.sourceUrl;
  if (d.checkedAt !== undefined) row.checked_at = d.checkedAt;
  return row;
};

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
  details: detailsFromRow(r),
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

// Whether the database has the agent columns. Set only from live answers, never from the local cache.
let detailsSupported: boolean | null = null;

/** True once neon-agent-catalog.sql has been run. Throws when the database could not be asked. */
export const supportsToolDetails = async (): Promise<boolean> => {
  if (detailsSupported === null) {
    const { error } = await dbRead.from('public_tools').select('pricing').limit(1);
    if (error && !isMissingColumn(error)) throw error;
    detailsSupported = !error;
  }
  return detailsSupported;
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
    const rows = (data as PublicToolRow[]) || [];
    if (rows.length) detailsSupported = 'pricing' in rows[0];
    const tools = rows.map(fromRow);
    localStorage.setItem(CACHE_KEY, JSON.stringify(tools));
    return tools;
  } catch (err) {
    // Not set up yet, offline, or blocked: fall back to the last copy we saw.
    console.warn('Could not load shared tools:', err instanceof Error ? err.message : err);
    return readCachedPublicTools();
  }
};

/**
 * Owner only (enforced by the database): put a copy of a tool in the shared catalog.
 * Leaves the agent details alone when the tool is already there: columns not sent are not changed.
 */
export const publishTool = async (tool: Tool): Promise<void> => {
  if (!webLink(tool.url)) throw new Error('This tool has no web address, so it cannot be made public.');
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

/**
 * Owner only (enforced by the database): create or edit a shared tool directly. `id` is the shared id.
 * Pass only the details that changed; the rest stay as they are. They are left out entirely while the
 * database does not have those columns.
 */
export const saveSharedTool = async (input: {
  id?: string;
  title: string;
  url: string;
  description?: string;
  category?: string;
  tags?: string[];
  details?: Partial<ToolDetails>;
}): Promise<void> => {
  const details = input.details && Object.keys(input.details).length > 0 && (await supportsToolDetails()) ? detailsToRow(input.details) : {};
  const row = {
    title: input.title.trim(),
    url: input.url.trim(),
    description: input.description?.trim() || null,
    category: input.category?.trim() || 'Other',
    tags: input.tags || [],
    updated_at: new Date().toISOString(),
    ...details,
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
