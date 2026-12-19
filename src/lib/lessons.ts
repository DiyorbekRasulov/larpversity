import { supabase } from '@/lib/supabase';
import type { AttemptResult, Question, Stats } from '@/lib/types';

export const LESSON_SIZE = 10;

// Special lesson ids that are not tracks.
export const MIXED = 'mixed';
export const REVIEW = 'review';

export async function loadLesson(lessonId: string): Promise<Question[]> {
  const { data, error } =
    lessonId === REVIEW
      ? await supabase.rpc('review_lesson', { p_limit: LESSON_SIZE })
      : await supabase.rpc('next_lesson', {
          p_track: lessonId === MIXED ? null : lessonId,
          p_limit: LESSON_SIZE,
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
