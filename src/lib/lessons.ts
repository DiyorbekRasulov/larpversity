import sets from '@/constants/practice.generated.json';
import { dayNumber, weekNumber } from '@/lib/progress';
import { supabase } from '@/lib/supabase';
import { QUESTION_KINDS, type AttemptResult, type Question, type Stats } from '@/lib/types';

export const LESSON_SIZE = 10;
export const DAILY_SIZE = 5;
export const WEEKLY_SIZE = 10;

// Special lesson ids that are not tracks.
export const MIXED = 'mixed';
// Your latest mistakes, right now.
export const REVIEW = 'review';
// Whatever the spaced review schedule says is due today.
export const DUE = 'due';
export const DAILY = 'daily';
export const WEEKLY = 'weekly';
export const SPECIAL_LESSONS = [MIXED, REVIEW, DUE, DAILY, WEEKLY];

// FNV-1a: a tiny, stable string hash.
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Ranks every id by hash(seed:id) and keeps the lowest. Adding a question
// to the pool only changes a set if the new question ranks into it, so a
// deploy doesn't reshuffle today's set.
export function pickSet(pool: string[], size: number, seed: string) {
  return pool
    .map((id) => ({ id, rank: hash(`${seed}:${id}`) }))
    .sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1))
    .slice(0, size)
    .map((x) => x.id);
}

// Today's 5: two beginner, two intermediate, one harder. Same for everyone
// on the same date.
export function dailyQuestionIds(localDate: string) {
  const seed = `day:${dayNumber(localDate)}`;
  return [
    ...pickSet(sets.daily.beginner, 2, seed),
    ...pickSet(sets.daily.intermediate, 2, seed),
    ...pickSet(sets.daily.hard, 1, seed),
  ];
}

// This week's interview set, Monday to Sunday.
export function weeklyQuestionIds(localDate: string) {
  return pickSet(sets.interview, WEEKLY_SIZE, `week:${weekNumber(localDate)}`);
}

// Loads specific questions, in the order given. A missing question means the
// app and seed.sql are out of step. Path lessons need every question to be
// completable, so they fail loudly; daily and weekly sets just skip it.
export async function loadQuestionsByIds(ids: string[], { allowMissing = false } = {}): Promise<Question[]> {
  const { data, error } = await supabase
    .from('questions')
    .select('id, track_id, difficulty, kind, prompt, code, choices')
    .in('id', ids);
  if (error) throw new Error(error.message);
  const byId = new Map((data as Question[]).map((q) => [q.id, q]));
  const questions = ids.map((id) => byId.get(id)).filter((q): q is Question => !!q);
  if (questions.length !== ids.length && !(allowMissing && questions.length > 0)) {
    throw new Error('Lesson content is out of date. Re-run supabase/seed.sql.');
  }
  return questions;
}

export async function loadLesson(lessonId: string, localDate: string): Promise<Question[]> {
  if (lessonId === DAILY) return loadQuestionsByIds(dailyQuestionIds(localDate), { allowMissing: true });
  if (lessonId === WEEKLY) return loadQuestionsByIds(weeklyQuestionIds(localDate), { allowMissing: true });
  if (lessonId === DUE) {
    const { data, error } = await supabase.rpc('due_lesson', {
      p_local_date: localDate,
      p_limit: LESSON_SIZE,
      p_kinds: QUESTION_KINDS,
    });
    if (error) throw new Error(error.message);
    return data as Question[];
  }
  const { data, error } =
    lessonId === REVIEW
      ? await supabase.rpc('review_lesson', { p_limit: LESSON_SIZE, p_kinds: QUESTION_KINDS })
      : await supabase.rpc('next_lesson', {
          p_track: lessonId === MIXED ? null : lessonId,
          p_limit: LESSON_SIZE,
          // Tells the server which formats this version of the app can show.
          p_kinds: QUESTION_KINDS,
        });
  if (error) throw new Error(error.message);
  return data as Question[];
}

export async function recordAttempt(
  questionId: string,
  response: string,
  localDate: string,
): Promise<AttemptResult> {
  const { data, error } = await supabase.rpc('record_attempt', {
    p_question_id: questionId,
    p_response: response,
    p_local_date: localDate,
  });
  if (error) throw new Error(error.message);
  return (data as AttemptResult[])[0];
}

export async function loadStats(localDate: string): Promise<Stats> {
  const { data, error } = await supabase.rpc('my_stats', { p_local_date: localDate });
  if (error) throw new Error(error.message);
  return data as Stats;
}
