import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon } from '@/integrations/neon/client';
import { Tool } from '@/types';
import { getPublicTools, normalizeUrl, saveSharedTool } from '@/services/publicToolsService';
import { safeHttps } from '@/lib/links';

// app_users and tool_suggestions (neon-community.sql) are not in the generated types.
const db = neon as unknown as PostgrestClient;

export interface AppUser {
  user_id: string;
  email: string | null;
  name: string | null;
  image_url: string | null;
  tool_count: number | null;
  first_seen: string;
  last_seen: string;
}

export interface ToolSuggestion {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  title: string;
  url: string;
  description: string | null;
  category: string;
  tags: string[] | null;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  reviewed_at: string | null;
}

/** True when the tables from neon-community.sql have not been created yet. */
export const isMissingTable = (err: unknown) => {
  const e = err as { code?: string; message?: string } | null;
  return !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message || ''));
};

/** Record that this user is using the app (once per browser session). */
export const touchUser = async (u: { email?: string; name?: string; imageUrl?: string; toolCount?: number }) => {
  if (sessionStorage.getItem('app-user-touched')) return;
  const { error } = await db.from('app_users').upsert(
    {
      email: u.email ?? null,
      name: u.name ?? null,
      image_url: u.imageUrl ?? null,
      tool_count: u.toolCount ?? 0,
      last_seen: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (!error) sessionStorage.setItem('app-user-touched', '1');
  else if (!isMissingTable(error)) console.warn('Could not record user:', error.message);
};

export const suggestTool = async (tool: Tool, who: { email?: string; name?: string }, note?: string) => {
  if (!safeHttps(tool.url)) throw new Error('Only links that start with https:// can be published for everyone.');
  const { error } = await db.from('tool_suggestions').insert({
    user_email: who.email ?? null,
    user_name: who.name ?? null,
    title: tool.name,
    url: tool.url,
    description: tool.description || null,
    category: tool.categories?.[0] || tool.category || 'Other',
    tags: tool.tags || [],
    note: note?.trim() || null,
  });
  if (error) {
    if (error.code === '23505') throw new Error('You have already suggested this tool.');
    if (isMissingTable(error)) throw new Error('Suggestions are not switched on yet.');
    throw new Error(error.message);
  }
};

/** Tools this person sent. The owner can read everyone's, so ask for one person's rows. */
export const getMySuggestions = async (userId: string): Promise<ToolSuggestion[]> => {
  const { data, error } = await db.from('tool_suggestions').select('*').eq('user_id', userId).order('created_at', { ascending: false });
  if (error) {
    if (isMissingTable(error)) return [];
    throw new Error(error.message);
  }
  return (data as ToolSuggestion[]) || [];
};

// --- Admin (the database only lets the owner see other people's rows) ---

export const getAppUsers = async (): Promise<AppUser[]> => {
  const { data, error } = await db.from('app_users').select('*').order('last_seen', { ascending: false });
  if (error) throw error;
  return (data as AppUser[]) || [];
};

export const getSuggestions = async (): Promise<ToolSuggestion[]> => {
  const { data, error } = await db.from('tool_suggestions').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data as ToolSuggestion[]) || [];
};

/**
 * Approving publishes the tool to the public catalog for everyone. A tool that is already there is left
 * as it is and only the suggestion is marked, so a second try after a failure works too.
 */
export const reviewSuggestion = async (s: ToolSuggestion, decision: 'approved' | 'rejected'): Promise<{ alreadyPublic: boolean }> => {
  let alreadyPublic = false;
  if (decision === 'approved') {
    const url = safeHttps(s.url);
    if (!url) throw new Error('Only links that start with https:// can be published.');
    alreadyPublic = (await getPublicTools()).some((t) => normalizeUrl(t.url) === normalizeUrl(url));
    if (!alreadyPublic) {
      await saveSharedTool({
        title: s.title,
        url: s.url,
        description: s.description || undefined,
        category: s.category,
        tags: s.tags || [],
      });
    }
  }
  const { error } = await db
    .from('tool_suggestions')
    .update({ status: decision, reviewed_at: new Date().toISOString() })
    .eq('id', s.id);
  if (error) throw error;
  return { alreadyPublic };
};
