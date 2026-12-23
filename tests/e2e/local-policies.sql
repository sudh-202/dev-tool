-- Local stand-ins for rules that are not in the repo's SQL files. Clerk users arrive as `anonymous`,
-- but neon-public-tools.sql only lets `authenticated` write, and neon-schema.sql has no rules for tools.
CREATE POLICY "local owner manages shared tools" ON public.public_tools FOR ALL TO anonymous
USING (auth.user_id() = 'OWNER_CLERK_USER_ID') WITH CHECK (auth.user_id() = 'OWNER_CLERK_USER_ID');
GRANT INSERT, UPDATE, DELETE ON public.public_tools TO anonymous;

ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "local own tools" ON public.tools FOR ALL TO anonymous
USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tools TO anonymous;
