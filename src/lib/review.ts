import { dayNumber } from '@/lib/progress';

// Names for the steps of the schedule. The gaps themselves live in the
// database (review_gap), which is the only place that moves a question along.
export const REVIEW_STEPS = ['1 day', '3 days', '1 week', '2 weeks', '1 month', '3 months'];

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

// "Back tomorrow", "Back in 3 days".
export function comesBack(days: number) {
  if (days <= 0) return 'Back today';
  return days === 1 ? 'Back tomorrow' : `Back in ${count(days, 'day')}`;
}

export const dueLabel = (due: number) => `${count(due, 'question')} due for review`;

export function nothingDue(nextDueOn: string | null, today: string) {
  if (!nextDueOn) return 'Answer some questions and they come back here before you forget them.';
  const days = dayNumber(nextDueOn) - dayNumber(today);
  return `Nothing due today. Next one is ${days <= 1 ? 'tomorrow' : `in ${count(days, 'day')}`}.`;
}
