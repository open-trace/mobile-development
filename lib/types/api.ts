// Shapes transcribed from docs/api.md. Fields marked "assumed" there are marked here too —
// tighten once confirmed against the real backend.

export type Perspective = "Government" | "NGOs" | "Agribusinesses" | "Farmers";

export type PlanType =
  | "Free"
  | "Farmers"
  | "Government"
  | "NGOs"
  | "Agribusinesses"
  | "Integrated";

export type BillingFrequency = "monthly" | "quarterly" | "yearly";

export interface UserAcknowledgements {
  privacyPolicy: boolean;
  termsOfUse: boolean;
  knowledgeCentre: boolean;
}

export type OnboardingRole =
  | "Farmer"
  | "Cooperative Leader"
  | "Extension Agent"
  | "Policy Analyst"
  | "Government Official"
  | "NGO / Development Practitioner"
  | "Researcher / Academic"
  | "Agribusiness Professional"
  | "Financial / Investment Analyst"
  | "Consultant"
  | "Student"
  | "Journalist / Media Professional"
  | "Technology / Data Professional"
  | "Other";

export interface OnboardingInput {
  role: string;
  organization?: string | null;
  intendedUsage: string;
  acknowledgements: UserAcknowledgements;
}

export interface OnboardingResponse {
  success: boolean;
  message: string;
  user: User;
}

export interface User {
  id: string;
  email: string;
  name: string;
  country: string | null;
  organization?: string | null;
  profession?: string | null;
  role?: string | null;
  intendedUsage?: string | null;
  termsAcceptedAt?: string | null;
  acknowledgements?: UserAcknowledgements | null;
  emailVerified?: boolean;
  hasPassword?: boolean;
  profileComplete?: boolean;
  createdAt?: string;
}

export interface PromptItem {
  id: string;
  question: string;
  answer: string;
  chatId: string;
  createdAt: string;
}

export interface AuthResponse {
  success?: boolean;
  token: string;
  user: User;
  profileComplete?: boolean;
  message?: string;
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
  kind: "csv" | "chart" | "docx" | "pdf" | "html" | string;
  filename: string;
  mimeType?: string;
  summary?: string;
  citationIds?: string[];
  byteSize?: number;
}

/**
 * GET
 * /chats/messages/:messageId/artifacts/:artifactId/download
 */
export interface ArtifactDownloadLink {
  url: string;
  filename: string;
  expiresInSeconds: number;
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
  role: "user" | "assistant";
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
// Approximate display price in the requested currency. Never sent to payment endpoints —
// Stripe always charges the USD price.
export interface LocalPrice {
  amount: number;
  currency: string;
  isEstimate: boolean;
}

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
  localPrice: LocalPrice | null;
  localEquivalentMonthlyPrice: LocalPrice | null;
}

export interface PlanLocalPricing {
  requestedCurrency: string;
  available: boolean;
  isEstimate: boolean;
  reason: "unsupported_currency" | "exchange_rate_unavailable" | null;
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
  localPrice: LocalPrice | null;
  billingOptions: PlanBillingOption[];
  localPricing: PlanLocalPricing;
  exchangeRate: PlanExchangeRate;
  queriesPerMonth: number | null; // null = unlimited (Integrated)
  usageCreditsPerMonth: number | null; // null = unlimited (Integrated)
  description: string;
  features: string[];
}

export interface Subscription {
  id?: string;
  planType: PlanType;
  status: "active" | "past_due" | "canceled" | "inactive";
  billingFrequency?: BillingFrequency;
  price?: number;
  monthlyPrice?: number;
  billingOption?: PlanBillingOption;
  billingOptions?: PlanBillingOption[];
  queriesPerMonth?: number | null;
  queriesUsedThisMonth?: number;
  monthResetDate?: string | null;
  renewalDate?: string | null;
  expiresAt?: string | null;
  expiryDate?: string | null;
  isActive?: boolean;
  cancelAtPeriodEnd?: boolean;
  usage?: UsageInfo;
}

export interface UserSettings {
  theme: "light" | "dark";
  notifications: boolean;
  chatHistoryEnabled: boolean;
  language: "en" | "es" | "fr" | "de" | "pt" | "zh";
  modelTemperature: number;
  exportFormat: "json" | "pdf" | "csv";
}

export interface ApiErrorBody {
  message?: string;
  // Some endpoints (observed on PATCH /users/country) send { error: "..." } instead of
  // { message: "..." } — docs/api.md flags the backend's error shape as inconsistent.
  error?: string;
  code?: string;
  missing?: string[];
  errors?: Record<string, string[]>;
  usage?: UsageInfo;
  retryAfter?: number;
}
