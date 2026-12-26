import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { fonts } from '@/constants/theme';

// React Native has no app-wide default font, so every screen uses these.
export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={[styles.base, style]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({
  base: {
    fontFamily: fonts.body,
  },
});
