import { currentNode, nextLessonIndex, pathProgress, PATH_NODES } from '@/lib/path';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const stateOf = (progress: ReturnType<typeof pathProgress>, id: string) =>
  progress.find((p) => p.node.id === id)?.state;

const finish = (id: string) =>
  PATH_NODES.find((n) => n.id === id)!.lessons.map((_, i) => ({ node_id: id, lesson_index: i }));

test('a new beginner can only start the first node', () => {
  const progress = pathProgress([], 'beginner');
  expect(stateOf(progress, 'hello-code')).toBe('available');
  expect(stateOf(progress, 'fundamentals')).toBe('locked');
  expect(currentNode(progress)?.node.id).toBe('hello-code');
});

test('finishing every lesson completes a node and unlocks the next', () => {
  const progress = pathProgress(finish('hello-code'), 'beginner');
  expect(stateOf(progress, 'hello-code')).toBe('completed');
  expect(stateOf(progress, 'fundamentals')).toBe('available');
});

test('a half-finished node stays open and resumes at the next lesson', () => {
  const progress = pathProgress([{ node_id: 'fundamentals', lesson_index: 0 }], 'intermediate');
  const fundamentals = progress.find((p) => p.node.id === 'fundamentals')!;
  expect(fundamentals.state).toBe('available');
  expect(nextLessonIndex(fundamentals)).toBe(1);
});

test('a branch opens both sides, and the merge needs both', () => {
  const branch = pathProgress(finish('dsa-deep-dive'), 'beginner');
  expect(stateOf(branch, 'memory')).toBe('available');
  expect(stateOf(branch, 'networking')).toBe('available');
  const oneSide = pathProgress([...finish('memory'), ...finish('os-threads')], 'master');
  expect(stateOf(oneSide, 'system-design')).toBe('locked');
  const bothSides = pathProgress(
    [...finish('memory'), ...finish('os-threads'), ...finish('networking'), ...finish('databases')],
    'master',
  );
  expect(stateOf(bothSides, 'system-design')).toBe('available');
});

test('experienced learners can skip ahead to their level', () => {
  const progress = pathProgress([], 'advanced');
  expect(stateOf(progress, 'dsa-deep-dive')).toBe('available');
  expect(progress.find((p) => p.node.id === 'dsa-deep-dive')?.skipped).toBe(true);
  expect(stateOf(progress, 'memory')).toBe('locked');
  expect(stateOf(progress, 'hello-code')).toBe('available');
});

test('Continue starts experienced learners at their level, even after earlier lessons', () => {
  expect(currentNode(pathProgress([], 'advanced'))?.node.id).toBe('dsa-deep-dive');
  const startedBasics = pathProgress([{ node_id: 'hello-code', lesson_index: 0 }], 'intermediate');
  expect(currentNode(startedBasics)?.node.id).toBe('data-structures');
  // Beginners still go top down.
  expect(currentNode(pathProgress([{ node_id: 'hello-code', lesson_index: 0 }], 'beginner'))?.node.id).toBe('hello-code');
});
