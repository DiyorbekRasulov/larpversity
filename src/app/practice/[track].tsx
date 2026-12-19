import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { buildLesson, isCorrect } from '@/lib/grade';
import { shuffle } from '@/lib/shuffle';
import { supabase } from '@/lib/supabase';
import type { Question } from '@/lib/types';

const LESSON_SIZE = 10;

type LessonQuestion = Question & { shuffledChoices: string[] | null };

export default function Practice() {
  const { track } = useLocalSearchParams<{ track: string }>();
  const { session } = useAuth();
  const [questions, setQuestions] = useState<LessonQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);

  useEffect(() => {
    supabase
      .from('questions')
      .select('id, track_id, difficulty, kind, prompt, code, choices, answer, explanation')
      .eq('track_id', track)
      .then(({ data, error }) => {
        if (error) {
          setError(error.message);
          return;
        }
        const lesson = buildLesson(data as Question[], LESSON_SIZE).map((q) => ({
          ...q,
          shuffledChoices: q.choices && q.kind !== 'true_false' ? shuffle(q.choices) : q.choices,
        }));
        setQuestions(lesson);
      });
  }, [track]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  if (!questions) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (index >= questions.length) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Lesson complete</Text>
        <Text style={styles.score}>
          {score} / {questions.length} correct
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Back to tracks</Text>
        </Pressable>
      </View>
    );
  }

  const question = questions[index];

  function submit(answer: string) {
    if (result !== null || !session) return;
    const correct = isCorrect(question, answer);
    setResponse(answer);
    setResult(correct);
    if (correct) setScore((s) => s + 1);
    supabase
      .from('attempts')
      .insert({ user_id: session.user.id, question_id: question.id, is_correct: correct })
      .then(({ error }) => {
        if (error) console.warn('Could not save attempt', error.message);
      });
  }

  function next() {
    setIndex((i) => i + 1);
    setResponse('');
    setResult(null);
    setRevealed(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.muted}>Quit</Text>
        </Pressable>
        <Text style={styles.muted}>
          {index + 1} / {questions.length} · {question.difficulty}
        </Text>
      </View>

      <Text style={styles.prompt}>{question.prompt}</Text>

      {question.code && (
        <View style={styles.codeBlock}>
          <Text style={styles.code}>{question.code}</Text>
        </View>
      )}

      {question.shuffledChoices?.map((choice) => {
        const picked = result !== null && choice === response;
        const isAnswer = result !== null && choice === question.answer;
        return (
          <Pressable
            key={choice}
            style={[styles.choice, isAnswer && styles.choiceCorrect, picked && !result && styles.choiceWrong]}
            onPress={() => submit(choice)}
          >
            <Text style={styles.choiceText}>{choice}</Text>
          </Pressable>
        );
      })}

      {question.kind === 'fill_blank' && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Type your answer"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            editable={result === null}
            value={response}
            onChangeText={setResponse}
            onSubmitEditing={() => submit(response)}
          />
          {result === null && (
            <Pressable style={styles.primaryButton} onPress={() => submit(response)}>
              <Text style={styles.primaryButtonText}>Check</Text>
            </Pressable>
          )}
        </>
      )}

      {question.kind === 'flashcard' && result === null && (
        revealed ? (
          <>
            <Text style={styles.answer}>{question.answer}</Text>
            <Pressable style={styles.primaryButton} onPress={() => submit(question.answer)}>
              <Text style={styles.primaryButtonText}>I knew it</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => submit('')}>
              <Text style={styles.secondaryButtonText}>I missed it</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.primaryButton} onPress={() => setRevealed(true)}>
            <Text style={styles.primaryButtonText}>Show answer</Text>
          </Pressable>
        )
      )}

      {result !== null && (
        <View style={styles.feedback}>
          <Text style={[styles.feedbackTitle, { color: result ? colors.primary : colors.danger }]}>
            {result ? 'Correct!' : `Not quite. Answer: ${question.answer}`}
          </Text>
          <Text style={styles.explanation}>{question.explanation}</Text>
          <Pressable style={styles.primaryButton} onPress={next}>
            <Text style={styles.primaryButtonText}>
              {index + 1 === questions.length ? 'Finish' : 'Next'}
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 48,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
  },
  score: {
    marginTop: 8,
    fontSize: 18,
    color: colors.muted,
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
    marginBottom: 12,
    borderRadius: 10,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  answer: {
    fontSize: 18,
    color: colors.text,
    marginBottom: 16,
  },
  feedback: {
    marginTop: 16,
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  explanation: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  primaryButton: {
    alignItems: 'center',
    padding: 14,
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    color: colors.background,
    fontWeight: '700',
    fontSize: 16,
  },
  secondaryButton: {
    alignItems: 'center',
    padding: 14,
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  secondaryButtonText: {
    color: colors.text,
    fontWeight: '600',
  },
  muted: {
    color: colors.muted,
  },
  error: {
    color: colors.danger,
  },
});
