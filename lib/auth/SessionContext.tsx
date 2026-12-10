import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { onGateBlocked, onUnauthorized } from '@/lib/api/authEvents';
import * as authApi from '@/lib/api/auth';
import { ApiError, setAuthToken } from '@/lib/api/client';
import { queryClient } from '@/lib/api/queryClient';
import { getMe } from '@/lib/api/users';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import type { AuthResponse, User } from '@/lib/types/api';

const CACHED_USER_KEY = 'askadza.cachedUser';
const COUNTRY_CONFIRMED_KEY = 'askadza.countryConfirmed';

type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

interface SessionContextValue {
  status: SessionStatus;
  user: User | null;
  /**
   * True once we know for certain this account has a country set — either the user object says
   * so, or the backend told us directly (PATCH /users/country's "already set" error). Gate 2 in
   * AuthGate reads this instead of only `user?.country`, so a returning user is never sent back
   * to select-country because of a client-side field-mapping gap. See docs/api.md.
   */
  countryConfirmed: boolean;
  /** Applies the result of a successful login/signup-verification/google auth call. */
  applyAuth: (auth: AuthResponse) => Promise<void>;
  /** Merges a partial user update (e.g. after PATCH /users/country) and persists it. */
  updateUser: (user: User) => Promise<void>;
  /** Call when the backend confirms (or we successfully set) this account's country. */
  markCountryConfirmed: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

async function cacheUser(user: User) {
  await SecureStore.setItemAsync(CACHED_USER_KEY, JSON.stringify(user));
}

async function readCachedUser(): Promise<User | null> {
  const raw = await SecureStore.getItemAsync(CACHED_USER_KEY);
  return raw ? (JSON.parse(raw) as User) : null;
}

async function clearLocal() {
  await Promise.all([
    tokenStorage.clear(),
    SecureStore.deleteItemAsync(CACHED_USER_KEY),
    SecureStore.deleteItemAsync(COUNTRY_CONFIRMED_KEY),
  ]);
  setAuthToken(null);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [countryConfirmed, setCountryConfirmed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const token = await tokenStorage.get();
      if (!token) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      setAuthToken(token);
      const cached = await readCachedUser();
      if (cached && !cancelled) setUser(cached);
      const confirmed = await SecureStore.getItemAsync(COUNTRY_CONFIRMED_KEY);
      if (!cancelled && confirmed === '1') setCountryConfirmed(true);

      try {
        const { user: freshUser } = await getMe();
        if (cancelled) return;
        setUser(freshUser);
        await cacheUser(freshUser);
        setStatus('signedIn');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          await clearLocal();
          setUser(null);
          setStatus('signedOut');
          return;
        }
        if (error instanceof ApiError && error.status === 403 && (error.code === 'COUNTRY_REQUIRED' || error.code === 'ONBOARDING_REQUIRED')) {
          // The token is valid; the backend is telling us to complete onboarding first.
          // Keep the session alive so AuthGate can reach PATCH /users/country or POST /users/onboarding.
          setStatus('signedIn');
          return;
        }
        // Offline or transient server error: trust the cached session if we have one
        // rather than bouncing an offline user to the login screen.
        if (cached) {
          setStatus('signedIn');
        } else {
          await clearLocal();
          setStatus('signedOut');
        }
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return onUnauthorized(() => {
      clearLocal();
      setUser(null);
      setStatus('signedOut');
      queryClient.clear();
    });
  }, []);

  // clear the field AuthGate checks so it redirects to that step
  useEffect(() => {
    return onGateBlocked((gate) => {
      if (gate === 'country') {
        SecureStore.deleteItemAsync(COUNTRY_CONFIRMED_KEY).catch(() => {});
        setCountryConfirmed(false);
        setUser((current) => (current ? { ...current, country: null } : current));
      }
      if (gate === 'onboarding') {
        setUser((current) => (current ? { ...current, termsAcceptedAt: null } : current));
      }
    });
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      user,
      countryConfirmed: countryConfirmed || !!user?.country,
      applyAuth: async (auth) => {
        await tokenStorage.set(auth.token);
        setAuthToken(auth.token);
        await cacheUser(auth.user);
        setUser(auth.user);
        setStatus('signedIn');
      },
      updateUser: async (nextUser) => {
        await cacheUser(nextUser);
        setUser(nextUser);
      },
      markCountryConfirmed: async () => {
        await SecureStore.setItemAsync(COUNTRY_CONFIRMED_KEY, '1');
        setCountryConfirmed(true);
      },
      logout: async () => {
        try {
          await authApi.logout();
        } catch {
          // Per CLAUDE.md §"Auth": clear locally even if the server call fails.
        }
        await clearLocal();
        setUser(null);
        setCountryConfirmed(false);
        setStatus('signedOut');
        queryClient.clear();
      },
    }),
    [status, user, countryConfirmed]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within a SessionProvider');
  return ctx;
}
