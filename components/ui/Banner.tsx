import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface BannerProps {
  tone?: 'error' | 'info' | 'success';
  children: React.ReactNode;
}

export function Banner({ tone = 'info', children }: BannerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const color = tone === 'error' ? colors.signal : tone === 'success' ? colors.field : colors.ledger;

  return (
    <View
      style={[styles.banner, { borderColor: color, backgroundColor: colors.paperMuted }]}
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
    >
      <Text style={[styles.text, { color: colors.ink }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1.5,
    borderRadius: Radii.md,
    padding: Spacing.md,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
});
