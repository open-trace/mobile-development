import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';

import { parseAuthLink } from '@/lib/linking/handleAuthLink';

function route(url: string) {
  const link = parseAuthLink(url);
  if (!link) return;
  if (link.type === 'verify-email') {
    router.push({ pathname: '/(auth)/verify-email', params: { token: link.token } });
  } else {
    router.push({ pathname: '/(auth)/reset-password', params: { token: link.token } });
  }
}

/** Mounted once in the root layout — handles both a cold-start link and links while running. */
export function useAuthDeepLink() {
  useEffect(() => {
    Linking.getInitialURL().then((url) => {
      if (url) route(url);
    });

    const subscription = Linking.addEventListener('url', ({ url }) => route(url));
    return () => subscription.remove();
  }, []);
}
