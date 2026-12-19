-- Server-side grading, onboarding, per-day XP and lesson/stats functions.
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Run it right before pushing the matching app code: the old app stops
-- working once this runs, and the new app needs it.

-- Onboarding ------------------------------------------------------------------

update public.profiles
set display_name = null
where display_name is not null and char_length(display_name) not between 1 and 24;

alter table public.profiles
  add column onboarded_at timestamptz,
  add constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) between 1 and 24);

grant update (onboarded_at) on public.profiles to authenticated;

-- Attempts remember the XP they earned and the learner's calendar day ----------

alter table public.attempts
  add column xp_gained smallint not null default 0,
  add column local_date date not null default current_date;

-- Existing answers keep the day they were given, not today.
update public.attempts set local_date = answered_at::date;

create index attempts_user_question_idx on public.attempts (user_id, question_id);

-- Hide answers and explanations from the API. They are only revealed by
-- record_attempt after the learner answers, so nobody can read them in advance.

revoke select on public.questions from anon, authenticated;
grant select (id, track_id, difficulty, kind, prompt, code, choices, interview_style, tags)
  on public.questions to anon, authenticated;

-- Replace the earlier functions (if they were created). The old record_attempt
-- trusted the client to say whether an answer was right.
drop function if exists public.record_attempt(uuid, boolean, date);
drop function if exists public.review_queue(integer);

-- Answers are only saved through record_attempt.
revoke insert on public.attempts from authenticated;

create function public.normalize_answer(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(trim(coalesce(p_text, '')), '\s+', ' ', 'g'));
$$;

revoke execute on function public.normalize_answer(text) from public, anon, authenticated;

-- Grades an answer, saves it, and updates XP and streak in one transaction.
create function public.record_attempt(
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
  v_xp_today integer;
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

  -- Trust the client's date only within a day of the server's, to allow for
  -- time zones, and never let it go backwards, so switching dates can't
  -- earn the same question's XP twice.
  v_today := case
    when p_local_date between current_date - 1 and current_date + 1 then p_local_date
    else current_date
  end;
  v_today := greatest(v_today, coalesce(v_last_active, v_today));

  v_correct := public.normalize_answer(p_response) = public.normalize_answer(v_question.answer);

  -- XP only when your first try at a question that day is right. Wrong answers
  -- reveal the correct one, so retrying straight away earns nothing.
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

  select coalesce(sum(a.xp_gained), 0) into v_xp_today
  from public.attempts a
  where a.user_id = v_user and a.local_date = v_today;

  return query select v_correct, v_question.answer, v_question.explanation, v_gain, v_xp, v_streak, v_xp_today;
end;
$$;

-- The next lesson: questions you haven't answered correctly yet come first.
-- Within a track they start nearest your skill level; mixed lessons (no track)
-- pull from every level at random. Capped at 20 questions per call.
create function public.next_lesson(p_track text default null, p_limit integer default 10)
returns table (id uuid, track_id text, difficulty text, kind text, prompt text, code text, choices jsonb)
language sql
stable
security invoker
set search_path = ''
as $$
  with levels as (
    select array['beginner', 'intermediate', 'advanced', 'master'] as names
  ),
  me as (
    select coalesce(
      (select array_position(l.names, p.skill_level) from public.profiles p, levels l where p.id = (select auth.uid())),
      1
    ) as level
  ),
  mastered as (
    select distinct a.question_id
    from public.attempts a
    where a.user_id = (select auth.uid()) and a.is_correct
  )
  select q.id, q.track_id, q.difficulty, q.kind, q.prompt, q.code, q.choices
  from public.questions q
  cross join me
  cross join levels l
  left join mastered m on m.question_id = q.id
  where p_track is null or q.track_id = p_track
  order by
    m.question_id is not null,
    case when p_track is null then 0 else abs(array_position(l.names, q.difficulty) - me.level) end,
    random()
  limit least(greatest(p_limit, 1), 20);
$$;

-- Questions whose most recent answer was wrong, oldest mistake first.
create function public.review_lesson(p_limit integer default 10)
returns table (id uuid, track_id text, difficulty text, kind text, prompt text, code text, choices jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.track_id, q.difficulty, q.kind, q.prompt, q.code, q.choices
  from public.questions q
  join (
    select distinct on (a.question_id) a.question_id, a.is_correct, a.answered_at
    from public.attempts a
    where a.user_id = (select auth.uid())
    order by a.question_id, a.answered_at desc
  ) latest on latest.question_id = q.id
  where not latest.is_correct
  order by latest.answered_at
  limit least(greatest(p_limit, 1), 20);
$$;

-- Everything the home and profile screens need in one round trip.
create function public.my_stats(p_local_date date)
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
    'xp_today', (
      select coalesce(sum(a.xp_gained), 0)
      from public.attempts a
      where a.user_id = (select auth.uid()) and a.local_date = p_local_date
    ),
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

revoke execute on function public.record_attempt(uuid, text, date) from public, anon;
revoke execute on function public.next_lesson(text, integer) from public, anon;
revoke execute on function public.review_lesson(integer) from public, anon;
revoke execute on function public.my_stats(date) from public, anon;
grant execute on function public.record_attempt(uuid, text, date) to authenticated;
grant execute on function public.next_lesson(text, integer) to authenticated;
grant execute on function public.review_lesson(integer) to authenticated;
grant execute on function public.my_stats(date) to authenticated;
