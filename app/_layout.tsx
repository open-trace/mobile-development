import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts as useIBMPlexMono, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import { useFonts as useManrope, Manrope_500Medium, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Redirect, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StripeProvider } from '@stripe/stripe-react-native';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuthDeepLink } from '@/hooks/use-auth-deep-link';
import { onGateBlocked } from '@/lib/api/authEvents';
import { queryClient } from '@/lib/api/queryClient';
import { STRIPE_PUBLISHABLE_KEY } from '@/lib/api/client';
import { isActive as fetchIsActive } from '@/lib/api/subscriptions';
import { SessionProvider, useSession } from '@/lib/auth/SessionContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, countryConfirmed, user } = useSession();
  const segments = useSegments();

  const topSegment = segments[0] as string | undefined;
  const secondSegment = segments[1] as string | undefined;
  const inAuthGroup = topSegment === '(auth)';
  const inOnboardingGroup = topSegment === '(onboarding)';
  const isShareRoute = topSegment === 'share';
  const isPrivacyRoute = topSegment === 'privacy';

  const subscriptionQuery = useQuery({
    queryKey: ['subscriptions', 'is-active'],
    queryFn: fetchIsActive,
    enabled: status === 'signedIn' && countryConfirmed,
    staleTime: 60_000,
  });

  // set after a 402 so the plan screen can show why the user is there
  const [subscriptionLapsed, setSubscriptionLapsed] = useState(false);
  const isActive = subscriptionQuery.data?.isActive;
  useEffect(() => {
    return onGateBlocked((gate) => {
      if (gate !== 'subscription') return;
      setSubscriptionLapsed(true);
      // gate 3 redirects only if is-active really comes back false
      void queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    });
  }, []);
  useEffect(() => {
    if (isActive || status === 'signedOut') setSubscriptionLapsed(false);
  }, [isActive, status]);

  // /share/[token], /privacy, and the (auth) group are exempt from every gate.
  if (isShareRoute || isPrivacyRoute) return <>{children}</>;

  if (status === 'loading') return null;

  if (status === 'signedOut') {
    if (!inAuthGroup) return <Redirect href="/(auth)/login" />;
    return <>{children}</>;
  }

  // Gate 2: country required (also covers a restored stale session missing a country).
  if (!countryConfirmed) {
    if (topSegment !== '(onboarding)' || secondSegment !== 'select-country') {
      return <Redirect href="/(onboarding)/select-country" />;
    }
    return <>{children}</>;
  }

  // Gate 3: active subscription (true for both "active" and "past_due").
  if (subscriptionQuery.isPending) return null;
  if (subscriptionQuery.data?.isActive === false) {
    if (topSegment !== '(onboarding)' || secondSegment !== 'select-plan') {
      return <Redirect href={subscriptionLapsed ? { pathname: '/(onboarding)/select-plan', params: { reason: 'inactive' } } : '/(onboarding)/select-plan'} />;
    }
    return <>{children}</>;
  }

  // Gate 4: Onboarding form required (termsAcceptedAt is null until onboarding is completed).
  if (!user?.termsAcceptedAt) {
    if (topSegment !== '(onboarding)' || secondSegment !== 'onboarding') {
      if (topSegment === '(onboarding)' && secondSegment === 'select-plan') {
        return <>{children}</>;
      }
      return <Redirect href={"/(onboarding)/onboarding" as any} />;
    }
    return <>{children}</>;
  }

  // Fully onboarded: don't let a signed-in, gated-clear user linger on auth/onboarding screens.
  // Chat is the app's home now — no tab bar, navigation happens through the sidebar (ChatDrawer).
  const changingPlan = inOnboardingGroup && secondSegment === 'select-plan' && subscriptionQuery.data?.isActive === true;
  if (inAuthGroup || (inOnboardingGroup && !changingPlan)) return <Redirect href="/chat/new" />;

  return <>{children}</>;
}

function RootLayoutNav({ fontsLoaded }: { fontsLoaded: boolean }) {
  const colorScheme = useColorScheme();
  const { status } = useSession();
  useAuthDeepLink();

  // Splash stays up until fonts are loaded AND the stored session has resolved,
  // so there's never a flash of the login screen for a signed-in user.
  const ready = fontsLoaded && status !== 'loading';
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthGate>
        <Stack>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="share/[token]" options={{ title: 'Shared chat' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="privacy" options={{ title: 'Privacy Policy' }} />
          <Stack.Screen name="delete-account" options={{ title: 'Delete account', presentation: 'modal' }} />
        </Stack>
      </AuthGate>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [manropeLoaded] = useManrope({ Manrope_500Medium, Manrope_700Bold });
  const [plexMonoLoaded] = useIBMPlexMono({ IBMPlexMono_500Medium });
  const fontsLoaded = manropeLoaded && plexMonoLoaded;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StripeProvider publishableKey={STRIPE_PUBLISHABLE_KEY} merchantIdentifier="merchant.com.askadza.app">
          <QueryClientProvider client={queryClient}>
            <SessionProvider>
              <RootLayoutNav fontsLoaded={fontsLoaded} />
            </SessionProvider>
          </QueryClientProvider>
        </StripeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
