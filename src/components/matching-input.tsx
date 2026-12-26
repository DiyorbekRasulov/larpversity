import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { joinArrangement, splitArrangement } from '@/lib/arrange';

// Pick a term, then its match below. Tap a matched term to change its match.
export function MatchingInput({
  lefts,
  rights,
  correctAnswer,
  submitting,
  onSubmit,
}: {
  lefts: string[];
  rights: string[];
  correctAnswer: string | null;
  submitting: boolean;
  onSubmit: (response: string) => void;
}) {
  const [assigned, setAssigned] = useState<(string | null)[]>(() => lefts.map(() => null));
  const [active, setActive] = useState(0);
  const done = correctAnswer !== null;
  const correct = correctAnswer ? splitArrangement(correctAnswer) : null;
  const complete = assigned.every((a) => a !== null);

  // Selecting a term keeps its match until you pick a new one, so a stray tap loses nothing.
  function pickLeft(i: number) {
    setActive(i);
  }

  function pickRight(right: string) {
    const next = assigned.map((a) => (a === right ? null : a));
    next[active] = right;
    setAssigned(next);
    const nextEmpty = next.findIndex((a) => a === null);
    if (nextEmpty !== -1) setActive(nextEmpty);
  }

  return (
    <View>
      {lefts.map((left, i) => {
        const match = assigned[i];
        const isActive = !done && i === active;
        const right = correct && match === correct[i];
        return (
          <Pressable
            key={left}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={
              done
                ? `${left}: ${match}, ${right ? 'correct' : `wrong, answer ${correct?.[i]}`}`
                : `${left}: ${match ?? 'no match yet'}`
            }
            disabled={done || submitting}
            onPress={() => pickLeft(i)}
            style={StyleSheet.flatten([
              styles.row,
              isActive && styles.rowActive,
              done && (right ? styles.right : styles.wrong),
            ])}
          >
            <Text style={styles.left}>{left}</Text>
            <Text style={StyleSheet.flatten([styles.match, !match && styles.placeholder])}>
              {done
                ? `${right ? '✓' : '✗'} ${match}`
                : (match ?? (isActive ? 'Now pick its match below' : 'Tap to choose'))}
            </Text>
            {done && !right && correct && <Text style={styles.fix}>Answer: {correct[i]}</Text>}
          </Pressable>
        );
      })}

      {!done && (
        <View style={styles.pool}>
          {rights.map((right) => {
            const usedBy = assigned.indexOf(right);
            const used = usedBy !== -1;
            return (
              <Pressable
                key={right}
                accessibilityRole="button"
                accessibilityState={{ selected: used }}
                accessibilityLabel={`Match ${right} with ${lefts[active]}${used && usedBy !== active ? ` (moves from ${lefts[usedBy]})` : ''}`}
                disabled={submitting}
                onPress={() => pickRight(right)}
                style={StyleSheet.flatten([styles.chip, used && styles.chipUsed])}
              >
                <Text style={StyleSheet.flatten([styles.chipText, used && styles.chipTextUsed])}>{right}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {!done && (
        <Button
          label="Check"
          onPress={() => onSubmit(joinArrangement(assigned as string[]))}
          busy={submitting}
          disabled={!complete}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    padding: 12,
    marginBottom: 8,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
  },
  rowActive: {
    borderColor: colors.primary,
  },
  right: {
    borderColor: colors.success,
  },
  wrong: {
    borderColor: colors.danger,
  },
  left: {
    color: colors.text,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
  match: {
    marginTop: 4,
    color: colors.text,
    fontSize: 15,
  },
  placeholder: {
    color: colors.muted,
    fontSize: 14,
  },
  fix: {
    marginTop: 4,
    color: colors.success,
    fontSize: 14,
  },
  pool: {
    marginTop: 8,
    marginBottom: 8,
    gap: 8,
  },
  chip: {
    padding: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.background,
  },
  chipUsed: {
    borderColor: colors.muted,
  },
  chipText: {
    color: colors.text,
    fontSize: 15,
  },
  chipTextUsed: {
    color: colors.muted,
  },
});
