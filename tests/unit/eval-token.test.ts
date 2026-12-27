import { describe, expect, it } from "vitest";
import { CITY_CENTROIDS, EvalTokenRequestSchema, EvalTokenResponseSchema } from "@twiggy/contracts";
import { authenticateMcpRequest, verifyMcpBearerHeader } from "@twiggy/mcp-server";
import {
  assertValidCredentialChannel,
  signAuthToken,
  verifyAuthToken,
} from "../../apps/api/src/services/authSecurity";
import {
  DEFAULT_EVAL_BUDGET_INR,
  prepareEvalUserProvisioning,
} from "../../apps/api/src/services/evalTokenService";

const TEST_SECRET = "eval-test-secret-must-be-at-least-32-characters-long";

describe("Step 4.3 — Competition Evaluation Token Endpoint (POST /api/eval/token)", () => {
  it("matches the exact competition input contract and normalizes peanuts -> peanut", () => {
    const plan = prepareEvalUserProvisioning({
      diet: "veg",
      allergens: ["peanuts"],
      city: "Hyderabad",
      budget: 500,
    });

    expect(plan.diet).toBe("veg");
    expect(plan.allergens).toEqual(["peanut"]);
    expect(plan.city).toBe("Hyderabad");
    expect(plan.defaultBudget).toBe(500);
    expect(plan.lat).toBe(CITY_CENTROIDS.Hyderabad.lat);
    expect(plan.lng).toBe(CITY_CENTROIDS.Hyderabad.lng);
    expect(plan.syntheticEmail).toMatch(/^eval_[a-f0-9]{16}@eval\.twiggy\.local$/);
  });

  it("defaults omitted/null budget to ₹500 and creates a unique fresh user identity per call", () => {
    const first = prepareEvalUserProvisioning({
      diet: "jain",
      allergens: ["Tree Nuts", "Milk"],
      city: "Mumbai",
    });
    const second = prepareEvalUserProvisioning({
      diet: "jain",
      allergens: ["Tree Nuts", "Milk"],
      city: "Mumbai",
      budget: null,
    });

    expect(first.defaultBudget).toBe(DEFAULT_EVAL_BUDGET_INR);
    expect(second.defaultBudget).toBe(DEFAULT_EVAL_BUDGET_INR);
    expect(first.allergens).toEqual(["dairy", "tree_nut"]);
    expect(first.syntheticEmail).not.toBe(second.syntheticEmail);
  });

  it("normalizes resilient diet/city aliases while rejecting invalid cities or diets", () => {
    const parsed = EvalTokenRequestSchema.parse({
      diet: "Non-Veg",
      allergens: ["Prawns"],
      city: "hyderabad",
    });
    expect(parsed.diet).toBe("nonveg");
    expect(parsed.city).toBe("Hyderabad");

    expect(
      EvalTokenRequestSchema.safeParse({
        diet: "keto",
        allergens: [],
        city: "Hyderabad",
      }).success,
    ).toBe(false);

    expect(
      EvalTokenRequestSchema.safeParse({
        diet: "veg",
        allergens: [],
        city: "Kolkata",
      }).success,
    ).toBe(false);
  });

  it("issues an HS256 eval Bearer token accepted by BOTH Fastify API and remote /mcp server", async () => {
    const evalToken = signAuthToken(
      {
        userId: "usr_eval_fresh_01",
        email: "eval_01@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      },
      TEST_SECRET,
      "24h",
    );

    // 1. Response contract is strictly { token }
    expect(EvalTokenResponseSchema.parse({ token: evalToken })).toEqual({ token: evalToken });

    // 2. Accepted by Fastify authSecurity via Bearer channel, rejected via Cookie channel
    const apiClaims = verifyAuthToken(evalToken, TEST_SECRET);
    expect(apiClaims.userId).toBe("usr_eval_fresh_01");
    expect(apiClaims.tokenType).toBe("eval");
    expect(() => assertValidCredentialChannel(apiClaims, "bearer")).not.toThrow();
    expect(() => assertValidCredentialChannel(apiClaims, "cookie")).toThrow(
      /Authorization: Bearer/,
    );

    // 3. Accepted by /mcp stateless Bearer verifier + live DB existence check
    const mcpUser = await authenticateMcpRequest(`Bearer ${evalToken}`, {
      secret: TEST_SECRET,
      verifyUserExists: async (id) => ({
        id,
        email: "eval_01@eval.twiggy.local",
        isEvalUser: true,
      }),
    });
    expect(mcpUser).toEqual({
      userId: "usr_eval_fresh_01",
      email: "eval_01@eval.twiggy.local",
      isEvalUser: true,
      tokenType: "eval",
    });
  });

  it("blocks missing, malformed, tampered, browser-session, or unknown-user tokens on /mcp", async () => {
    expect(() => verifyMcpBearerHeader(undefined, TEST_SECRET)).toThrow(/Missing Authorization/);
    expect(() => verifyMcpBearerHeader("Basic abc123", TEST_SECRET)).toThrow(/Bearer scheme/);
    expect(() => verifyMcpBearerHeader("Bearer invalid.jwt.token", TEST_SECRET)).toThrow(
      /Invalid or (?:expired|tampered)/,
    );

    // Browser cookie session token (tokenType: "session") must NOT be accepted as an MCP Bearer token
    const cookieSessionJwt = signAuthToken(
      {
        userId: "usr_web_1",
        email: "web@example.com",
        isEvalUser: false,
        tokenType: "session",
      },
      TEST_SECRET,
      "1h",
    );
    expect(() => verifyMcpBearerHeader(`Bearer ${cookieSessionJwt}`, TEST_SECRET)).toThrow(
      /browser session cookies are not accepted/,
    );

    // Deleted / non-existent user in DB must be rejected on /mcp
    const validEvalJwt = signAuthToken(
      {
        userId: "usr_deleted_99",
        email: "eval_99@eval.twiggy.local",
        isEvalUser: true,
        tokenType: "eval",
      },
      TEST_SECRET,
      "1h",
    );
    await expect(
      authenticateMcpRequest(`Bearer ${validEvalJwt}`, {
        secret: TEST_SECRET,
        verifyUserExists: async () => null,
      }),
    ).rejects.toThrow(/was not found/);
  });
});
