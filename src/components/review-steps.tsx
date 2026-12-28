import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { REVIEW_STEPS } from '@/lib/review';

// How well things are sticking: one bar per step of the review schedule.
export function ReviewSteps({ steps }: { steps: number[] }) {
  const most = Math.max(1, ...steps);
  return (
    <View style={styles.chart}>
      {REVIEW_STEPS.map((name, i) => {
        const n = steps[i] ?? 0;
        return (
          <View
            key={name}
            style={styles.row}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${name}: ${n} ${n === 1 ? 'question' : 'questions'}`}
          >
            <Text style={styles.name}>{name}</Text>
            <View style={styles.track}>
              {n > 0 && <View style={[styles.bar, { width: `${(n / most) * 100}%` }]} />}
            </View>
            <Text style={styles.count}>{n}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    marginTop: 14,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: {
    width: 76,
    color: colors.text,
  },
  track: {
    flex: 1,
    height: 18,
  },
  bar: {
    height: '100%',
    minWidth: 4,
    backgroundColor: colors.primary,
  },
  count: {
    width: 32,
    textAlign: 'right',
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
});
