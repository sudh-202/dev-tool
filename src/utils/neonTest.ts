import { neon } from '@/integrations/neon/client';
import { isLoggedIn } from '@/services/authService';

export async function testNeonConnection() {
  console.log('Testing Neon DB connection...');

  try {
    // 1. Check Clerk session (the Data API needs its token)
    const authError = (await isLoggedIn()) ? null : new Error('Not signed in');

    // 2. Check if the tools table is reachable
    const { error: dbError } = await neon.from('tools').select('id').limit(1);

    if (dbError) {
      console.error('DB error:', dbError.message, dbError.code);
      const needsSetup = dbError.code === '42P01';
      return { success: !authError, needsSetup };
    }

    console.log('Neon DB connection successful');
    return { success: true, needsSetup: false };
  } catch (error) {
    console.error('Unexpected error testing Neon connection:', error);
    return { success: false, needsSetup: true, error };
  }
}
