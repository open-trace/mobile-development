import { api } from '@/lib/api/client';
import type { BillingFrequency, Plan, PlanType, Subscription } from '@/lib/types/api';

export async function getPlans(currency?: string) {
  const result = await api.get<Plan[]>('/subscriptions/plans', currency ? { currency } : undefined);
  if (__DEV__ && !Array.isArray(result)) {
    console.warn('[api] GET /subscriptions/plans returned an unexpected shape:', JSON.stringify(result));
  }
  return result;
}

export async function isActive() {
  const raw = await api.get<{ isActive?: boolean } | boolean>('/subscriptions/is-active');
  return { isActive: typeof raw === 'boolean' ? raw : raw.isActive ?? false };
}

export async function getCurrentSubscription() {
  const raw = await api.get<{ subscription?: Subscription | null } & Partial<Subscription>>('/subscriptions/current');
  return { subscription: raw?.subscription ?? (raw?.planType ? (raw as Subscription) : null) };
}

export async function selectPlan(input: { planType: PlanType; billingFrequency?: BillingFrequency }) {
  const raw = await api.post<{ subscription?: Subscription } & Partial<Subscription>>('/subscriptions/select', input);
  return { subscription: raw?.subscription ?? (raw?.planType ? (raw as Subscription) : null) };
}

/**
 * POST /payments/upgrade answers one of two ways:
 * - "updated": the change is already applied, so just refetch the subscription.
 * - "pending_payment": confirm clientSecret with Stripe, same as a new subscription.
 */
export interface UpgradeResponse {
  status: 'updated' | 'pending_payment';
  message?: string;
  subscription?: Subscription;
  clientSecret?: string;
  paymentIntentId?: string;
  publishableKey?: string;
}

export function upgradePlan(input: { planType: PlanType; billingFrequency?: BillingFrequency }) {
  return api.post<UpgradeResponse>('/payments/upgrade', input);
}

export interface PaymentIntentResponse {
  clientSecret?: string;
  paymentIntentId?: string;
  requiresPayment?: boolean;
  publishableKey: string;
}

export function createPaymentIntent() {
  return api.post<PaymentIntentResponse>('/payments/create-intent');
}

export interface CancellationResponse {
  message: string;
  cancellation: {
    cancelAtPeriodEnd: boolean;
    expiresAt: string;
  };
}

export function cancelSubscription() {
  return api.post<CancellationResponse>('/payments/cancel');
}

export function confirmPayment(paymentIntentId: string) {
  return api.post<{ subscription?: Subscription } & Partial<Subscription>>('/payments/confirm', { paymentIntentId });
}

