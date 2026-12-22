import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { Centered, Loading } from '@/components/centered';
import { colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ProfileProvider, useProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';

function RootNavigator() {
  const { session, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading, error: profileError, refresh } = useProfile();

  if (authLoading || (session && profileLoading)) {
    return <Loading />;
  }

  // Don't guess whether someone is new when their profile couldn't load
  // (offline, or the free database waking up). Let them retry.
  if (session && !profile) {
    return (
      <Centered>
        <Text style={styles.title}>Couldn&apos;t load your profile</Text>
        <Text style={styles.body}>{profileError ?? 'Your account was not found.'}</Text>
        <Button label="Try again" onPress={refresh} />
        <Button label="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
      </Centered>
    );
  }

  const signedIn = !!session;
  const onboarded = !!profile?.onboarded_at;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="practice/[track]" />
        <Stack.Screen name="lesson/[node]/[index]" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="library" />
        <Stack.Screen name="save-progress" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

const TITLE = 'Larpversity: learn to talk like an engineer';
const DESCRIPTION =
  'A Duolingo-style app for computer science, from your first variable to the pointer and system design questions asked in big tech and quant interviews.';

export default function RootLayout() {
  return (
    <AuthProvider>
      {/* Page title and link previews for the web build. */}
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta name="theme-color" content="#0F172A" />
      </Head>
      <ProfileProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </ProfileProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    marginTop: 8,
    marginBottom: 8,
    color: colors.muted,
    textAlign: 'center',
  },
});
