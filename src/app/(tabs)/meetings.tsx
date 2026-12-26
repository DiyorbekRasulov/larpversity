import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { MeetingList } from '@/components/meeting-list';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { loadBests } from '@/lib/meetings';

export default function MeetingsScreen() {
  const isFocused = useIsFocused();
  const [bests, setBests] = useState<Record<string, number>>({});

  // Refresh your results whenever you come back from a meeting.
  useEffect(() => {
    if (isFocused) loadBests().then(setBests);
  }, [isFocused]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Meetings</Text>
      <Text style={styles.tagline}>
        People will ask you things. Say something that holds up and you keep your cover. Buzzwords cost you some of it,
        and nonsense costs you more.
      </Text>
      <MeetingList bests={bests} />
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
  title: {
    fontFamily: fonts.hand,
    fontSize: 36,
    color: colors.text,
  },
  tagline: {
    marginTop: 8,
    marginBottom: 24,
    fontSize: 16,
    lineHeight: 24,
    color: colors.muted,
  },
});
