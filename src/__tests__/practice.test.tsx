import { fireEvent, render, screen } from '@testing-library/react-native';

import Practice, { generateStaticParams } from '@/app/practice/[track]';

const mockLoadLesson = jest.fn();
const mockRecordAttempt = jest.fn();
const mockLoadStats = jest.fn();
let mockTrack = 'algorithms';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ track: mockTrack }),
}));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/lib/lessons', () => ({
  ...jest.requireActual('@/lib/lessons'),
  loadLesson: (...args: unknown[]) => mockLoadLesson(...args),
  recordAttempt: (...args: unknown[]) => mockRecordAttempt(...args),
  loadStats: () => mockLoadStats(),
}));

const question = {
  id: 'q1',
  track_id: 'algorithms',
  difficulty: 'beginner',
  kind: 'multiple_choice',
  prompt: 'What is the time complexity of binary search?',
  code: null,
  choices: ['O(1)', 'O(log n)', 'O(n)'],
};

const right = {
  is_correct: true,
  correct_answer: 'O(log n)',
  explanation: 'Each step halves the range.',
  xp_gained: 10,
  new_xp: 10,
  new_streak_days: 1,
  xp_today: 10,
  review_in_days: 3,
};

beforeEach(() => {
  mockLoadLesson.mockReset();
  mockRecordAttempt.mockReset();
  mockTrack = 'algorithms';
});

test('pre-renders every track plus mixed and review', () => {
  const tracks = generateStaticParams().map((p) => p.track);
  expect(tracks).toEqual(expect.arrayContaining(['terminology', 'algorithms', 'mixed', 'review', 'daily', 'weekly']));
});

test('sends the answer to the server and shows its verdict and XP', async () => {
  mockLoadLesson.mockResolvedValue([question]);
  mockRecordAttempt.mockResolvedValue(right);
  await render(<Practice />);

  await fireEvent.press(await screen.findByText('O(log n)'));
  expect(mockRecordAttempt).toHaveBeenCalledWith('q1', 'O(log n)', expect.any(String));
  expect(await screen.findByText('Correct! +10 XP')).toBeTruthy();
  expect(screen.getByText('Each step halves the range.')).toBeTruthy();
  expect(screen.getByText('Back in 3 days')).toBeTruthy();

  await fireEvent.press(screen.getByText('Finish'));
  expect(screen.getByText('1 / 1 correct · +10 XP')).toBeTruthy();
  expect(screen.getByText('10 XP today · 1 day streak')).toBeTruthy();
});

test('shows the right answer when you miss, and offers a review', async () => {
  mockLoadLesson.mockResolvedValue([question]);
  mockRecordAttempt.mockResolvedValue({ ...right, is_correct: false, xp_gained: 0 });
  await render(<Practice />);

  await fireEvent.press(await screen.findByText('O(n)'));
  expect(await screen.findByText('Not quite. Answer: O(log n)')).toBeTruthy();
  await fireEvent.press(screen.getByText('Finish'));
  expect(screen.getByText('Review your mistakes')).toBeTruthy();
});

test('lets you retry when saving fails', async () => {
  mockLoadLesson.mockResolvedValue([question]);
  mockRecordAttempt.mockRejectedValueOnce(new Error('Network down')).mockResolvedValueOnce(right);
  await render(<Practice />);

  await fireEvent.press(await screen.findByText('O(log n)'));
  expect(await screen.findByText("Couldn't check your answer: Network down")).toBeTruthy();
  await fireEvent.press(screen.getByText('Try again'));
  expect(await screen.findByText('Correct! +10 XP')).toBeTruthy();
});

test('review mode with no mistakes says so', async () => {
  mockTrack = 'review';
  mockLoadLesson.mockResolvedValue([]);
  await render(<Practice />);
  expect(await screen.findByText('No mistakes to review')).toBeTruthy();
});

test('spaced review: misses come back tomorrow, and an empty queue says so', async () => {
  mockTrack = 'due';
  mockLoadLesson.mockResolvedValue([question]);
  mockRecordAttempt.mockResolvedValue({ ...right, is_correct: false, xp_gained: 0, review_in_days: 1 });
  mockLoadStats.mockResolvedValue({ review: { due: 5 } });
  await render(<Practice />);
  await fireEvent.press(await screen.findByText('O(n)'));
  expect(await screen.findByText('Back tomorrow')).toBeTruthy();
  await fireEvent.press(screen.getByText('Finish'));
  expect(screen.getByText('Review done')).toBeTruthy();
  expect(screen.getByText('The one you missed is back tomorrow.')).toBeTruthy();
  // More than one session's worth was due.
  mockLoadLesson.mockResolvedValue([]);
  await fireEvent.press(await screen.findByText('Keep reviewing (5 left)'));
  expect(await screen.findByText('Nothing is due')).toBeTruthy();
});

test('a failed load offers a way back', async () => {
  mockLoadLesson.mockRejectedValue(new Error('Paused project'));
  await render(<Practice />);
  expect(await screen.findByText("Couldn't load this lesson")).toBeTruthy();
  expect(screen.getByText('Back')).toBeTruthy();
});

test('a wrong answer teaches the concept card; a right one offers it', async () => {
  // Real question id, so the bundled concept card is found.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { slugToUuid } = require('../../scripts/content-utils');
  const real = { ...question, id: slugToUuid('algo-binary-search') };
  mockLoadLesson.mockResolvedValue([real, { ...real }]);
  mockRecordAttempt.mockResolvedValueOnce({ ...right, is_correct: false, xp_gained: 0 }).mockResolvedValueOnce(right);
  await render(<Practice />);

  await fireEvent.press(await screen.findByText('O(n)'));
  expect(await screen.findByText('Say it like this')).toBeTruthy();
  expect(screen.getByText('Binary search')).toBeTruthy();

  await fireEvent.press(screen.getByText('Next'));
  await fireEvent.press(await screen.findByText('O(log n)'));
  expect(await screen.findByText('Show the Binary search card')).toBeTruthy();
  expect(screen.queryByText('Say it like this')).toBeNull();
  await fireEvent.press(screen.getByText('Show the Binary search card'));
  expect(screen.getByText('Say it like this')).toBeTruthy();
});

test('ordering: tap items into place, remove one, then check sends the whole order', async () => {
  const ordering = {
    ...question,
    id: 'q-order',
    kind: 'ordering',
    prompt: 'Order the handshake',
    choices: ['ACK', 'SYN', 'SYN-ACK'],
  };
  mockLoadLesson.mockResolvedValue([ordering]);
  mockRecordAttempt.mockResolvedValue({ ...right, correct_answer: 'SYN | SYN-ACK | ACK' });
  await render(<Practice />);

  await fireEvent.press(await screen.findByLabelText('Place SYN at position 1'));
  await fireEvent.press(screen.getByLabelText('Place ACK at position 2'));
  // Changed my mind: send ACK back.
  await fireEvent.press(screen.getByLabelText('Position 2: ACK. Tap to remove.'));
  await fireEvent.press(screen.getByLabelText('Place SYN-ACK at position 2'));
  await fireEvent.press(screen.getByLabelText('Place ACK at position 3'));
  await fireEvent.press(screen.getByText('Check'));

  expect(mockRecordAttempt).toHaveBeenCalledWith('q-order', 'SYN | SYN-ACK | ACK', expect.any(String));
  expect(await screen.findByText(/Correct!/)).toBeTruthy();
});

test('matching: pick a term, then its match; check sends matches in term order', async () => {
  const matching = {
    ...question,
    id: 'q-match',
    kind: 'matching',
    prompt: 'Match the codes',
    choices: ['200', '404', 'Not found', 'OK'],
  };
  mockLoadLesson.mockResolvedValue([matching]);
  mockRecordAttempt.mockResolvedValue({ ...right, is_correct: false, xp_gained: 0, correct_answer: 'OK | Not found' });
  await render(<Practice />);

  // The first term starts selected, and picking a match moves on to the next.
  await fireEvent.press(await screen.findByLabelText('Match Not found with 200'));
  await fireEvent.press(screen.getByLabelText('Match OK with 404'));
  await fireEvent.press(screen.getByText('Check'));

  expect(mockRecordAttempt).toHaveBeenCalledWith('q-match', 'Not found | OK', expect.any(String));
  expect(await screen.findByText('Not quite.')).toBeTruthy();
  expect(screen.getByText('Answer: OK')).toBeTruthy();
});
