import path from 'path';

import appConcepts from '@/constants/concepts.generated.json';
import practiceSets from '@/constants/practice.generated.json';
import {
  CONCEPTS,
  DAILY_POOL,
  conceptForQuestion,
  larpOfTheDay,
  searchConcepts,
} from '@/lib/concepts';
import { dayNumber } from '@/lib/progress';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildConceptsForApp, loadContent, slugToUuid } = require('../../scripts/content-utils');

const root = path.join(__dirname, '..', '..');

test('content is consistent: every question has a known concept, every card is complete', () => {
  expect(() => loadContent(root)).not.toThrow();
});

test('the app copy of the concept cards is up to date (run npm run seed)', () => {
  expect(appConcepts).toEqual(buildConceptsForApp(loadContent(root)));
});

test('looks up the card that explains a question', () => {
  expect(conceptForQuestion(slugToUuid('term-idempotent'))?.id).toBe('idempotent');
  expect(conceptForQuestion('not-a-question')).toBeNull();
});

describe('larp of the day', () => {
  test('counts days from the calendar date, unaffected by daylight saving', () => {
    expect(dayNumber('1970-01-01')).toBe(0);
    // US clocks spring forward on 2026-03-08 and fall back on 2026-11-01.
    expect(dayNumber('2026-03-09') - dayNumber('2026-03-08')).toBe(1);
    expect(dayNumber('2026-11-02') - dayNumber('2026-11-01')).toBe(1);
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1);
    expect(dayNumber('2028-03-01') - dayNumber('2028-02-28')).toBe(2);
  });

  test('skips cards marked too basic to feature', () => {
    expect(DAILY_POOL.length).toBeLessThan(CONCEPTS.length);
    expect(DAILY_POOL.some((c) => c.id === 'variable')).toBe(false);
  });

  test('is the same for everyone on the same date', () => {
    expect(larpOfTheDay('2026-12-20').id).toBe(larpOfTheDay('2026-12-20').id);
  });

  test('shows every card once before repeating', () => {
    const start = dayNumber('2026-12-20');
    const seen = new Set<string>();
    for (let i = 0; i < DAILY_POOL.length; i++) {
      const date = new Date((start + i) * 86_400_000).toISOString().slice(0, 10);
      seen.add(larpOfTheDay(date).id);
    }
    expect(seen.size).toBe(DAILY_POOL.length);
  });

  test('works for pool sizes that share factors with the usual stride', () => {
    const pool = CONCEPTS.slice(0, 37 * 2);
    const seen = new Set<string>();
    for (let day = 0; day < pool.length; day++) {
      seen.add(larpOfTheDay(new Date(day * 86_400_000).toISOString().slice(0, 10), pool).id);
    }
    expect(seen.size).toBe(pool.length);
  });
});

describe('library search', () => {
  test('matches terms case-insensitively', () => {
    expect(searchConcepts('IDEMPOTENT', null).map((c) => c.id)).toContain('idempotent');
  });

  test('filters by track', () => {
    const quant = searchConcepts('', 'quant');
    expect(quant.length).toBeGreaterThan(0);
    expect(quant.every((c) => c.track === 'quant')).toBe(true);
  });

  test('returns nothing for nonsense', () => {
    expect(searchConcepts('zzzqqq', null)).toEqual([]);
  });
});

test('the practice pools are up to date (run npm run seed)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { buildPracticeSetsForApp } = require('../../scripts/content-utils');
  expect(practiceSets).toEqual(buildPracticeSetsForApp(loadContent(root)));
});
