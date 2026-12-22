import { router, useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { ProgressBar } from "@/components/progress-bar";
import { colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { loadStats } from "@/lib/lessons";
import { useProfile } from "@/lib/profile";
import { canSaveProgress } from "@/lib/upgrade";
import { currentStreak, localDateString, rankForXp } from "@/lib/progress";
import { supabase } from "@/lib/supabase";
import type { Difficulty, Stats } from "@/lib/types";

const LEVEL_LABELS: Record<Difficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  master: "Master",
};

// Guests (and anyone who hasn't picked a password yet) can't sign back in,
// so make sure they mean it.
function confirmSignOut(isGuest: boolean, noPassword: boolean) {
  const signOut = () => supabase.auth.signOut();
  if (!isGuest && !noPassword) return signOut();
  const message = isGuest
    ? "Guest accounts can't sign back in. Your XP and progress will be lost."
    : "You haven't set a password yet, so you won't be able to sign back in. Finish \"Save my progress\" first.";
  if (Platform.OS === "web") {
    if (window.confirm(message)) signOut();
  } else {
    Alert.alert(isGuest ? "Sign out of guest account?" : "Sign out?", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  }
}

function percent(part: number, whole: number) {
  return whole ? `${Math.round((part / whole) * 100)}%` : "–";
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
      <Text style={styles.name}>{profile?.display_name ?? "Engineer"}</Text>
      <Text style={styles.rank}>{rank.title}</Text>
      <View style={styles.rankProgress}>
        <ProgressBar
          value={rank.progress}
          label={`Progress toward the next rank`}
        />
        <Text style={styles.muted}>
          {rank.next
            ? `${rank.next.minXp - xp} XP to ${rank.next.title}`
            : "Top rank reached"}
        </Text>
      </View>

      {canSaveProgress(session?.user) && (
        <View style={styles.saveBanner}>
          <Text style={styles.saveTitle}>
            {isGuest
              ? "You're on a guest account"
              : "One step left: pick a password"}
          </Text>
          <Text style={styles.muted}>
            {isGuest
              ? "Add an email so you never lose your XP, streak or lessons."
              : "Your email is confirmed. Set a password so you can sign in on any device."}
          </Text>
          <Button
            label="Save my progress"
            onPress={() => router.push("/save-progress")}
          />
        </View>
      )}

      <View style={styles.stats}>
        <Stat value={xp} label="total XP" />
        <Stat value={profile ? currentStreak(profile) : 0} label="day streak" />
        <Stat value={answered} label="answered" />
        <Stat value={percent(correct, answered)} label="accuracy" />
      </View>

      <Text style={styles.section}>By track</Text>
      {error && (
        <Text style={styles.error}>Couldn&apos;t load stats: {error}</Text>
      )}
      {stats?.tracks.map((t) => (
        <View key={t.id} style={styles.trackRow}>
          <Text style={styles.trackName}>{t.name}</Text>
          <Text style={styles.trackDetail}>
            {t.mastered}/{t.total} mastered · {percent(t.correct, t.answered)}{" "}
            accuracy
          </Text>
        </View>
      ))}

      <Text style={styles.section}>Account</Text>
      <Text style={styles.muted}>
        {profile?.display_name ?? "No name yet"} ·{" "}
        {LEVEL_LABELS[profile?.skill_level ?? "beginner"]} level
      </Text>
      <Button
        label="Edit profile"
        variant="secondary"
        onPress={() => router.push("/edit-profile")}
      />
      {isGuest ? (
        <Text style={styles.accountNote}>
          You&apos;re using a guest account. Your progress is saved, but only
          this browser or device can get back to it. Signing out or clearing
          site data loses it, so save it to an email account.
        </Text>
      ) : (
        <Text style={styles.accountNote}>
          Signed in as {session?.user.email}
        </Text>
      )}
      <Button
        label="Sign out"
        variant="secondary"
        onPress={() =>
          confirmSignOut(isGuest, !!session?.user.user_metadata?.upgrading)
        }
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
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  name: {
    fontSize: 30,
    fontWeight: "800",
    color: colors.text,
  },
  rank: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: "700",
    color: colors.primary,
  },
  rankProgress: {
    marginTop: 12,
    gap: 6,
  },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 24,
  },
  stat: {
    flexGrow: 1,
    flexBasis: "40%",
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary,
  },
  statLabel: {
    color: colors.muted,
  },
  section: {
    marginTop: 28,
    marginBottom: 12,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.muted,
  },
  trackRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  trackName: {
    color: colors.text,
    fontWeight: "600",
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
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    gap: 4,
  },
  saveTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  accountNote: {
    marginTop: 20,
    color: colors.muted,
  },
  error: {
    color: colors.danger,
  },
});
