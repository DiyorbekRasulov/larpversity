// The learner's calendar date as YYYY-MM-DD in their own time zone.
export function localDateString(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Whole days since 1970-01-01 for a YYYY-MM-DD local date. Built from the
// date's parts in UTC so daylight saving changes can't shift it.
export function dayNumber(localDate: string) {
  const [y, m, d] = localDate.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

// Weeks that start on Monday. 1970-01-01 was a Thursday, so shift by 3 days.
export function weekNumber(localDate: string) {
  return Math.floor((dayNumber(localDate) + 3) / 7);
}

// A streak only counts if the learner practiced today or yesterday.
export function currentStreak(
  profile: { streak_days: number; last_active_on: string | null },
  today: Date = new Date(),
) {
  if (!profile.last_active_on) return 0;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const active = [localDateString(today), localDateString(yesterday)];
  return active.includes(profile.last_active_on) ? profile.streak_days : 0;
}

export const RANKS = [
  { title: 'Intern', minXp: 0 },
  { title: 'Junior Engineer', minXp: 200 },
  { title: 'Software Engineer', minXp: 600 },
  { title: 'Senior Engineer', minXp: 1500 },
  { title: 'Staff Engineer', minXp: 3000 },
  { title: 'Principal Engineer', minXp: 6000 },
  { title: 'Distinguished Engineer', minXp: 10000 },
];

// Your larp title, plus how far you are toward the next one.
export function rankForXp(xp: number) {
  let index = 0;
  while (index + 1 < RANKS.length && xp >= RANKS[index + 1].minXp) index++;
  const next = RANKS[index + 1] ?? null;
  const progress = next
    ? (xp - RANKS[index].minXp) / (next.minXp - RANKS[index].minXp)
    : 1;
  return { title: RANKS[index].title, next, progress };
}
