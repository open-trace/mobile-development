import { api } from '@/lib/api/client';
import type { User, UserSettings } from '@/lib/types/api';

export async function getMe() {
  const raw = await api.get<{ user?: User } & Partial<User>>('/users/me');
  // [assumed] in docs/api.md: guessed { user: User }, but also accept a bare User at the top
  // level in case this endpoint follows the bare-shape pattern seen on /subscriptions/plans.
  const user = raw?.user ?? (raw?.id ? (raw as unknown as User) : undefined);
  if (__DEV__ && !user?.id) {
    console.warn('[api] GET /users/me returned an unexpected shape:', JSON.stringify(raw));
  }
  return { user: user as User };
}

export async function setCountry(country: string) {
  const raw = await api.patch<{ user?: User } & Partial<User>>('/users/country', { country });
  const user = raw?.user ?? (raw?.id ? (raw as User) : undefined);
  return { user: user as User };
}

export function updateMe(input: { name?: string; email?: string; password?: string }) {
  return api.put<User>('/users/me', input);
}

export function getSettings() {
  return api.get<UserSettings>('/users/settings');
}

export function updateSettings(input: Partial<UserSettings>) {
  return api.put<UserSettings>('/users/settings', input);
}

export function deleteAccount(input: { password?: string; idToken?: string }) {
  return api.delete<void>('/users/me', input);
}
