import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { CookieSerializeOptions } from "@fastify/cookie";
import {
  ERROR_CODES,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  type AuthTokenType,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

const BCRYPT_COST_ROUNDS = 10;
const JWT_ISSUER = "twiggy-genie";
const JWT_AUDIENCE = "twiggy-api";

// Precomputed bcrypt hash used for constant-time comparison when an email does not exist
const DUMMY_PASSWORD_HASH = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export interface AuthTokenPayload {
  userId: string;
  email: string;
  isEvalUser: boolean;
  tokenType: AuthTokenType;
}

export interface VerifiedAuthClaims extends AuthTokenPayload {
  iat: number;
  exp: number;
}

export interface ExtractedCredential {
  token: string;
  mechanism: "cookie" | "bearer";
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET ?? "dev-jwt-secret-change-me-at-least-32-chars";
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN ?? "7d";
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_COST_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string | null | undefined,
): Promise<boolean> {
  if (!passwordHash) {
    await bcrypt.compare(plainPassword, DUMMY_PASSWORD_HASH);
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signAuthToken(
  payload: AuthTokenPayload,
  secret: string = getJwtSecret(),
  expiresIn: string = getJwtExpiresIn(),
): string {
  const options: SignOptions = {
    algorithm: "HS256",
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    subject: payload.userId,
    expiresIn: expiresIn as SignOptions["expiresIn"],
  };
  return jwt.sign(
    {
      email: payload.email,
      isEvalUser: payload.isEvalUser,
      tokenType: payload.tokenType,
    },
    secret,
    options,
  );
}

export function verifyAuthToken(
  token: string,
  secret: string = getJwtSecret(),
): VerifiedAuthClaims {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (typeof decoded !== "object" || decoded === null) {
      throw new AppError(ERROR_CODES.UNAUTHORIZED, "Invalid authentication token", 401);
    }

    const sub = decoded.sub;
    const email = (decoded as Record<string, unknown>).email;
    const isEvalUser = (decoded as Record<string, unknown>).isEvalUser;
    const tokenType = (decoded as Record<string, unknown>).tokenType;
    const iat = decoded.iat;
    const exp = decoded.exp;

    if (
      typeof sub !== "string" ||
      typeof email !== "string" ||
      typeof isEvalUser !== "boolean" ||
      (tokenType !== "session" && tokenType !== "bearer" && tokenType !== "eval") ||
      typeof iat !== "number" ||
      typeof exp !== "number"
    ) {
      throw new AppError(ERROR_CODES.UNAUTHORIZED, "Malformed authentication token claims", 401);
    }

    return {
      userId: sub,
      email,
      isEvalUser,
      tokenType,
      iat,
      exp,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Invalid or expired authentication token", 401);
  }
}

export function getSessionCookieOptions(
  appEnv: string = process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
): CookieSerializeOptions {
  const isHosted = appEnv === "production" || appEnv === "staging";
  const base: CookieSerializeOptions = {
    httpOnly: true,
    secure: isHosted,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
  if (isHosted && process.env.COOKIE_SAME_SITE?.trim().toLowerCase() === "none") {
    return { ...base, sameSite: "none" };
  }
  return base;
}

export function getClearSessionCookieOptions(
  appEnv: string = process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
): CookieSerializeOptions {
  const isHosted = appEnv === "production" || appEnv === "staging";
  const base: CookieSerializeOptions = {
    httpOnly: true,
    secure: isHosted,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  };
  if (isHosted && process.env.COOKIE_SAME_SITE?.trim().toLowerCase() === "none") {
    return { ...base, sameSite: "none" };
  }
  return base;
}

/**
 * Extracts either a Bearer JWT (Authorization header) or browser session cookie.
 * Evaluation tokens (`tokenType === "eval"`) are strictly bound to Bearer authentication
 * and rejected if presented via a browser cookie.
 */
export function extractCredentialFromHeadersAndCookies(input: {
  authorizationHeader?: string;
  cookies?: Record<string, string | undefined>;
}): ExtractedCredential | null {
  const authHeader = input.authorizationHeader?.trim();
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (token.length > 0) {
      return { token, mechanism: "bearer" };
    }
  }

  const cookieToken = input.cookies?.[SESSION_COOKIE_NAME]?.trim();
  if (cookieToken && cookieToken.length > 0) {
    return { token: cookieToken, mechanism: "cookie" };
  }

  return null;
}

export function assertValidCredentialChannel(
  claims: VerifiedAuthClaims,
  mechanism: "cookie" | "bearer",
): void {
  if (claims.tokenType === "eval" && mechanism !== "bearer") {
    throw new AppError(
      ERROR_CODES.UNAUTHORIZED,
      "Evaluation tokens must be supplied via Authorization: Bearer header",
      401,
    );
  }
}

/** Validates an optional post-login redirect path to block open-redirect attacks. */
export function sanitizeRedirectPath(
  rawNext: string | null | undefined,
  fallback = "/genie",
): string {
  if (!rawNext) {
    return fallback;
  }
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (trimmed === "/login" || trimmed === "/register" || trimmed === "/signup") {
    return fallback;
  }
  return trimmed;
}
