export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'master'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const QUESTION_KINDS = [
  'multiple_choice',
  'true_false',
  'fill_blank',
  'code_output',
  'best_answer',
  'matching',
  'ordering',
] as const;

// Kinds answered by tapping one of the choices.
export const SINGLE_CHOICE_KINDS: QuestionKind[] = ['multiple_choice', 'true_false', 'code_output', 'best_answer'];
export type QuestionKind = (typeof QUESTION_KINDS)[number];

// What the app can see of a question. Answers and explanations stay on the
// server and are only revealed by record_attempt after you answer.
export type Question = {
  id: string;
  track_id: string;
  difficulty: Difficulty;
  kind: QuestionKind;
  prompt: string;
  code: string | null;
  choices: string[] | null;
};

export type AttemptResult = {
  is_correct: boolean;
  correct_answer: string;
  explanation: string;
  xp_gained: number;
  new_xp: number;
  new_streak_days: number;
  xp_today: number;
};

export type TrackStats = {
  id: string;
  name: string;
  description: string;
  sort_order: number;
  total: number;
  mastered: number;
  answered: number;
  correct: number;
};

export type Stats = {
  xp_today: number;
  tracks: TrackStats[];
};

export type Profile = {
  display_name: string | null;
  skill_level: Difficulty;
  xp: number;
  streak_days: number;
  last_active_on: string | null;
  onboarded_at: string | null;
};
