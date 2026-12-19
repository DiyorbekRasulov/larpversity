import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function Home() {
  const { session } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Larpversity</Text>
      <Text style={styles.tagline}>
        Talk like an engineer. Learn computer science one lesson at a time.
      </Text>
      <Text style={styles.muted}>Signed in as {session?.user.email}</Text>
      <Pressable style={styles.button} onPress={() => supabase.auth.signOut()}>
        <Text style={styles.buttonText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.primary,
  },
  tagline: {
    marginTop: 12,
    fontSize: 16,
    textAlign: 'center',
    color: colors.muted,
  },
  muted: {
    marginTop: 32,
    color: colors.muted,
  },
  button: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  buttonText: {
    color: colors.text,
    fontWeight: '600',
  },
});
