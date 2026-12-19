import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Track } from '@/lib/types';

export default function Home() {
  const { session } = useAuth();
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('tracks')
      .select('*')
      .order('sort_order')
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setTracks(data);
      });
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Larpversity</Text>
      <Text style={styles.tagline}>Pick a track and start practicing.</Text>

      {error && <Text style={styles.error}>{error}</Text>}
      {!tracks && !error && <ActivityIndicator color={colors.primary} style={styles.spinner} />}

      {tracks?.map((track) => (
        <Link key={track.id} href={{ pathname: '/practice/[track]', params: { track: track.id } }} asChild>
          <Pressable style={styles.card}>
            <Text style={styles.cardTitle}>{track.name}</Text>
            <Text style={styles.cardBody}>{track.description}</Text>
          </Pressable>
        </Link>
      ))}

      <View style={styles.footer}>
        <Text style={styles.muted}>Signed in as {session?.user.email}</Text>
        <Pressable style={styles.button} onPress={() => supabase.auth.signOut()}>
          <Text style={styles.buttonText}>Sign out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 64,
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
  spinner: {
    marginTop: 32,
  },
  error: {
    color: colors.danger,
    marginBottom: 16,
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
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  muted: {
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
