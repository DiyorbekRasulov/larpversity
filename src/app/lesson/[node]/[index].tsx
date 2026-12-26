import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Centered, Loading } from '@/components/centered';
import { LearnCards } from '@/components/learn-cards';
import { QuestionView } from '@/components/question-view';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { conceptsByIds } from '@/lib/concepts';
import { goBack } from '@/lib/nav';
import {
  completeLesson,
  loadCompletions,
  loadPathLesson,
  PATH_NODES,
  pathProgress,
  type PathNode,
  type Completion,
  type CompleteLessonResult,
} from '@/lib/path';
import { useProfile } from '@/lib/profile';
import { localDateString } from '@/lib/progress';
import { prepareQuestions, useLessonRunner, type LessonQuestion } from '@/lib/use-lesson-runner';

// Pre-render every lesson page so links and refreshes work on GitHub Pages.
export function generateStaticParams() {
  return PATH_NODES.flatMap((node) => node.lessons.map((_, i) => ({ node: node.id, index: String(i) })));
}

export default function PathLesson() {
  const params = useLocalSearchParams<{ node: string; index: string }>();
  const node = PATH_NODES.find((n) => n.id === params.node);
  const lessonIndex = Number(params.index);

  if (!node || !Number.isInteger(lessonIndex) || !node.lessons[lessonIndex]) {
    return (
      <Centered>
        <Text style={styles.title}>Lesson not found</Text>
        <Button label="Back to the path" onPress={() => router.replace('/')} />
      </Centered>
    );
  }

  // A fresh screen per lesson, so "Start lesson 2" never inherits lesson 1's state.
  return <LessonScreen key={`${node.id}/${lessonIndex}`} node={node} lessonIndex={lessonIndex} />;
}

function LessonScreen({ node, lessonIndex }: { node: PathNode; lessonIndex: number }) {
  const { profile } = useProfile();
  const [questions, setQuestions] = useState<LessonQuestion[] | null>(null);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [completion, setCompletion] = useState<CompleteLessonResult | null>(null);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [phase, setPhase] = useState<'learn' | 'quiz'>('learn');
  const completingRef = useRef(false);
  const runner = useLessonRunner(questions ?? []);

  useEffect(() => {
    Promise.all([loadPathLesson(node.id, lessonIndex), loadCompletions()])
      .then(([lesson, done]) => {
        setQuestions(prepareQuestions(lesson));
        setCompletions(done);
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [node.id, lessonIndex]);

  // Guarded so a retry tap and a re-run effect can't both call the server.
  const finish = useCallback(() => {
    if (completingRef.current) return;
    completingRef.current = true;
    setCompleting(true);
    completeLesson(node.id, lessonIndex, localDateString())
      .then((c) => {
        setCompletion(c);
        setCompleteError(null);
      })
      .catch((e: Error) => setCompleteError(e.message))
      .finally(() => {
        completingRef.current = false;
        setCompleting(false);
      });
  }, [node.id, lessonIndex]);

  // Record the lesson as soon as its last question is answered.
  useEffect(() => {
    if (runner.finished && !completion) finish();
  }, [runner.finished, completion, finish]);

  if (loadError) {
    return (
      <Centered>
        <Text style={styles.title}>Couldn&apos;t load this lesson</Text>
        <Text style={styles.subtitle}>{loadError}</Text>
        <Button label="Back to the path" onPress={goBack} />
      </Centered>
    );
  }

  if (!questions || !profile) return <Loading />;

  // Links and refreshes can land on a lesson that isn't open yet.
  const here = pathProgress(completions, profile.skill_level).find((p) => p.node.id === node.id);
  if (here?.state === 'locked') {
    const missing = node.requires
      .map((id) => PATH_NODES.find((n) => n.id === id)?.title)
      .filter((title): title is string => !!title);
    return (
      <Centered>
        <Text style={styles.title}>{node.title} is locked</Text>
        <Text style={styles.subtitle}>Finish {missing.join(' and ')} first.</Text>
        <Button label="Back to the path" onPress={() => router.replace('/')} />
      </Centered>
    );
  }

  if (runner.finished) {
    if (completeError) {
      return (
        <Centered>
          <Text style={styles.title}>Almost there</Text>
          <Text style={styles.subtitle}>
            Your answers are saved, but the lesson couldn&apos;t be marked complete: {completeError}
          </Text>
          <Button label="Try again" onPress={finish} busy={completing} />
          <Button label="Back to the path" variant="secondary" onPress={goBack} />
        </Centered>
      );
    }
    if (!completion) return <Loading />;

    const doneHere = new Set(completions.filter((c) => c.node_id === node.id).map((c) => c.lesson_index));
    doneHere.add(lessonIndex);
    const nodeComplete = doneHere.size >= node.lessons.length;
    const nextIndex = node.lessons.findIndex((_, i) => !doneHere.has(i));

    return (
      <Centered>
        <Text style={styles.mark} accessibilityElementsHidden importantForAccessibility="no">
          {node.mark}
        </Text>
        <Text style={styles.title}>
          {nodeComplete ? `${node.title} complete!` : `Lesson ${lessonIndex + 1} complete`}
        </Text>
        <Text style={styles.subtitle}>
          {runner.score} / {runner.total} correct · +{runner.xpEarned + completion.xp_gained} XP
          {completion.first_time ? ' (includes +20 lesson bonus)' : ''}
        </Text>
        <Text style={styles.subtitle}>
          {doneHere.size} of {node.lessons.length} lessons done · {completion.xp_today} XP today
        </Text>
        {nextIndex !== -1 ? (
          <Button
            label={`Start lesson ${nextIndex + 1}`}
            onPress={() =>
              router.replace({
                pathname: '/lesson/[node]/[index]',
                params: { node: node.id, index: String(nextIndex) },
              })
            }
          />
        ) : null}
        <Button label="Back to the path" variant={nextIndex !== -1 ? 'secondary' : 'primary'} onPress={goBack} />
      </Centered>
    );
  }

  const label = `${node.title} ${lessonIndex + 1}/${node.lessons.length}`;
  const concepts = conceptsByIds(node.lessonConcepts[lessonIndex] ?? []);
  if (phase === 'learn' && concepts.length > 0) {
    const doneBefore = completions.some((c) => c.node_id === node.id && c.lesson_index === lessonIndex);
    return <LearnCards concepts={concepts} label={label} canSkip={doneBefore} onDone={() => setPhase('quiz')} />;
  }

  return <QuestionView runner={runner} label={label} />;
}

const styles = StyleSheet.create({
  mark: {
    marginBottom: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    fontFamily: fonts.mono,
    fontSize: 28,
    color: colors.onPrimary,
    backgroundColor: colors.primary,
  },
  title: {
    fontSize: 26,
    fontFamily: fonts.hand,
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 17,
    color: colors.muted,
    textAlign: 'center',
  },
});
