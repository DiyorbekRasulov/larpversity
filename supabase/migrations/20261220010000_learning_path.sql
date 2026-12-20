-- Learning path: which questions make up each lesson, who finished what, and
-- a one-time bonus for finishing a lesson.
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Then run supabase/seed.sql, which fills path_lessons. Push the app after both.

-- Lesson membership, filled by seed.sql from content/path.json. Only the
-- functions below read it, so the API gets no access at all. Older
-- Supabase projects grant everything on new tables by default, so revoke
-- explicitly instead of relying on that.
create table public.path_lessons (
  node_id text not null,
  lesson_index smallint not null,
  question_ids uuid[] not null,
  primary key (node_id, lesson_index)
);
alter table public.path_lessons enable row level security;
revoke all on public.path_lessons from anon, authenticated;

create table public.lesson_completions (
  user_id uuid not null references auth.users (id) on delete cascade,
  node_id text not null,
  lesson_index smallint not null,
  xp_gained smallint not null default 0,
  local_date date not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, node_id, lesson_index)
);
alter table public.lesson_completions enable row level security;

create policy "Read own completions" on public.lesson_completions
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.lesson_completions from anon, authenticated;
grant select on public.lesson_completions to authenticated;

-- Shared date rule: trust the client's calendar date only within a day of the
-- server's, and never let it go backwards from the learner's last active day.
create function public.clamp_local_date(p_local_date date, p_last_active date)
returns date
language sql
stable
set search_path = ''
as $$
  select greatest(
    case
      when p_local_date between current_date - 1 and current_date + 1 then p_local_date
      else current_date
    end,
    coalesce(p_last_active, current_date - 1)
  );
$$;

-- XP a learner earned on one calendar day, from answers and lesson bonuses.
create function public.xp_on(p_user uuid, p_day date)
returns integer
language sql
stable
set search_path = ''
as $$
  select (
    (select coalesce(sum(a.xp_gained), 0) from public.attempts a
     where a.user_id = p_user and a.local_date = p_day)
    +
    (select coalesce(sum(c.xp_gained), 0) from public.lesson_completions c
     where c.user_id = p_user and c.local_date = p_day)
  )::integer;
$$;

revoke execute on function public.clamp_local_date(date, date) from public, anon, authenticated;
revoke execute on function public.xp_on(uuid, date) from public, anon, authenticated;

-- Same behavior as before, now using the shared helpers so "XP today"
-- includes lesson bonuses.
create or replace function public.record_attempt(
  p_question_id uuid,
  p_response text,
  p_local_date date
)
returns table (
  is_correct boolean,
  correct_answer text,
  explanation text,
  xp_gained integer,
  new_xp integer,
  new_streak_days integer,
  xp_today integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_question record;
  v_last_active date;
  v_today date;
  v_correct boolean;
  v_gain integer := 0;
  v_xp integer;
  v_streak integer;
begin
  if v_user is null then
    raise exception 'Not signed in';
  end if;

  -- Lock the learner's profile so two quick taps can't both earn XP.
  select p.last_active_on into v_last_active from public.profiles p where p.id = v_user for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select q.difficulty, q.answer, q.explanation into v_question
  from public.questions q where q.id = p_question_id;
  if not found then
    raise exception 'Unknown question';
  end if;

  v_today := public.clamp_local_date(p_local_date, v_last_active);
  v_correct := public.normalize_answer(p_response) = public.normalize_answer(v_question.answer);

  -- XP only when your first try at a question that day is right.
  if v_correct and not exists (
    select 1 from public.attempts a
    where a.user_id = v_user
      and a.question_id = p_question_id
      and a.local_date = v_today
  ) then
    v_gain := case v_question.difficulty
      when 'beginner' then 10
      when 'intermediate' then 15
      when 'advanced' then 20
      else 30
    end;
  end if;

  insert into public.attempts (user_id, question_id, is_correct, xp_gained, local_date)
  values (v_user, p_question_id, v_correct, v_gain, v_today);

  update public.profiles p
  set
    xp = p.xp + v_gain,
    streak_days = case
      when p.last_active_on >= v_today then p.streak_days
      when p.last_active_on = v_today - 1 then p.streak_days + 1
      else 1
    end,
    last_active_on = greatest(p.last_active_on, v_today)
  where p.id = v_user
  returning p.xp, p.streak_days into v_xp, v_streak;

  return query select v_correct, v_question.answer, v_question.explanation, v_gain, v_xp, v_streak,
    public.xp_on(v_user, v_today);
end;
$$;

-- Marks a lesson finished once you've answered each of its questions in the
-- last day. The first time earns a 20 XP bonus; repeats are free and harmless.
create function public.complete_lesson(p_node text, p_lesson integer, p_local_date date)
returns table (xp_gained integer, new_xp integer, xp_today integer, first_time boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_last_active date;
  v_today date;
  v_ids uuid[];
  v_inserted integer;
  v_xp integer;
begin
  if v_user is null then
    raise exception 'Not signed in';
  end if;

  select p.last_active_on into v_last_active from public.profiles p where p.id = v_user for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select l.question_ids into v_ids
  from public.path_lessons l
  where l.node_id = p_node and l.lesson_index = p_lesson;
  if v_ids is null then
    raise exception 'Unknown lesson';
  end if;

  if exists (
    select 1 from unnest(v_ids) as q(id)
    where not exists (
      select 1 from public.attempts a
      where a.user_id = v_user
        and a.question_id = q.id
        and a.answered_at > now() - interval '1 day'
    )
  ) then
    raise exception 'Answer every question in the lesson first';
  end if;

  v_today := public.clamp_local_date(p_local_date, v_last_active);

  insert into public.lesson_completions (user_id, node_id, lesson_index, xp_gained, local_date)
  values (v_user, p_node, p_lesson, 20, v_today)
  on conflict do nothing;
  get diagnostics v_inserted = row_count;

  update public.profiles p
  set xp = p.xp + 20 * v_inserted
  where p.id = v_user
  returning p.xp into v_xp;

  return query select 20 * v_inserted, v_xp, public.xp_on(v_user, v_today), v_inserted = 1;
end;
$$;

revoke execute on function public.complete_lesson(text, integer, date) from public, anon;
grant execute on function public.complete_lesson(text, integer, date) to authenticated;

-- my_stats with "XP today" including lesson bonuses.
create or replace function public.my_stats(p_local_date date)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select a.question_id, a.is_correct, q.track_id
    from public.attempts a
    join public.questions q on q.id = a.question_id
    where a.user_id = (select auth.uid())
  )
  select json_build_object(
    'xp_today', public.xp_on((select auth.uid()), p_local_date),
    'tracks', coalesce((
      select json_agg(t order by t.sort_order)
      from (
        select
          tr.id,
          tr.name,
          tr.description,
          tr.sort_order,
          (select count(*) from public.questions q where q.track_id = tr.id) as total,
          (select count(distinct m.question_id) from mine m where m.track_id = tr.id and m.is_correct) as mastered,
          (select count(*) from mine m where m.track_id = tr.id) as answered,
          (select count(*) from mine m where m.track_id = tr.id and m.is_correct) as correct
        from public.tracks tr
      ) t
    ), '[]'::json)
  );
$$;
