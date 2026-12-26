import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';

// The "hello my name is" sticker. It says what you are today: on the landing
// page that's "an engineer", and on your profile it's your name and title.
export function NameBadge({
  greeting,
  name,
  detail,
  small,
}: {
  greeting: string;
  name: string;
  detail?: string;
  small?: boolean;
}) {
  return (
    <View style={[styles.badge, small && styles.badgeSmall]}>
      <Text style={[styles.hello, small && styles.helloSmall]}>HELLO</Text>
      <Text style={styles.greeting}>{greeting}</Text>
      <View style={[styles.paper, small && styles.paperSmall]}>
        <Text style={[styles.name, small && styles.nameSmall]} numberOfLines={2} adjustsFontSizeToFit>
          {name}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: '100%',
    maxWidth: 340,
    paddingTop: 12,
    paddingBottom: 16,
    borderRadius: 14,
    backgroundColor: colors.primary,
    transform: [{ rotate: '-2deg' }],
  },
  badgeSmall: {
    maxWidth: 200,
    paddingTop: 6,
    paddingBottom: 9,
    borderRadius: 9,
  },
  helloSmall: {
    fontSize: 19,
    lineHeight: 23,
  },
  paperSmall: {
    marginTop: 5,
    minHeight: 56,
    paddingVertical: 4,
  },
  nameSmall: {
    fontSize: 26,
    lineHeight: 34,
  },
  hello: {
    fontFamily: fonts.bold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: 3,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  greeting: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  paper: {
    marginTop: 10,
    minHeight: 104,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  name: {
    fontFamily: fonts.hand,
    fontSize: 38,
    lineHeight: 46,
    color: colors.text,
    textAlign: 'center',
  },
  detail: {
    marginTop: 2,
    fontSize: 16,
    color: colors.muted,
    textAlign: 'center',
  },
});
