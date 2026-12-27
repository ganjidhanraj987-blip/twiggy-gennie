import {
  ERROR_CODES,
  type ErrorCode,
  type LlmErrorCategory,
  type LlmProviderId,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

export interface ClassifiedLlmError {
  category: LlmErrorCategory;
  code: ErrorCode;
  httpStatus: number;
  retryable: boolean;
  userMessage: string;
  provider?: LlmProviderId;
}

/**
 * Classifies raw Vercel AI SDK / provider HTTP errors into deterministic,
 * secret-free Twiggy error categories with retry guidance.
 */
export function classifyLlmError(err: unknown, provider?: LlmProviderId): ClassifiedLlmError {
  if (err instanceof AppError) {
    const isRateLimit = err.code === ERROR_CODES.LLM_RATE_LIMITED;
    const isTimeout = err.code === ERROR_CODES.LLM_TIMEOUT;
    const isMisconf = err.code === ERROR_CODES.LLM_MISCONFIGURED;
    return {
      category: isRateLimit
        ? "RATE_LIMITED"
        : isTimeout
          ? "TIMEOUT"
          : isMisconf
            ? "MISSING_API_KEY"
            : "PROVIDER_UNAVAILABLE",
      code: err.code,
      httpStatus: err.statusCode,
      retryable: isRateLimit || isTimeout || err.statusCode >= 500,
      userMessage: err.message,
      provider,
    };
  }

  const message = err instanceof Error ? err.message : String(err ?? "");
  const lower = message.toLowerCase();
  const statusCode =
    typeof err === "object" && err !== null && "statusCode" in err
      ? Number((err as { statusCode?: unknown }).statusCode)
      : undefined;

  if (
    statusCode === 429 ||
    /rate\s*limit|quota\s*exceeded|too\s*many\s*requests|429/i.test(lower)
  ) {
    return {
      category: "RATE_LIMITED",
      code: ERROR_CODES.LLM_RATE_LIMITED,
      httpStatus: 429,
      retryable: true,
      userMessage: "Genie's AI model is temporarily rate-limited. Please retry in a few seconds.",
      provider,
    };
  }

  if (
    /abort|timeout|timed\s*out|etimedout|deadline\s*exceeded/i.test(lower) ||
    statusCode === 504 ||
    statusCode === 408
  ) {
    return {
      category: "TIMEOUT",
      code: ERROR_CODES.LLM_TIMEOUT,
      httpStatus: 504,
      retryable: true,
      userMessage: "Genie took too long to respond from the model provider. Please retry.",
      provider,
    };
  }

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /invalid\s*api\s*key|unauthorized|authentication|permission\s*denied/i.test(lower)
  ) {
    return {
      category: "AUTH_INVALID_KEY",
      code: ERROR_CODES.LLM_MISCONFIGURED,
      httpStatus: 503,
      retryable: false,
      userMessage: "Genie AI provider credentials are invalid or rejected by the upstream service.",
      provider,
    };
  }

  if (/missing.*api\s*key|no\s+configured\s+llm/i.test(lower)) {
    return {
      category: "MISSING_API_KEY",
      code: ERROR_CODES.LLM_MISCONFIGURED,
      httpStatus: 503,
      retryable: false,
      userMessage: "Genie AI model provider is not configured with a valid API key.",
      provider,
    };
  }

  if (/context\s*length|maximum\s*context|token\s*limit|too\s*long/i.test(lower)) {
    return {
      category: "CONTEXT_LENGTH_EXCEEDED",
      code: ERROR_CODES.VALIDATION_ERROR,
      httpStatus: 400,
      retryable: false,
      userMessage:
        "Conversation history exceeded the model context limit. Start a fresh Genie chat.",
      provider,
    };
  }

  if (/schema|json\s*parse|type\s*validation|object\s*generation/i.test(lower)) {
    return {
      category: "STRUCTURED_OUTPUT_INVALID",
      code: ERROR_CODES.LLM_PROVIDER_UNAVAILABLE,
      httpStatus: 502,
      retryable: true,
      userMessage:
        "Genie received a malformed structured response from the model. Retrying usually resolves this.",
      provider,
    };
  }

  if (
    (statusCode !== undefined && statusCode >= 500) ||
    /econnrefused|fetch\s*failed|overloaded|503|502/i.test(lower)
  ) {
    return {
      category: "PROVIDER_UNAVAILABLE",
      code: ERROR_CODES.LLM_PROVIDER_UNAVAILABLE,
      httpStatus: 503,
      retryable: true,
      userMessage: "Genie's upstream AI model provider is temporarily unavailable.",
      provider,
    };
  }

  return {
    category: "UNKNOWN",
    code: ERROR_CODES.LLM_PROVIDER_UNAVAILABLE,
    httpStatus: 502,
    retryable: false,
    userMessage: "Genie encountered an unexpected model error while processing your request.",
    provider,
  };
}

export function toLlmAppError(err: unknown, provider?: LlmProviderId): AppError {
  if (err instanceof AppError) return err;
  const classified = classifyLlmError(err, provider);
  return new AppError(classified.code, classified.userMessage, classified.httpStatus, {
    category: classified.category,
    retryable: classified.retryable,
    ...(classified.provider ? { provider: classified.provider } : {}),
  });
}

/**
 * Exponential backoff retry wrapper for transient LLM failures (429, 503, timeouts).
 */
export async function withLlmRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    provider?: LlmProviderId;
    sleepImpl?: (ms: number) => Promise<void>;
  } = {},
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(5, options.maxAttempts ?? 3));
  const baseDelayMs = Math.max(1, options.baseDelayMs ?? 250);
  const sleep =
    options.sleepImpl ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;
      const classified = classifyLlmError(err, options.provider);
      if (!classified.retryable || attempt >= maxAttempts) {
        throw toLlmAppError(err, options.provider);
      }
      const backoffMs = baseDelayMs * Math.pow(2, attempt - 1);
      await sleep(backoffMs);
    }
  }
  throw toLlmAppError(lastError, options.provider);
}
