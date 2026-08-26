import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Screens in (auth)/(onboarding) hide the native header, so this fills in "go back". */
export function BackButton() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  // canGoBack() can change after mount (e.g. once the router's history settles), so track it
  // as state rather than reading it once during render.
  const [canGoBack, setCanGoBack] = useState(false);

  useEffect(() => {
    setCanGoBack(router.canGoBack());
  }, []);

  if (!canGoBack) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={() => router.back()}
      style={styles.button}
      hitSlop={8}
    >
      <Text style={[styles.label, { color: colors.field }]}>‹ Back</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
  },
  label: {
    fontSize: 17,
    fontWeight: '700',
  },
});
