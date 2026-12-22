import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";

import { Button } from "@/components/button";
import { colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { goBack } from "@/lib/nav";
import {
  checkConfirmed,
  linkEmail,
  linkErrorFromUrl,
  resendLink,
  setPassword,
  upgradeStep,
  type UpgradeStep,
} from "@/lib/upgrade";
import { validateEmail, validatePassword } from "@/lib/validate";

const RESEND_COOLDOWN_MS = 60_000;

const STEP_NUMBER: Record<UpgradeStep, number> = {
  email: 1,
  confirm: 2,
  password: 3,
  done: 3,
};

// Turns a guest account into a real one without losing any progress.
export default function SaveProgress() {
  const { session } = useAuth();
  const user = session?.user;
  // The session decides where you are, so coming back from the email link
  // (or reloading) lands on the right step.
  const fromSession = upgradeStep(user);
  // A local step (right after an action, before the session catches up)
  // only applies while the session still says what it said at the time.
  const [override, setOverrideState] = useState<{
    step: UpgradeStep;
    basis: UpgradeStep;
  } | null>(null);
  const step =
    override && override.basis === fromSession ? override.step : fromSession;
  const setOverride = (next: UpgradeStep) =>
    setOverrideState({ step: next, basis: fromSession });
  const [email, setEmail] = useState("");
  const [password, setPasswordText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkErrorFromUrl);
  const [note, setNote] = useState<string | null>(null);
  const [resendLocked, setResendLocked] = useState(false);
  // Enter on the keyboard skips the button's busy state, so guard here too.
  const inFlight = useRef(false);

  // The link may have been opened on another device or tab. Check with the
  // server when this screen opens and whenever the app comes back to the front.
  useEffect(() => {
    if (!session?.user.is_anonymous || !session.user.new_email) return;
    checkConfirmed().catch(() => {});
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkConfirmed().catch(() => {});
    });
    return () => sub.remove();
  }, [session?.user.is_anonymous, session?.user.new_email]);

  async function run(
    action: () => Promise<UpgradeStep>,
    stillWaiting?: string,
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const next = await action();
      setOverride(next);
      if (stillWaiting && next === step) setNote(stillWaiting);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function resend() {
    const pending = user?.new_email;
    if (!pending || resendLocked) return;
    setResendLocked(true);
    setTimeout(() => setResendLocked(false), RESEND_COOLDOWN_MS);
    run(async () => {
      await resendLink(pending);
      setNote("Sent again. You can resend once a minute.");
      return "confirm";
    });
  }

  function submitEmail() {
    const problem = validateEmail(email);
    if (problem) return setError(problem);
    run(() => linkEmail(email));
  }

  function submitPassword() {
    const problem = validatePassword(password);
    if (problem) return setError(problem);
    run(() => setPassword(password));
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={goBack}
        style={styles.back}
      >
        <Text style={styles.muted}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>Save your progress</Text>
      <Text style={styles.subtitle}>
        Turn this guest account into a real one. Your XP, streak and finished
        lessons stay exactly as they are.
      </Text>
      {step !== "done" && (
        <Text style={styles.stepLabel}>Step {STEP_NUMBER[step]} of 3</Text>
      )}

      {step === "email" && (
        <>
          <Text style={styles.label}>Your email</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={submitEmail}
            accessibilityLabel="Email"
          />
          <Button
            label="Send confirmation link"
            onPress={submitEmail}
            busy={busy}
          />
        </>
      )}

      {step === "confirm" && (
        <>
          <Text style={styles.body}>
            We emailed a confirmation link to{" "}
            <Text style={styles.strong}>{user?.new_email}</Text>.{" "}
            {Platform.OS === "web"
              ? " Open it in this browser and you will land back here."
              : " Open the link, then come back to the app and tap the button below."}
          </Text>
          <Button
            label="I've confirmed my email"
            onPress={() =>
              run(
                checkConfirmed,
                "Not confirmed yet. Check your inbox and spam folder, then try again.",
              )
            }
            busy={busy}
          />
          <Button
            label="Resend the link"
            variant="secondary"
            onPress={resend}
            disabled={busy || resendLocked || !user?.new_email}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setOverride("email")}
            style={styles.linkButton}
          >
            <Text style={styles.link}>Use a different email</Text>
          </Pressable>
        </>
      )}

      {step === "password" && (
        <>
          <Text style={styles.body}>
            Email confirmed: <Text style={styles.strong}>{user?.email}</Text>.
            Last step: pick a password so you can sign in on any device.
          </Text>
          <Text style={styles.label}>Password (at least 8 characters)</Text>
          <TextInput
            style={styles.input}
            secureTextEntry
            autoComplete="new-password"
            value={password}
            onChangeText={setPasswordText}
            onSubmitEditing={submitPassword}
            accessibilityLabel="New password"
          />
          <Button
            label="Save my account"
            onPress={submitPassword}
            busy={busy}
          />
        </>
      )}

      {step === "done" && (
        <>
          <Text style={styles.done}>🎉 You&apos;re all set</Text>
          <Text style={styles.body}>
            Signed in as <Text style={styles.strong}>{user?.email}</Text>. Sign
            in with that email and password on any device to pick up where you
            left off.
          </Text>
          <Button
            label="Back to learning"
            onPress={() => router.replace("/")}
          />
        </>
      )}

      {note && <Text style={styles.note}>{note}</Text>}
      {error && (
        <Text
          style={styles.error}
          accessibilityLiveRegion="polite"
          role="alert"
        >
          {error}
        </Text>
      )}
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
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  back: {
    alignSelf: "flex-start",
    paddingVertical: 6,
    marginBottom: 12,
  },
  muted: {
    color: colors.muted,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: colors.primary,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    lineHeight: 22,
    color: colors.muted,
  },
  stepLabel: {
    marginTop: 20,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.primary,
  },
  label: {
    marginTop: 16,
    marginBottom: 8,
    fontWeight: "700",
    color: colors.text,
  },
  input: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  body: {
    marginTop: 16,
    fontSize: 16,
    lineHeight: 23,
    color: colors.text,
  },
  strong: {
    fontWeight: "700",
    color: colors.text,
  },
  done: {
    marginTop: 24,
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
  },
  linkButton: {
    alignSelf: "center",
    padding: 12,
  },
  link: {
    color: colors.muted,
    textDecorationLine: "underline",
  },
  note: {
    marginTop: 12,
    color: colors.muted,
  },
  error: {
    marginTop: 12,
    color: colors.danger,
  },
});
