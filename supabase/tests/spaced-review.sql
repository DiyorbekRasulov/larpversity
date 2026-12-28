\set ON_ERROR_STOP on

-- Old answers: one row each, never more than 10 due on a day, never early.
do $$
begin
  assert (select count(*) = 60 from public.reviews where user_id::text like '1%'), 'one row per question';
  assert (select max(n) <= 10 from (
    select count(*) as n from public.reviews group by user_id, due_on
  ) d), 'at most 10 a day';
  assert (select bool_and(due_on >= current_date + public.review_gap(step)) from public.reviews
    where user_id::text like '1%'), 'nothing comes back early';
  assert (select step = 0 and due_on = current_date from public.reviews where user_id::text like '2%'),
    'a miss fixed the same day still counts as a miss';
end $$;

truncate public.reviews, public.attempts;

-- One question's life, as the signed-in learner.
create function pg_temp.answer(p_right boolean) returns integer language sql as $$
  select r.review_in_days
  from (select id, answer from public.questions order by id limit 1) q,
    lateral public.record_attempt(q.id, case when p_right then q.answer else 'nope' end, current_date) r;
$$;
create function pg_temp.set_review(p_step integer, p_due date) returns void language sql as
  $$ update public.reviews set step = p_step, due_on = p_due $$;

select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false) \g /dev/null

do $$
begin
  assert pg_temp.answer(true) = 3, 'first right answer waits 3 days';
  assert pg_temp.answer(true) = 3, 'answering early changes nothing';
  perform pg_temp.set_review(1, current_date - 2);
  assert (public.my_stats(current_date) -> 'review' ->> 'due')::int = 1, 'overdue counts as due';
  assert pg_temp.answer(true) = 7, 'right when due moves up a step';
  assert pg_temp.answer(false) = 1, 'a miss goes back to tomorrow';
  assert pg_temp.answer(true) = 1, 'fixing a miss straight away does not undo it';
  perform pg_temp.set_review(5, current_date);
  assert pg_temp.answer(true) = 90, 'the last step repeats';
end $$;

-- What the API roles can and can't do.
set role authenticated;
do $$
begin
  assert (select count(*) = 1 from public.reviews), 'learners read their own schedule';
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
  assert (select count(*) = 0 from public.reviews), 'and nobody else''s';
  begin
    update public.reviews set step = 5;
    raise exception 'learners could write to reviews';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.schedule_review(auth.uid(), gen_random_uuid(), true, current_date);
    raise exception 'learners could call schedule_review';
  exception when insufficient_privilege then null;
  end;
end $$;
set role anon;
do $$
begin
  perform * from public.due_lesson(current_date, 10, array['multiple_choice']);
  raise exception 'visitors could call due_lesson';
exception when insufficient_privilege then null;
end $$;
