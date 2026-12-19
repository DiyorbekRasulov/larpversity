-- Newer Supabase projects do not grant the API roles access to new tables
-- automatically, so grant exactly what the app needs. Row level security
-- policies from the first migration still decide which rows each user sees.
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.

grant usage on schema public to anon, authenticated;

grant select on public.tracks to anon, authenticated;
grant select on public.questions to anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, skill_level) on public.profiles to authenticated;

grant select, insert on public.attempts to authenticated;
