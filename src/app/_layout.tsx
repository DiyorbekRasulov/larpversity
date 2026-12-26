import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Centered, Loading } from '@/components/centered';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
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
      <Stack.Protected guard={signedIn && onboarded} redirectTo={signedIn ? 'onboarding' : '(auth)/sign-in'}>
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
      {/* Open to everyone, so a shared link works without an account. */}
      <Stack.Screen name="meeting/[id]" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.body]: require('../../assets/fonts/AtkinsonHyperlegibleNext400Regular.ttf'),
    [fonts.bold]: require('../../assets/fonts/AtkinsonHyperlegibleNext700Bold.ttf'),
    [fonts.hand]: require('../../assets/fonts/ShantellSans700Bold.ttf'),
    [fonts.mono]: require('../../assets/fonts/SplineSansMono500Medium.ttf'),
  });
  // Browsers swap the fonts in as they arrive. Phones need them first.
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  return (
    <AuthProvider>
      <ProfileProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </ProfileProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    fontFamily: fonts.hand,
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
