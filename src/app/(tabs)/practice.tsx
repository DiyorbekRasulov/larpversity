import { Link, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { DAILY, DAILY_SIZE, DUE, loadStats, MIXED, REVIEW, WEEKLY, WEEKLY_SIZE } from '@/lib/lessons';
import { loadDoneSets } from '@/lib/practice-done';
import { useProfile } from '@/lib/profile';
import { localDateString } from '@/lib/progress';
import { nothingDue } from '@/lib/review';
import type { Stats } from '@/lib/types';

export default function PracticeScreen() {
  const { refresh } = useProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState({ daily: false, weekly: false });

  const isFocused = useIsFocused();

  const load = useCallback(() => {
    loadStats(localDateString())
      .then((s) => {
        setStats(s);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
    loadDoneSets().then((d) => setDone((prev) => (prev.daily === d.daily && prev.weekly === d.weekly ? prev : d)));
  }, []);

  // Refresh progress whenever you come back from a lesson.
  useEffect(() => {
    if (!isFocused) return;
    load();
    refresh();
  }, [isFocused, load, refresh]);

  const review = stats?.review;
  // Until the spaced review migration has run, offer plain mistakes instead.
  const mistakesOnly = !!stats && !review && stats.tracks.some((t) => t.answered > 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Practice</Text>
      <Text style={styles.tagline}>
        Drill any topic, in any order. {stats ? `${stats.xp_today} XP so far today.` : ''}
      </Text>

      <View style={styles.list}>
        {review && (
          <PracticeRow
            track={DUE}
            title="Review"
            body={
              review.due > 0
                ? 'Things you learned that are about to slip'
                : nothingDue(review.next_due_on, localDateString())
            }
            status={review.due > 0 ? `${review.due} due` : undefined}
          />
        )}
        {mistakesOnly && <PracticeRow track={REVIEW} title="Review mistakes" body="The ones you got wrong, again" />}
        <PracticeRow
          track={DAILY}
          title="Daily challenge"
          body={`Today's ${DAILY_SIZE} questions, easy to hard`}
          status={done.daily ? 'Done today' : undefined}
        />
        <PracticeRow
          track={WEEKLY}
          title="Weekly interview set"
          body={`${WEEKLY_SIZE} interview questions, new every Monday`}
          status={done.weekly ? 'Done this week' : undefined}
        />
        <PracticeRow track={MIXED} title="Mixed interview" body="10 questions from every track and level" />
        <Link href="/library" asChild>
          <Pressable accessibilityRole="link" style={styles.row}>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Library</Text>
              <Text style={styles.rowText}>Every concept card, with the line to say. Searchable.</Text>
            </View>
          </Pressable>
        </Link>
      </View>

      <Text style={styles.section}>Tracks</Text>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.error}>Couldn&apos;t load tracks: {error}</Text>
          <Button label="Try again" variant="secondary" onPress={load} />
        </View>
      )}
      {!stats && !error && <ActivityIndicator color={colors.primary} style={styles.spinner} />}

      {stats && (
        <View style={styles.list}>
          {stats.tracks.map((track) => (
            <PracticeRow
              key={track.id}
              track={track.id}
              title={track.name}
              body={track.description}
              status={`${track.mastered}/${track.total}`}
              progress={track.total ? track.mastered / track.total : 0}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function PracticeRow({
  track,
  title,
  body,
  status,
  progress,
}: {
  track: string;
  title: string;
  body: string;
  status?: string;
  progress?: number;
}) {
  return (
    <Link href={{ pathname: '/practice/[track]', params: { track } }} asChild>
      <Pressable accessibilityRole="link" style={styles.row}>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.rowText}>{body}</Text>
          {!!progress && (
            <View style={styles.rowProgress}>
              <ProgressBar value={progress} label={`${title}: ${status} mastered`} />
            </View>
          )}
        </View>
        {status && <Text style={styles.rowStatus}>{status}</Text>}
      </Pressable>
    </Link>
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
  list: {
    borderTopWidth: 1.5,
    borderTopColor: colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.text,
  },
  rowText: {
    marginTop: 2,
    lineHeight: 20,
    color: colors.muted,
  },
  rowProgress: {
    marginTop: 8,
  },
  rowStatus: {
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  section: {
    marginTop: 36,
    marginBottom: 12,
    fontFamily: fonts.hand,
    fontSize: 24,
    color: colors.text,
  },
  spinner: {
    marginTop: 32,
  },
  errorBox: {
    marginBottom: 16,
  },
  error: {
    color: colors.danger,
  },
});
