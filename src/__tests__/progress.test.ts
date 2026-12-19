import { currentStreak, localDateString, rankForXp } from '@/lib/progress';

const today = new Date(2026, 11, 19, 23, 30);

test('formats the local date', () => {
  expect(localDateString(today)).toBe('2026-12-19');
});

test('keeps the streak if you practiced today or yesterday', () => {
  expect(currentStreak({ streak_days: 5, last_active_on: '2026-12-19' }, today)).toBe(5);
  expect(currentStreak({ streak_days: 5, last_active_on: '2026-12-18' }, today)).toBe(5);
});

test('shows 0 once a day is missed', () => {
  expect(currentStreak({ streak_days: 5, last_active_on: '2026-12-17' }, today)).toBe(0);
  expect(currentStreak({ streak_days: 0, last_active_on: null }, today)).toBe(0);
});

test('ranks start at Intern and climb with XP', () => {
  expect(rankForXp(0)).toMatchObject({ title: 'Intern', progress: 0 });
  expect(rankForXp(100)).toMatchObject({ title: 'Intern', progress: 0.5 });
  expect(rankForXp(200).title).toBe('Junior Engineer');
  expect(rankForXp(1500).title).toBe('Senior Engineer');
});

test('the top rank has nothing left to reach', () => {
  expect(rankForXp(50000)).toMatchObject({ title: 'Distinguished Engineer', next: null, progress: 1 });
});
