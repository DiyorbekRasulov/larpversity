import { completeLesson, loadPathLesson, PATH_NODES } from '@/lib/path';

const mockIn = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ in: (...args: unknown[]) => mockIn(...args) }) }),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

const node = PATH_NODES[0];
const ids = node.lessons[0];
const row = (id: string) => ({ id, track_id: 't', difficulty: 'beginner', kind: 'true_false', prompt: id, code: null, choices: null });

test('loadPathLesson keeps the curriculum order', async () => {
  mockIn.mockResolvedValue({ data: [...ids].reverse().map(row), error: null });
  const questions = await loadPathLesson(node.id, 0);
  expect(questions.map((q) => q.id)).toEqual(ids);
});

test('loadPathLesson fails loudly when the database is missing questions', async () => {
  mockIn.mockResolvedValue({ data: ids.slice(1).map(row), error: null });
  await expect(loadPathLesson(node.id, 0)).rejects.toThrow(/out of date/);
});

test('completeLesson rejects an empty server response', async () => {
  mockRpc.mockResolvedValue({ data: [], error: null });
  await expect(completeLesson(node.id, 0, '2026-12-20')).rejects.toThrow(/No response/);
});
