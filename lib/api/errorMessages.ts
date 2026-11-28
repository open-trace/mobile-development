import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/lib/api/client";

// the AI service failed. None of these use credits, and AI_RATE_LIMITED
// is a short per-minute limit, not the monthly credit limit.
const AI_ERROR_FALLBACKS: Record<string, string> = {
  AI_RATE_LIMITED:
    "Too many questions in a short time. Wait a moment and try again.",
  AI_UNAVAILABLE:
    "Ask ADZA is temporarily unavailable. Try again in a few minutes.",
  AI_ERROR: "Ask ADZA couldn't answer that. Try again.",
  AI_REQUEST_INVALID:
    "Ask ADZA couldn't process that question. Try rephrasing it.",
};

export function isAiServiceError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    !!error.code &&
    error.code in AI_ERROR_FALLBACKS
  );
}

/** A 429 without an AI code is still the monthly credit limit . */
export function isCreditLimitError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status === 429 &&
    !isAiServiceError(error)
  );
}

/** Central status-code → copy mapping, docs/api.md "Status codes". */
export function describeError(error: unknown): string {
  if (isAiServiceError(error))
    return error.message || AI_ERROR_FALLBACKS[error.code!];
  if (error instanceof ApiError) {
    if (error.status === 400) {
      if (error.missing && error.missing.length > 0) {
        return error.message
          ? `${error.message}: ${error.missing.join(", ")}`
          : `Please accept all required acknowledgements: ${error.missing.join(", ")}`;
      }
      return error.message || "Check the highlighted fields and try again.";
    }
    // A 401 means two different things depending on where it came from: on a protected route it's
    // "your session expired" (no server message expected); on login/signup/etc. it's the backend
    // rejecting bad credentials with its own message (e.g. "Incorrect password") — always prefer
    // that over the generic fallback so the real reason is never hidden.
    if (error.status === 401)
      return error.message || "Your session expired. Please sign in again.";
    if (error.status === 402) return "Your subscription is inactive.";
    if (error.status === 403) {
      if (error.code === "COUNTRY_REQUIRED")
        return "Please select your country to continue.";
      if (error.code === "ONBOARDING_REQUIRED")
        return "Please complete onboarding to continue.";
      return error.message || "You don't have access to do that.";
    }
    if (error.status === 404) return error.message || "Not found.";
    if (error.status === 410)
      return "This file is no longer available. Ask ADZA to create the export again.";
    if (error.status === 429)
      return error.message || "You're out of credits for this month.";
    if (error.status === 503)
      return (
        error.message ||
        "The service is temporarily unavailable. Please try again."
      );
    if (error.status >= 500)
      return "Something went wrong on our end. Your draft is safe — try again.";
    return error.message || "Something went wrong. Please try again.";
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

/** Applies a 400 response's field-level errors (docs/api.md) onto a react-hook-form form. */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): boolean {
  if (!(error instanceof ApiError) || error.status !== 400 || !error.errors)
    return false;
  for (const [field, messages] of Object.entries(error.errors)) {
    setError(field as Path<T>, { type: "server", message: messages[0] });
  }
  return true;
}
