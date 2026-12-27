import { Prisma } from "@prisma/client";
import { prisma } from "./client";

export type TransactionClient = Prisma.TransactionClient;

export interface TransactionOptions {
  maxWaitMs?: number;
  timeoutMs?: number;
  maxRetries?: number;
}

const DEFAULT_MAX_WAIT_MS = 5000;
const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_SERIALIZABLE_RETRIES = 3;

export function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

/** Detects PostgreSQL unique constraint violations (Prisma P2002), e.g., duplicate Order.confirmationId */
export function isUniqueConstraintError(err: unknown): boolean {
  return getPrismaErrorCode(err) === "P2002";
}

/** Detects write-conflict / serialization deadlock failures (Prisma P2034) safe for idempotent retry */
export function isSerializationConflictError(err: unknown): boolean {
  return getPrismaErrorCode(err) === "P2034";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Standard ReadCommitted interactive transaction wrapper with bounded timeout & maxWait.
 * Use for multi-row updates such as profile+address edits or conversation+message writes.
 */
export async function withTransaction<T>(
  fn: (tx: TransactionClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  return prisma.$transaction((tx) => fn(tx), {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS,
    timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  });
}

/**
 * Serializable interactive transaction wrapper with exponential backoff on Prisma P2034 conflicts.
 * Mandatory for critical financial/safety boundaries:
 *   - Cart mutations (version increment + confirmation invalidation)
 *   - Atomic checkout place_order (confirmation lock + policy revalidation + order snapshot + cart clear)
 *   - Order cancellation window check
 */
export async function withSerializableTransaction<T>(
  fn: (tx: TransactionClient) => Promise<T>,
  options: TransactionOptions = {},
  runner?: (cb: (tx: TransactionClient) => Promise<T>) => Promise<T>,
): Promise<T> {
  const maxRetries = Math.max(1, options.maxRetries ?? DEFAULT_SERIALIZABLE_RETRIES);
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (runner) {
        return await runner(fn);
      }
      return await prisma.$transaction((tx) => fn(tx), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS,
        timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      });
    } catch (err) {
      lastError = err;
      if (!isSerializationConflictError(err) || attempt === maxRetries) {
        throw err;
      }
      const backoffMs = 25 * 2 ** (attempt - 1);
      await sleep(backoffMs);
    }
  }

  throw lastError;
}
