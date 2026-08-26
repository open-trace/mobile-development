import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { CountryPicker } from '@/components/ui/CountryPicker';
import { Screen } from '@/components/ui/Screen';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errorMessages';
import { getMe, setCountry } from '@/lib/api/users';
import { useSession } from '@/lib/auth/SessionContext';

/** Matches the live backend's PATCH /users/country error text — see docs/api.md. */
function isAlreadySetError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 400 && /already set/i.test(err.message);
}

export default function SelectCountryScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { updateUser, markCountryConfirmed } = useSession();
  const [country, setCountryValue] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    if (!country) {
      setError('Select your country to continue.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { user } = await setCountry(country);
      await updateUser(user);
      await markCountryConfirmed();
      // AuthGate re-evaluates automatically now that the country is confirmed.
    } catch (err) {
      if (isAlreadySetError(err)) {
        // This account already has a country on the backend — stop asking, and pick up
        // whatever else getMe returns while we're at it. Not an error from the user's view.
        try {
          const { user } = await getMe();
          await updateUser(user);
        } catch {
          // Best-effort only — markCountryConfirmed below is what actually unblocks the gate.
        }
        await markCountryConfirmed();
        return;
      }
      setError(describeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Where are you working from?</Text>
      <Text style={[styles.body, { color: colors.icon }]}>
        This sets your default currency and can&apos;t be changed later.
      </Text>

      {error ? (
        <View style={styles.banner}>
          <Banner tone="error">{error}</Banner>
        </View>
      ) : null}

      <CountryPicker value={country} onChange={setCountryValue} />
      <Button label="Continue" onPress={onSubmit} loading={submitting} style={styles.submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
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
    marginTop: Spacing.xl,
  },
});
