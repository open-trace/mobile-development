import { useState } from 'react';
import { Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Banner } from '@/components/ui/Banner';
import { describeError } from '@/lib/api/errorMessages';
import { googleAuth } from '@/lib/api/auth';
import { GoogleSignInCancelledError, isGoogleSignInAvailable, signInWithGoogle } from '@/lib/auth/googleSignIn';
import { useSession } from '@/lib/auth/SessionContext';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function GoogleSignInButton() {
  const { applyAuth } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];

  if (!isGoogleSignInAvailable) {
    return (
      <Banner tone="info">
        Google sign-in isn&apos;t configured for this build yet. Use email and password below.
      </Banner>
    );
  }

  const handlePress = async () => {
    setError(null);
    setLoading(true);
    try {
      const idToken = await signInWithGoogle();
      const auth = await googleAuth({ idToken });
      await applyAuth(auth);
      // Navigation guard routes to country/plan/chats automatically based on the new session.
    } catch (err) {
      if (!(err instanceof GoogleSignInCancelledError)) {
        setError(describeError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button label="Continue with Google" variant="outline" onPress={handlePress} loading={loading} />
      {error ? <Text style={{ color: colors.signal, marginTop: 8 }}>{error}</Text> : null}
    </>
  );
}
