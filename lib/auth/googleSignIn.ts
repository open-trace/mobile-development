import { Platform } from 'react-native';

import { GOOGLE_WEB_CLIENT_ID } from '@/lib/api/client';

// Native module — unavailable on web and inside Expo Go (needs an EAS dev-client build).
// See CLAUDE.md "Build reality" and docs/api.md "Native config required" note below.
export const isGoogleSignInAvailable = Platform.OS !== 'web' && !!GOOGLE_WEB_CLIENT_ID;

let configured = false;

async function getModule() {
  const mod = await import('@react-native-google-signin/google-signin');
  if (!configured) {
    if (!GOOGLE_WEB_CLIENT_ID) {
      throw new Error('Google Sign-In is not configured for this build.');
    }
    mod.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, offlineAccess: false });
    configured = true;
  }
  return mod;
}

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Sign-in was cancelled.');
    this.name = 'GoogleSignInCancelledError';
  }
}

/** Resolves with a fresh Google idToken, or throws GoogleSignInCancelledError if the user backs out. */
export async function signInWithGoogle(): Promise<string> {
  const { GoogleSignin, isSuccessResponse, statusCodes } = await getModule();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  try {
    const response = await GoogleSignin.signIn();
    if (isSuccessResponse(response) && response.data.idToken) {
      return response.data.idToken;
    }
    throw new GoogleSignInCancelledError();
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === statusCodes.SIGN_IN_CANCELLED) throw new GoogleSignInCancelledError();
    throw error;
  }
}

export async function signOutOfGoogle(): Promise<void> {
  if (!configured) return;
  const { GoogleSignin } = await getModule();
  await GoogleSignin.signOut().catch(() => {});
}
