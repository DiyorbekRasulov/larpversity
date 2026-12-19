import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { Difficulty } from '@/lib/types';

const LEVELS: { value: Difficulty; label: string; detail: string }[] = [
  { value: 'beginner', label: 'Beginner', detail: 'New to coding, or just curious' },
  { value: 'intermediate', label: 'Intermediate', detail: 'Took a few CS classes or built some projects' },
  { value: 'advanced', label: 'Advanced', detail: 'Prepping for internship or new grad interviews' },
  { value: 'master', label: 'Master', detail: 'Working engineer, or aiming for quant and senior roles' },
];

export default function Onboarding() {
  const { session } = useAuth();
  const { refresh } = useProfile();
  const [name, setName] = useState('');
  const [level, setLevel] = useState<Difficulty>('beginner');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    const displayName = name.trim();
    if (displayName.length < 1 || displayName.length > 24) {
      setError('Pick a name between 1 and 24 characters.');
      return;
    }
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ display_name: displayName, skill_level: level, onboarded_at: new Date().toISOString() })
        .eq('id', session.user.id);
      if (error) setError(error.message);
      else await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Welcome to Larpversity</Text>
      <Text style={styles.subtitle}>Two quick questions so your lessons start at the right level.</Text>

      <Text style={styles.label}>What should we call you?</Text>
      <TextInput
        style={styles.input}
        placeholder="Display name"
        placeholderTextColor={colors.muted}
        maxLength={24}
        value={name}
        onChangeText={setName}
        accessibilityLabel="Display name"
      />

      <Text style={styles.label}>How much CS do you already know?</Text>
      {LEVELS.map((option) => {
        const selected = option.value === level;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => setLevel(option.value)}
            style={StyleSheet.flatten([styles.option, selected && styles.optionSelected])}
          >
            <Text style={styles.optionTitle}>
              {selected ? '● ' : '○ '}
              {option.label}
            </Text>
            <Text style={styles.optionDetail}>{option.detail}</Text>
          </Pressable>
        );
      })}

      {error && <Text style={styles.error}>{error}</Text>}
      <Button label="Start learning" onPress={finish} busy={busy} />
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
    paddingTop: 64,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.primary,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    color: colors.muted,
  },
  label: {
    marginTop: 28,
    marginBottom: 10,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  input: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  option: {
    padding: 14,
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
  },
  optionTitle: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 16,
  },
  optionDetail: {
    marginTop: 2,
    color: colors.muted,
  },
  error: {
    marginTop: 12,
    color: colors.danger,
  },
});
