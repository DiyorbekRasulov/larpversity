import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Text, TextInput } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import type { Difficulty } from '@/lib/types';

export const LEVELS: { value: Difficulty; label: string; detail: string }[] = [
  { value: 'beginner', label: 'Beginner', detail: 'New to coding, or just curious' },
  { value: 'intermediate', label: 'Intermediate', detail: 'Took a few CS classes or built some projects' },
  { value: 'advanced', label: 'Advanced', detail: 'Prepping for internship or new grad interviews' },
  { value: 'master', label: 'Master', detail: 'Working engineer, or aiming for quant and senior roles' },
];

export const NAME_MAX = 24;

export function validateDisplayName(raw: string): string | null {
  const name = raw.trim();
  return name.length >= 1 && name.length <= NAME_MAX ? name : null;
}

type Props = {
  title: string;
  subtitle: string;
  submitLabel: string;
  initialName?: string;
  initialLevel?: Difficulty;
  /** Set onboarded_at on save (first-time setup only). */
  markOnboarded?: boolean;
  onSaved?: () => void;
  header?: ReactNode;
  footer?: ReactNode;
};

export function ProfileForm({
  title,
  subtitle,
  submitLabel,
  initialName = '',
  initialLevel = 'beginner',
  markOnboarded = false,
  onSaved,
  header,
  footer,
}: Props) {
  const { session } = useAuth();
  const { refresh } = useProfile();
  const [name, setName] = useState(initialName);
  const [level, setLevel] = useState<Difficulty>(initialLevel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const displayName = validateDisplayName(name);
    if (!displayName) {
      setError(`Pick a name between 1 and ${NAME_MAX} characters.`);
      return;
    }
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const changes: Record<string, string> = { display_name: displayName, skill_level: level };
      if (markOnboarded) changes.onboarded_at = new Date().toISOString();
      const { error } = await supabase.from('profiles').update(changes).eq('id', session.user.id);
      if (error) {
        setError(error.message);
        return;
      }
      await refresh();
      onSaved?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {header}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <Text style={styles.label}>What should we call you?</Text>
      <TextInput
        style={styles.input}
        placeholder="Display name"
        placeholderTextColor={colors.muted}
        maxLength={NAME_MAX}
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
      <Button label={submitLabel} onPress={save} busy={busy} />
      {footer}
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
    fontFamily: fonts.hand,
    color: colors.text,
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
    fontFamily: fonts.bold,
    color: colors.text,
  },
  input: {
    padding: 14,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  option: {
    padding: 14,
    marginBottom: 10,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
  },
  optionTitle: {
    color: colors.text,
    fontFamily: fonts.bold,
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
