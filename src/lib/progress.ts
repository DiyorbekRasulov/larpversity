// The learner's calendar date as YYYY-MM-DD in their own time zone.
export function localDateString(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
