import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConceptCard } from '@/components/concept-card';
import { MatchingInput } from '@/components/matching-input';
import { OrderingInput } from '@/components/ordering-input';
import { Text, TextInput } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { matchingColumns } from '@/lib/arrange';
import { conceptForQuestion } from '@/lib/concepts';
import { goBack } from '@/lib/nav';
import { SINGLE_CHOICE_KINDS } from '@/lib/types';
import { comesBack } from '@/lib/review';
import type { LessonRunner } from '@/lib/use-lesson-runner';

const KIND_HINTS: Partial<Record<string, string>> = {
  best_answer: 'Pick the best answer',
  matching: 'Match each term',
  ordering: 'Put these in order',
};

// Their answers are shown in place, so the verdict doesn't repeat them.
const ARRANGED_KINDS = ['matching', 'ordering'];

// One question at a time: prompt, code, choices or a text box, then the
// server's verdict and explanation.
export function QuestionView({ runner, label }: { runner: LessonRunner; label?: string }) {
  const { question, result, response, submitting, saveError, submit, next } = runner;
  // Which question's card is open after a correct answer (wrong answers always show it).
  const [cardOpenFor, setCardOpenFor] = useState<string | null>(null);
  if (!question) return null;
  const concept = conceptForQuestion(question.id);
  const showCard = !!result && !!concept && (!result.is_correct || cardOpenFor === question.id);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={goBack}>
          <Text style={styles.muted}>Quit</Text>
        </Pressable>
        <Text style={styles.muted}>
          {label ? `${label} · ` : ''}
          {runner.index + 1} / {runner.total} · {question.difficulty}
        </Text>
      </View>

      {KIND_HINTS[question.kind] && <Text style={styles.hint}>{KIND_HINTS[question.kind]}</Text>}
      <Text style={styles.prompt} testID="prompt">
        {question.prompt}
      </Text>

      {question.code && (
        <View style={styles.codeBlock}>
          <Text style={styles.code} selectable>
            {question.code}
          </Text>
        </View>
      )}

      {question.kind === 'ordering' && question.shuffledChoices && (
        <OrderingInput
          key={question.id}
          items={question.shuffledChoices}
          correctAnswer={result?.correct_answer ?? null}
          submitting={submitting}
          onSubmit={submit}
        />
      )}

      {question.kind === 'matching' && question.shuffledChoices && (
        <MatchingInput
          key={question.id}
          {...matchingColumns(question.shuffledChoices)}
          correctAnswer={result?.correct_answer ?? null}
          submitting={submitting}
          onSubmit={submit}
        />
      )}

      {SINGLE_CHOICE_KINDS.includes(question.kind) &&
        question.shuffledChoices?.map((choice) => {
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
            onChangeText={runner.setResponse}
            onSubmitEditing={() => submit(response)}
          />
          {!result && (
            <Button label="Check" onPress={() => submit(response)} busy={submitting} disabled={!response.trim()} />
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
          <Text
            accessibilityLiveRegion="polite"
            role="status"
            style={StyleSheet.flatten([styles.feedbackTitle, result.is_correct ? styles.right : styles.wrong])}
          >
            {result.is_correct
              ? `Correct!${result.xp_gained ? ` +${result.xp_gained} XP` : ''}`
              : ARRANGED_KINDS.includes(question.kind)
                ? 'Not quite.'
                : `Not quite. Answer: ${result.correct_answer}`}
          </Text>
          <Text style={styles.explanation}>{result.explanation}</Text>
          {result.review_in_days !== undefined && (
            <Text style={styles.comesBack}>{comesBack(result.review_in_days)}</Text>
          )}
          {/* Next stays above the card so it never lands below the fold. */}
          <Button label={runner.isLast ? 'Finish' : 'Next'} onPress={next} />
          {showCard && concept ? (
            <ConceptCard concept={concept} compact />
          ) : concept ? (
            <Pressable accessibilityRole="button" onPress={() => setCardOpenFor(question.id)} style={styles.cardToggle}>
              <Text style={styles.cardToggleText}>Show the {concept.term} card</Text>
            </Pressable>
          ) : null}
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
  hint: {
    marginBottom: 6,
    fontSize: 14,
    fontFamily: fonts.bold,
    color: colors.primary,
  },
  prompt: {
    fontSize: 20,
    fontFamily: fonts.bold,
    color: colors.text,
    marginBottom: 16,
  },
  codeBlock: {
    padding: 12,
    marginBottom: 16,
    borderRadius: 8,
    backgroundColor: colors.code,
  },
  code: {
    fontFamily: fonts.mono,
    fontSize: 14,
    color: colors.codeText,
  },
  choice: {
    padding: 14,
    marginBottom: 10,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
  },
  choiceCorrect: {
    borderColor: colors.success,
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
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  feedback: {
    marginTop: 16,
  },
  feedbackTitle: {
    fontSize: 18,
    fontFamily: fonts.bold,
    marginBottom: 8,
  },
  right: {
    color: colors.success,
  },
  wrong: {
    color: colors.danger,
  },
  comesBack: {
    marginBottom: 4,
    fontFamily: fonts.bold,
    color: colors.muted,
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
  cardToggle: {
    paddingVertical: 8,
  },
  cardToggleText: {
    color: colors.primary,
    fontFamily: fonts.bold,
  },
  error: {
    color: colors.danger,
  },
});
