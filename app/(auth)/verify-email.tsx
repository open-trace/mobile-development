import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Screen, type ScreenState } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { verifyEmail } from '@/lib/api/auth';
import { describeError } from '@/lib/api/errorMessages';

export default function VerifyEmailScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { token: linkToken } = useLocalSearchParams<{ token?: string }>();
  const [manualToken, setManualToken] = useState('');
  const [state, setState] = useState<ScreenState>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async (token: string) => {
    if (!token.trim()) return;
    setState('loading');
    setError(null);
    try {
      await verifyEmail(token.trim());
      router.replace({ pathname: '/(auth)/login', params: { verified: '1' } });
    } catch (err) {
      setError(describeError(err));
      setState('idle');
    }
  };

  useEffect(() => {
    if (linkToken) submit(linkToken);
  }, [linkToken]);

  return (
    <Screen scroll state={state === 'loading' ? 'loading' : 'idle'}>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Verify your email</Text>
      <Text style={[styles.body, { color: colors.icon }]}>
        Paste the verification code from your email if it didn&apos;t open automatically.
      </Text>

      {error ? (
        <View style={styles.banner}>
          <Banner tone="error">{error}</Banner>
        </View>
      ) : null}

      <TextField
        label="Verification code"
        value={manualToken}
        onChangeText={setManualToken}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        label="Verify"
        onPress={() => submit(manualToken)}
        loading={state === 'loading'}
        disabled={!manualToken.trim()}
        style={styles.submit}
      />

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
  submit: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  link: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
