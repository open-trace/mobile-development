import { StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { UsageInfo } from '@/lib/types/api';

/**
 * Driven only by usage.usagePercent/remainingPercent/isUnlimited — never raw token counts,
 * never a computed "messages remaining" (CLAUDE.md §6/§10). Text equivalent, not just a bar.
 */
export function UsageMeterBar({ usage }: { usage: UsageInfo }) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];

  if (usage.isUnlimited) {
    return (
      <View style={styles.container}>
        <Text style={[styles.label, { color: colors.icon, fontFamily: Fonts.mono }]}>
          Unlimited — fair use applies
        </Text>
      </View>
    );
  }

  const pct = Math.max(0, Math.min(100, Math.round(usage.usagePercent)));
  const low = usage.remainingPercent <= 10;
  const carriedOverCreditsExhausted = usage.usageCreditsLimit != null && (usage.usageCreditsUsed ?? 0) >= usage.usageCreditsLimit;

  return (
    <View style={styles.container} accessibilityLabel={`${pct} percent of monthly credits used`}>
      <View style={[styles.track, { backgroundColor: colors.paperMuted, borderColor: colors.border }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: low ? colors.signal : colors.harvest }]} />
      </View>
      <Text style={[styles.label, { color: colors.icon, fontFamily: Fonts.mono }]}>{pct}% of monthly credits used</Text>
      {carriedOverCreditsExhausted ? (
        <Text style={[styles.label, { color: colors.signal }]}>No credits remain. Credits carried over from your previous plan are included in this total.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  track: {
    height: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  label: {
    fontSize: 12,
  },
});
