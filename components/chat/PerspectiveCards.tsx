import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PERSPECTIVE_CARDS } from '@/constants/perspectives';
import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePerspectiveAccess } from '@/hooks/use-perspective-access';
import { WEB_ORIGIN } from '@/lib/api/client';
import type { Perspective } from '@/lib/types/api';

interface PerspectiveCardsProps {
  value: Perspective | null;
  onChange: (perspective: Perspective) => void;
}

export function PerspectiveCards({ value, onChange }: PerspectiveCardsProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { loading, lockedPerspective } = usePerspectiveAccess();

  useEffect(() => {
    if (lockedPerspective && value !== lockedPerspective) onChange(lockedPerspective);
  }, [lockedPerspective, value, onChange]);

  if (loading) return null;

  const cards = lockedPerspective
    ? PERSPECTIVE_CARDS.filter((c) => c.perspective === lockedPerspective)
    : PERSPECTIVE_CARDS;

  return (
    <View style={styles.container} accessibilityRole="radiogroup" accessibilityLabel="Perspective">
      {cards.map((card) => {
        const active = value === card.perspective;
        return (
          <Pressable
            key={card.perspective}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={card.title}
            onPress={() => onChange(card.perspective)}
            style={[
              styles.card,
              {
                backgroundColor: colors.paperMuted,
                borderColor: active ? colors.harvest : colors.border,
                borderWidth: active ? 2 : 1,
              },
            ]}
          >
            <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>{card.title}</Text>
            <Text style={[styles.description, { color: colors.icon }]}>{card.description}</Text>
          </Pressable>
        );
      })}

      {lockedPerspective ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Upgrade to unlock more perspectives"
          onPress={() => WebBrowser.openBrowserAsync(`${WEB_ORIGIN}/billing`)}
          style={styles.upgrade}
        >
          <Text style={[styles.upgradeText, { color: colors.field }]}>Upgrade to unlock the other perspectives</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  card: {
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
  },
  upgrade: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
