import { comesBack, dueLabel, nothingDue, REVIEW_STEPS } from '@/lib/review';

test('says when a question comes back', () => {
  expect(comesBack(0)).toBe('Back today');
  expect(comesBack(1)).toBe('Back tomorrow');
  expect(comesBack(16)).toBe('Back in 16 days');
});

test('counts what is due', () => {
  expect(dueLabel(1)).toBe('1 question due for review');
  expect(dueLabel(12)).toBe('12 questions due for review');
});

test('says when the next review is, across a month end', () => {
  expect(nothingDue(null, '2026-12-28')).toMatch(/Answer some questions/);
  expect(nothingDue('2026-12-29', '2026-12-28')).toMatch(/tomorrow/);
  expect(nothingDue('2027-01-04', '2026-12-28')).toMatch(/in 7 days/);
});

test('names every step of the schedule', () => {
  expect(REVIEW_STEPS).toHaveLength(6);
});
