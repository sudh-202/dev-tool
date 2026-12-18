-- Shared (public) tools: visible to everyone, signed in or not. Only the owner can change them.
-- Run once in the Neon Console SQL Editor, after replacing the two placeholders below:
--   <OWNER_CLERK_USER_ID>  your Clerk user id (Clerk dashboard -> Users -> your user, starts with user_)
--   <OWNER_EMAIL>          the email of your OLD Neon Auth account (used to find your old user id)

-- 1. The public catalog. No email / api_key / notes columns, so nothing private can leak.
CREATE TABLE IF NOT EXISTS public.public_tools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    url TEXT,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'Other',
    tags TEXT[] DEFAULT '{}',
    logo_url TEXT,
    rating NUMERIC,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS public_tools_url_idx ON public.public_tools (url);

ALTER TABLE public.public_tools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone can read shared tools" ON public.public_tools;
CREATE POLICY "anyone can read shared tools"
ON public.public_tools FOR SELECT TO anonymous, authenticated USING (true);

DROP POLICY IF EXISTS "owner manages shared tools" ON public.public_tools;
CREATE POLICY "owner manages shared tools"
ON public.public_tools FOR ALL TO authenticated
USING (auth.user_id() = '<OWNER_CLERK_USER_ID>')
WITH CHECK (auth.user_id() = '<OWNER_CLERK_USER_ID>');

GRANT USAGE ON SCHEMA public TO anonymous;
GRANT SELECT ON public.public_tools TO anonymous, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.public_tools TO authenticated;

-- 2. Publish everything you currently have (private fields are not copied).
INSERT INTO public.public_tools (title, url, description, category, tags, logo_url, rating)
SELECT title, url, description, category, COALESCE(tags, '{}'), logo_url, rating
FROM public.tools
WHERE user_id IN (SELECT id::text FROM neon_auth."user" WHERE email = '<OWNER_EMAIL>')
  AND url IS NOT NULL
ON CONFLICT (url) DO NOTHING;

-- 3. Move your old account's data to your Clerk account, so your own tools show up when you sign in.
DO $$
DECLARE
  old_id TEXT;
  t TEXT;
BEGIN
  SELECT id::text INTO old_id FROM neon_auth."user" WHERE email = '<OWNER_EMAIL>' LIMIT 1;
  IF old_id IS NULL THEN
    RAISE NOTICE 'No old Neon Auth user found for that email; nothing moved.';
    RETURN;
  END IF;
  FOREACH t IN ARRAY ARRAY['tools','snippets','projects','project_features','features',
                            'documentation','apis','chat_messages','ai_generations','user_settings']
  LOOP
    EXECUTE format('UPDATE public.%I SET user_id = %L WHERE user_id = %L',
                   t, '<OWNER_CLERK_USER_ID>', old_id);
  END LOOP;
END $$;
