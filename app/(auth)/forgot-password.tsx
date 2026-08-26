import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { forgotPassword } from '@/lib/api/auth';
import { describeError } from '@/lib/api/errorMessages';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/lib/validation/authSchemas';

export default function ForgotPasswordScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setSubmitting(true);
    setError(null);
    try {
      await forgotPassword(values.email);
      // Backend always returns the same generic message whether or not the email exists —
      // the copy here must not imply we confirmed the account exists.
      router.replace({ pathname: '/(auth)/reset-password', params: { requested: '1' } });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Reset your password</Text>
      <Text style={[styles.body, { color: colors.icon }]}>
        Enter your email and, if there&apos;s an account, we&apos;ll send a reset link.
      </Text>

      {error ? (
        <View style={styles.banner}>
          <Banner tone="error">{error}</Banner>
        </View>
      ) : null}

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
        )}
      />
      <Button label="Send reset link" onPress={handleSubmit(onSubmit)} loading={submitting} style={styles.submit} />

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
