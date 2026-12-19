import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

export default function Home() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Larpversity</Text>
      <Text style={styles.tagline}>
        Talk like an engineer. Learn computer science one lesson at a time.
      </Text>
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
});
