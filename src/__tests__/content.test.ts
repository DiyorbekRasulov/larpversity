import fs from 'fs';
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

const dir = path.join(__dirname, '..', '..', 'content', 'questions');
const tracks = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((file) => ({
    file,
    ...(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as ContentTrack),
  }));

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
    if (['multiple_choice', 'true_false', 'code_output'].includes(q.kind)) {
      expect(q.choices?.filter((c) => c === q.answer)).toHaveLength(1);
    }
    if (q.kind === 'true_false') {
      expect(q.choices).toEqual(['True', 'False']);
    }
  });
});
