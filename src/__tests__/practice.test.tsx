import { fireEvent, render, screen } from '@testing-library/react-native';

import Practice from '@/app/practice/[track]';

const mockInsert = jest.fn(() => Promise.resolve({ error: null }));

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: () => ({ track: 'algorithms' }),
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: { user: { id: 'user-1' } }, loading: false }),
}));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) =>
      table === 'attempts'
        ? { insert: mockInsert }
        : {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'q1',
                      track_id: 'algorithms',
                      difficulty: 'beginner',
                      kind: 'multiple_choice',
                      prompt: 'What is the time complexity of binary search?',
                      code: null,
                      choices: ['O(1)', 'O(log n)', 'O(n)'],
                      answer: 'O(log n)',
                      explanation: 'Each step halves the range.',
                    },
                  ],
                  error: null,
                }),
            }),
          },
  },
}));

test('grades an answer, saves the attempt and finishes the lesson', async () => {
  await render(<Practice />);

  await fireEvent.press(await screen.findByText('O(log n)'));
  expect(screen.getByText('Correct!')).toBeTruthy();
  expect(screen.getByText('Each step halves the range.')).toBeTruthy();
  expect(mockInsert).toHaveBeenCalledWith({ user_id: 'user-1', question_id: 'q1', is_correct: true });

  await fireEvent.press(screen.getByText('Finish'));
  expect(screen.getByText('1 / 1 correct')).toBeTruthy();
});
