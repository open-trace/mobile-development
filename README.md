# Ask ADZA

Ask ADZA is an Expo React Native app for AI-powered advisory chat, subscription onboarding, and user account management. The app is built with Expo Router and uses a backend API for auth, chat, subscriptions, and settings.

## What the system does

### Authentication and onboarding
- Email/password sign up, login, password reset, and email verification flows
- Google sign-in through the native Google Sign-In SDK
- Country selection and plan selection gated by onboarding
- Session restoration and auth deep-link handling
- Sign-out and account deletion flows

### Chat experience
- Create and continue AI chats by perspective
- Usage meter for monthly credit consumption
- Citation displays and message metadata
- Feedback collection on assistant answers
- Chat sharing via share token links

### Subscription and billing
- Plan selection by billing frequency and currency
- Stripe payment intent flow when card payment is required
- Active subscription checks and plan gating
- Upgrade flow for existing active users
- Subscription cancellation handling
- Google Play subscription management link for Android

### Settings and account management
- Account details display
- Theme, notifications, chat-history, and export settings
- Privacy policy and delete-account flows
- Local session and auth state management

## Tech stack
- Expo SDK 54
- React Native / Expo Router
- TanStack Query for async data
- Stripe React Native for payments
- Google Sign-In native SDK
- Expo Secure Store for token persistence
- React Hook Form + Zod for forms

## Project structure

- app/ - screen routes and app-level navigation
- components/ - UI, auth, chat, billing, and shared controls
- hooks/ - auth deep-link, chat, theme, and subscription access logic
- lib/ - API clients, session logic, auth helpers, validation, and types
- constants/ - theme, currencies, countries, perspectives, and static data
- docs/ - API and product documentation
- scripts/ - project setup utilities

## Environment variables

Create a local `.env` file based on [.env.example](.env.example) and fill in the values required for your environment.

Required variables:

```bash
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_google_web_client_id
EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME=your_ios_url_scheme
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_test_key
```

Optional overrides:

```bash
EXPO_PUBLIC_API_BASE_URL=https://api.askadza.com
EXPO_PUBLIC_WEB_ORIGIN=https://www.askadza.com
```

## Important configuration notes

### Google Sign-In
Google Sign-In is a native module and does not work in Expo Go. It requires:
- a real Google OAuth web client ID
- a native iOS URL scheme for iOS builds
- an EAS development client or production native build

The app guards the button behind `isGoogleSignInAvailable`, so the sign-in button stays disabled when native config is missing.

### Stripe
Stripe is configured via `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`. The app will only initialize Stripe when a payment intent actually requires a card step.

## Running the app

Install dependencies:

```bash
npm install
```

Start the local Expo app:

```bash
npx expo start
```

For Android emulator/device:

```bash
npx expo start --android
```

For iOS simulator:

```bash
npx expo start --ios
```

For web:

```bash
npx expo start --web
```

## Development build / native testing

For Google Sign-In and other native features, use a development client build instead of Expo Go.

Build Android development client:

```bash
npx eas-cli build --profile development --platform android
```

Then run the dev client app with:

```bash
npx expo start --dev-client
```

## Production build

For release testing, use the production EAS profile:

```bash
npx eas-cli build --profile production --platform android
```

This is the profile used for Play Store submission and production validation.

## Main user flows

### Login
- Email/password sign in
- Google sign-in button
- Password reset link
- Email verification handling

### Onboarding
- Country selection
- Plan selection
- Subscription gating for signed-in users

### Chat
- Start new chat
- Select perspective
- Send message
- View citations and artifacts
- Use usage meter and plan upgrade paths when credits are exhausted

### Settings
- Edit preferences
- Check plan state
- Cancel subscription
- Open Google Play subscription management
- Delete account

## Known implementation notes
- The app expects a backend API at `https://api.askadza.com` by default.
- Google Sign-In is configured only when the project environment is supplied correctly.
- Some billing logic is gated by backend responses that may return no-payment states instead of forcing a Stripe card flow.
- Free plan is kept as an account state, but not treated as a card-payment upgrade choice for active users.

## Linting and validation

```bash
npm run lint
```

Type-check the project:

```bash
npx tsc --noEmit
```

## Notes

This repository is a custom Expo app for Ask ADZA and is not the default starter template. Most product behavior is implemented in the routed screens under [app](app), shared UI under [components](components), and API/session logic under [lib](lib).
