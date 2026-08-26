import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';

import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { Banner } from '@/components/ui/Banner';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { login } from '@/lib/api/auth';
import { applyFieldErrors, describeError } from '@/lib/api/errorMessages';
import { useSession } from '@/lib/auth/SessionContext';
import { loginSchema, type LoginFormValues } from '@/lib/validation/authSchemas';

export default function LoginScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { applyAuth } = useSession();
  const { verified } = useLocalSearchParams<{ verified?: string }>();
  const [banner, setBanner] = useState<string | null>(null);
  const [bannerTone, setBannerTone] = useState<'error' | 'success'>('error');

  useEffect(() => {
    if (verified === '1') {
      setBanner('Email verified — sign in to continue.');
      setBannerTone('success');
    }
  }, [verified]);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values: LoginFormValues) => {
    setBanner(null);
    setSubmitting(true);
    try {
      const auth = await login(values);
      await applyAuth(auth);
    } catch (error) {
      if (!applyFieldErrors(error, setError)) {
        setBannerTone('error');
        setBanner(describeError(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll>
      <BackButton />
      <Logo />
      <Text style={[styles.title, styles.centeredText, { color: colors.ink, fontFamily: Fonts.display }]}>
        Welcome back
      </Text>
      <Text style={[styles.subtitle, styles.centeredText, { color: colors.icon }]}>Sign in to keep researching.</Text>

      {banner ? (
        <View style={styles.banner}>
          <Banner tone={bannerTone}>{banner}</Banner>
        </View>
      ) : null}

      <View style={styles.form}>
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
              secureTextEntry
              autoComplete="password"
              textContentType="password"
            />
          )}
        />
        <Link href="/(auth)/forgot-password" style={[styles.link, { color: colors.ledger }]}>
          Forgot password?
        </Link>
        <Button label="Sign in" onPress={handleSubmit(onSubmit)} loading={submitting} />
        <GoogleSignInButton />
      </View>

      <View style={styles.footer}>
        <Text style={{ color: colors.icon }}>New here? </Text>
        <Link href="/(auth)/signup" style={[styles.link, { color: colors.field }]}>
          Create an account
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
