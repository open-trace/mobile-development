import { Redirect } from 'expo-router';

// AuthGate (app/_layout.tsx) only redirects fully-onboarded users away from (auth)/(onboarding)
// routes. Landing exactly on "/" (e.g. askadza:/// with no path) matches neither group, so this
// screen exists purely to give that segment somewhere to go — AuthGate's gates already ran by
// the time this renders, so redirecting straight to chat/new is safe for every session state.
export default function Index() {
  return <Redirect href="/chat/new" />;
}
