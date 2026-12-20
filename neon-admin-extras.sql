-- Usage stats and admin-managed GitHub picks.
-- Run once in the Neon Console SQL Editor after replacing OWNER_CLERK_USER_ID with your Clerk
-- user id (it starts with user_). Safe to run again.
--
-- Built to cost the database almost nothing:
--   * Usage is counted per category or tool per day, not per click. Browsers batch their
--     counts and send at most one small call every 10 minutes.
--   * The public user count is one cheap count that browsers cache for 6 hours.
--   * Admin stats are only computed when the owner opens the admin page.

-- 1. Daily usage counters. Nobody reads or writes this table directly; the functions below do.
CREATE TABLE IF NOT EXISTS public.usage_counts (
    kind TEXT NOT NULL CHECK (kind IN ('category', 'tool')),
    key TEXT NOT NULL CHECK (char_length(key) BETWEEN 1 AND 80),
    day DATE NOT NULL DEFAULT CURRENT_DATE,
    hits INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (kind, key, day)
);
ALTER TABLE public.usage_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usage_counts FROM anonymous, authenticated;

-- Adds a batch of counts: [{"kind":"category","key":"Design","n":3}, ...]. At most 30 per call,
-- at most 50 per entry, so a misbehaving browser cannot inflate the numbers much.
CREATE OR REPLACE FUNCTION public.record_usage(events JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    e JSONB;
    taken INTEGER := 0;
    n INTEGER;
BEGIN
    IF jsonb_typeof(events) IS DISTINCT FROM 'array' THEN
        RETURN;
    END IF;
    FOR e IN SELECT * FROM jsonb_array_elements(events) LOOP
        EXIT WHEN taken >= 30;
        taken := taken + 1;
        CONTINUE WHEN (e->>'kind') IS NULL OR (e->>'kind') NOT IN ('category', 'tool');
        CONTINUE WHEN char_length(COALESCE(e->>'key', '')) NOT BETWEEN 1 AND 80;
        n := CASE WHEN (e->>'n') ~ '^[0-9]{1,4}$' THEN (e->>'n')::INTEGER ELSE 1 END;
        n := LEAST(GREATEST(n, 1), 50);
        INSERT INTO usage_counts (kind, key, day, hits)
        VALUES (e->>'kind', e->>'key', CURRENT_DATE, n)
        ON CONFLICT (kind, key, day) DO UPDATE SET hits = usage_counts.hits + EXCLUDED.hits;
    END LOOP;
END;
$$;

-- 2. The small "N people use DevTools" line everyone sees. Counts only, no names.
CREATE OR REPLACE FUNCTION public.public_user_count()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT jsonb_build_object(
        'users', COUNT(*),
        'active7', COUNT(*) FILTER (WHERE last_seen > NOW() - INTERVAL '7 days')
    )
    FROM app_users;
$$;

-- 3. Everything the admin page shows about usage. Owner only.
CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.user_id() IS DISTINCT FROM 'OWNER_CLERK_USER_ID' THEN
        RAISE EXCEPTION 'Only the owner can see usage stats' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object(
        'users', (SELECT COUNT(*) FROM app_users),
        'active7', (SELECT COUNT(*) FROM app_users WHERE last_seen > NOW() - INTERVAL '7 days'),
        'new7', (SELECT COUNT(*) FROM app_users WHERE first_seen > NOW() - INTERVAL '7 days'),
        'pending', (SELECT COUNT(*) FROM tool_suggestions WHERE status = 'pending'),
        'categories', COALESCE((
            SELECT jsonb_agg(r ORDER BY r.hits7 DESC, r.hits30 DESC)
            FROM (
                SELECT key AS name,
                       SUM(hits) FILTER (WHERE day > CURRENT_DATE - 7)::INTEGER AS hits7,
                       SUM(hits)::INTEGER AS hits30
                FROM usage_counts
                WHERE kind = 'category' AND day > CURRENT_DATE - 30
                GROUP BY key
                ORDER BY 2 DESC NULLS LAST, 3 DESC
                LIMIT 10
            ) r
        ), '[]'::JSONB),
        'tools', COALESCE((
            SELECT jsonb_agg(r ORDER BY r.hits7 DESC, r.hits30 DESC)
            FROM (
                SELECT key AS name,
                       SUM(hits) FILTER (WHERE day > CURRENT_DATE - 7)::INTEGER AS hits7,
                       SUM(hits)::INTEGER AS hits30
                FROM usage_counts
                WHERE kind = 'tool' AND day > CURRENT_DATE - 30
                GROUP BY key
                ORDER BY 2 DESC NULLS LAST, 3 DESC
                LIMIT 10
            ) r
        ), '[]'::JSONB),
        'saved', COALESCE((
            SELECT jsonb_agg(r)
            FROM (
                SELECT COALESCE(NULLIF(category, ''), 'Other') AS name,
                       COUNT(*)::INTEGER AS tools,
                       COUNT(DISTINCT user_id)::INTEGER AS people
                FROM tools
                GROUP BY 1
                ORDER BY 2 DESC
                LIMIT 8
            ) r
        ), '[]'::JSONB)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.record_usage(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.public_user_count() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_usage(JSONB) TO anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.public_user_count() TO anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO anonymous, authenticated;

-- 4. GitHub repos the owner adds from the admin page. Everyone can read; only the owner writes.
CREATE TABLE IF NOT EXISTS public.github_picks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repo TEXT NOT NULL UNIQUE CHECK (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
    name TEXT NOT NULL,
    what TEXT NOT NULL DEFAULT '',
    best_for TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'other',
    collection TEXT NOT NULL DEFAULT 'More picks',
    language TEXT,
    tags TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
ALTER TABLE public.github_picks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone reads github picks" ON public.github_picks;
CREATE POLICY "anyone reads github picks"
ON public.github_picks FOR SELECT TO anonymous, authenticated
USING (TRUE);

DROP POLICY IF EXISTS "owner manages github picks" ON public.github_picks;
CREATE POLICY "owner manages github picks"
ON public.github_picks FOR ALL TO anonymous, authenticated
USING (auth.user_id() = 'OWNER_CLERK_USER_ID')
WITH CHECK (auth.user_id() = 'OWNER_CLERK_USER_ID');

GRANT USAGE ON SCHEMA public TO anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.github_picks TO anonymous, authenticated;
