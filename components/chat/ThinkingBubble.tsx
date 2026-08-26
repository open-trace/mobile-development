import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const WORDS = ['Thinking...', 
  'Analyzing your question...', 
  'Gathering sources...', 
  'Loading...', 
  'Almost there...', 
  'Just a moment...', 
  'Working on it...', 
  'Crunching numbers...', 
  'Formulating a response...',
  'Preparing your answer...', 
  'Analyzing context...',
  'Searching for the best answer...',
  'Reviewing available information...',
  'Organizing the response...',
  'Verifying details...',
  'Building a complete answer...',
  'Optimizing the response...',
  'Comparing possible solutions...',
  'Generating a response...',
  'Finalizing the answer...'];

/** Shown as a placeholder assistant bubble while a response is in flight. */
export function ThinkingBubble() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setIndex((i) => (i + 1) % WORDS.length), 1100);
    return () => clearInterval(interval);
  }, []);

  return (
    <View
      style={[styles.bubble, { backgroundColor: colors.paperMuted, borderColor: colors.border }]}
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${WORDS[index]}…`}
    >
      <Text style={[styles.text, { color: colors.icon }]}>{WORDS[index]}…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    alignSelf: 'flex-start',
    maxWidth: '70%',
  },
  text: {
    fontSize: 15,
    fontStyle: 'italic',
  },
});
