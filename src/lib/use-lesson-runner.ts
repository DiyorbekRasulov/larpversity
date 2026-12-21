import { useRef, useState } from 'react';

import { matchingColumns } from '@/lib/arrange';
import { recordAttempt } from '@/lib/lessons';
import { localDateString } from '@/lib/progress';
import { shuffle } from '@/lib/shuffle';
import type { AttemptResult, Question } from '@/lib/types';

export type LessonQuestion = Question & { shuffledChoices: string[] | null };

function shuffleChoices(q: Question): string[] | null {
  if (!q.choices || q.kind === 'true_false') return q.choices;
  if (q.kind === 'matching') {
    // Keep the terms in place; shuffle only the column you match them to.
    const { lefts, rights } = matchingColumns(q.choices);
    return [...lefts, ...shuffle(rights)];
  }
  return shuffle(q.choices);
}

export function prepareQuestions(questions: Question[]): LessonQuestion[] {
  return questions.map((q) => ({ ...q, shuffledChoices: shuffleChoices(q) }));
}

// Steps through a list of questions: sends each answer to the server for
// grading and keeps score. Shared by practice lessons and path lessons.
export function useLessonRunner(questions: LessonQuestion[]) {
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [lastResult, setLastResult] = useState<AttemptResult | null>(null);
  // State updates land on the next render, so a ref blocks a fast double tap.
  const inFlight = useRef(false);

  const question = questions[index] ?? null;
  const finished = questions.length > 0 && index >= questions.length;

  async function submit(answer: string) {
    if (!question || result || inFlight.current || !answer.trim()) return;
    inFlight.current = true;
    setResponse(answer);
    setSubmitting(true);
    setSaveError(null);
    try {
      const r = await recordAttempt(question.id, answer, localDateString());
      setResult(r);
      setLastResult(r);
      setXpEarned((x) => x + r.xp_gained);
      if (r.is_correct) setScore((s) => s + 1);
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  function next() {
    setIndex((i) => i + 1);
    setResponse('');
    setResult(null);
    setSaveError(null);
  }

  return {
    question,
    index,
    total: questions.length,
    isLast: index + 1 === questions.length,
    finished,
    response,
    setResponse,
    result,
    submitting,
    saveError,
    score,
    xpEarned,
    lastResult,
    submit,
    next,
  };
}

export type LessonRunner = ReturnType<typeof useLessonRunner>;
