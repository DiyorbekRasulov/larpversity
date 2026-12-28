import { Link, router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { Button } from '@/components/button';
import { LarpOfTheDay } from '@/components/larp-of-the-day';
import { LearningTree, ROW_HEIGHT } from '@/components/learning-tree';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { DUE, loadStats } from '@/lib/lessons';
import {
  currentNode,
  loadCompletions,
  nextLessonIndex,
  pathProgress,
  type Completion,
  type NodeProgress,
} from '@/lib/path';
import { useProfile } from '@/lib/profile';
import { currentStreak, localDateString, rankForXp } from '@/lib/progress';
import { dueLabel } from '@/lib/review';

// From this width the sticky note sits beside the tree instead of above it.
const WIDE = 900;

function startLesson(nodeId: string, index: number) {
  router.push({ pathname: '/lesson/[node]/[index]', params: { node: nodeId, index: String(index) } });
}

export default function LearnScreen() {
  const { profile, refresh } = useProfile();
  const isFocused = useIsFocused();
  const wide = useWindowDimensions().width >= WIDE;
  const [completions, setCompletions] = useState<Completion[] | null>(null);
  const [due, setDue] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrolledTo = useRef<string | null>(null);

  const load = useCallback(() => {
    loadCompletions()
      .then((c) => {
        setCompletions(c);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
    // The tree is still useful without the review count, so a failure stays quiet.
    loadStats(localDateString())
      .then((s) => setDue(s.review?.due ?? 0))
      .catch(() => {});
  }, []);

  // Refresh whenever you come back from a lesson.
  useEffect(() => {
    if (!isFocused) return;
    load();
    refresh();
  }, [isFocused, load, refresh]);

  // The tree still draws from the bundled path if progress can't load.
  const progress = useMemo(
    () => pathProgress(completions ?? [], profile?.skill_level ?? 'beginner'),
    [completions, profile?.skill_level],
  );
  const current = currentNode(progress);
  const selected = progress.find((p) => p.node.id === selectedId) ?? null;
  const pathDone = progress.every((p) => p.state === 'completed');

  // Scroll to where you left off: on first load, and again if your level
  // or progress moves the current node.
  const currentId = current?.node.id ?? null;
  const currentRow = current?.node.row ?? 0;
  const ready = completions !== null;
  useEffect(() => {
    if (!isFocused || !ready || !currentId || scrolledTo.current === currentId) return;
    scrolledTo.current = currentId;
    scrollRef.current?.scrollTo({ y: Math.max(0, currentRow * ROW_HEIGHT - 120), animated: true });
  }, [isFocused, ready, currentId, currentRow]);

  const streak = profile ? currentStreak(profile) : 0;
  const xp = profile?.xp ?? 0;

  // Tapping a node opens its panel (pick or replay a lesson). Continue is
  // the one-tap way to start the next lesson.
  function onPressNode(p: NodeProgress) {
    setSelectedId(p.node.id === selectedId ? null : p.node.id);
  }

  const intro = (
    <View>
      <Text style={styles.title}>Learn</Text>
      <Text style={styles.stats}>
        {streak > 0 ? `${streak}-day streak, ` : ''}
        {xp} XP, {rankForXp(xp).title}
      </Text>
      <LarpOfTheDay />
      {due > 0 && (
        <Link href={{ pathname: '/practice/[track]', params: { track: DUE } }} style={styles.due}>
          {dueLabel(due)}
        </Link>
      )}
      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.error}>Couldn&apos;t load your progress: {error}</Text>
          <Button label="Try again" variant="secondary" onPress={load} />
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.columns}>
        {wide && (
          <ScrollView style={styles.side} contentContainerStyle={styles.container}>
            {intro}
          </ScrollView>
        )}
        <View style={styles.main}>
          <ScrollView ref={scrollRef} contentContainerStyle={styles.container}>
            {!wide && intro}
            <LearningTree
              progress={progress}
              currentId={current?.node.id ?? null}
              selectedId={selectedId}
              onPressNode={onPressNode}
            />
          </ScrollView>
          <View style={styles.footer}>
            {selected ? (
              <NodePanel progress={selected} progressList={progress} onClose={() => setSelectedId(null)} />
            ) : pathDone ? (
              <Text style={styles.doneText}>Path complete. You can stop pretending now.</Text>
            ) : current ? (
              <Button
                label={`Continue: ${current.node.title} · lesson ${nextLessonIndex(current) + 1}`}
                onPress={() => startLesson(current.node.id, nextLessonIndex(current))}
              />
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

// Details for a tapped node: replay finished lessons, or see what unlocks it.
function NodePanel({
  progress,
  progressList,
  onClose,
}: {
  progress: NodeProgress;
  progressList: NodeProgress[];
  onClose: () => void;
}) {
  const { node, state, lessonsDone } = progress;
  const missing = node.requires
    .map((id) => progressList.find((p) => p.node.id === id))
    .filter((p): p is NodeProgress => !!p && p.state !== 'completed')
    .map((p) => p.node.title);

  return (
    <View>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle}>{node.title}</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
          <Text style={styles.close}>Close</Text>
        </Pressable>
      </View>
      <Text style={styles.panelSummary}>{node.summary}</Text>
      {state === 'locked' ? (
        <Text style={styles.panelLocked}>Finish {missing.join(' and ')} to unlock.</Text>
      ) : (
        <View style={styles.lessonRow}>
          {node.lessons.map((_, i) => (
            <View key={i} style={styles.lessonButton}>
              <Button
                label={`${lessonsDone.includes(i) ? 'Redo lesson' : 'Lesson'} ${i + 1}`}
                variant={lessonsDone.includes(i) ? 'secondary' : 'primary'}
                onPress={() => startLesson(node.id, i)}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: 24,
    paddingTop: 48,
    paddingBottom: 48,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  title: {
    fontSize: 36,
    fontFamily: fonts.hand,
    color: colors.text,
  },
  stats: {
    marginTop: 4,
    fontSize: 16,
    color: colors.muted,
  },
  columns: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
  },
  side: {
    flexGrow: 0,
    flexBasis: 400,
  },
  main: {
    flex: 1,
  },
  due: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  errorBox: {
    marginVertical: 8,
  },
  error: {
    color: colors.danger,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  doneText: {
    color: colors.primary,
    fontFamily: fonts.bold,
    textAlign: 'center',
    paddingVertical: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  panelTitle: {
    color: colors.text,
    fontSize: 18,
    fontFamily: fonts.bold,
  },
  close: {
    color: colors.muted,
    padding: 8,
    textDecorationLine: 'underline',
  },
  panelSummary: {
    color: colors.muted,
    marginTop: 2,
  },
  panelLocked: {
    color: colors.text,
    marginTop: 10,
    marginBottom: 4,
  },
  lessonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  lessonButton: {
    flexGrow: 1,
    minWidth: 100,
  },
});
