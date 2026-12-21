import { render, screen } from '@testing-library/react-native';

import PracticeScreen from '@/app/(tabs)/practice';
import { localDateString } from '@/lib/progress';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useIsFocused: () => true,
}));

const mockStats = {
  xp_today: 25,
  tracks: [
    {
      id: 'algorithms',
      name: 'Algorithms',
      description: 'Sorting and searching',
      sort_order: 1,
      total: 12,
      mastered: 3,
      answered: 5,
      correct: 4,
    },
  ],
};

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/lib/lessons', () => ({
  ...jest.requireActual('@/lib/lessons'),
  loadStats: () => Promise.resolve(mockStats),
}));

jest.mock('@/lib/profile', () => ({
  useProfile: () => ({
    profile: { display_name: 'Ada', xp: 120, streak_days: 3, last_active_on: mockToday },
    refresh: jest.fn(),
  }),
}));

const mockToday = localDateString();

test('shows stats, special modes and track progress', async () => {
  await render(<PracticeScreen />);
  expect(await screen.findByText('Algorithms')).toBeTruthy();
  expect(screen.getByText('120')).toBeTruthy();
  expect(screen.getByText('3')).toBeTruthy();
  expect(screen.getByText('25')).toBeTruthy();
  expect(screen.getByText('3/12')).toBeTruthy();
  expect(screen.getByText('Mixed interview')).toBeTruthy();
  expect(screen.getByText('Review mistakes')).toBeTruthy();
  expect(screen.getByText('☀️ Daily challenge')).toBeTruthy();
  expect(screen.getByText('📅 Weekly interview set')).toBeTruthy();
});

test('marks the daily challenge done once you finish it today', async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { markSetDone } = require('@/lib/practice-done');
  await markSetDone('daily');
  await render(<PracticeScreen />);
  expect(await screen.findByText('✓ Done today. Come back tomorrow.')).toBeTruthy();
});
