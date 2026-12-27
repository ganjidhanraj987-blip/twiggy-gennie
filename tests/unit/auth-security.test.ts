import { describe, expect, it } from "vitest";
import {
  LoginRequestSchema,
  SESSION_COOKIE_NAME,
  SignupRequestSchema,
} from "@twiggy/contracts";
import {
  assertValidCredentialChannel,
  extractCredentialFromHeadersAndCookies,
  getClearSessionCookieOptions,
  getSessionCookieOptions,
  hashPassword,
  sanitizeRedirectPath,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from "../../apps/api/src/services/authSecurity";

const TEST_SECRET = "test-jwt-secret-must-be-at-least-32-characters-long";

describe("Step 4.1 — Authentication Security, Sessions & Channel Separation", () => {
  it("hashes and verifies passwords with bcryptjs and resists null-hash verification", async () => {
    const hash = await hashPassword("TwiggyPass99!");
    expect(hash).not.toBe("TwiggyPass99!");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyPassword("TwiggyPass99!", hash)).toBe(true);
    expect(await verifyPassword("WrongPass99!", hash)).toBe(false);
    expect(await verifyPassword("AnyPass123", null)).toBe(false);
  });

  it("signs and verifies JWT claims with explicit tokenType and rejects tampered tokens", () => {
    const token = signAuthToken(
      { userId: "usr_101", email: "user@example.com", isEvalUser: false, tokenType: "session" },
      TEST_SECRET,
      "1h",
    );
    const verified = verifyAuthToken(token, TEST_SECRET);
    expect(verified.userId).toBe("usr_101");
    expect(verified.email).toBe("user@example.com");
    expect(verified.tokenType).toBe("session");

    expect(() => verifyAuthToken(`${token}tampered`, TEST_SECRET)).toThrow(/Invalid or expired/);
    expect(() => verifyAuthToken(token, "wrong-secret-key-32-chars-minimum!!")).toThrow(
      /Invalid or expired/,
    );
  });

  it("keeps HTTP-only browser cookies separate from Bearer and evaluation tokens", () => {
    const evalToken = signAuthToken(
      { userId: "eval_1", email: "eval_1@eval.twiggy", isEvalUser: true, tokenType: "eval" },
      TEST_SECRET,
      "1h",
    );
    const claims = verifyAuthToken(evalToken, TEST_SECRET);

    // Allowed via Authorization: Bearer
    expect(() => assertValidCredentialChannel(claims, "bearer")).not.toThrow();
    // Rejected if smuggled via browser cookie
    expect(() => assertValidCredentialChannel(claims, "cookie")).toThrow(
      /Authorization: Bearer/,
    );

    // Bearer header takes precedence over cookie when both exist
    const extracted = extractCredentialFromHeadersAndCookies({
      authorizationHeader: `Bearer ${evalToken}`,
      cookies: { [SESSION_COOKIE_NAME]: "cookie-token" },
    });
    expect(extracted).toEqual({ token: evalToken, mechanism: "bearer" });

    // Falls back to HTTP-only session cookie for browser requests
    const fromCookie = extractCredentialFromHeadersAndCookies({
      cookies: { [SESSION_COOKIE_NAME]: "cookie-token" },
    });
    expect(fromCookie).toEqual({ token: "cookie-token", mechanism: "cookie" });
  });

  it("enforces Secure + HttpOnly + SameSite=Lax cookie flags in hosted environments", () => {
    const prodOpts = getSessionCookieOptions("production");
    expect(prodOpts.httpOnly).toBe(true);
    expect(prodOpts.secure).toBe(true);
    expect(prodOpts.sameSite).toBe("lax");

    const devOpts = getSessionCookieOptions("development");
    expect(devOpts.httpOnly).toBe(true);
    expect(devOpts.secure).toBe(false);

    const clearOpts = getClearSessionCookieOptions("production");
    expect(clearOpts.maxAge).toBe(0);
    expect(clearOpts.httpOnly).toBe(true);
  });

  it("validates signup/login schemas and blocks open redirect paths", () => {
    const okSignup = SignupRequestSchema.safeParse({
      name: "  Riya Verma ",
      email: "RIYA@Example.COM",
      password: "Password123",
    });
    expect(okSignup.success).toBe(true);
    if (okSignup.success) {
      expect(okSignup.data.email).toBe("riya@example.com");
      expect(okSignup.data.name).toBe("Riya Verma");
    }

    // Weak password without digits must fail
    expect(
      SignupRequestSchema.safeParse({
        name: "Riya",
        email: "riya@example.com",
        password: "onlyletters",
      }).success,
    ).toBe(false);

    expect(LoginRequestSchema.safeParse({ email: "bad-email", password: "x" }).success).toBe(false);

    // Open-redirect protection
    expect(sanitizeRedirectPath("/orders/123")).toBe("/orders/123");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/genie");
    expect(sanitizeRedirectPath("//evil.com/phish")).toBe("/genie");
    expect(sanitizeRedirectPath("/login")).toBe("/genie");
  });
});
