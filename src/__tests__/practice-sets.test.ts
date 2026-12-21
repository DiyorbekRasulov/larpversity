import sets from '@/constants/practice.generated.json';
import { dailyQuestionIds, DAILY_SIZE, pickSet, weeklyQuestionIds, WEEKLY_SIZE } from '@/lib/lessons';
import { weekNumber } from '@/lib/progress';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

test('the daily challenge is the same all day and changes the next day', () => {
  expect(dailyQuestionIds('2026-12-21')).toEqual(dailyQuestionIds('2026-12-21'));
  expect(dailyQuestionIds('2026-12-21')).not.toEqual(dailyQuestionIds('2026-12-22'));
  expect(dailyQuestionIds('2026-12-21')).toHaveLength(DAILY_SIZE);
  expect(new Set(dailyQuestionIds('2026-12-21')).size).toBe(DAILY_SIZE);
});

test('weeks run Monday to Sunday', () => {
  // 2026-12-21 is a Monday.
  expect(weekNumber('2026-12-27')).toBe(weekNumber('2026-12-21'));
  expect(weekNumber('2026-12-28')).toBe(weekNumber('2026-12-21') + 1);
  expect(weekNumber('2026-12-20')).toBe(weekNumber('2026-12-21') - 1);
});

test('the weekly set holds all week, draws only interview questions, and changes on Monday', () => {
  const monday = weeklyQuestionIds('2026-12-21');
  expect(weeklyQuestionIds('2026-12-27')).toEqual(monday);
  expect(weeklyQuestionIds('2026-12-28')).not.toEqual(monday);
  expect(monday).toHaveLength(WEEKLY_SIZE);
  for (const id of monday) expect(sets.interview).toContain(id);
});

test('pickSet never repeats and never exceeds the pool', () => {
  expect(pickSet(['a', 'b'], 5, 'x').sort()).toEqual(['a', 'b']);
});

test('adding a question to the pool keeps most of an existing set', () => {
  const pool = sets.interview;
  const before = pickSet(pool, WEEKLY_SIZE, 'week:1');
  const after = pickSet([...pool, 'brand-new-question'], WEEKLY_SIZE, 'week:1');
  expect(after.filter((id) => before.includes(id)).length).toBeGreaterThanOrEqual(WEEKLY_SIZE - 1);
});

test('the daily set mixes difficulties: 2 beginner, 2 intermediate, 1 harder', () => {
  const ids = dailyQuestionIds('2026-12-21');
  expect(sets.daily.beginner).toEqual(expect.arrayContaining(ids.slice(0, 2)));
  expect(sets.daily.intermediate).toEqual(expect.arrayContaining(ids.slice(2, 4)));
  expect(sets.daily.hard).toContain(ids[4]);
});
