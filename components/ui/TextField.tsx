import { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { label, error, hint, style, ...rest },
  ref
) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.icon}
        style={[
          styles.input,
          { borderColor: error ? colors.signal : colors.border, color: colors.ink, backgroundColor: colors.paperMuted },
          style,
        ]}
        {...rest}
      />
      {hint && !error ? <Text style={[styles.hint, { color: colors.icon }]}>{hint}</Text> : null}
      {error ? (
        <Text style={[styles.error, { color: colors.signal }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    fontSize: 17,
  },
  hint: {
    fontSize: 13,
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
  },
});
