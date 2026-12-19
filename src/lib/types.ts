export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'master'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const QUESTION_KINDS = [
  'multiple_choice',
  'true_false',
  'fill_blank',
  'code_output',
  'flashcard',
] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export type Track = {
  id: string;
  name: string;
  description: string;
  sort_order: number;
};

export type Question = {
  id: string;
  track_id: string;
  difficulty: Difficulty;
  kind: QuestionKind;
  prompt: string;
  code: string | null;
  choices: string[] | null;
  answer: string;
  explanation: string;
};
