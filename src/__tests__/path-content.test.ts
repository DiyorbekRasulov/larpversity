import fs from 'fs';
import path from 'path';

import appPath from '@/constants/path.generated.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildPathForApp } = require('../../scripts/content-utils');

type PathNode = { id: string; row: number; col: number; requires: string[]; lessons: string[][] };

const root = path.join(__dirname, '..', '..');
const learningPath: { nodes: PathNode[] } = JSON.parse(
  fs.readFileSync(path.join(root, 'content', 'path.json'), 'utf8'),
);
const questionIds = fs
  .readdirSync(path.join(root, 'content', 'questions'))
  .flatMap((f) =>
    JSON.parse(fs.readFileSync(path.join(root, 'content', 'questions', f), 'utf8')).questions.map(
      (q: { id: string }) => q.id,
    ),
  );
const nodes = learningPath.nodes;
const byId = new Map(nodes.map((n) => [n.id, n]));

test('every question appears in the path exactly once', () => {
  const used = nodes.flatMap((n) => n.lessons.flat());
  expect([...used].sort()).toEqual([...questionIds].sort());
});

test('node ids and grid positions are unique', () => {
  expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
  expect(new Set(nodes.map((n) => `${n.row}:${n.col}`)).size).toBe(nodes.length);
});

test('only the first node has no prerequisites', () => {
  expect(nodes.filter((n) => n.requires.length === 0).map((n) => n.id)).toEqual([nodes[0].id]);
});

test('each node only requires nodes in the row directly above it', () => {
  // Branch lines are drawn between adjacent rows, so a longer jump would
  // cross other nodes.
  for (const node of nodes) {
    for (const parent of node.requires) {
      expect(byId.get(parent)?.row).toBe(node.row - 1);
    }
  }
});

test('columns are left, center or right and lessons are short', () => {
  for (const node of nodes) {
    expect([-1, 0, 1]).toContain(node.col);
    for (const lesson of node.lessons) {
      expect(lesson.length).toBeGreaterThanOrEqual(3);
      expect(lesson.length).toBeLessThanOrEqual(5);
    }
  }
});

test('the app copy of the path is up to date (run npm run seed)', () => {
  expect(appPath).toEqual(buildPathForApp(learningPath));
});
