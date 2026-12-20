-- People who use the app, and tools they suggest for the public catalog.
-- Run once in the Neon Console SQL Editor after replacing <OWNER_CLERK_USER_ID> with your
-- Clerk user id (Clerk dashboard -> Users -> your user, starts with user_).
-- Clerk session tokens reach Neon as the `anonymous` role, so policies cover both roles and
-- check that the caller is a real Clerk user (ids start with user_).

-- 1. Signed-in users. Each user writes only their own row; the owner reads everyone.
CREATE TABLE IF NOT EXISTS public.app_users (
    user_id TEXT PRIMARY KEY DEFAULT auth.user_id(),
    email TEXT,
    name TEXT,
    image_url TEXT,
    tool_count INTEGER DEFAULT 0,
    first_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users manage their own row" ON public.app_users;
CREATE POLICY "users manage their own row"
ON public.app_users FOR ALL TO anonymous, authenticated
USING (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%')
WITH CHECK (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%');

DROP POLICY IF EXISTS "owner reads all users" ON public.app_users;
CREATE POLICY "owner reads all users"
ON public.app_users FOR SELECT TO anonymous, authenticated
USING (auth.user_id() = '<OWNER_CLERK_USER_ID>');

-- 2. Suggestions. A user can add and read their own; only the owner can approve or reject.
CREATE TABLE IF NOT EXISTS public.tool_suggestions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL DEFAULT auth.user_id(),
    user_email TEXT,
    user_name TEXT,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'Other',
    tags TEXT[] DEFAULT '{}',
    note TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    reviewed_at TIMESTAMP WITH TIME ZONE
);
CREATE UNIQUE INDEX IF NOT EXISTS tool_suggestions_user_url_idx ON public.tool_suggestions (user_id, url);
ALTER TABLE public.tool_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users suggest tools" ON public.tool_suggestions;
CREATE POLICY "users suggest tools"
ON public.tool_suggestions FOR INSERT TO anonymous, authenticated
WITH CHECK (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%' AND status = 'pending');

DROP POLICY IF EXISTS "users read their suggestions" ON public.tool_suggestions;
CREATE POLICY "users read their suggestions"
ON public.tool_suggestions FOR SELECT TO anonymous, authenticated
USING (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%');

DROP POLICY IF EXISTS "owner reviews suggestions" ON public.tool_suggestions;
CREATE POLICY "owner reviews suggestions"
ON public.tool_suggestions FOR ALL TO anonymous, authenticated
USING (auth.user_id() = '<OWNER_CLERK_USER_ID>')
WITH CHECK (auth.user_id() = '<OWNER_CLERK_USER_ID>');

GRANT USAGE ON SCHEMA public TO anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.app_users TO anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_suggestions TO anonymous, authenticated;
