import AsyncStorage from '@react-native-async-storage/async-storage';

import { DAILY, WEEKLY } from '@/lib/lessons';
import { localDateString, weekNumber } from '@/lib/progress';

// Remembers on this device that today's daily or this week's set is done.
// Local only: it's a nudge, not a score, so it doesn't need a table.
export function doneKey(set: string, localDate: string = localDateString()) {
  if (set === DAILY) return `larpversity:done:daily:${localDate}`;
  if (set === WEEKLY) return `larpversity:done:weekly:${weekNumber(localDate)}`;
  return null;
}

export async function markSetDone(set: string) {
  const key = doneKey(set);
  if (key) await AsyncStorage.setItem(key, '1').catch(() => {});
}

export async function loadDoneSets(): Promise<{ daily: boolean; weekly: boolean }> {
  const [daily, weekly] = await Promise.all(
    [DAILY, WEEKLY].map((set) => AsyncStorage.getItem(doneKey(set)!).catch(() => null)),
  );
  return { daily: daily === '1', weekly: weekly === '1' };
}
