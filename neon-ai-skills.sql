-- AI skills the owner adds by hand from the admin page (shown on /ai-skills next to the built-in list).
-- Run once in the Neon SQL Editor after replacing OWNER_CLERK_USER_ID with your Clerk user id. Safe to run again.

CREATE TABLE IF NOT EXISTS public.ai_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    category TEXT NOT NULL DEFAULT 'development',
    what TEXT NOT NULL DEFAULT '',
    best_for TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL UNIQUE CHECK (url ~ '^https://'),
    repo TEXT,
    agents TEXT[] NOT NULL DEFAULT '{claude}',
    publisher TEXT NOT NULL DEFAULT '',
    install TEXT,
    official BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
ALTER TABLE public.ai_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone reads ai skills" ON public.ai_skills;
CREATE POLICY "anyone reads ai skills"
ON public.ai_skills FOR SELECT TO anonymous, authenticated
USING (TRUE);

DROP POLICY IF EXISTS "owner manages ai skills" ON public.ai_skills;
CREATE POLICY "owner manages ai skills"
ON public.ai_skills FOR ALL TO anonymous, authenticated
USING (auth.user_id() = 'OWNER_CLERK_USER_ID')
WITH CHECK (auth.user_id() = 'OWNER_CLERK_USER_ID');

GRANT USAGE ON SCHEMA public TO anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_skills TO anonymous, authenticated;
