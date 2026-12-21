import data from '@/constants/concepts.generated.json';
import { dayNumber } from '@/lib/progress';

export type Concept = {
  id: string;
  track: string;
  term: string;
  definition: string;
  example: string;
  code?: string;
  analogy?: string;
  sayIt: string;
  // false for cards too basic to feature as Larp of the day.
  daily?: boolean;
};

export const CONCEPTS: Concept[] = data.concepts;
export const CONCEPT_TRACKS: { id: string; name: string }[] = data.tracks;
export const DAILY_POOL = CONCEPTS.filter((c) => c.daily !== false);

const byId = new Map(CONCEPTS.map((c) => [c.id, c]));
const questionConcept: Record<string, string> = data.questionConcept;

export function conceptById(id: string): Concept | null {
  return byId.get(id) ?? null;
}

// The card that explains a question, looked up by the question's database id.
export function conceptForQuestion(questionId: string): Concept | null {
  const id = questionConcept[questionId];
  return id ? conceptById(id) : null;
}

export function conceptsByIds(ids: string[]): Concept[] {
  return ids.map(conceptById).filter((c): c is Concept => !!c);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

// Same card for everyone on a given day. Stepping by a stride that shares no
// factor with the pool size visits every card once before any repeats, and
// hops between tracks instead of walking one file in order.
export function larpOfTheDay(localDate: string, pool: Concept[] = DAILY_POOL): Concept {
  const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  const n = sorted.length;
  const stride = [37, 41, 43, 47, 53, 59, 61].find((s) => gcd(s, n) === 1) ?? 1;
  const index = (((dayNumber(localDate) * stride) % n) + n) % n;
  return sorted[index];
}

export function searchConcepts(query: string, track: string | null, pool: Concept[] = CONCEPTS) {
  const q = query.trim().toLowerCase();
  return pool.filter(
    (c) =>
      (!track || c.track === track) &&
      (!q ||
        c.term.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q) ||
        c.sayIt.toLowerCase().includes(q)),
  );
}
