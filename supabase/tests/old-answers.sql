-- Two learners from before spaced review. The first answered 60 questions
-- today and missed every fourth. The second missed one and then got it right
-- on the same day, a month ago.
insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222');

insert into public.attempts (user_id, question_id, is_correct, local_date)
select '11111111-1111-1111-1111-111111111111', id, row_number() over (order by id) % 4 <> 0, current_date
from public.questions order by id limit 60;

insert into public.attempts (user_id, question_id, is_correct, local_date, answered_at)
select '22222222-2222-2222-2222-222222222222', q.id, x.ok, current_date - 30, now() - interval '30 days' + x.after
from (select id from public.questions order by id limit 1) q,
  (values (false, interval '0'), (true, interval '1 minute')) as x(ok, after);
