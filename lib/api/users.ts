import { api } from '@/lib/api/client';
import type { OnboardingInput, OnboardingResponse, User, UserSettings } from '@/lib/types/api';

export async function getMe() {
  const raw = await api.get<{ user?: User } & Partial<User>>('/users/me');
  const user = raw?.user ?? (raw?.id ? (raw as unknown as User) : undefined);
  if (__DEV__ && !user?.id) {
    console.warn('[api] GET /users/me returned an unexpected shape:', JSON.stringify(raw));
  }
  return { user: user as User };
}

export async function completeOnboarding(input: OnboardingInput) {
  const raw = await api.post<OnboardingResponse | ({ user?: User } & Partial<User>)>('/users/onboarding', input);
  const user = (raw as OnboardingResponse)?.user ?? ((raw as Partial<User>)?.id ? (raw as unknown as User) : undefined);
  return {
    success: (raw as OnboardingResponse)?.success ?? true,
    message: (raw as OnboardingResponse)?.message ?? 'Onboarding completed successfully',
    user: user as User,
  };
}

export async function setCountry(country: string) {
  const raw = await api.patch<{ success?: boolean; message?: string; user?: User } & Partial<User>>('/users/country', { country });
  const user = raw?.user ?? (raw?.id ? (raw as User) : undefined);
  return {
    success: raw?.success ?? true,
    message: raw?.message ?? 'Country set successfully',
    user: user as User,
  };
}

export function updateMe(input: {
  name?: string;
  email?: string;
  password?: string;
  organization?: string | null;
  role?: string;
  intendedUsage?: string;
}) {
  return api.put<User>('/users/me', input);
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  theme: 'light',
  notifications: true,
  chatHistoryEnabled: true,
  language: 'en',
  modelTemperature: 0.7,
  exportFormat: 'json',
};

function normalizeSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const candidate = (
    obj.settings && typeof obj.settings === 'object'
      ? obj.settings
      : obj.data && typeof obj.data === 'object'
        ? obj.data
        : obj
  ) as Record<string, unknown>;

  const theme = candidate.theme === 'dark' ? 'dark' : 'light';
  const notifications = candidate.notifications !== undefined ? Boolean(candidate.notifications) : DEFAULT_USER_SETTINGS.notifications;
  const chatHistoryEnabled =
    candidate.chatHistoryEnabled !== undefined ? Boolean(candidate.chatHistoryEnabled) : DEFAULT_USER_SETTINGS.chatHistoryEnabled;

  const validLanguages = ['en', 'es', 'fr', 'de', 'pt', 'zh'] as const;
  const language =
    typeof candidate.language === 'string' && validLanguages.includes(candidate.language as any)
      ? (candidate.language as UserSettings['language'])
      : DEFAULT_USER_SETTINGS.language;

  let modelTemperature = typeof candidate.modelTemperature === 'number' ? candidate.modelTemperature : Number(candidate.modelTemperature);
  if (isNaN(modelTemperature) || modelTemperature < 0 || modelTemperature > 1) {
    modelTemperature = DEFAULT_USER_SETTINGS.modelTemperature;
  }

  const validExportFormats = ['json', 'pdf', 'csv'] as const;
  const exportFormat =
    typeof candidate.exportFormat === 'string' && validExportFormats.includes(candidate.exportFormat as any)
      ? (candidate.exportFormat as UserSettings['exportFormat'])
      : DEFAULT_USER_SETTINGS.exportFormat;

  return {
    theme,
    notifications,
    chatHistoryEnabled,
    language,
    modelTemperature,
    exportFormat,
  };
}

export async function getSettings(): Promise<UserSettings> {
  const raw = await api.get<UserSettings | { settings?: UserSettings; data?: UserSettings }>('/users/settings');
  return normalizeSettings(raw);
}

export async function updateSettings(input: Partial<UserSettings>): Promise<UserSettings> {
  const raw = await api.put<UserSettings | { settings?: UserSettings; data?: UserSettings }>('/users/settings', input);
  return normalizeSettings(raw);
}

export function deleteAccount(input: { password?: string; idToken?: string }) {
  return api.delete<{ message: string }>('/users/me', input);
}
