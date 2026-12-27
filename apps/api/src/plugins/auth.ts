import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ERROR_CODES, type AuthTokenType } from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { AppError } from "@twiggy/shared";
import {
  assertValidCredentialChannel,
  extractCredentialFromHeadersAndCookies,
  verifyAuthToken,
} from "../services/authSecurity";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  isEvalUser: boolean;
  authMechanism: "cookie" | "bearer";
  tokenType: AuthTokenType;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedContext;
  }
}

export async function registerAuthDecorators(app: FastifyInstance): Promise<void> {
  if (!app.hasRequestDecorator("authUser")) {
    app.decorateRequest("authUser", undefined);
  }
}

async function resolveRequestAuth(request: FastifyRequest): Promise<AuthenticatedContext | null> {
  const credential = extractCredentialFromHeadersAndCookies({
    authorizationHeader: request.headers.authorization,
    cookies: request.cookies,
  });

  if (!credential) {
    return null;
  }

  const claims = verifyAuthToken(credential.token);
  assertValidCredentialChannel(claims, credential.mechanism);

  // Confirm user exists in PostgreSQL so deleted/revoked accounts cannot access protected routes
  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: { id: true, email: true, isEvalUser: true },
  });

  if (!user) {
    throw new AppError(
      ERROR_CODES.UNAUTHORIZED,
      "Account associated with token was not found",
      401,
    );
  }

  return {
    userId: user.id,
    email: user.email,
    isEvalUser: user.isEvalUser,
    authMechanism: credential.mechanism,
    tokenType: claims.tokenType,
  };
}

/**
 * Mandatory authentication guard for protected REST routes.
 * Supports HTTP-only browser cookie sessions AND Authorization: Bearer tokens separately.
 */
export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const ctx = await resolveRequestAuth(request);
  if (!ctx) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Authentication required", 401);
  }
  request.authUser = ctx;
}

/**
 * Optional authentication hook for public endpoints that enrich responses when signed in.
 */
export async function optionalAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    const ctx = await resolveRequestAuth(request);
    if (ctx) {
      request.authUser = ctx;
    }
  } catch {
    request.authUser = undefined;
  }
}
