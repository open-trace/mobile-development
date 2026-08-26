import * as Linking from 'expo-linking';

export type AuthLink =
  | { type: 'verify-email'; token: string }
  | { type: 'reset-password'; token: string };

/**
 * Pure parser for the askadza:// deep links the web-page "Open in app" bridge points at
 * (docs/api.md "Deep links"). Kept DOM/router-free so it's trivially testable.
 */
export function parseAuthLink(url: string): AuthLink | null {
  let parsed: Linking.ParsedURL;
  try {
    parsed = Linking.parse(url);
  } catch {
    return null;
  }

  const token = typeof parsed.queryParams?.token === 'string' ? parsed.queryParams.token : null;
  if (!token) return null;

  const path = (parsed.path ?? parsed.hostname ?? '').replace(/^\/+/, '');
  if (path === 'verify-email') return { type: 'verify-email', token };
  if (path === 'reset-password') return { type: 'reset-password', token };
  return null;
}
