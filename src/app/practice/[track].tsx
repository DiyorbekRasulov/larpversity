import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Centered, Loading } from '@/components/centered';
import { QuestionView } from '@/components/question-view';
import { TRACK_IDS } from '@/constants/tracks';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { DAILY, loadLesson, REVIEW, SPECIAL_LESSONS, WEEKLY } from '@/lib/lessons';
import { markSetDone } from '@/lib/practice-done';
import { localDateString } from '@/lib/progress';
import { goBack } from '@/lib/nav';
import { prepareQuestions, useLessonRunner, type LessonQuestion } from '@/lib/use-lesson-runner';

// Pre-render a page per lesson so refreshing or sharing a link works on GitHub Pages.
export function generateStaticParams() {
  return [...TRACK_IDS, ...SPECIAL_LESSONS].map((track) => ({ track }));
}

const LABELS: Record<string, string> = { [DAILY]: 'Daily challenge', [WEEKLY]: 'Weekly interview set' };

export default function Practice() {
  const { track } = useLocalSearchParams<{ track: string }>();
  const [questions, setQuestions] = useState<LessonQuestion[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const runner = useLessonRunner(questions ?? []);

  useEffect(() => {
    loadLesson(track, localDateString())
      .then((lesson) => setQuestions(prepareQuestions(lesson)))
      .catch((e: Error) => setLoadError(e.message));
  }, [track]);

  useEffect(() => {
    if (runner.finished) markSetDone(track);
  }, [runner.finished, track]);

  if (loadError) {
    return (
      <Centered>
        <Text style={styles.title}>Couldn&apos;t load this lesson</Text>
        <Text style={styles.subtitle}>{loadError}</Text>
        <Button label="Back" onPress={goBack} />
      </Centered>
    );
  }

  if (!questions) return <Loading />;

  if (questions.length === 0) {
    return (
      <Centered>
        <Text style={styles.title}>{track === REVIEW ? 'No mistakes to review' : 'No questions yet'}</Text>
        <Text style={styles.subtitle}>
          {track === REVIEW ? 'Questions you miss will show up here.' : 'Check back soon.'}
        </Text>
        <Button label="Back" onPress={goBack} />
      </Centered>
    );
  }

  if (runner.finished) {
    const missed = runner.total - runner.score;
    return (
      <Centered>
        <Text style={styles.title}>
          {track === DAILY ? 'Daily challenge done' : track === WEEKLY ? 'Weekly set done' : 'Practice complete'}
        </Text>
        <Text style={styles.subtitle}>
          {runner.score} / {runner.total} correct · +{runner.xpEarned} XP
        </Text>
        {runner.lastResult && (
          <Text style={styles.subtitle}>
            {runner.lastResult.xp_today} XP today · {runner.lastResult.new_streak_days} day streak
          </Text>
        )}
        {missed > 0 && track !== REVIEW && (
          <Button
            label="Review your mistakes"
            onPress={() => router.replace({ pathname: '/practice/[track]', params: { track: REVIEW } })}
          />
        )}
        <Button label="Back" variant={missed > 0 ? 'secondary' : 'primary'} onPress={goBack} />
      </Centered>
    );
  }

  return <QuestionView runner={runner} label={LABELS[track]} />;
}

const styles = StyleSheet.create({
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
