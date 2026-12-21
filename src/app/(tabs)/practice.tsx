import { Link, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { colors } from '@/constants/theme';
import { DAILY, DAILY_SIZE, loadStats, MIXED, REVIEW, WEEKLY, WEEKLY_SIZE } from '@/lib/lessons';
import { loadDoneSets } from '@/lib/practice-done';
import { useProfile } from '@/lib/profile';
import { currentStreak, localDateString } from '@/lib/progress';
import type { Stats } from '@/lib/types';

export default function PracticeScreen() {
  const { profile, refresh } = useProfile();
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
    loadDoneSets().then((d) =>
      setDone((prev) => (prev.daily === d.daily && prev.weekly === d.weekly ? prev : d)),
    );
  }, []);

  // Refresh progress whenever you come back from a lesson.
  useEffect(() => {
    if (!isFocused) return;
    load();
    refresh();
  }, [isFocused, load, refresh]);

  const hasAnswered = !!stats?.tracks.some((t) => t.answered > 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Practice</Text>
      <Text style={styles.tagline}>
        Drill any topic, in any order. Earns XP, but doesn&apos;t move you along the path.
      </Text>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{profile ? currentStreak(profile) : '–'}</Text>
          <Text style={styles.statLabel}>day streak</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{profile?.xp ?? '–'}</Text>
          <Text style={styles.statLabel}>total XP</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{stats?.xp_today ?? '–'}</Text>
          <Text style={styles.statLabel}>XP today</Text>
        </View>
      </View>

      <View style={styles.row}>
        <Link href={{ pathname: '/practice/[track]', params: { track: DAILY } }} asChild>
          <Pressable
            accessibilityRole="button"
            style={StyleSheet.flatten([styles.card, styles.rowCard, styles.highlight])}
          >
            <Text style={styles.cardTitle}>☀️ Daily challenge</Text>
            <Text style={styles.cardBody}>
              {done.daily ? '✓ Done today. Come back tomorrow.' : `Today's ${DAILY_SIZE} questions, easy to hard`}
            </Text>
          </Pressable>
        </Link>
        <Link href={{ pathname: '/practice/[track]', params: { track: WEEKLY } }} asChild>
          <Pressable
            accessibilityRole="button"
            style={StyleSheet.flatten([styles.card, styles.rowCard, styles.highlight])}
          >
            <Text style={styles.cardTitle}>📅 Weekly interview set</Text>
            <Text style={styles.cardBody}>
              {done.weekly ? '✓ Done this week. New set on Monday.' : `${WEEKLY_SIZE} interview-style questions, new every Monday`}
            </Text>
          </Pressable>
        </Link>
      </View>

      <View style={styles.row}>
        <Link href={{ pathname: '/practice/[track]', params: { track: MIXED } }} asChild>
          <Pressable accessibilityRole="button" style={StyleSheet.flatten([styles.card, styles.rowCard])}>
            <Text style={styles.cardTitle}>Mixed interview</Text>
            <Text style={styles.cardBody}>10 questions from every track and level</Text>
          </Pressable>
        </Link>
        {hasAnswered && (
          <Link href={{ pathname: '/practice/[track]', params: { track: REVIEW } }} asChild>
            <Pressable accessibilityRole="button" style={StyleSheet.flatten([styles.card, styles.rowCard])}>
              <Text style={styles.cardTitle}>Review mistakes</Text>
              <Text style={styles.cardBody}>Retry questions you got wrong</Text>
            </Pressable>
          </Link>
        )}
      </View>

      <Link href="/library" asChild>
        <Pressable accessibilityRole="button" style={styles.card}>
          <Text style={styles.cardTitle}>📚 Library</Text>
          <Text style={styles.cardBody}>Every concept card: definitions, examples and the line to say. Searchable.</Text>
        </Pressable>
      </Link>

      <Text style={styles.section}>Tracks</Text>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.error}>Couldn&apos;t load tracks: {error}</Text>
          <Button label="Try again" variant="secondary" onPress={load} />
        </View>
      )}
      {!stats && !error && <ActivityIndicator color={colors.primary} style={styles.spinner} />}

      {stats?.tracks.map((track) => (
        <Link key={track.id} href={{ pathname: '/practice/[track]', params: { track: track.id } }} asChild>
          <Pressable accessibilityRole="button" style={styles.card}>
            <Text style={styles.cardTitle}>{track.name}</Text>
            <Text style={styles.cardBody}>{track.description}</Text>
            <View style={styles.progressRow}>
              <View style={styles.progressBar}>
                <ProgressBar
                  value={track.total ? track.mastered / track.total : 0}
                  label={`${track.name}: ${track.mastered} of ${track.total} mastered`}
                />
              </View>
              <Text style={styles.progressText}>
                {track.mastered}/{track.total}
              </Text>
            </View>
          </Pressable>
        </Link>
      ))}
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
    fontSize: 36,
    fontWeight: '800',
    color: colors.primary,
  },
  tagline: {
    marginTop: 8,
    marginBottom: 24,
    fontSize: 16,
    color: colors.muted,
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  stat: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
  },
  statLabel: {
    color: colors.muted,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowCard: {
    flex: 1,
  },
  highlight: {
    borderWidth: 2,
    borderColor: colors.primary,
  },
  section: {
    marginTop: 16,
    marginBottom: 12,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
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
  card: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  cardBody: {
    marginTop: 4,
    color: colors.muted,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  progressBar: {
    flex: 1,
  },
  progressText: {
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
});
