import { ZodError } from "zod";
import { ERROR_CODES, type ErrorCode } from "@twiggy/contracts";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode = 400,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  toJSON(correlationId?: string) {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(correlationId ? { correlationId } : {}),
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

export function normalizeUnknownError(
  err: unknown,
  correlationId?: string,
): { statusCode: number; body: ReturnType<AppError["toJSON"]> } {
  if (isAppError(err)) {
    return { statusCode: err.statusCode, body: err.toJSON(correlationId) };
  }
  if (err instanceof ZodError) {
    const appErr = new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "Request validation failed",
      400,
      {
        issues: err.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
    );
    return { statusCode: 400, body: appErr.toJSON(correlationId) };
  }
  const fallback = new AppError(ERROR_CODES.INTERNAL_ERROR, "Internal server error", 500);
  return { statusCode: 500, body: fallback.toJSON(correlationId) };
}

export { ERROR_CODES };
