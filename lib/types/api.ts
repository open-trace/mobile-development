// Shapes transcribed from docs/api.md. Fields marked "assumed" there are marked here too —
// tighten once confirmed against the real backend.

export type Perspective = 'Government' | 'NGOs' | 'Agribusinesses' | 'Farmers';

export type PlanType = 'Free' | 'Farmers' | 'Government' | 'NGOs' | 'Agribusinesses' | 'Integrated';

export type BillingFrequency = 'monthly' | 'quarterly' | 'yearly';

export interface User {
  id: string;
  email: string;
  name: string;
  country: string | null;
  hasPassword?: boolean;
  profileComplete?: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
  profileComplete: boolean;
}

export interface UsageInfo {
  usageCreditsUsed?: number;
  usageCreditsLimit?: number | null;
  usageCreditsRemaining?: number | null;
  usagePercent: number;
  remainingPercent: number;
  isUnlimited: boolean;
}

export interface Citation {
  id: string;
  kind: string;
  text: string;
  url: string | null;
}

export interface AnswerConfidence {
  band: string;
  bandLabel: string;
  score: number;
  explanation: string;
}

export interface Artifact {
  id: string;
  kind: 'csv' | 'chart' | 'docx' | 'pdf' | 'html' | string;
  filename: string;
  mimeType?: string;
  summary?: string;
  citationIds?: string[];
  byteSize?: number;
}

export interface MessageFeedback {
  score: 0 | 1;
  comment?: string | null;
}

export interface MessageMetadata {
  citations: Citation[];
  acf?: AnswerConfidence;
  artifacts?: Artifact[];
  feedback?: MessageFeedback | null;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  role: 'user' | 'assistant';
  content: string;
  perspective: Perspective | null;
  metadata: MessageMetadata | null;
  createdAt: string;
  usage?: UsageInfo;
}

export interface Chat {
  id: string;
  title: string;
  archived: boolean;
  perspective: Perspective | null;
  updatedAt: string;
  createdAt: string;
  lastMessagePreview?: string;
}

export interface ChatWithMessages extends Chat {
  messages: ChatMessage[];
}

export interface ShareResponse {
  shareToken: string;
  shareLink: string;
}

// Confirmed against the live backend (GET /subscriptions/plans returns a bare Plan[], not
// { plans: [...] } — see docs/api.md). No singlePerspective field exists; the four
// single-perspective plans are simply named after their perspective (see
// lib/subscriptions/planPerspective.ts).
export interface PlanBillingOption {
  billingFrequency: BillingFrequency;
  label: string;
  interval: string;
  intervalCount: number;
  billingPeriodMonths: number;
  discountPercent: number;
  discountLabel: string;
  freeMonths?: number;
  price: number;
  equivalentMonthlyPrice: number;
  localPrice: number | null;
  localEquivalentMonthlyPrice: number | null;
}

export interface PlanLocalPricing {
  requestedCurrency: string;
  available: boolean;
  isEstimate: boolean;
  reason: 'unsupported_currency' | 'exchange_rate_unavailable' | null;
}

export interface PlanExchangeRate {
  baseCurrency: string;
  displayCurrency: string;
  rate: number;
  lastUpdatedAt: string | null;
  nextUpdateAt: string | null;
}

export interface Plan {
  id: PlanType;
  name: string;
  price: number;
  monthlyPrice: number;
  currency: string;
  localPrice: number | null;
  billingOptions: PlanBillingOption[];
  localPricing: PlanLocalPricing;
  exchangeRate: PlanExchangeRate;
  queriesPerMonth: number | null; // null = unlimited (Integrated)
  usageCreditsPerMonth: number | null; // null = unlimited (Integrated)
  description: string;
  features: string[];
}

export interface Subscription {
  planType: PlanType;
  status: 'active' | 'past_due' | 'canceled' | 'inactive';
  expiresAt: string | null;
  expiryDate?: string | null;
  renewalDate?: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  notifications: boolean;
  chatHistoryEnabled: boolean;
  language: 'en' | 'es' | 'fr' | 'de' | 'pt' | 'zh';
  modelTemperature: number;
  exportFormat: 'json' | 'pdf' | 'csv';
}

export interface ApiErrorBody {
  message?: string;
  // Some endpoints (observed on PATCH /users/country) send { error: "..." } instead of
  // { message: "..." } — docs/api.md flags the backend's error shape as inconsistent.
  error?: string;
  code?: string;
  errors?: Record<string, string[]>;
  usage?: UsageInfo;
}
