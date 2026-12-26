import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Centered } from '@/components/centered';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';

export default function NotFound() {
  return (
    <Centered>
      <Text style={styles.title}>404: page not found</Text>
      <Text style={styles.body}>Even senior engineers mistype URLs.</Text>
      <Button label="Go home" onPress={() => router.replace('/')} />
    </Centered>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    fontFamily: fonts.hand,
    color: colors.text,
  },
  body: {
    marginTop: 8,
    marginBottom: 8,
    color: colors.muted,
  },
});
