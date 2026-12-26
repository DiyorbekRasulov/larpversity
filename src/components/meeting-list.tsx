import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { MEETINGS } from '@/lib/meetings';

// Your calendar for the week. `bests` is the most cover you've kept in each.
export function MeetingList({ bests = {} }: { bests?: Record<string, number> }) {
  return (
    <View style={styles.list}>
      {MEETINGS.map((m) => {
        const best = bests[m.id];
        return (
          <Link key={m.id} href={{ pathname: '/meeting/[id]', params: { id: m.id } }} asChild>
            <Pressable accessibilityRole="link" style={styles.row}>
              <View style={styles.body}>
                <Text style={styles.title}>{m.title}</Text>
                <Text style={styles.when}>
                  {m.when} · with {m.people.map((p) => p.name).join(', ')}
                </Text>
              </View>
              <Text style={[styles.best, best === undefined && styles.join]}>
                {best === undefined ? 'Join' : best === 0 ? 'Caught' : `${best}%`}
              </Text>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderTopWidth: 1.5,
    borderTopColor: colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  body: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.text,
  },
  when: {
    marginTop: 3,
    lineHeight: 20,
    color: colors.muted,
  },
  best: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.text,
  },
  join: {
    color: colors.primary,
    textDecorationLine: 'underline',
  },
});
