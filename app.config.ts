import type { ConfigContext, ExpoConfig } from 'expo/config';

type PluginEntry = NonNullable<ExpoConfig['plugins']>[number];

// Native config (Google Sign-In) needs real values the user must supply — see docs/api.md "Native config required".
const GOOGLE_IOS_URL_SCHEME = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME ?? '';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Ask ADZA',
  slug: 'Askadza',
  owner: 'aliya.opentrace',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/logo.jpeg',
  scheme: 'askadza',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.askadza.app',
  },
  android: {
    package: 'com.askadza.app',
    versionCode: 2,
    adaptiveIcon: {
      backgroundColor: '#F4F4F4',
      foregroundImage: './assets/images/logo.jpeg',
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    // Lets the OS resize the window when the keyboard opens, so the composer floats above
    // it instead of being covered — paired with KeyboardAvoidingView's "height" behavior.
    softwareKeyboardLayoutMode: 'resize',
  },
  web: {
    output: 'static',
    favicon: './assets/images/logo.jpeg',
  },
  plugins: [
    'expo-router',
    [
      'expo-build-properties',
      {
        android: {
          enableProguardInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: false,
          extraProguardRules: `
            # Stripe
            -keep class com.stripe.android.** { *; }
            -dontwarn com.stripe.android.**

            # Google Play Services & Google Sign-In
            -keep class com.google.android.gms.** { *; }
            -dontwarn com.google.android.gms.**

            # OkHttp / Okio / Network dependencies
            -dontwarn okhttp3.**
            -dontwarn okio.**
            -dontwarn javax.annotation.**
            -dontwarn org.conscrypt.**
          `,
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/logo.jpeg',
        imageWidth: 180,
        resizeMode: 'contain',
        backgroundColor: '#FFFFFF',
        dark: {
          backgroundColor: '#14181A',
        },
      },
    ],
    'expo-secure-store',
    ['@stripe/stripe-react-native', { merchantIdentifier: 'merchant.com.askadza.app' }],
    // Only registered once a real iOS URL scheme is supplied — the plugin hard-fails config
    // evaluation (even for web/Expo Go) without one. See docs/api.md "Native config required".
    ...(GOOGLE_IOS_URL_SCHEME
      ? ([['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }]] as PluginEntry[])
      : []),
    'expo-font',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api.askadza.com',
    webOrigin: process.env.EXPO_PUBLIC_WEB_ORIGIN ?? 'https://www.askadza.com',
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
    eas: {
      projectId: 'ae9960f9-a606-4651-aba7-2bff2908ae49',
    },
  },
});
