import { buildLesson, isCorrect } from '@/lib/grade';

test('ignores case and extra whitespace', () => {
  expect(isCorrect({ answer: 'TIME_WAIT' }, '  time_wait ')).toBe(true);
  expect(isCorrect({ answer: 'O(n log n)' }, 'o(n  log n)')).toBe(true);
});

test('rejects a wrong answer', () => {
  expect(isCorrect({ answer: 'stable' }, 'unstable')).toBe(false);
});

test('orders a lesson from easiest to hardest and caps its size', () => {
  const questions = [
    { id: 'm', difficulty: 'master' as const },
    { id: 'b', difficulty: 'beginner' as const },
    { id: 'a', difficulty: 'advanced' as const },
    { id: 'i', difficulty: 'intermediate' as const },
  ];
  expect(buildLesson(questions, 3).map((q) => q.id)).toEqual(['b', 'i', 'a']);
});
