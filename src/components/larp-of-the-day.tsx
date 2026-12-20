import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { CONCEPTS, larpOfTheDay } from '@/lib/concepts';
import { localDateString } from '@/lib/progress';

// One phrase a day to drop in conversation. Same one for everyone, no request needed.
export function LarpOfTheDay() {
  const concept = larpOfTheDay(localDateString());
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>🎭 LARP OF THE DAY</Text>
      <Text style={styles.term}>{concept.term}</Text>
      <Text style={styles.quote}>“{concept.sayIt}”</Text>

      {open && (
        <View style={styles.more}>
          <Text style={styles.body}>{concept.definition}</Text>
          <Text style={styles.example}>Example: {concept.example}</Text>
        </View>
      )}

      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          hitSlop={8}
        >
          <Text style={styles.link}>{open ? 'Hide meaning' : 'What does it mean?'}</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/library')} hitSlop={8}>
          <Text style={styles.link}>All {CONCEPTS.length} cards ›</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    marginBottom: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: '#0B2A1A',
  },
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.primary,
  },
  term: {
    marginTop: 6,
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  quote: {
    marginTop: 6,
    fontSize: 16,
    lineHeight: 23,
    fontStyle: 'italic',
    color: colors.text,
  },
  more: {
    marginTop: 10,
    gap: 6,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  example: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  row: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  link: {
    color: colors.primary,
    fontWeight: '700',
  },
});
