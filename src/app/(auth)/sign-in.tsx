import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { colors } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { validateCredentials } from '@/lib/validate';

type Mode = 'sign-in' | 'sign-up';

export default function SignIn() {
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

  // Lets people try the app without an email. Needs "Allow anonymous sign-ins"
  // turned on in Supabase (Authentication > Sign In / Providers).
  async function tryAsGuest() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) setMessage(error.message);
    setBusy(false);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Larpversity</Text>
      <Text style={styles.subtitle}>
        {mode === 'sign-in' ? 'Welcome back' : 'Create your account'}
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        accessibilityLabel="Email"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        accessibilityLabel="Password"
        placeholderTextColor={colors.muted}
        secureTextEntry
        autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={submit}
      />

      {message && <Text style={styles.message}>{message}</Text>}

      <Button label={mode === 'sign-in' ? 'Sign in' : 'Sign up'} onPress={submit} busy={busy} />
      <Button label="Try it without an account" variant="secondary" onPress={tryAsGuest} disabled={busy} />

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
          setMessage(null);
        }}
      >
        <Text style={styles.switch}>
          {mode === 'sign-in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 24,
    fontSize: 16,
    color: colors.muted,
    textAlign: 'center',
  },
  input: {
    marginBottom: 12,
    padding: 14,
    borderRadius: 8,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  message: {
    marginBottom: 12,
    color: colors.text,
    textAlign: 'center',
  },
  switch: {
    marginTop: 16,
    color: colors.muted,
    textAlign: 'center',
  },
});
