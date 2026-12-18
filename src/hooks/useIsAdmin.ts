import { useAuth, useUser } from '@clerk/react';
import { OWNER_USER_ID } from '@/services/publicToolsService';

const ADMIN_EMAILS = ((import.meta.env.VITE_ADMIN_EMAILS as string | undefined) || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/**
 * Admin = the Clerk user id in VITE_OWNER_USER_ID, a verified email listed in VITE_ADMIN_EMAILS
 * (the Google account you sign in with), or Clerk public metadata role "admin".
 * This only decides what the UI shows. The database enforces its own rule (the owner id in
 * neon-public-tools.sql), so nobody else can change the shared catalog by calling the API directly.
 */
export const useIsAdmin = () => {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const byId = !!OWNER_USER_ID && userId === OWNER_USER_ID;
  const email = user?.primaryEmailAddress;
  const byEmail = !!email && email.verification?.status === 'verified' && ADMIN_EMAILS.includes(email.emailAddress.toLowerCase());
  const byRole = (user?.publicMetadata as { role?: string } | undefined)?.role === 'admin';
  return { isLoaded, isAdmin: !!isSignedIn && (byId || byEmail || byRole), userId };
};
