-- "Suggest a tool": anyone may ask, signed in or not. Only the owner can read or delete.
-- Replace <OWNER_CLERK_USER_ID> (the same id neon-community.sql uses) before running.
CREATE TABLE IF NOT EXISTS public.tool_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request TEXT NOT NULL CHECK (char_length(btrim(request)) BETWEEN 5 AND 1000),
    name TEXT CHECK (char_length(name) <= 80),
    contact TEXT CHECK (char_length(contact) <= 120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.tool_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone asks" ON public.tool_requests;
CREATE POLICY "anyone asks" ON public.tool_requests FOR INSERT TO anonymous, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "owner reads requests" ON public.tool_requests;
CREATE POLICY "owner reads requests" ON public.tool_requests FOR SELECT TO anonymous, authenticated
USING (auth.user_id() = '<OWNER_CLERK_USER_ID>');
DROP POLICY IF EXISTS "owner deletes requests" ON public.tool_requests;
CREATE POLICY "owner deletes requests" ON public.tool_requests FOR DELETE TO anonymous, authenticated
USING (auth.user_id() = '<OWNER_CLERK_USER_ID>');

-- A flood stops here: at most 30 requests an hour from everyone together.
CREATE OR REPLACE FUNCTION public.tool_requests_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    NEW.created_at := NOW();
    IF (SELECT COUNT(*) FROM public.tool_requests WHERE created_at > NOW() - INTERVAL '1 hour') >= 30 THEN
        RAISE EXCEPTION 'Too many requests right now';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tool_requests_guard ON public.tool_requests;
CREATE TRIGGER tool_requests_guard BEFORE INSERT ON public.tool_requests
FOR EACH ROW EXECUTE FUNCTION public.tool_requests_guard();

REVOKE ALL ON public.tool_requests FROM anonymous, authenticated;
GRANT INSERT (request, name, contact), SELECT, DELETE ON public.tool_requests TO anonymous, authenticated;
NOTIFY pgrst, 'reload schema';
