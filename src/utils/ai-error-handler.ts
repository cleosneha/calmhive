/**
 * AI Error Handler Utility
 * Provides consistent error handling across all AI/LLM operations
 */

export const RATE_LIMIT_ERROR_MESSAGE =
  "AI service limits are exhausted. Please try again after some time.";

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null) {
    try {
      return JSON.stringify(error);
    } catch {
      return "";
    }
  }
  return "";
}

function statusCode(error: unknown): number | string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  if ("status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number" || typeof status === "string") return status;
  }
  if ("code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "number" || typeof code === "string") return code;
  }
  return undefined;
}

/**
 * Quota, rate limit, and model overload responses from Gemini.
 */
export function isRateLimitError(error: unknown): boolean {
  if (!error) return false;

  const text = errorText(error).toLowerCase();
  if (
    text.includes("429") ||
    text.includes("503") ||
    text.includes("too many requests") ||
    text.includes("resource_exhausted") ||
    text.includes("resource has been exhausted") ||
    text.includes("quota") ||
    text.includes("rate limit") ||
    text.includes("rate-limit") ||
    text.includes("overloaded") ||
    text.includes("exceeded your current quota")
  ) {
    return true;
  }

  const status = statusCode(error);
  return (
    status === 429 ||
    status === 503 ||
    status === "429" ||
    status === "503" ||
    status === "RESOURCE_EXHAUSTED" ||
    status === "UNAVAILABLE"
  );
}

/**
 * Get standardized error message based on error type
 */
export function getAIErrorMessage(error: unknown): string {
  if (isRateLimitError(error)) {
    return RATE_LIMIT_ERROR_MESSAGE;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return "An error occurred while processing your request. Please try again.";
}

/**
 * Handle AI errors and return standardized response
 */
export function handleAIError(error: unknown): {
  error: string;
  code: string;
  isRateLimit: boolean;
} {
  const isRateLimit = isRateLimitError(error);

  return {
    error: isRateLimit ? RATE_LIMIT_ERROR_MESSAGE : getAIErrorMessage(error),
    code: isRateLimit ? "RATE_LIMIT_EXCEEDED" : "AI_ERROR",
    isRateLimit,
  };
}
