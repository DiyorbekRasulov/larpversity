-- New question formats: pick the best answer, matching, and put in order.
-- Matching and ordering answers are the whole arrangement joined with " | ",
-- so record_attempt grades them with the same text comparison as before.
alter table public.questions drop constraint if exists questions_kind_check;
alter table public.questions add constraint questions_kind_check check (
  kind in (
    'multiple_choice',
    'true_false',
    'fill_blank',
    'code_output',
    'flashcard',
    'best_answer',
    'matching',
    'ordering'
  )
);

-- Apps from before this change can't show matching or ordering questions,
-- so the lesson functions now take the kinds the caller can render. Calls
-- without p_kinds (older apps) only get the original kinds.
drop function if exists public.next_lesson(text, integer);
drop function if exists public.review_lesson(integer);

create function public.next_lesson(
  p_track text default null,
  p_limit integer default 10,
  p_kinds text[] default array['multiple_choice', 'true_false', 'fill_blank', 'code_output']
)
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
  where (p_track is null or q.track_id = p_track)
    and q.kind = any (p_kinds)
  order by
    m.question_id is not null,
    case when p_track is null then 0 else abs(array_position(l.names, q.difficulty) - me.level) end,
    random()
  limit least(greatest(p_limit, 1), 20);
$$;

-- Questions whose most recent answer was wrong, oldest mistake first.
create function public.review_lesson(
  p_limit integer default 10,
  p_kinds text[] default array['multiple_choice', 'true_false', 'fill_blank', 'code_output']
)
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
    and q.kind = any (p_kinds)
  order by latest.answered_at
  limit least(greatest(p_limit, 1), 20);
$$;

revoke execute on function public.next_lesson(text, integer, text[]) from public, anon;
revoke execute on function public.review_lesson(integer, text[]) from public, anon;
grant execute on function public.next_lesson(text, integer, text[]) to authenticated;
grant execute on function public.review_lesson(integer, text[]) to authenticated;
