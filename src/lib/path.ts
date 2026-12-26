import pathData from '@/constants/path.generated.json';
import { loadQuestionsByIds } from '@/lib/lessons';
import { supabase } from '@/lib/supabase';
import type { Difficulty, Question } from '@/lib/types';

export type PathNode = {
  id: string;
  title: string;
  // A few characters of code or jargon shown inside the node.
  mark: string;
  summary: string;
  row: number;
  col: number;
  requires: string[];
  lessons: string[][];
  // Concept card ids each lesson teaches, in order.
  lessonConcepts: string[][];
};

export const PATH_NODES: PathNode[] = pathData.nodes;

export type NodeState = 'locked' | 'available' | 'completed';

export type NodeProgress = {
  node: PathNode;
  state: NodeState;
  lessonsDone: number[];
  // True when your onboarding level let you skip ahead to this node.
  skipped: boolean;
  // True for rows above where your level starts you (optional review).
  belowStart: boolean;
};

// Onboarding level opens the path from this row onward, so experienced
// learners don't have to grind through the basics first.
const START_ROW: Record<Difficulty, number> = {
  beginner: 0,
  intermediate: 2,
  advanced: 4,
  master: 5,
};

export type Completion = { node_id: string; lesson_index: number };

export function pathProgress(completions: Completion[], level: Difficulty): NodeProgress[] {
  const done = new Map<string, Set<number>>();
  for (const c of completions) {
    if (!done.has(c.node_id)) done.set(c.node_id, new Set());
    done.get(c.node_id)!.add(c.lesson_index);
  }
  const isComplete = (node: PathNode) => (done.get(node.id)?.size ?? 0) >= node.lessons.length;
  const byId = new Map(PATH_NODES.map((n) => [n.id, n]));
  const startRow = START_ROW[level];

  return PATH_NODES.map((node) => {
    const lessonsDone = [...(done.get(node.id) ?? [])].sort((a, b) => a - b);
    const prerequisitesDone = node.requires.every((id) => {
      const parent = byId.get(id);
      return parent ? isComplete(parent) : false;
    });
    const skipped = !prerequisitesDone && node.row <= startRow;
    const state: NodeState = isComplete(node)
      ? 'completed'
      : prerequisitesDone || skipped
        ? 'available'
        : 'locked';
    return { node, state, lessonsDone, skipped, belowStart: node.row < startRow };
  });
}

// The node the Continue button should take you to: the first open node at or
// past where your level starts you, top down. Earlier nodes stay open for
// review but don't pull you back.
export function currentNode(progress: NodeProgress[]) {
  return (
    progress.find((p) => p.state === 'available' && !p.belowStart) ??
    progress.find((p) => p.state === 'available') ??
    null
  );
}

export function nextLessonIndex(p: NodeProgress) {
  const index = p.node.lessons.findIndex((_, i) => !p.lessonsDone.includes(i));
  return index === -1 ? 0 : index;
}

export async function loadCompletions(): Promise<Completion[]> {
  const { data, error } = await supabase.from('lesson_completions').select('node_id, lesson_index');
  if (error) throw new Error(error.message);
  return data as Completion[];
}

export async function loadPathLesson(nodeId: string, lessonIndex: number): Promise<Question[]> {
  const ids = PATH_NODES.find((n) => n.id === nodeId)?.lessons[lessonIndex];
  if (!ids) throw new Error('This lesson does not exist.');
  return loadQuestionsByIds(ids);
}

export type CompleteLessonResult = {
  xp_gained: number;
  new_xp: number;
  xp_today: number;
  first_time: boolean;
};

export async function completeLesson(
  nodeId: string,
  lessonIndex: number,
  localDate: string,
): Promise<CompleteLessonResult> {
  const { data, error } = await supabase.rpc('complete_lesson', {
    p_node: nodeId,
    p_lesson: lessonIndex,
    p_local_date: localDate,
  });
  if (error) throw new Error(error.message);
  const row = (data as CompleteLessonResult[] | null)?.[0];
  if (!row) throw new Error('No response from the server.');
  return row;
}
