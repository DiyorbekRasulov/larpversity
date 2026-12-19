import { DIFFICULTIES, type Question } from '@/lib/types';

function normalize(text: string) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isCorrect(question: Pick<Question, 'answer'>, response: string) {
  return normalize(response) === normalize(question.answer);
}

// Easiest questions first, shuffled within each difficulty, capped at `size`.
export function buildLesson<T extends Pick<Question, 'difficulty'>>(
  questions: T[],
  size: number,
  random: () => number = Math.random,
): T[] {
  const keyed = questions.map((q) => ({ q, rank: DIFFICULTIES.indexOf(q.difficulty), r: random() }));
  keyed.sort((a, b) => a.rank - b.rank || a.r - b.r);
  return keyed.slice(0, size).map((k) => k.q);
}
