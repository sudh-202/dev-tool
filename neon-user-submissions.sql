-- Repos and AI skills people add for themselves, and can send to the owner to publish for everyone
-- (GitHub picks and AI skills pages). Needs neon-admin-extras.sql and neon-ai-skills.sql.
-- Run once in the Neon Console SQL Editor after replacing OWNER_CLERK_USER_ID with your Clerk user
-- id (it starts with user_). Safe to run again. Then press "Refresh schema cache" on Neon's Data API page.
--
-- Who can do what, enforced here and not only in the app:
--   * A person reads, adds, changes and deletes only their own rows, and can only mark them
--     'private' (just for me) or 'pending' (sent to the owner).
--   * The owner sees a row only once it has been sent. Private rows stay private from the owner too.
--   * The owner can only set 'approved' or 'rejected' on someone else's row, never change its text.
--   * Approving copies the row into github_picks or ai_skills (the app does that). Those stay
--     owner-only, so a later change to the person's own row never reaches the public copy.
-- Clerk session tokens reach Neon as the `anonymous` role, so policies cover both roles and
-- check that the caller is a real Clerk user (ids start with user_).

CREATE TABLE IF NOT EXISTS public.user_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL DEFAULT auth.user_id(),
    user_name TEXT CHECK (char_length(user_name) <= 120),
    user_email TEXT CHECK (char_length(user_email) <= 254),
    kind TEXT NOT NULL CHECK (kind IN ('repo', 'skill')),
    url TEXT NOT NULL CHECK (url ~ '^https://[^[:space:]]+$' AND char_length(url) <= 500),
    repo TEXT CHECK (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' AND char_length(repo) <= 140),
    name TEXT NOT NULL CHECK (char_length(name) <= 80 AND name ~ '[^[:space:]]'),
    what TEXT NOT NULL DEFAULT '' CHECK (char_length(what) <= 400),
    best_for TEXT NOT NULL DEFAULT '' CHECK (char_length(best_for) <= 200),
    category TEXT NOT NULL DEFAULT 'other' CHECK (char_length(category) <= 40),
    language TEXT CHECK (char_length(language) <= 40),
    tags TEXT[] NOT NULL DEFAULT '{}'
        CHECK (cardinality(tags) <= 12 AND array_position(tags, NULL) IS NULL AND char_length(array_to_string(tags, ',')) <= 400),
    agents TEXT[] NOT NULL DEFAULT '{}'
        CHECK (cardinality(agents) <= 3 AND agents <@ ARRAY['claude', 'codex', 'gemini']::TEXT[]),
    publisher TEXT NOT NULL DEFAULT '' CHECK (char_length(publisher) <= 80),
    install TEXT CHECK (char_length(install) <= 600),
    note TEXT CHECK (char_length(note) <= 400),
    status TEXT NOT NULL DEFAULT 'private' CHECK (status IN ('private', 'pending', 'approved', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMP WITH TIME ZONE,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    -- A repo's link always opens the repo it names, so the owner reviews what gets published.
    CONSTRAINT user_submissions_repo_link CHECK (
        kind <> 'repo' OR (repo IS NOT NULL AND lower(url) = 'https://github.com/' || lower(repo))
    ),
    CONSTRAINT user_submissions_skill_agents CHECK (kind <> 'skill' OR cardinality(agents) >= 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS user_submissions_user_kind_url_idx
    ON public.user_submissions (user_id, kind, lower(url));
CREATE INDEX IF NOT EXISTS user_submissions_status_idx
    ON public.user_submissions (status, submitted_at DESC) WHERE status <> 'private';

-- Keeps the dates and the sender honest, whatever a browser sends, and caps rows per person.
-- Runs with the table owner's rights, because Neon does not let the callers' roles look into the auth schema
-- ("permission denied for schema auth"). It only counts rows; the policies below still check every write.
CREATE OR REPLACE FUNCTION public.user_submissions_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor TEXT := auth.user_id();
    new_status TEXT := NEW.status;
BEGIN
    -- No signed-in user: the SQL Editor (allowed), or a visitor (stopped by the policies).
    IF actor IS NULL THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- One insert at a time per person, so parallel requests cannot pass the limit together.
        PERFORM pg_advisory_xact_lock(hashtextextended('user_submissions:' || actor, 0));
        IF (SELECT COUNT(*) FROM public.user_submissions WHERE user_id = actor) >= 200 THEN
            RAISE EXCEPTION 'You can keep up to 200 repos and skills. Delete some first.' USING ERRCODE = '54000';
        END IF;
        NEW.created_at := NOW();
        NEW.submitted_at := CASE WHEN NEW.status = 'pending' THEN NOW() END;
        NEW.reviewed_at := NULL;
        RETURN NEW;
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.kind IS DISTINCT FROM OLD.kind THEN
        RAISE EXCEPTION 'The id, sender and kind of an item cannot change.' USING ERRCODE = '42501';
    END IF;

    -- A review: only the status changes, never the person's text.
    IF OLD.user_id <> actor OR (NEW.status IN ('approved', 'rejected') AND NEW.status <> OLD.status) THEN
        NEW := OLD;
        NEW.status := new_status;
        NEW.reviewed_at := NOW();
        RETURN NEW;
    END IF;

    -- The person changes their own row: a reviewed one is no longer reviewed.
    IF NEW.status IN ('approved', 'rejected') THEN
        NEW.status := 'private';
    END IF;
    NEW.created_at := OLD.created_at;
    NEW.submitted_at := CASE WHEN NEW.status = 'pending' THEN NOW() END;
    NEW.reviewed_at := NULL;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.user_submissions_guard() FROM PUBLIC;

DROP TRIGGER IF EXISTS user_submissions_guard ON public.user_submissions;
CREATE TRIGGER user_submissions_guard
BEFORE INSERT OR UPDATE ON public.user_submissions
FOR EACH ROW EXECUTE FUNCTION public.user_submissions_guard();

ALTER TABLE public.user_submissions ENABLE ROW LEVEL SECURITY;

-- Policies add up (any one that passes is enough), so each one is complete on its own.
DROP POLICY IF EXISTS "users read their submissions" ON public.user_submissions;
CREATE POLICY "users read their submissions"
ON public.user_submissions FOR SELECT TO anonymous, authenticated
USING (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%');

DROP POLICY IF EXISTS "users add submissions" ON public.user_submissions;
CREATE POLICY "users add submissions"
ON public.user_submissions FOR INSERT TO anonymous, authenticated
WITH CHECK (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%'
            AND status IN ('private', 'pending') AND reviewed_at IS NULL);

DROP POLICY IF EXISTS "users change their submissions" ON public.user_submissions;
CREATE POLICY "users change their submissions"
ON public.user_submissions FOR UPDATE TO anonymous, authenticated
USING (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%')
WITH CHECK (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%'
            AND status IN ('private', 'pending') AND reviewed_at IS NULL);

DROP POLICY IF EXISTS "users delete their submissions" ON public.user_submissions;
CREATE POLICY "users delete their submissions"
ON public.user_submissions FOR DELETE TO anonymous, authenticated
USING (user_id = auth.user_id() AND auth.user_id() LIKE 'user_%');

DROP POLICY IF EXISTS "owner reads sent submissions" ON public.user_submissions;
CREATE POLICY "owner reads sent submissions"
ON public.user_submissions FOR SELECT TO anonymous, authenticated
USING (auth.user_id() = 'OWNER_CLERK_USER_ID' AND status <> 'private');

DROP POLICY IF EXISTS "owner reviews sent submissions" ON public.user_submissions;
CREATE POLICY "owner reviews sent submissions"
ON public.user_submissions FOR UPDATE TO anonymous, authenticated
USING (auth.user_id() = 'OWNER_CLERK_USER_ID' AND status <> 'private')
WITH CHECK (auth.user_id() = 'OWNER_CLERK_USER_ID' AND status IN ('approved', 'rejected'));

REVOKE ALL ON public.user_submissions FROM PUBLIC, anonymous, authenticated;
GRANT USAGE ON SCHEMA public TO anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_submissions TO anonymous, authenticated;
