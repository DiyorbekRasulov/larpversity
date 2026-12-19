-- Larpversity initial schema.
-- Run this in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- Learner profile, one row per auth user. Created automatically on sign-up.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  skill_level text not null default 'beginner'
    check (skill_level in ('beginner', 'intermediate', 'advanced', 'master')),
  xp integer not null default 0 check (xp >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  last_active_on date,
  created_at timestamptz not null default now()
);

-- A track groups questions by subject, e.g. "Systems and Memory".
create table public.tracks (
  id text primary key,
  name text not null,
  description text not null default '',
  sort_order integer not null default 0
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  track_id text not null references public.tracks (id) on delete cascade,
  difficulty text not null
    check (difficulty in ('beginner', 'intermediate', 'advanced', 'master')),
  kind text not null
    check (kind in ('multiple_choice', 'true_false', 'fill_blank', 'code_output', 'flashcard')),
  prompt text not null,
  code text,
  choices jsonb,
  answer text not null,
  explanation text not null default '',
  interview_style text check (interview_style in ('big_tech', 'quant', 'startup')),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index questions_track_difficulty_idx on public.questions (track_id, difficulty);

-- Every answer a learner submits. Drives XP, streaks and spaced repetition.
create table public.attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  is_correct boolean not null,
  answered_at timestamptz not null default now()
);

create index attempts_user_answered_idx on public.attempts (user_id, answered_at desc);

-- Row level security: learners see and change only their own data,
-- and anyone can read the question bank.
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Anyone can read tracks" on public.tracks
  for select to anon, authenticated using (true);
create policy "Anyone can read questions" on public.questions
  for select to anon, authenticated using (true);

create policy "Read own attempts" on public.attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own attempts" on public.attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Learners must not be able to give themselves XP or streaks directly.
-- Those columns will be updated by server-side functions in a later migration.
revoke update on public.profiles from authenticated;
grant update (display_name, skill_level) on public.profiles to authenticated;

-- Create a profile row whenever someone signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
