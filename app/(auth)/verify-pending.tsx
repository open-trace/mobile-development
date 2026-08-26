import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { resendVerification } from '@/lib/api/auth';
import { describeError } from '@/lib/api/errorMessages';

const COOLDOWN_SECONDS = 60;

export default function VerifyPendingScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<'success' | 'error'>('success');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startCooldown = () => {
    setCooldown(COOLDOWN_SECONDS);
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleResend = async () => {
    if (!email) return;
    setSending(true);
    setMessage(null);
    try {
      await resendVerification(email);
      setMessageTone('success');
      setMessage('Verification email sent.');
      startCooldown();
    } catch (error) {
      setMessageTone('error');
      setMessage(describeError(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Check your inbox</Text>
      <Text style={[styles.body, { color: colors.icon }]}>
        We sent a verification link to {email ?? 'your email'}. Open it on this device to verify —
        or paste the code below if the link doesn&apos;t open the app.
      </Text>

      {message ? (
        <View style={styles.banner}>
          <Banner tone={messageTone}>{message}</Banner>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend email'}
          onPress={handleResend}
          loading={sending}
          disabled={cooldown > 0 || !email}
          variant="outline"
        />
        <Button label="I have a code" onPress={() => router.push('/(auth)/verify-email')} variant="secondary" />
      </View>

      <Link href="/(auth)/login" style={[styles.link, { color: colors.field }]}>
        Back to sign in
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  body: {
    fontSize: 17,
    lineHeight: 24,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  banner: {
    marginBottom: Spacing.lg,
  },
  actions: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  link: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
