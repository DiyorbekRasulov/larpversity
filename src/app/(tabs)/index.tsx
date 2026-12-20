import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { Button } from '@/components/button';
import { LarpOfTheDay } from '@/components/larp-of-the-day';
import { LearningTree, ROW_HEIGHT } from '@/components/learning-tree';
import { colors } from '@/constants/theme';
import {
  currentNode,
  loadCompletions,
  nextLessonIndex,
  pathProgress,
  type Completion,
  type NodeProgress,
} from '@/lib/path';
import { useProfile } from '@/lib/profile';
import { currentStreak } from '@/lib/progress';

function startLesson(nodeId: string, index: number) {
  router.push({ pathname: '/lesson/[node]/[index]', params: { node: nodeId, index: String(index) } });
}

export default function LearnScreen() {
  const { profile, refresh } = useProfile();
  const isFocused = useIsFocused();
  const [completions, setCompletions] = useState<Completion[] | null>(null);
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

  // Tapping a node opens its panel (pick or replay a lesson). Continue is
  // the one-tap way to start the next lesson.
  function onPressNode(p: NodeProgress) {
    setSelectedId(p.node.id === selectedId ? null : p.node.id);
  }

  return (
    <View style={styles.screen}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.container}>
        <Text style={styles.title}>Learn</Text>
        <Text style={styles.tagline}>
          Your path from first words to master-level interviews. Finish a node&apos;s lessons to unlock the next.
        </Text>
        <View style={styles.statsRow}>
          <Text style={styles.stat}>🔥 {profile ? currentStreak(profile) : 0} day streak</Text>
          <Text style={styles.stat}>⭐ {profile?.xp ?? 0} XP</Text>
        </View>
        <LarpOfTheDay />
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.error}>Couldn&apos;t load your progress: {error}</Text>
            <Button label="Try again" variant="secondary" onPress={load} />
          </View>
        )}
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
          <Text style={styles.doneText}>👑 Path complete. You&apos;ve earned the title.</Text>
        ) : current ? (
          <Button
            label={`Continue: ${current.node.title} · lesson ${nextLessonIndex(current) + 1}`}
            onPress={() => startLesson(current.node.id, nextLessonIndex(current))}
          />
        ) : null}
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
        <Text style={styles.panelTitle}>
          {node.icon} {node.title}
        </Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>
      <Text style={styles.panelSummary}>{node.summary}</Text>
      {state === 'locked' ? (
        <Text style={styles.panelLocked}>🔒 Finish {missing.join(' and ')} to unlock.</Text>
      ) : (
        <View style={styles.lessonRow}>
          {node.lessons.map((_, i) => (
            <View key={i} style={styles.lessonButton}>
              <Button
                label={`${lessonsDone.includes(i) ? '✓ ' : ''}Lesson ${i + 1}`}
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
    fontWeight: '800',
    color: colors.primary,
  },
  tagline: {
    marginTop: 8,
    fontSize: 15,
    color: colors.muted,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
    marginBottom: 8,
  },
  stat: {
    color: colors.text,
    fontWeight: '700',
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
    fontWeight: '700',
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
    fontWeight: '800',
  },
  close: {
    color: colors.muted,
    fontSize: 18,
    padding: 8,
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
