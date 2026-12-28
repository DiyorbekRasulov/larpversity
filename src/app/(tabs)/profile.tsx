import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { NameBadge } from '@/components/name-badge';
import { ProgressBar } from '@/components/progress-bar';
import { ReviewSteps } from '@/components/review-steps';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { loadStats } from '@/lib/lessons';
import { useProfile } from '@/lib/profile';
import { canSaveProgress } from '@/lib/upgrade';
import { currentStreak, localDateString, rankForXp } from '@/lib/progress';
import { supabase } from '@/lib/supabase';
import type { Difficulty, Stats } from '@/lib/types';

const LEVEL_LABELS: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  master: 'Master',
};

// Guests (and anyone who hasn't picked a password yet) can't sign back in,
// so make sure they mean it.
function confirmSignOut(isGuest: boolean, noPassword: boolean) {
  const signOut = () => supabase.auth.signOut();
  if (!isGuest && !noPassword) return signOut();
  const message = isGuest
    ? "Guest accounts can't sign back in. Your XP and progress will be lost."
    : 'You haven\'t set a password yet, so you won\'t be able to sign back in. Finish "Save my progress" first.';
  if (Platform.OS === 'web') {
    if (window.confirm(message)) signOut();
  } else {
    Alert.alert(isGuest ? 'Sign out of guest account?' : 'Sign out?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  }
}

function percent(part: number, whole: number) {
  return whole ? `${Math.round((part / whole) * 100)}%` : '–';
}

export default function ProfileScreen() {
  const { session } = useAuth();
  const { profile, refresh } = useProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) return;
    refresh();
    loadStats(localDateString())
      .then(setStats)
      .catch((e: Error) => setError(e.message));
  }, [isFocused, refresh]);

  const isGuest = !!session?.user.is_anonymous;
  const xp = profile?.xp ?? 0;
  const rank = rankForXp(xp);
  const answered = stats?.tracks.reduce((sum, t) => sum + t.answered, 0) ?? 0;
  const correct = stats?.tracks.reduce((sum, t) => sum + t.correct, 0) ?? 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <NameBadge greeting="my name is" name={profile?.display_name ?? 'Engineer'} detail={rank.title} />
      <View style={styles.rankProgress}>
        <ProgressBar value={rank.progress} label={`Progress toward the next rank`} />
        <Text style={styles.muted}>
          {rank.next ? `${rank.next.minXp - xp} XP to ${rank.next.title}` : 'Top rank reached'}
        </Text>
      </View>

      {canSaveProgress(session?.user) && (
        <View style={styles.saveBanner}>
          <Text style={styles.saveTitle}>
            {isGuest ? "You're on a guest account" : 'One step left: pick a password'}
          </Text>
          <Text style={styles.muted}>
            {isGuest
              ? 'Add an email so you never lose your XP, streak or lessons.'
              : 'Your email is confirmed. Set a password so you can sign in on any device.'}
          </Text>
          <Button label="Save my progress" onPress={() => router.push('/save-progress')} />
        </View>
      )}

      <View style={styles.stats}>
        <Stat value={xp} label="total XP" />
        <Stat value={profile ? currentStreak(profile) : 0} label="day streak" />
        <Stat value={answered} label="answered" />
        <Stat value={percent(correct, answered)} label="accuracy" />
      </View>

      {stats?.review?.steps.some((n) => n > 0) && (
        <>
          <Text style={styles.section}>What&apos;s sticking</Text>
          <Text style={styles.muted}>
            How long each question waits before you see it again. Get it right when it&apos;s due and it moves down a
            row. Miss it and it goes back to the top.
          </Text>
          <ReviewSteps steps={stats.review.steps} />
        </>
      )}

      <Text style={styles.section}>By track</Text>
      {error && <Text style={styles.error}>Couldn&apos;t load stats: {error}</Text>}
      {stats?.tracks.map((t) => (
        <View key={t.id} style={styles.trackRow}>
          <Text style={styles.trackName}>{t.name}</Text>
          <Text style={styles.trackDetail}>
            {t.mastered}/{t.total} mastered · {percent(t.correct, t.answered)} accuracy
          </Text>
        </View>
      ))}

      <Text style={styles.section}>Account</Text>
      <Text style={styles.muted}>
        {profile?.display_name ?? 'No name yet'} · {LEVEL_LABELS[profile?.skill_level ?? 'beginner']} level
      </Text>
      <Button label="Edit profile" variant="secondary" onPress={() => router.push('/edit-profile')} />
      {isGuest ? (
        <Text style={styles.accountNote}>
          You&apos;re using a guest account. Your progress is saved, but only this browser or device can get back to it.
          Signing out or clearing site data loses it, so save it to an email account.
        </Text>
      ) : (
        <Text style={styles.accountNote}>Signed in as {session?.user.email}</Text>
      )}
      <Button
        label="Sign out"
        variant="secondary"
        onPress={() => confirmSignOut(isGuest, !!session?.user.user_metadata?.upgrading)}
      />
    </ScrollView>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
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
  rankProgress: {
    marginTop: 28,
    gap: 6,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    marginTop: 24,
    paddingVertical: 16,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: colors.text,
  },
  stat: {
    flexGrow: 1,
    flexBasis: 80,
  },
  statValue: {
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.text,
  },
  statLabel: {
    color: colors.muted,
  },
  section: {
    marginTop: 36,
    marginBottom: 8,
    fontSize: 24,
    fontFamily: fonts.hand,
    color: colors.text,
  },
  trackRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  trackName: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  trackDetail: {
    marginTop: 2,
    color: colors.muted,
  },
  muted: {
    color: colors.muted,
  },
  saveBanner: {
    marginTop: 20,
    padding: 16,
    borderRadius: 6,
    backgroundColor: colors.sticky,
    gap: 4,
  },
  saveTitle: {
    color: colors.text,
    fontSize: 17,
    fontFamily: fonts.bold,
  },
  accountNote: {
    marginTop: 20,
    color: colors.muted,
  },
  error: {
    color: colors.danger,
  },
});
