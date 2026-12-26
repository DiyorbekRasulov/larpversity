import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import type { Concept } from '@/lib/concepts';

// A teaching card: what the term means, an example, and a line you can say
// out loud to sound like you've been doing this for years.
export function ConceptCard({ concept, compact = false }: { concept: Concept; compact?: boolean }) {
  return (
    <View style={StyleSheet.flatten([styles.card, compact && styles.compact])}>
      <Text style={styles.term} accessibilityRole="header">
        {concept.term}
      </Text>
      <Text style={styles.definition}>{concept.definition}</Text>

      <Text style={styles.label}>Example</Text>
      <Text style={styles.body}>{concept.example}</Text>
      {concept.code ? (
        <View style={styles.codeBlock}>
          <Text style={styles.code} selectable>
            {concept.code}
          </Text>
        </View>
      ) : null}

      {concept.analogy && !compact ? (
        <>
          <Text style={styles.label}>Think of it like</Text>
          <Text style={styles.body}>{concept.analogy}</Text>
        </>
      ) : null}

      <View style={styles.sayIt}>
        <Text style={styles.sayItLabel}>Say it like this</Text>
        <Text style={styles.sayItText}>“{concept.sayIt}”</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  compact: {
    padding: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  term: {
    fontSize: 22,
    fontFamily: fonts.hand,
    color: colors.text,
  },
  definition: {
    marginTop: 8,
    fontSize: 16,
    lineHeight: 23,
    color: colors.text,
  },
  label: {
    marginTop: 16,
    marginBottom: 4,
    fontSize: 14,
    fontFamily: fonts.bold,
    color: colors.muted,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  codeBlock: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.code,
  },
  code: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.codeText,
  },
  sayIt: {
    marginTop: 16,
    padding: 12,
    backgroundColor: colors.sticky,
  },
  sayItLabel: {
    fontSize: 14,
    fontFamily: fonts.bold,
    color: colors.stickyMuted,
    marginBottom: 4,
  },
  sayItText: {
    fontFamily: fonts.hand,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
});
