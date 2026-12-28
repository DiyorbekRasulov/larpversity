-- Spaced review: every question you answer comes back just as you're about
-- to forget it. Get it right and the gap grows; miss it and it's back tomorrow.
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Run it before merging the app code. The current app keeps working with it.

begin;

-- One row per question a learner has answered. Only the functions below
-- write to it.
create table public.reviews (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  step smallint not null default 0 check (step between 0 and 5),
  due_on date not null,
  primary key (user_id, question_id)
);
create index reviews_user_due_idx on public.reviews (user_id, due_on);

alter table public.reviews enable row level security;
create policy "Read own reviews" on public.reviews
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to authenticated;

-- Days to wait at each step.
create function public.review_gap(p_step integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (array[1, 3, 7, 16, 35, 90])[p_step + 1];
$$;

-- Moves a question along its schedule after an answer, and returns the day it
-- is due next. Called by record_attempt, which holds the learner's lock.
create function public.schedule_review(p_user uuid, p_question uuid, p_correct boolean, p_today date)
returns date
language plpgsql
set search_path = ''
as $$
declare
  v_step integer;
  v_due date;
begin
  select r.step, r.due_on into v_step, v_due
  from public.reviews r
  where r.user_id = p_user and r.question_id = p_question;

  if not p_correct then
    v_step := 0;
  elsif v_step is null then
    v_step := 1;
  elsif v_due <= p_today then
    v_step := least(v_step + 1, 5);
  else
    -- Right, but early: answering again before it's due proves little, so the
    -- schedule stays put. This also covers a retry straight after a miss.
    return v_due;
  end if;

  v_due := p_today + public.review_gap(v_step);
  insert into public.reviews (user_id, question_id, step, due_on)
  values (p_user, p_question, v_step, v_due)
  on conflict (user_id, question_id) do update set step = excluded.step, due_on = excluded.due_on;
  return v_due;
end;
$$;

revoke execute on function public.review_gap(integer) from public, anon, authenticated;
revoke execute on function public.schedule_review(uuid, uuid, boolean, date) from public, anon, authenticated;

-- Questions answered before today: missed on the last day you saw it is step
-- 0, right is step 1. At most 10 become due on any one day, so nobody opens
-- the app to a pile of 150. The lock keeps an answer given right now from
-- slipping past without a row.
lock table public.attempts in share row exclusive mode;

insert into public.reviews (user_id, question_id, step, due_on)
select
  slotted.user_id,
  slotted.question_id,
  slotted.step,
  -- Ten lanes per learner. In each lane, every question is due at least a day
  -- after the one before it.
  slotted.lane_row + max(slotted.wanted - slotted.lane_row) over (
    partition by slotted.user_id, slotted.lane order by slotted.lane_row
  )
from (
  select
    ranked.*,
    ((ranked.n - 1) % 10)::integer as lane,
    ((ranked.n - 1) / 10)::integer as lane_row
  from (
    select w.*, row_number() over (partition by w.user_id order by w.wanted, w.step, w.question_id) as n
    from (
      select
        d.user_id,
        d.question_id,
        d.step,
        greatest(d.last_day + public.review_gap(d.step), current_date) as wanted
      from (
        select
          a.user_id,
          a.question_id,
          a.local_date as last_day,
          case when bool_and(a.is_correct) then 1 else 0 end as step
        from public.attempts a
        where a.local_date = (
          select max(b.local_date) from public.attempts b
          where b.user_id = a.user_id and b.question_id = a.question_id
        )
        group by a.user_id, a.question_id, a.local_date
      ) d
    ) w
  ) ranked
) slotted;

-- Same grading as before. It now also schedules the next review and says when
-- that is, which adds a column, so the function has to be recreated.
drop function public.record_attempt(uuid, text, date);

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
  xp_today integer,
  -- Days until this question comes back for review.
  review_in_days integer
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
  v_due date;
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

  v_due := public.schedule_review(v_user, p_question_id, v_correct, v_today);

  return query select v_correct, v_question.answer, v_question.explanation, v_gain, v_xp, v_streak,
    public.xp_on(v_user, v_today), v_due - v_today;
end;
$$;

revoke execute on function public.record_attempt(uuid, text, date) from public, anon;
grant execute on function public.record_attempt(uuid, text, date) to authenticated;

-- Questions due by the learner's today, longest overdue first.
create function public.due_lesson(p_local_date date, p_limit integer, p_kinds text[])
returns table (id uuid, track_id text, difficulty text, kind text, prompt text, code text, choices jsonb)
language sql
stable
security invoker
set search_path = ''
as $$
  select q.id, q.track_id, q.difficulty, q.kind, q.prompt, q.code, q.choices
  from public.reviews r
  join public.questions q on q.id = r.question_id
  where r.user_id = (select auth.uid())
    and r.due_on <= least(p_local_date, current_date + 1)
    and q.kind = any (p_kinds)
  order by r.due_on, r.step, q.id
  limit least(greatest(p_limit, 1), 20);
$$;

revoke execute on function public.due_lesson(date, integer, text[]) from public, anon;
grant execute on function public.due_lesson(date, integer, text[]) to authenticated;

-- my_stats with the review schedule.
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
    ), '[]'::json),
    'review', (
      select json_build_object(
        'due', count(*) filter (where r.due_on <= least(p_local_date, current_date + 1)),
        'next_due_on', min(r.due_on) filter (where r.due_on > p_local_date),
        -- How many questions sit on each step of the schedule, newest first.
        'steps', (
          select json_agg((
            select count(*) from public.reviews s
            where s.user_id = (select auth.uid()) and s.step = n
          ) order by n)
          from generate_series(0, 5) as n
        )
      )
      from public.reviews r
      where r.user_id = (select auth.uid())
    )
  );
$$;

-- Tell the API about the changed functions straight away.
notify pgrst, 'reload schema';

commit;
