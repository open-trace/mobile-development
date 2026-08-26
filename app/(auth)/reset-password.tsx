import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { resetPassword } from '@/lib/api/auth';
import { describeError } from '@/lib/api/errorMessages';
import { resetPasswordSchema, type ResetPasswordFormValues } from '@/lib/validation/authSchemas';

export default function ResetPasswordScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { token: linkToken } = useLocalSearchParams<{ token?: string; requested?: string }>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: '', password: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (linkToken) setValue('token', linkToken);
  }, [linkToken, setValue]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setSubmitting(true);
    setError(null);
    try {
      await resetPassword({ token: values.token, newPassword: values.password });
      router.replace({ pathname: '/(auth)/login', params: { reset: '1' } });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>Set a new password</Text>
      <Text style={[styles.body, { color: colors.icon }]}>
        Paste the code from your reset email — it expires after an hour.
      </Text>

      {error ? (
        <View style={styles.banner}>
          <Banner tone="error">{error}</Banner>
        </View>
      ) : null}

      <View style={styles.form}>
        <Controller
          control={control}
          name="token"
          render={({ field }) => (
            <TextField
              label="Reset code"
              value={field.value}
              onChangeText={field.onChange}
              error={errors.token?.message}
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <TextField
              label="New password"
              value={field.value}
              onChangeText={field.onChange}
              error={errors.password?.message}
              hint="At least 8 characters, with an uppercase letter, a lowercase letter, and a number."
              secureTextEntry
              autoComplete="password-new"
              textContentType="newPassword"
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field }) => (
            <TextField
              label="Confirm new password"
              value={field.value}
              onChangeText={field.onChange}
              error={errors.confirmPassword?.message}
              secureTextEntry
              autoComplete="password-new"
              textContentType="newPassword"
            />
          )}
        />
        <Button label="Reset password" onPress={handleSubmit(onSubmit)} loading={submitting} />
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
  form: {
    gap: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  link: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
