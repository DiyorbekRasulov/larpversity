import path from 'path';

import { TRACK_IDS } from '@/constants/tracks';
import { DIFFICULTIES, QUESTION_KINDS } from '@/lib/types';

type ContentQuestion = {
  id: string;
  difficulty: string;
  kind: string;
  prompt: string;
  choices?: string[];
  answer: string;
  explanation: string;
};

type ContentTrack = { name: string; questions: ContentQuestion[] };

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { loadContent, SEP } = require('../../scripts/content-utils');

// Questions as the seed writes them: matching and ordering already expanded.
const tracks = (loadContent(path.join(__dirname, '..', '..')).tracks as (ContentTrack & { id: string })[]).map(
  (t) => ({ ...t, file: `${t.id}.json` }),
);

const allQuestions = tracks.flatMap((t) => t.questions.map((q) => ({ ...q, file: t.file })));

test('TRACK_IDS lists every track file', () => {
  expect([...TRACK_IDS].sort()).toEqual(tracks.map((t) => t.file.replace('.json', '')).sort());
});

test('question ids are unique', () => {
  const ids = allQuestions.map((q) => q.id);
  expect(new Set(ids).size).toBe(ids.length);
});

describe.each(allQuestions)('$file: $id', (q) => {
  test('has a valid shape', () => {
    expect(DIFFICULTIES).toContain(q.difficulty);
    expect(QUESTION_KINDS).toContain(q.kind);
    expect(q.prompt.length).toBeGreaterThan(0);
    expect(q.answer.length).toBeGreaterThan(0);
    expect(q.explanation.length).toBeGreaterThan(0);
  });

  test('choice questions include their answer exactly once', () => {
    if (['multiple_choice', 'true_false', 'code_output', 'best_answer'].includes(q.kind)) {
      expect(q.choices?.filter((c) => c === q.answer)).toHaveLength(1);
    }
    if (q.kind === 'true_false') {
      expect(q.choices).toEqual(['True', 'False']);
    }
  });

  test('arranged answers use only the choices offered, without giving the order away', () => {
    if (q.kind !== 'ordering' && q.kind !== 'matching') return;
    const parts = q.answer.split(SEP);
    const offered = q.kind === 'ordering' ? q.choices! : q.choices!.slice(q.choices!.length / 2);
    expect([...parts].sort()).toEqual([...offered].sort());
    expect(offered).not.toEqual(parts);
    expect([...offered].reverse()).not.toEqual(parts);
  });
});
