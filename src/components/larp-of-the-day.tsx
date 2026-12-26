import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { CONCEPTS, larpOfTheDay } from '@/lib/concepts';
import { localDateString } from '@/lib/progress';

// One phrase a day to drop in conversation. Same one for everyone, no request needed.
export function LarpOfTheDay() {
  const concept = larpOfTheDay(localDateString());
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>Larp of the day</Text>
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
        <Link href="/library" style={styles.link}>
          All {CONCEPTS.length} cards
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 20,
    marginBottom: 12,
    padding: 18,
    backgroundColor: colors.sticky,
  },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.stickyMuted,
  },
  term: {
    marginTop: 6,
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.text,
  },
  quote: {
    marginTop: 4,
    fontFamily: fonts.hand,
    fontSize: 20,
    lineHeight: 28,
    color: colors.text,
  },
  more: {
    marginTop: 12,
    gap: 6,
  },
  body: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.text,
  },
  example: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.stickyMuted,
  },
  row: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  link: {
    color: colors.text,
    fontFamily: fonts.bold,
    textDecorationLine: 'underline',
  },
});
