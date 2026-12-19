import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Centered, Loading } from '@/components/centered';
import { TRACK_IDS } from '@/constants/tracks';
import { colors } from '@/constants/theme';
import { loadLesson, MIXED, recordAttempt, REVIEW } from '@/lib/lessons';
import { goBack } from '@/lib/nav';
import { localDateString } from '@/lib/progress';
import { shuffle } from '@/lib/shuffle';
import type { AttemptResult, Question } from '@/lib/types';

// Pre-render a page per lesson so refreshing or sharing a link works on GitHub Pages.
export function generateStaticParams() {
  return [...TRACK_IDS, MIXED, REVIEW].map((track) => ({ track }));
}

type LessonQuestion = Question & { shuffledChoices: string[] | null };

export default function Practice() {
  const { track } = useLocalSearchParams<{ track: string }>();
  const [questions, setQuestions] = useState<LessonQuestion[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [lastResult, setLastResult] = useState<AttemptResult | null>(null);

  useEffect(() => {
    loadLesson(track)
      .then((lesson) =>
        setQuestions(
          lesson.map((q) => ({
            ...q,
            shuffledChoices: q.choices && q.kind !== 'true_false' ? shuffle(q.choices) : q.choices,
          })),
        ),
      )
      .catch((e: Error) => setLoadError(e.message));
  }, [track]);

  if (loadError) {
    return (
      <Centered>
        <Text style={styles.title}>Couldn&apos;t load this lesson</Text>
        <Text style={styles.subtitle}>{loadError}</Text>
        <Button label="Back to tracks" onPress={goBack} />
      </Centered>
    );
  }

  if (!questions) return <Loading />;

  if (questions.length === 0) {
    return (
      <Centered>
        <Text style={styles.title}>
          {track === REVIEW ? 'No mistakes to review' : 'No questions yet'}
        </Text>
        <Text style={styles.subtitle}>
          {track === REVIEW ? 'Questions you miss will show up here.' : 'Check back soon.'}
        </Text>
        <Button label="Back to tracks" onPress={goBack} />
      </Centered>
    );
  }

  if (index >= questions.length) {
    const missed = questions.length - score;
    return (
      <Centered>
        <Text style={styles.title}>Lesson complete</Text>
        <Text style={styles.subtitle}>
          {score} / {questions.length} correct · +{xpEarned} XP
        </Text>
        {lastResult && (
          <Text style={styles.subtitle}>
            {lastResult.xp_today} XP today · {lastResult.new_streak_days} day streak
          </Text>
        )}
        {missed > 0 && track !== REVIEW && (
          <Button
            label="Review your mistakes"
            onPress={() => router.replace({ pathname: '/practice/[track]', params: { track: REVIEW } })}
          />
        )}
        <Button label="Back to tracks" variant={missed > 0 ? 'secondary' : 'primary'} onPress={goBack} />
      </Centered>
    );
  }

  const question = questions[index];

  async function submit(answer: string) {
    if (result || submitting || !answer.trim()) return;
    setResponse(answer);
    setSubmitting(true);
    setSaveError(null);
    try {
      const r = await recordAttempt(question.id, answer, localDateString());
      setResult(r);
      setLastResult(r);
      setXpEarned((x) => x + r.xp_gained);
      if (r.is_correct) setScore((s) => s + 1);
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    setIndex((i) => i + 1);
    setResponse('');
    setResult(null);
    setSaveError(null);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={goBack}>
          <Text style={styles.muted}>Quit</Text>
        </Pressable>
        <Text style={styles.muted}>
          {index + 1} / {questions.length} · {question.difficulty}
        </Text>
      </View>

      <Text style={styles.prompt}>{question.prompt}</Text>

      {question.code && (
        <View style={styles.codeBlock}>
          <Text style={styles.code} selectable>
            {question.code}
          </Text>
        </View>
      )}

      {question.shuffledChoices?.map((choice) => {
        const isAnswer = !!result && choice === result.correct_answer;
        const pickedWrong = !!result && !result.is_correct && choice === response;
        return (
          <Pressable
            key={choice}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!result || submitting }}
            disabled={!!result || submitting}
            style={StyleSheet.flatten([
              styles.choice,
              isAnswer && styles.choiceCorrect,
              pickedWrong && styles.choiceWrong,
            ])}
            onPress={() => submit(choice)}
          >
            <Text style={styles.choiceText}>
              {isAnswer ? '✓ ' : pickedWrong ? '✗ ' : ''}
              {choice}
            </Text>
          </Pressable>
        );
      })}

      {question.kind === 'fill_blank' && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Type your answer (one word or symbol)"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Your answer"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!result && !submitting}
            value={response}
            onChangeText={setResponse}
            onSubmitEditing={() => submit(response)}
          />
          {!result && (
            <Button
              label="Check"
              onPress={() => submit(response)}
              busy={submitting}
              disabled={!response.trim()}
            />
          )}
        </>
      )}

      {saveError && (
        <View style={styles.feedback}>
          <Text style={styles.error}>Couldn&apos;t check your answer: {saveError}</Text>
          <Button label="Try again" variant="secondary" onPress={() => submit(response)} />
        </View>
      )}

      {result && (
        <View style={styles.feedback}>
          <Text style={StyleSheet.flatten([styles.feedbackTitle, result.is_correct ? styles.right : styles.wrong])}>
            {result.is_correct
              ? `Correct!${result.xp_gained ? ` +${result.xp_gained} XP` : ''}`
              : `Not quite. Answer: ${result.correct_answer}`}
          </Text>
          <Text style={styles.explanation}>{result.explanation}</Text>
          <Button label={index + 1 === questions.length ? 'Finish' : 'Next'} onPress={next} />
        </View>
      )}
    </ScrollView>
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
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 17,
    color: colors.muted,
    textAlign: 'center',
  },
  prompt: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 16,
  },
  codeBlock: {
    padding: 12,
    marginBottom: 16,
    borderRadius: 8,
    backgroundColor: '#020617',
  },
  code: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 14,
    color: colors.text,
  },
  choice: {
    padding: 14,
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choiceCorrect: {
    borderColor: colors.primary,
  },
  choiceWrong: {
    borderColor: colors.danger,
  },
  choiceText: {
    color: colors.text,
    fontSize: 16,
  },
  input: {
    padding: 14,
    marginBottom: 4,
    borderRadius: 10,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  feedback: {
    marginTop: 16,
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  right: {
    color: colors.primary,
  },
  wrong: {
    color: colors.danger,
  },
  explanation: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  muted: {
    color: colors.muted,
  },
  error: {
    color: colors.danger,
  },
});
