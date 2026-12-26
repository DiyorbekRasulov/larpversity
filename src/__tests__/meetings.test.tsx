import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import MeetingScreen from '@/app/meeting/[id]';
import { conceptById } from '@/lib/concepts';
import { coverAfter, loadBests, MEETINGS, saveBest, START_COVER, verdict, worked } from '@/lib/meetings';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockSession: object | null = null;
jest.mock('@/lib/auth', () => ({ useAuth: () => ({ session: mockSession }) }));
const mockSignIn = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signInAnonymously: () => mockSignIn() } } }));
let mockId = 'standup';
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { replace: (...args: unknown[]) => mockReplace(...args), back: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => ({ id: mockId }),
}));

beforeEach(async () => {
  mockSession = null;
  mockId = 'standup';
  mockReplace.mockReset();
  await AsyncStorage.clear();
});

describe.each(MEETINGS.map((m) => [m.id, m] as const))('%s', (_, meeting) => {
  test('every moment has a known speaker, a real card and exactly one reply that works', () => {
    const people = meeting.people.map((p) => p.id);
    for (const beat of meeting.beats) {
      expect(people).toContain(beat.speaker);
      if (beat.concept) expect(conceptById(beat.concept)).toBeTruthy();
      expect(beat.replies).toHaveLength(3);
      expect(beat.replies.filter((r) => worked(r.grade))).toHaveLength(1);
      expect(new Set(beat.replies.map((r) => r.text)).size).toBe(3);
    }
  });

  // Otherwise you could win without reading.
  test('the good reply is not always the longest one or in the same place', () => {
    const slots = meeting.beats.map((b) => b.replies.findIndex((r) => worked(r.grade)));
    expect(new Set(slots).size).toBeGreaterThan(1);
    const longest = meeting.beats.filter((b) => {
      const best = b.replies.find((r) => worked(r.grade))!;
      return b.replies.every((r) => r.text.length <= best.text.length);
    });
    expect(longest.length).toBeLessThanOrEqual(3);
  });
});

test('scores cover, and never leaves 0 to 100', () => {
  expect(coverAfter([])).toBe(START_COVER);
  expect(coverAfter(['solid', 'honest', 'solid', 'solid', 'solid'])).toBe(100);
  expect(coverAfter(['blown', 'blown', 'blown'])).toBe(0);
  // Five rounds of buzzwords gets you caught at the very end.
  expect(coverAfter(['vague', 'vague', 'vague', 'vague'])).toBeGreaterThan(0);
  expect(coverAfter(['vague', 'vague', 'vague', 'vague', 'vague'])).toBe(0);
  expect(verdict(0).title).toMatch(/drop off/);
  expect(verdict(100).title).toMatch(/run the place/);
});

test('keeps only your best result', async () => {
  await saveBest('standup', 60);
  await saveBest('standup', 40);
  expect(await loadBests()).toEqual({ standup: 60 });
  await saveBest('standup', 90);
  expect(await loadBests()).toEqual({ standup: 90 });
});

test('blowing it three times ends the meeting early and shows what would have worked', async () => {
  await render(<MeetingScreen />);
  const { beats } = MEETINGS[0];
  for (let i = 0; i < 3; i++) {
    await fireEvent.press(screen.getByText(beats[i].replies.find((r) => r.grade === 'blown')!.text));
    await fireEvent.press(screen.getByText(i === 2 ? 'See how it went' : 'Keep going'));
  }
  expect(screen.getByText('You were asked to drop off the call')).toBeTruthy();
  expect(screen.getAllByText(/Would have worked/)).toHaveLength(3);
  // Visitors go straight into a guest account.
  await fireEvent.press(screen.getByText('Learn this for real'));
  expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  expect(mockSignIn).toHaveBeenCalledTimes(1);
});

test('an unknown meeting says so', async () => {
  mockId = 'nope';
  await render(<MeetingScreen />);
  expect(screen.getByText('That meeting was cancelled')).toBeTruthy();
});
