import { api } from '@/lib/api/client';
import type { AuthResponse } from '@/lib/types/api';

export function signup(input: { email: string; password: string; name: string; country: string }) {
  return api.post<{ message: string }>('/auth/signup', input, true);
}

export function login(input: { email: string; password: string }) {
  return api.post<AuthResponse>('/auth/login', input, true);
}

export function resendVerification(email: string) {
  return api.post<{ message: string }>('/auth/resend-verification', { email }, true);
}

export function verifyEmail(token: string) {
  return api.get<{ message: string }>('/auth/verify-email', { token }, true);
}

export function googleAuth(input: { idToken: string }) {
  return api.post<AuthResponse>('/auth/google', input, true);
}

export function forgotPassword(email: string) {
  return api.post<{ message: string }>('/auth/forgot-password', { email }, true);
}

export function resetPassword(input: { token: string; newPassword: string }) {
  return api.post<{ message: string }>('/auth/reset-password', input, true);
}

export function logout() {
  return api.post<void>('/auth/logout');
}
