import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { joinArrangement, splitArrangement } from '@/lib/arrange';

// Tap items in the right order to fill the numbered slots. Tap a placed
// item to send it back. Works the same with a mouse, a finger or a screen reader.
export function OrderingInput({
  items,
  correctAnswer,
  submitting,
  onSubmit,
}: {
  items: string[];
  correctAnswer: string | null;
  submitting: boolean;
  onSubmit: (response: string) => void;
}) {
  const [placed, setPlaced] = useState<string[]>([]);
  const done = correctAnswer !== null;
  const correct = correctAnswer ? splitArrangement(correctAnswer) : null;
  const remaining = items.filter((item) => !placed.includes(item));

  return (
    <View>
      <Text style={styles.label}>Your order</Text>
      {items.map((_, i) => {
        const item = placed[i];
        const right = correct && item === correct[i];
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={
              done
                ? `Position ${i + 1}: ${item}, ${right ? 'correct' : `wrong, should be ${correct?.[i]}`}`
                : item
                  ? `Position ${i + 1}: ${item}. Tap to remove.`
                  : `Position ${i + 1}, empty`
            }
            disabled={!item || done || submitting}
            onPress={() => setPlaced(placed.filter((p) => p !== item))}
            style={StyleSheet.flatten([
              styles.slot,
              !!item && styles.slotFilled,
              done && (right ? styles.right : styles.wrong),
            ])}
          >
            <Text style={styles.number}>{i + 1}</Text>
            <Text style={StyleSheet.flatten([styles.slotText, !item && styles.placeholder])}>
              {item ?? (i === placed.length ? 'Tap an item below' : '')}
            </Text>
            {done && <Text style={styles.mark}>{right ? '✓' : '✗'}</Text>}
          </Pressable>
        );
      })}

      {!done && remaining.length > 0 && (
        <>
          <Text style={styles.label}>Tap in order</Text>
          <View style={styles.pool}>
            {remaining.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityLabel={`Place ${item} at position ${placed.length + 1}`}
                disabled={submitting}
                onPress={() => setPlaced([...placed, item])}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {!done && (
        <Button
          label="Check"
          onPress={() => onSubmit(joinArrangement(placed))}
          busy={submitting}
          disabled={placed.length !== items.length}
        />
      )}

      {done && correct && correct.some((c, i) => c !== placed[i]) && (
        <View style={styles.answer}>
          <Text style={styles.label}>Correct order</Text>
          {correct.map((c, i) => (
            <Text key={c} style={styles.answerText}>
              {i + 1}. {c}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginTop: 4,
    marginBottom: 8,
    fontSize: 14,
    fontFamily: fonts.bold,
    color: colors.muted,
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    padding: 12,
    marginBottom: 8,
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.muted,
  },
  slotFilled: {
    borderStyle: 'solid',
    backgroundColor: colors.surface,
  },
  right: {
    borderColor: colors.success,
  },
  wrong: {
    borderColor: colors.danger,
  },
  number: {
    width: 20,
    color: colors.muted,
    fontFamily: fonts.bold,
  },
  slotText: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
  },
  placeholder: {
    color: colors.muted,
    fontSize: 14,
  },
  mark: {
    color: colors.text,
    fontFamily: fonts.bold,
  },
  pool: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  chipText: {
    color: colors.text,
    fontSize: 15,
  },
  answer: {
    marginTop: 8,
  },
  answerText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
});
