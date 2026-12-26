import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConceptCard } from '@/components/concept-card';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import type { Concept } from '@/lib/concepts';
import { goBack } from '@/lib/nav';

// The "teach" half of a lesson: step through the cards, then take the quiz.
export function LearnCards({
  concepts,
  label,
  canSkip,
  onDone,
}: {
  concepts: Concept[];
  label: string;
  canSkip: boolean;
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const concept = concepts[index];
  const isLast = index === concepts.length - 1;

  return (
    // Keyed by card so each new card starts scrolled to the top.
    <ScrollView key={concept.id} style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={goBack}>
          <Text style={styles.muted}>Quit</Text>
        </Pressable>
        <Text style={styles.muted}>
          {label} · learn {index + 1} / {concepts.length}
        </Text>
      </View>

      <Text style={styles.kicker}>{index === 0 ? 'New words first. Then the quiz.' : 'Next up'}</Text>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
        {concepts.map((c, i) => (
          <View key={c.id} style={StyleSheet.flatten([styles.dot, i <= index && styles.dotOn])} />
        ))}
      </View>

      <ConceptCard concept={concept} />

      <View style={styles.actions}>
        {index > 0 && (
          <View style={styles.action}>
            <Button label="Back" variant="secondary" onPress={() => setIndex(index - 1)} />
          </View>
        )}
        <View style={styles.action}>
          <Button
            label={isLast ? 'Start the quiz' : 'Next card'}
            onPress={isLast ? onDone : () => setIndex(index + 1)}
          />
        </View>
      </View>
      {canSkip && !isLast && (
        <Pressable accessibilityRole="button" onPress={onDone} style={styles.skip}>
          <Text style={styles.skipText}>Skip to the quiz</Text>
        </Pressable>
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
    marginBottom: 20,
  },
  muted: {
    color: colors.muted,
  },
  kicker: {
    color: colors.primary,
    fontFamily: fonts.bold,
    marginBottom: 10,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  dot: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  dotOn: {
    backgroundColor: colors.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  action: {
    flex: 1,
  },
  skip: {
    alignSelf: 'center',
    padding: 12,
  },
  skipText: {
    color: colors.muted,
    textDecorationLine: 'underline',
  },
});
