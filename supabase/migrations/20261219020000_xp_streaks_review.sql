-- XP, streaks and the review queue.
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- Saves an answer and updates XP and streak in one step. It runs with elevated
-- rights so learners cannot write XP or streaks directly.
-- p_local_date is the learner's calendar date, so streaks follow their time zone.
create function public.record_attempt(
  p_question_id uuid,
  p_is_correct boolean,
  p_local_date date
)
returns table (new_xp integer, new_streak_days integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_difficulty text;
  v_today date;
  v_gain integer := 0;
begin
  if v_user is null then
    raise exception 'Not signed in';
  end if;

  select q.difficulty into v_difficulty from public.questions q where q.id = p_question_id;
  if not found then
    raise exception 'Unknown question';
  end if;

  -- Trust the client's date only within a day of the server's, to allow for time zones.
  v_today := case
    when p_local_date between current_date - 1 and current_date + 1 then p_local_date
    else current_date
  end;

  -- XP only for the first correct answer to a question each day, so replays can't farm it.
  if p_is_correct and not exists (
    select 1 from public.attempts a
    where a.user_id = v_user
      and a.question_id = p_question_id
      and a.is_correct
      and a.answered_at > now() - interval '1 day'
  ) then
    v_gain := case v_difficulty
      when 'beginner' then 10
      when 'intermediate' then 15
      when 'advanced' then 20
      else 30
    end;
  end if;

  insert into public.attempts (user_id, question_id, is_correct)
  values (v_user, p_question_id, p_is_correct);

  return query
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
  returning p.xp, p.streak_days;
end;
$$;

revoke execute on function public.record_attempt(uuid, boolean, date) from public, anon;
grant execute on function public.record_attempt(uuid, boolean, date) to authenticated;

-- Answers now go through record_attempt only.
revoke insert on public.attempts from authenticated;

-- Questions whose most recent answer was wrong, oldest mistake first.
create function public.review_queue(p_limit integer default 10)
returns setof public.questions
language sql
stable
set search_path = ''
as $$
  select q.*
  from public.questions q
  join (
    select distinct on (a.question_id) a.question_id, a.is_correct, a.answered_at
    from public.attempts a
    where a.user_id = (select auth.uid())
    order by a.question_id, a.answered_at desc
  ) latest on latest.question_id = q.id
  where not latest.is_correct
  order by latest.answered_at
  limit p_limit;
$$;

revoke execute on function public.review_queue(integer) from public, anon;
grant execute on function public.review_queue(integer) to authenticated;
