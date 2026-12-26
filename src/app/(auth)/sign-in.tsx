import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';

import { BeatView } from '@/components/beat-view';
import { Button } from '@/components/button';
import { MeetingList } from '@/components/meeting-list';
import { NameBadge } from '@/components/name-badge';
import { Text, TextInput } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { CONCEPTS, CONCEPT_TRACKS } from '@/lib/concepts';
import { meetingById, type Reply } from '@/lib/meetings';
import { supabase } from '@/lib/supabase';
import { validateCredentials } from '@/lib/validate';

type Mode = 'sign-in' | 'sign-up';

// The front door: what this is, one question you can answer right now, and
// the sign-in form for people who already have an account.
export default function Landing() {
  const wide = useWindowDimensions().width >= 900;
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Lets people try the app without an email. Needs "Allow anonymous sign-ins"
  // turned on in Supabase (Authentication > Sign In / Providers).
  async function tryAsGuest() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) setMessage(error.message);
    setBusy(false);
  }

  const pitch = (
    <View>
      <Text style={styles.body}>
        Learn what the words mean, then practice saying them to people who will notice if you&apos;re making it up. It
        starts at “what is a variable” and ends at quant interviews.
      </Text>
      <Button label="Start learning, no account needed" onPress={tryAsGuest} busy={busy} />
      {message && <Text style={styles.message}>{message}</Text>}
    </View>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.bar}>
        <Text style={styles.wordmark}>Larpversity</Text>
        <Pressable accessibilityRole="button" onPress={() => setFormOpen(!formOpen)} hitSlop={8}>
          <Text style={styles.link}>{formOpen ? 'Close' : 'Sign in'}</Text>
        </Pressable>
      </View>

      {formOpen && <SignInForm />}

      {/* Phones get the question before the pitch, so it's on the first screen. */}
      <View style={[styles.hero, wide && styles.heroWide]}>
        <View style={wide && styles.half}>
          <NameBadge greeting="I am definitely" name="an engineer" small={!wide} />
          <Text style={[styles.headline, !wide && styles.headlineSmall]} accessibilityRole="header">
            Talk like an engineer until you are one.
          </Text>
          {wide && pitch}
        </View>
        <View style={[styles.demo, wide && styles.half]}>
          <TryOne />
        </View>
        {!wide && pitch}
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Six meetings you are not ready for
      </Text>
      <Text style={styles.body}>Four at work and two interviews. All of them are open, no sign-up.</Text>
      <View style={styles.meetings}>
        <MeetingList />
      </View>

      <Text style={styles.section}>Then learn it properly</Text>
      <Text style={styles.body}>
        {CONCEPTS.length} short cards across {CONCEPT_TRACKS.length} subjects, each with a definition, an example and a
        line to say out loud. The quizzes are graded on the server, so your XP is honest even when you aren&apos;t.
      </Text>
    </ScrollView>
  );
}

// The first question of the standup, playable right on the page.
function TryOne() {
  const meeting = meetingById('standup')!;
  const beat = meeting.beats[1];
  const [picked, setPicked] = useState<Reply | null>(null);
  return (
    <View>
      <Text style={styles.scene}>It&apos;s your second day. You&apos;re in the standup.</Text>
      <BeatView meeting={meeting} beat={beat} picked={picked} onPick={setPicked} />
      {picked && (
        <Button
          label="Sit through the whole standup"
          variant="secondary"
          onPress={() => router.push({ pathname: '/meeting/[id]', params: { id: meeting.id } })}
        />
      )}
    </View>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const problem = validateCredentials(email, password);
    if (problem) {
      setMessage(problem);
      return;
    }

    setBusy(true);
    setMessage(null);
    const credentials = { email: email.trim(), password };
    if (mode === 'sign-in') {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) setMessage(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp(credentials);
      if (error) setMessage(error.message);
      else if (!data.session) setMessage('Check your email to confirm your account.');
    }
    setBusy(false);
  }

  return (
    <View style={styles.form}>
      <Text style={styles.formTitle}>{mode === 'sign-in' ? 'Welcome back' : 'Create your account'}</Text>
      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Password"
        secureTextEntry
        autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
      />

      {message && <Text style={styles.message}>{message}</Text>}
      <Button label={mode === 'sign-in' ? 'Sign in' : 'Create account'} onPress={submit} busy={busy} />
      <Pressable
        accessibilityRole="button"
        style={styles.switch}
        onPress={() => {
          setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
          setMessage(null);
        }}
      >
        <Text style={styles.link}>
          {mode === 'sign-in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  page: {
    padding: 24,
    // Room for the status bar on phones.
    paddingTop: Platform.OS === 'web' ? 24 : 56,
    paddingBottom: 96,
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wordmark: {
    fontFamily: fonts.hand,
    fontSize: 22,
    color: colors.text,
  },
  link: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  hero: {
    marginTop: 28,
    gap: 28,
  },
  heroWide: {
    marginTop: 64,
    flexDirection: 'row',
    gap: 72,
  },
  half: {
    flex: 1,
  },
  headline: {
    marginTop: 32,
    marginBottom: 14,
    fontFamily: fonts.hand,
    fontSize: 40,
    lineHeight: 48,
    color: colors.text,
  },
  headlineSmall: {
    marginTop: 20,
    marginBottom: 0,
    fontSize: 30,
    lineHeight: 38,
  },
  body: {
    marginBottom: 12,
    maxWidth: 560,
    fontSize: 18,
    lineHeight: 27,
    color: colors.text,
  },
  demo: {
    paddingTop: 8,
  },
  scene: {
    marginBottom: 18,
    fontSize: 16,
    color: colors.muted,
  },
  section: {
    marginTop: 72,
    marginBottom: 8,
    fontFamily: fonts.hand,
    fontSize: 30,
    lineHeight: 38,
    color: colors.text,
  },
  meetings: {
    marginTop: 12,
    maxWidth: 720,
  },
  form: {
    marginTop: 20,
    padding: 20,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'flex-end',
    borderWidth: 1.5,
    borderColor: colors.text,
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  formTitle: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.text,
  },
  label: {
    marginTop: 14,
    marginBottom: 4,
    color: colors.text,
  },
  input: {
    padding: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.muted,
    color: colors.text,
    fontSize: 16,
  },
  message: {
    marginTop: 12,
    color: colors.text,
  },
  switch: {
    marginTop: 14,
    alignSelf: 'center',
  },
});
