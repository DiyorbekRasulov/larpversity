import AsyncStorage from '@react-native-async-storage/async-storage';

import architecture from '../../content/meetings/architecture.json';
import codeReview from '../../content/meetings/code-review.json';
import incident from '../../content/meetings/incident.json';
import quantScreen from '../../content/meetings/quant-screen.json';
import standup from '../../content/meetings/standup.json';
import systemDesign from '../../content/meetings/system-design.json';

// How a reply lands. "honest" means admitting what you don't know and saying
// how you'd find out, which works as well as knowing.
export type Grade = 'solid' | 'honest' | 'vague' | 'blown';

export type Reply = { grade: Grade; text: string; reaction: string };
export type Beat = {
  speaker: string;
  line: string;
  // The library card for the idea behind this moment, if there is one.
  concept?: string;
  note: string;
  replies: Reply[];
};
export type Meeting = {
  id: string;
  title: string;
  when: string;
  setup: string;
  people: { id: string; name: string; role: string }[];
  beats: Beat[];
};

// In calendar order: your first week, and the Monday after it.
export const MEETINGS = [standup, codeReview, systemDesign, quantScreen, incident, architecture] as Meeting[];

export const meetingById = (id: string) => MEETINGS.find((m) => m.id === id) ?? null;

export const START_COVER = 70;
const COVER_CHANGE: Record<Grade, number> = { solid: 10, honest: 10, vague: -15, blown: -30 };

export const worked = (grade: Grade) => grade === 'solid' || grade === 'honest';

// Your cover after each reply so far. It stays between 0 and 100, and at 0
// you're asked to leave.
export function coverAfter(grades: Grade[]) {
  return grades.reduce((cover, g) => Math.min(100, Math.max(0, cover + COVER_CHANGE[g])), START_COVER);
}

export function verdict(cover: number) {
  if (cover === 0)
    return {
      title: 'You were asked to drop off the call',
      detail: 'Your cover is blown. Read the notes and go again.',
    };
  if (cover < 40)
    return { title: 'They have questions', detail: 'You made it to the end, but somebody is looking up your resume.' };
  if (cover < 80) return { title: 'You got away with it', detail: 'A few raised eyebrows. Nobody followed up.' };
  if (cover < 100) return { title: 'Nobody suspects a thing', detail: 'You sounded like you do this every week.' };
  return { title: 'They think you run the place', detail: 'You have been invited to more meetings. Sorry.' };
}

export const meetingUrl = (id: string) => `https://diyorbekrasulov.github.io/larpversity/meeting/${id}`;

const bestKey = (id: string) => `larpversity:meeting:${id}`;

// Best result per meeting, on this device only. Meetings work without an
// account, so there is nowhere on the server to keep it.
export async function saveBest(id: string, cover: number) {
  try {
    const previous = await AsyncStorage.getItem(bestKey(id));
    if (previous === null || cover > Number(previous)) await AsyncStorage.setItem(bestKey(id), String(cover));
  } catch {
    // Losing a high score is not worth an error message.
  }
}

export async function loadBests(): Promise<Record<string, number>> {
  const entries = await Promise.all(
    MEETINGS.map(async (m) => [m.id, await AsyncStorage.getItem(bestKey(m.id)).catch(() => null)] as const),
  );
  return Object.fromEntries(entries.filter(([, v]) => v !== null).map(([id, v]) => [id, Number(v)]));
}
