import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon } from '@/integrations/neon/client';

// tool_requests (neon-tool-requests.sql) is not in the generated types.
const db = neon as unknown as PostgrestClient;

export interface ToolRequest {
  id: string;
  request: string;
  name: string | null;
  contact: string | null;
  created_at: string;
}

export async function sendToolRequest(request: string, name: string, contact: string) {
  const { error } = await db.from('tool_requests').insert({ request: request.trim(), name: name.trim() || null, contact: contact.trim() || null });
  if (error) throw new Error(error.message);
}

export async function getToolRequests(): Promise<ToolRequest[]> {
  const { data, error } = await db.from('tool_requests').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function deleteToolRequest(id: string) {
  const { error } = await db.from('tool_requests').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
