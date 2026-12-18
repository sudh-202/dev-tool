import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon } from '@/integrations/neon/client';
import { v4 as uuidv4 } from 'uuid';
import { getClerk, getClerkToken, waitForClerk } from '@/lib/clerkToken';

export { getClerkToken };

// Sign-in, sign-up, password reset, Google and sessions are all handled by Clerk
// (<SignIn />, <SignUp />, <UserButton /> in the UI). This module is the thin layer the
// rest of the app uses to ask "who is the current user?" and to sign out.

const USER_ID_KEY = 'clerk-user-id';
const LEGACY_NEON_USER_ID_KEY = 'neon-auth-user-id';
const DEVICE_ID_KEY = 'dev-dashboard-device-id';

// Every table that carries a user_id column.
const USER_OWNED_TABLES = [
  'tools',
  'snippets',
  'projects',
  'project_features',
  'features',
  'documentation',
  'apis',
  'chat_messages',
  'ai_generations',
  'user_settings',
] as const;

const cacheUserId = (userId?: string | null) => {
  if (userId) localStorage.setItem(USER_ID_KEY, userId);
};

// Rows written while signed in with Neon Auth are owned by the old Neon user id. The first
// time a browser that remembers that id signs in with Clerk, hand those rows to the new id.
const claimLegacyData = async (clerkUserId: string): Promise<void> => {
  const legacyId = localStorage.getItem(LEGACY_NEON_USER_ID_KEY);
  if (!legacyId || legacyId === clerkUserId) return;

  let failed = false;
  for (const table of USER_OWNED_TABLES) {
    // user_settings is not in the generated Database types, so query loosely here.
    const { error } = await (neon as unknown as PostgrestClient)
      .from(table)
      .update({ user_id: clerkUserId })
      .eq('user_id', legacyId);
    if (error) {
      failed = true;
      console.warn(`Could not move ${table} rows to the new account:`, error.message);
    }
  }

  // Keep the old id around if anything failed so the next sign-in can retry.
  if (!failed) localStorage.removeItem(LEGACY_NEON_USER_ID_KEY);
};

// Warm the user ID cache once Clerk has loaded.
export const initAuth = async (): Promise<void> => {
  try {
    const clerk = await waitForClerk();
    const userId = clerk?.user?.id;
    if (!userId) return;
    cacheUserId(userId);
    await claimLegacyData(userId);
  } catch {
    // ignore — falls back to device ID
  }
};

export const getCurrentUser = async () => {
  const clerk = (await waitForClerk()) as
    | { user?: { id: string; primaryEmailAddress?: { emailAddress: string } | null } | null }
    | undefined;
  const user = clerk?.user;
  if (!user) return null;
  return { id: user.id, email: user.primaryEmailAddress?.emailAddress ?? '' };
};

// Synchronous — reads Clerk's in-memory user, then the cache from the last sign-in.
export const getUserId = (): string => {
  const live = getClerk()?.user?.id;
  if (live) {
    cacheUserId(live);
    return live;
  }

  const cached = localStorage.getItem(USER_ID_KEY);
  if (cached) return cached;

  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = uuidv4();
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
};

export const isLoggedIn = async (): Promise<boolean> => {
  try {
    const clerk = await waitForClerk();
    cacheUserId(clerk?.user?.id);
    return !!clerk?.session;
  } catch (error) {
    console.error('Error checking login status:', error);
    return false;
  }
};

export const logout = async () => {
  const clerk = (await waitForClerk()) as { signOut?: () => Promise<void> } | undefined;
  await clerk?.signOut?.();
  localStorage.removeItem(USER_ID_KEY);
};

// Migrate tools that were saved under the old 'anonymous' user ID to the current user.
export const migrateAnonymousTools = async (): Promise<boolean> => {
  try {
    const currentUserId = getUserId();

    if (currentUserId === 'anonymous') return false;

    const { data: anonymousTools, error: queryError } = await neon
      .from('tools')
      .select('*')
      .eq('user_id', 'anonymous');

    if (queryError || !anonymousTools || anonymousTools.length === 0) return false;

    let successCount = 0;
    for (const tool of anonymousTools) {
      const { error: insertError } = await neon
        .from('tools')
        .insert({
          ...tool,
          id: undefined,
          user_id: currentUserId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      if (!insertError) successCount++;
    }

    return successCount > 0;
  } catch (error) {
    console.error('Error migrating anonymous tools:', error);
    return false;
  }
};
