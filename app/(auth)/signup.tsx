import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { Banner } from '@/components/ui/Banner';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { CountryPicker } from '@/components/ui/CountryPicker';
import { Logo } from '@/components/ui/Logo';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { signup } from '@/lib/api/auth';
import { applyFieldErrors, describeError } from '@/lib/api/errorMessages';
import { signupSchema, type SignupFormValues } from '@/lib/validation/authSchemas';

export default function SignupScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [banner, setBanner] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '', country: '' },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setBanner(null);
    setSubmitting(true);
    try {
      await signup(values);
      router.replace({ pathname: '/(auth)/verify-pending', params: { email: values.email } });
    } catch (error) {
      if (!applyFieldErrors(error, setError)) setBanner(describeError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <BackButton />
      <Logo size={56} />
      <Text style={[styles.title, styles.centeredText, { color: colors.ink, fontFamily: Fonts.display }]}>
        Create your account
      </Text>
      <Text style={[styles.subtitle, styles.centeredText, { color: colors.icon }]}>
        Cited answers for African agriculture and food systems.
      </Text>

      {banner ? (
        <View style={styles.banner}>
          <Banner tone="error">{banner}</Banner>
        </View>
      ) : null}

      <View style={styles.form}>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextField
              label="Name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.name?.message}
              autoComplete="name"
              textContentType="name"
            />
          )}
        />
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
              textContentType="emailAddress"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <TextField
              label="Password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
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
          name="country"
          render={({ field }) => (
            <View>
              <CountryPicker value={field.value || null} onChange={field.onChange} error={errors.country?.message} />
              <Text style={[styles.notice, { color: colors.icon }]}>This can&apos;t be changed later.</Text>
            </View>
          )}
        />
        <Button label="Create account" onPress={handleSubmit(onSubmit)} loading={submitting} />
        <GoogleSignInButton />
      </View>

      <View style={styles.footer}>
        <Text style={{ color: colors.icon }}>Already have an account? </Text>
        <Link href="/(auth)/login" style={[styles.link, { color: colors.field }]}>
          Sign in
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centeredText: {
    textAlign: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginTop: Spacing.md,
  },
  subtitle: {
    fontSize: 17,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  banner: {
    marginBottom: Spacing.lg,
  },
  form: {
    gap: Spacing.lg,
  },
  notice: {
    fontSize: 13,
    marginTop: Spacing.xs,
  },
  link: {
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
});
