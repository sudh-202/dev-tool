-- The Notebook: each person's notes, prompts and ideas, plus the "My notes" box on every tool.
-- Run once in the Neon Console SQL Editor. Nothing to replace: every row belongs to the Clerk
-- user who wrote it, and nobody (the owner included) can read anyone else's rows.
-- Clerk session tokens reach Neon as the `anonymous` role, so policies cover both roles and
-- check that the caller is a real Clerk user (ids start with user_).
-- Until you run this the app keeps everything on the device and syncs once the table exists.

CREATE TABLE IF NOT EXISTS public.notebook_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL DEFAULT auth.user_id(),
    kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('note', 'prompt', 'idea')),
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    tags TEXT[] NOT NULL DEFAULT '{}',
    -- Ids of the tools this entry is linked to (own tools and shared-catalog tools).
    tool_ids TEXT[] NOT NULL DEFAULT '{}',
    -- Set on the one "My notes" entry of a tool, so each person has at most one per tool.
    tool_note_for TEXT,
    pinned BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS notebook_entries_user_updated_idx
    ON public.notebook_entries (user_id, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS notebook_entries_user_tool_note_idx
    ON public.notebook_entries (user_id, tool_note_for) WHERE tool_note_for IS NOT NULL;

ALTER TABLE public.notebook_entries ENABLE ROW LEVEL SECURITY;

-- Each user reads and writes only their own entries.
DROP POLICY IF EXISTS "users manage their own entries" ON public.notebook_entries;
CREATE POLICY "users manage their own entries"
ON public.notebook_entries FOR ALL TO anonymous, authenticated
USING (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%')
WITH CHECK (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%');

GRANT USAGE ON SCHEMA public TO anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notebook_entries TO anonymous, authenticated;
