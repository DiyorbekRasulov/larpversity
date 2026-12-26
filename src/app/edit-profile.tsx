import { Pressable, StyleSheet } from 'react-native';

import { Loading } from '@/components/centered';
import { ProfileForm } from '@/components/profile-form';
import { Text } from '@/components/text';
import { colors } from '@/constants/theme';
import { goBack } from '@/lib/nav';
import { useProfile } from '@/lib/profile';

export default function EditProfile() {
  const { profile } = useProfile();
  if (!profile) return <Loading />;

  return (
    <ProfileForm
      header={
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
      }
      title="Edit profile"
      subtitle="Changing your level moves where the learning path starts. Lessons you finished stay finished."
      submitLabel="Save changes"
      initialName={profile.display_name ?? ''}
      initialLevel={profile.skill_level}
      onSaved={goBack}
    />
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginBottom: 12,
  },
  backText: {
    color: colors.muted,
    fontSize: 16,
  },
});
