import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useOnlineStatus } from '@/hooks/use-online-status';

export type ScreenState = 'idle' | 'loading' | 'error' | 'empty';

interface ScreenProps {
  state?: ScreenState;
  errorMessage?: string;
  emptyMessage?: string;
  onRetry?: () => void;
  scroll?: boolean;
  contentContainerStyle?: ViewStyle;
  children: React.ReactNode;
}

/**
 * Shared loading / empty / error / offline shell. Every screen with async data routes through
 * this so no screen is ever silently blank — see CLAUDE.md §"No silent states" equivalent (§8/§9).
 */
export function Screen({
  state = 'idle',
  errorMessage,
  emptyMessage,
  onRetry,
  scroll = false,
  contentContainerStyle,
  children,
}: ScreenProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const online = useOnlineStatus();
  const lastAnnounced = useRef<string | null>(null);

  const offline = online === false;

  useEffect(() => {
    let message: string | null = null;
    if (offline) message = 'You are offline.';
    else if (state === 'loading') message = 'Loading.';
    else if (state === 'error') message = errorMessage ?? 'Something went wrong.';
    else if (state === 'empty') message = emptyMessage ?? 'Nothing here yet.';

    if (message && message !== lastAnnounced.current) {
      AccessibilityInfo.announceForAccessibility(message);
      lastAnnounced.current = message;
    }
  }, [offline, state, errorMessage, emptyMessage]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.paper }]} edges={['top', 'left', 'right']}>
      {offline ? (
        <View
          style={[styles.offlineBanner, { backgroundColor: colors.signal }]}
          accessibilityRole="alert"
          accessibilityLabel="You are offline"
        >
          <Text style={styles.offlineText}>You&apos;re offline — some things may not work.</Text>
        </View>
      ) : null}

      {state === 'loading' ? (
        <View style={styles.centered} accessibilityRole="progressbar" accessibilityLabel="Loading">
          <ActivityIndicator size="large" color={colors.field} />
        </View>
      ) : state === 'error' ? (
        <View style={styles.centered}>
          <Text style={[styles.stateText, { color: colors.ink }]} accessibilityRole="alert">
            {errorMessage ?? 'Something went wrong.'}
          </Text>
          {onRetry ? <Button label="Try again" onPress={onRetry} variant="outline" style={styles.retryButton} /> : null}
        </View>
      ) : state === 'empty' ? (
        <View style={styles.centered}>
          <Text style={[styles.stateText, { color: colors.ink }]}>{emptyMessage ?? 'Nothing here yet.'}</Text>
        </View>
      ) : scroll ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={[styles.content, contentContainerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.lg,
  },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.lg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  stateText: {
    fontSize: 17,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: Spacing.sm,
  },
  offlineBanner: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  offlineText: {
    color: '#ffffffd1',
    fontWeight: '600',
    textAlign: 'center',
  },
});
