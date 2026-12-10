import NetInfo from "@react-native-community/netinfo";
import Constants from "expo-constants";

import { emitGateBlocked, emitUnauthorized } from "@/lib/api/authEvents";
import type { ApiErrorBody } from "@/lib/types/api";

const extra = Constants.expoConfig?.extra as
  | {
      apiBaseUrl?: string;
      webOrigin?: string;
      googleWebClientId?: string;
      stripePublishableKey?: string;
    }
  | undefined;

export const API_BASE_URL = extra?.apiBaseUrl ?? "https://api.askadza.com";
export const WEB_ORIGIN = extra?.webOrigin ?? "https://www.askadza.com";
export const GOOGLE_WEB_CLIENT_ID =
  extra?.googleWebClientId || process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
export const STRIPE_PUBLISHABLE_KEY =
  extra?.stripePublishableKey ??
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ??
  "";

let authToken: string | null = null;

/** Called by SessionContext on restore/login/logout — the client never reads secure-store itself. */
export function setAuthToken(token: string | null): void {
  authToken = token;
}

function extractServerMessage(body?: ApiErrorBody): string {
  if (body?.message) return body.message;
  if (body?.error) return body.error;
  const firstFieldError = body?.errors && Object.values(body.errors)[0]?.[0];
  return firstFieldError ?? "";
}

export class ApiError extends Error {
  status: number;
  code?: string;
  missing?: string[];
  errors?: Record<string, string[]>;
  usage?: ApiErrorBody["usage"];
  retryAfter?: number;

  constructor(status: number, body: ApiErrorBody | undefined) {
    // Empty (not a generated "Request failed with status X" placeholder) when the server sent
    // no message — callers (describeError) supply the status-appropriate copy in that case,
    // rather than ever showing a raw "Request failed with status 400" to the user.
    super(extractServerMessage(body));
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code;
    this.missing = body?.missing;
    this.errors = body?.errors;
    this.usage = body?.usage;
    this.retryAfter =
      typeof body?.retryAfter === "number" ? body.retryAfter : undefined;
  }
}

export class OfflineError extends Error {
  constructor() {
    super("You appear to be offline. Check your connection and try again.");
    this.name = "OfflineError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  skipAuth?: boolean;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(`${API_BASE_URL}/api${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, query, skipAuth = false } = options;

  const netState = await NetInfo.fetch();
  if (netState.isConnected === false) {
    throw new OfflineError();
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (!skipAuth && authToken) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch itself threw — network flaked between the NetInfo check and the request.
    throw new OfflineError();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const json = text ? (JSON.parse(text) as unknown) : undefined;

  if (!response.ok) {
    const errorBody = json as ApiErrorBody | undefined;
    if (__DEV__) {
      // The backend contract in docs/api.md has several [assumed] shapes — log the raw body
      // so a mismatch (wrong field name, unexpected error shape) is visible while testing.
      console.warn(
        `[api] ${method} ${path} -> ${response.status}`,
        JSON.stringify(errorBody),
      );
    }
    // Only an authenticated request's 401 means "your session is no longer valid" — a 401 from a
    // skipAuth endpoint (login, signup, etc.) is just "wrong credentials", a normal inline form
    // error, not a reason to clear an existing session or bounce to the login screen.
    if (response.status === 401 && !skipAuth) emitUnauthorized();
    // send the user back to the step the backend says is missing
    if (response.status === 403 && errorBody?.code === "COUNTRY_REQUIRED") emitGateBlocked("country");
    if (response.status === 403 && errorBody?.code === "ONBOARDING_REQUIRED") emitGateBlocked("onboarding");
    if (response.status === 402) emitGateBlocked("subscription");
    throw new ApiError(response.status, errorBody);
  }

  return json as T;
}

export const api = {
  get: <T>(path: string, query?: RequestOptions["query"], skipAuth?: boolean) =>
    apiRequest<T>(path, { method: "GET", query, skipAuth }),
  post: <T>(path: string, body?: unknown, skipAuth?: boolean) =>
    apiRequest<T>(path, { method: "POST", body, skipAuth }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "DELETE", body }),
};
