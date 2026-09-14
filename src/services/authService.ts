import { supabase } from '@/integrations/supabase/client';
import { v4 as uuidv4 } from 'uuid';

const USER_ID_KEY = 'neon-auth-user-id';
const DEVICE_ID_KEY = 'dev-dashboard-device-id';
const REMEMBERED_EMAIL_KEY = 'dev-dashboard-remembered-email';

// "Remember me" stores the email address only — the password is never written to disk.
export const getRememberedEmail = (): string => localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';

export const setRememberedEmail = (email: string): void => {
  localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
};

export const clearRememberedEmail = (): void => {
  localStorage.removeItem(REMEMBERED_EMAIL_KEY);
};

// Warm the user ID cache from an active session on app start.
export const initAuth = async (): Promise<void> => {
  try {
    const { data } = await supabase.auth.getSession();
    const userId = (data as { session?: { user?: { id?: string } } })?.session?.user?.id;
    if (userId) localStorage.setItem(USER_ID_KEY, userId);
  } catch {
    // ignore — falls back to device ID
  }
};

export const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return (data as { session?: { user?: unknown } })?.session?.user || null;
};

// Synchronous — reads from the cache set after login / initAuth.
export const getUserId = (): string => {
  const cached = localStorage.getItem(USER_ID_KEY);
  if (cached) return cached;

  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = uuidv4();
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
    console.log('Created new device ID:', deviceId);
  } else {
    console.log('Using existing device ID:', deviceId);
  }
  return deviceId;
};

export const isLoggedIn = async (): Promise<boolean> => {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    const session = (data as { session?: { user?: { id?: string } } })?.session;
    if (session?.user?.id) localStorage.setItem(USER_ID_KEY, session.user.id);
    return !!session;
  } catch (error) {
    console.error('Error checking login status:', error);
    return false;
  }
};

export const loginWithEmail = async (email: string, password: string, rememberMe = false) => {
  console.log(`Attempting to log in with email: ${email}`);

  // Going through Better Auth directly (rather than signInWithPassword) to pass rememberMe:
  // false gives the session cookie no max-age, so it dies when the browser closes.
  const betterAuth = supabase.auth.getBetterAuthInstance();

  const { data, error } = await betterAuth.signIn.email({ email, password, rememberMe });
  if (error) {
    console.error('Error logging in:', error);
    throw new Error(error.message || 'Invalid email or password');
  }

  const userId = (data as { user?: { id?: string } })?.user?.id;
  if (userId) localStorage.setItem(USER_ID_KEY, userId);

  console.log('Login successful');
  return data;
};

export const signUpWithEmail = async (email: string, password: string) => {
  console.log(`Attempting to sign up with email: ${email}`);

  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    console.error('Error signing up:', error);
    throw error;
  }

  const userId = (data as { session?: { user?: { id?: string } } })?.session?.user?.id;
  if (userId) localStorage.setItem(USER_ID_KEY, userId);

  console.log('Signup successful');
  return data;
};

export const logout = async () => {
  console.log('Logging out...');

  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('Error logging out:', error);
    throw error;
  }

  localStorage.removeItem(USER_ID_KEY);
  console.log('Logout successful');
};

// Migrate tools that were saved under the old 'anonymous' user ID to the current user.
export const migrateAnonymousTools = async (): Promise<boolean> => {
  try {
    console.log('Checking for tools with anonymous user ID...');
    const currentUserId = getUserId();

    if (currentUserId === 'anonymous') return false;

    const { data: anonymousTools, error: queryError } = await supabase
      .from('tools')
      .select('*')
      .eq('user_id', 'anonymous');

    if (queryError || !anonymousTools || anonymousTools.length === 0) return false;

    console.log(`Found ${anonymousTools.length} tools with anonymous user ID, migrating...`);

    let successCount = 0;
    for (const tool of anonymousTools) {
      const { error: insertError } = await supabase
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

    console.log(`Successfully migrated ${successCount} out of ${anonymousTools.length} tools`);
    return successCount > 0;
  } catch (error) {
    console.error('Error migrating anonymous tools:', error);
    return false;
  }
};

export const loginWithGoogle = async () => {
  console.log('Starting Google sign-in...');

  // Going through the Better Auth client directly (rather than signInWithOAuth) is the
  // only way to set errorCallbackURL — without it a failed OAuth round trip redirects to
  // Neon's own error page and the app never learns why sign-in did not happen.
  const betterAuth = supabase.auth.getBetterAuthInstance();

  const { error } = await betterAuth.signIn.social({
    provider: 'google',
    callbackURL: `${window.location.origin}/`,
    errorCallbackURL: `${window.location.origin}/login`,
    newUserCallbackURL: `${window.location.origin}/`,
  });
  if (error) {
    console.error('Error starting Google sign-in:', error);
    throw new Error(error.message || 'Could not start Google sign-in');
  }

  // On success the browser is redirected to Google; nothing below this runs.
};

export const sendPasswordReset = async (email: string) => {
  console.log(`Requesting password reset for: ${email}`);

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  });
  if (error) {
    console.error('Error requesting password reset:', error);
    throw error;
  }
};

// Completes the reset: the emailed link bounces back to /login?token=... and that
// token is what authorises the new password.
export const resetPasswordWithToken = async (token: string, newPassword: string) => {
  console.log('Setting a new password from reset token...');

  const betterAuth = supabase.auth.getBetterAuthInstance();

  const { error } = await betterAuth.resetPassword({ token, newPassword });
  if (error) {
    console.error('Error resetting password:', error);
    throw new Error(error.message || 'Could not reset the password');
  }

  console.log('Password reset successful');
};
