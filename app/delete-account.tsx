import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { describeError } from '@/lib/api/errorMessages';
import { deleteAccount } from '@/lib/api/users';
import { signInWithGoogle } from '@/lib/auth/googleSignIn';
import { useSession } from '@/lib/auth/SessionContext';

export default function DeleteAccountScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { logout } = useSession();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finishDeletion = async () => {
    // The account no longer exists server-side; clear the local session regardless of
    // what /auth/logout returns (SessionContext.logout already tolerates that failure).
    await logout();
    router.replace('/(auth)/login');
  };

  const confirmAndDelete = (run: () => Promise<unknown>) => {
    Alert.alert(
      'Delete your account?',
      'Deleting your account cancels your subscription immediately. Your account, chats, and any remaining account credit are permanently removed. This cannot be undone.',
      [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSubmitting(true);
          setError(null);
          try {
            await run();
            await finishDeletion();
          } catch (err) {
            setError(describeError(err));
          } finally {
            setSubmitting(false);
          }
        },
      },
      ],
    );
  };

  const handlePasswordDelete = () => {
    if (!password) {
      setError('Enter your password to confirm.');
      return;
    }
    confirmAndDelete(() => deleteAccount({ password }));
  };

  const handleGoogleDelete = () => {
    confirmAndDelete(async () => {
      const idToken = await signInWithGoogle();
      await deleteAccount({ idToken });
    });
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Delete account</Text>
      <Text style={[styles.body, { color: colors.icon }]}>
        This can&apos;t be undone. All your chats and account data will be permanently removed.
      </Text>

      {error ? (
        <View style={styles.banner}>
          <Banner tone="error">{error}</Banner>
        </View>
      ) : null}

      <View style={styles.form}>
        <TextField label="Confirm with your password" value={password} onChangeText={setPassword} secureTextEntry />
        <Button label="Delete with password" variant="danger" onPress={handlePasswordDelete} loading={submitting} />
        <Text style={[styles.orText, { color: colors.icon }]}>Google-only account?</Text>
        <Button label="Confirm with Google and delete" variant="outline" onPress={handleGoogleDelete} loading={submitting} />
      </View>

      <Button label="Cancel" variant="outline" onPress={() => router.back()} style={styles.cancel} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  banner: {
    marginBottom: Spacing.lg,
  },
  form: {
    gap: Spacing.lg,
  },
  orText: {
    fontSize: 14,
    textAlign: 'center',
  },
  cancel: {
    marginTop: Spacing.xl,
  },
});
