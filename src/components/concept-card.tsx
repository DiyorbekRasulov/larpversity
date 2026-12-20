import { Platform, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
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
        <Text style={styles.sayItLabel}>🎭 Say it like this</Text>
        <Text style={styles.sayItText}>“{concept.sayIt}”</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderRadius: 16,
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
    fontWeight: '800',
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
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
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
    backgroundColor: '#020617',
  },
  code: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 13,
    color: colors.text,
  },
  sayIt: {
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    backgroundColor: '#0B2A1A',
  },
  sayItLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  sayItText: {
    fontSize: 15,
    lineHeight: 22,
    fontStyle: 'italic',
    color: colors.text,
  },
});
