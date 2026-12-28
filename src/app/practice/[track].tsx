import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Centered, Loading } from '@/components/centered';
import { QuestionView } from '@/components/question-view';
import { TRACK_IDS } from '@/constants/tracks';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { DAILY, DUE, loadLesson, loadStats, REVIEW, SPECIAL_LESSONS, WEEKLY } from '@/lib/lessons';
import { markSetDone } from '@/lib/practice-done';
import { localDateString } from '@/lib/progress';
import { goBack } from '@/lib/nav';
import { prepareQuestions, useLessonRunner, type LessonQuestion } from '@/lib/use-lesson-runner';

// Pre-render a page per lesson so refreshing or sharing a link works on GitHub Pages.
export function generateStaticParams() {
  return [...TRACK_IDS, ...SPECIAL_LESSONS].map((track) => ({ track }));
}

const LABELS: Record<string, string> = {
  [DAILY]: 'Daily challenge',
  [WEEKLY]: 'Weekly interview set',
  [DUE]: 'Review',
};

const EMPTY: Record<string, [string, string]> = {
  [REVIEW]: ['No mistakes to review', 'Questions you miss will show up here.'],
  [DUE]: ['Nothing is due', 'Questions come back here just before you forget them.'],
};

const FINISHED: Record<string, string> = {
  [DAILY]: 'Daily challenge done',
  [WEEKLY]: 'Weekly set done',
  [DUE]: 'Review done',
};

export default function Practice() {
  const { track } = useLocalSearchParams<{ track: string }>();
  const [round, setRound] = useState(0);
  // Keyed by round, so "Keep reviewing" loads the next batch from scratch.
  return <PracticeRound key={`${track}/${round}`} track={track} onAgain={() => setRound(round + 1)} />;
}

function PracticeRound({ track, onAgain }: { track: string; onAgain: () => void }) {
  const [stillDue, setStillDue] = useState(0);
  const [questions, setQuestions] = useState<LessonQuestion[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const runner = useLessonRunner(questions ?? []);

  useEffect(() => {
    loadLesson(track, localDateString())
      .then((lesson) => setQuestions(prepareQuestions(lesson)))
      .catch((e: Error) => setLoadError(e.message));
  }, [track]);

  useEffect(() => {
    if (!runner.finished) return;
    markSetDone(track);
    // A session is 10 questions, and more may be waiting.
    if (track !== DUE) return;
    loadStats(localDateString())
      .then((s) => setStillDue(s.review?.due ?? 0))
      .catch(() => {});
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
    const [title, detail] = EMPTY[track] ?? ['No questions yet', 'Check back soon.'];
    return (
      <Centered>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{detail}</Text>
        <Button label="Back" onPress={goBack} />
      </Centered>
    );
  }

  if (runner.finished) {
    const missed = runner.total - runner.score;
    return (
      <Centered>
        <Text style={styles.title}>{FINISHED[track] ?? 'Practice complete'}</Text>
        <Text style={styles.subtitle}>
          {runner.score} / {runner.total} correct · +{runner.xpEarned} XP
        </Text>
        {runner.lastResult && (
          <Text style={styles.subtitle}>
            {runner.lastResult.xp_today} XP today · {runner.lastResult.new_streak_days} day streak
          </Text>
        )}
        {track === DUE && missed > 0 && (
          <Text style={styles.subtitle}>
            {missed === 1 ? 'The one you missed is' : `The ${missed} you missed are`} back tomorrow.
          </Text>
        )}
        {missed > 0 && track !== REVIEW && track !== DUE && (
          <Button
            label="Review your mistakes"
            onPress={() => router.replace({ pathname: '/practice/[track]', params: { track: REVIEW } })}
          />
        )}
        {stillDue > 0 && <Button label={`Keep reviewing (${stillDue} left)`} onPress={onAgain} />}
        <Button
          label="Back"
          variant={stillDue > 0 || (missed > 0 && track !== DUE) ? 'secondary' : 'primary'}
          onPress={goBack}
        />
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
