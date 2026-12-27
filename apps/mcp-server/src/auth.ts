import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { ERROR_CODES, type AuthTokenType } from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { AppError } from "@twiggy/shared";

const JWT_ISSUER = "twiggy-genie";
const JWT_AUDIENCE = "twiggy-api";

export interface McpAuthenticatedUser {
  userId: string;
  email: string;
  isEvalUser: boolean;
  tokenType: AuthTokenType;
}

export interface McpExecutionContext {
  authUser: McpAuthenticatedUser;
  correlationId: string;
  requestStartedAt: number;
}

export function getMcpJwtSecret(): string {
  return process.env.JWT_SECRET ?? "dev-jwt-secret-change-me-at-least-32-chars";
}

export function createMcpExecutionContext(
  authUser: McpAuthenticatedUser,
  correlationId?: string,
): McpExecutionContext {
  return {
    authUser,
    correlationId: correlationId?.trim() || `mcp_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
    requestStartedAt: Date.now(),
  };
}

/**
 * Per-user authorization guard ensuring no MCP tool may ever read or mutate
 * another user's cart, confirmation, order, or profile record.
 */
export function assertMcpUserAuthorized(
  authUser: McpAuthenticatedUser,
  resourceOwnerUserId: string,
  resourceName = "resource",
): void {
  if (!authUser.userId || authUser.userId !== resourceOwnerUserId) {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      `Authenticated MCP user is not authorized to access this ${resourceName}.`,
      403,
      { resourceName },
    );
  }
}

export function extractBearerToken(authorizationHeader?: string): string {
  if (!authorizationHeader) {
    throw new AppError(
      ERROR_CODES.UNAUTHORIZED,
      "Missing Authorization: Bearer <token> header for /mcp",
      401,
    );
  }
  const trimmed = authorizationHeader.trim();
  if (!/^Bearer\s+/i.test(trimmed)) {
    throw new AppError(
      ERROR_CODES.UNAUTHORIZED,
      "Authorization header must use Bearer scheme for /mcp",
      401,
    );
  }
  const token = trimmed.replace(/^Bearer\s+/i, "").trim();
  if (!token || /\s/.test(token)) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Empty or malformed Bearer token for /mcp", 401);
  }
  return token;
}

/**
 * Cryptographically verifies an HS256 Bearer token (issued by POST /api/eval/token or
 * /api/auth/login or /api/auth/mcp-token) for stateless per-request MCP isolation.
 * Rejects missing, tampered, expired, or browser-cookie ("session") tokens.
 */
export function verifyMcpBearerHeader(
  authorizationHeader?: string,
  secret: string = getMcpJwtSecret(),
): McpAuthenticatedUser {
  const token = extractBearerToken(authorizationHeader);

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (typeof decoded !== "object" || decoded === null) {
      throw new AppError(ERROR_CODES.UNAUTHORIZED, "Invalid MCP Bearer token", 401);
    }

    const userId = decoded.sub;
    const email = (decoded as Record<string, unknown>).email;
    const isEvalUser = (decoded as Record<string, unknown>).isEvalUser;
    const tokenType = (decoded as Record<string, unknown>).tokenType;

    if (
      typeof userId !== "string" ||
      typeof email !== "string" ||
      typeof isEvalUser !== "boolean" ||
      (tokenType !== "eval" && tokenType !== "bearer")
    ) {
      throw new AppError(
        ERROR_CODES.UNAUTHORIZED,
        "MCP requires a valid bearer or eval token (browser session cookies are not accepted)",
        401,
      );
    }

    return {
      userId,
      email,
      isEvalUser,
      tokenType,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError(ERROR_CODES.UNAUTHORIZED, "Expired MCP Bearer token", 401, {
        reason: "TOKEN_EXPIRED",
      });
    }
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Invalid or tampered MCP Bearer token", 401, {
      reason: "TOKEN_INVALID",
    });
  }
}

/**
 * Full runtime authentication for /mcp: verifies cryptographic JWT claims AND confirms
 * the user exists in PostgreSQL so cross-user isolation is grounded in live DB records.
 * Strictly ignores any browser Cookie headers — external MCP clients authenticate via Bearer only.
 */
export async function authenticateMcpRequest(
  authorizationHeader?: string,
  options?: {
    secret?: string;
    verifyUserExists?: (
      userId: string,
    ) => Promise<{ id: string; email: string; isEvalUser: boolean } | null>;
  },
): Promise<McpAuthenticatedUser> {
  const claims = verifyMcpBearerHeader(authorizationHeader, options?.secret);

  const lookup =
    options?.verifyUserExists ??
    (async (userId: string) =>
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, isEvalUser: true },
      }));

  const dbUser = await lookup(claims.userId);
  if (!dbUser) {
    throw new AppError(
      ERROR_CODES.UNAUTHORIZED,
      "User associated with MCP Bearer token was not found",
      401,
    );
  }

  return {
    userId: dbUser.id,
    email: dbUser.email,
    isEvalUser: dbUser.isEvalUser,
    tokenType: claims.tokenType,
  };
}
