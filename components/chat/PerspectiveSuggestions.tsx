import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PERSPECTIVE_CARDS } from '@/constants/perspectives';
import { PERSPECTIVE_QUESTIONS } from '@/constants/perspectiveQuestions';
import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { Perspective } from '@/lib/types/api';

interface PerspectiveSuggestionsProps {
  perspective: Perspective;
  onSelectQuestion: (question: string) => void;
  onChangePerspective?: () => void;
}

export function PerspectiveSuggestions({ perspective, onSelectQuestion, onChangePerspective }: PerspectiveSuggestionsProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const card = PERSPECTIVE_CARDS.find((c) => c.perspective === perspective);
  const questions = PERSPECTIVE_QUESTIONS[perspective];

  return (
    <View style={styles.container}>
      {onChangePerspective ? (
        <Pressable accessibilityRole="button" onPress={onChangePerspective} style={styles.backLink} hitSlop={8}>
          <Text style={[styles.backLinkLabel, { color: colors.ledger }]}>‹ Back to categories</Text>
        </Pressable>
      ) : null}

      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>{card?.title ?? perspective}</Text>
      <Text style={[styles.subtitle, { color: colors.icon }]}>Here are some questions you might want to ask:</Text>

      <View style={styles.list}>
        {questions.map((question) => (
          <Pressable
            key={question}
            accessibilityRole="button"
            accessibilityLabel={question}
            onPress={() => onSelectQuestion(question)}
            style={[styles.row, { backgroundColor: colors.paperMuted, borderColor: colors.border }]}
          >
            <Text style={[styles.rowText, { color: colors.ink }]}>{question}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  backLink: {
    minHeight: 32,
    justifyContent: 'center',
  },
  backLinkLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
  },
  list: {
    gap: Spacing.sm,
  },
  row: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    minHeight: 48,
    justifyContent: 'center',
  },
  rowText: {
    fontSize: 15,
    lineHeight: 21,
  },
});
