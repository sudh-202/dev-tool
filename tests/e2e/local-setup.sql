-- What Neon provides around our own SQL files, for the local throwaway Postgres only. Never run it anywhere else.
CREATE ROLE anonymous NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
-- Like Neon, no USAGE on this schema for these roles: rules and defaults can use auth.user_id(), but code that
-- runs with the caller's own rights cannot ("permission denied for schema auth").
-- The signed-in user's id from the token, like Neon's own function.
CREATE FUNCTION auth.user_id() RETURNS TEXT LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('request.jwt.claims', TRUE), '')::JSONB ->> 'sub'
$$;
CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULL::UUID $$;
-- neon-public-tools.sql looks up an old account here.
CREATE SCHEMA neon_auth;
CREATE TABLE neon_auth."user" (id UUID, email TEXT);
