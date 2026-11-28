import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface ComposerProps {
  value: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  sending: boolean;
  disabled?: boolean;
  /** Seconds left on an AI_RATE_LIMITED cooldown; 0 means none. */
  cooldownSeconds?: number;
}

export function Composer({ value, onChangeText, onSend, sending, disabled, cooldownSeconds = 0 }: ComposerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const coolingDown = cooldownSeconds > 0;
  const canSend = !disabled && !coolingDown && !!value.trim();

  const handleSend = () => {
    if (!canSend) return;
    onSend();
  };

  return (
    <View style={styles.container}>
      <View style={[styles.pill, { backgroundColor: colors.paperMuted, borderColor: colors.border, opacity: disabled ? 0.6 : 1 }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={disabled ? "You're out of credits this month" : 'Ask anything about African agriculture…'}
          placeholderTextColor={colors.icon}
          editable={!disabled}
          multiline
          style={[styles.input, { color: colors.ink }]}
          accessibilityLabel="Message"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={coolingDown ? `Send, available in ${cooldownSeconds} seconds` : 'Send'}
          onPress={handleSend}
          disabled={!canSend || sending}
          style={[styles.sendButton, { backgroundColor: colors.field, opacity: canSend ? 1 : 0.4 }]}
        >
          {sending ? <ActivityIndicator size="small" color="#fff" /> : <IconSymbol name="paperplane.fill" size={18} color="#fff" />}
        </Pressable>
      </View>
      <Text style={[styles.disclaimer, { color: colors.icon }]}>
        {coolingDown ? `You can send again in ${cooldownSeconds}s.` : 'Ask ADZA can make mistakes. Verify important information.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.xs,
    paddingVertical: Spacing.xs,
    minHeight: 52,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    fontSize: 16,
    paddingVertical: Spacing.sm,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.xs,
  },
  disclaimer: {
    fontSize: 12,
    textAlign: 'center',
  },
});
