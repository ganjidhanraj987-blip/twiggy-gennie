import { randomUUID } from "node:crypto";
import {
  CITY_CENTROIDS,
  EvalTokenRequestSchema,
  EvalTokenResponseSchema,
  type DatasetCity,
  type DietType,
  type EvalTokenResponse,
} from "@twiggy/contracts";
import {
  withTransaction,
} from "@twiggy/database";
import { normalizeAllergens } from "@twiggy/shared";
import { signAuthToken } from "./authSecurity";

export const DEFAULT_EVAL_BUDGET_INR = 500;
export const EVAL_TOKEN_EXPIRES_IN = "24h";
const EVAL_NON_LOGIN_PASSWORD_SENTINEL = "!EVAL_BEARER_ONLY_NO_PASSWORD_LOGIN!";

export interface PreparedEvalProvisioning {
  syntheticName: string;
  syntheticEmail: string;
  diet: DietType;
  allergens: string[];
  city: DatasetCity;
  address: string;
  lat: number;
  lng: number;
  defaultBudget: number;
}

/**
 * Pure, deterministic evaluator provisioning builder:
 *  - Validates diet, allergens, city & optional budget via EvalTokenRequestSchema
 *  - Normalizes all allergen aliases (e.g. ["peanuts"] -> ["peanut"])
 *  - Defaults omitted/null budget to ₹500 (matching 39/40 official sample intents)
 *  - Attaches deterministic CITY_CENTROIDS[city] coordinates for Haversine ETA calculations
 *  - Generates a collision-free synthetic user identity per call
 */
export function prepareEvalUserProvisioning(rawInput: unknown): PreparedEvalProvisioning {
  const parsed = EvalTokenRequestSchema.parse(rawInput);
  const nonce = randomUUID().replace(/-/g, "").slice(0, 16);
  const centroid = CITY_CENTROIDS[parsed.city];
  const normalizedAllergens = normalizeAllergens(parsed.allergens);
  const defaultBudget =
    parsed.budget !== undefined && parsed.budget !== null
      ? parsed.budget
      : DEFAULT_EVAL_BUDGET_INR;

  return {
    syntheticName: `Eval Diner ${nonce.slice(0, 8)}`,
    syntheticEmail: `eval_${nonce}@eval.twiggy.local`,
    diet: parsed.diet,
    allergens: normalizedAllergens,
    city: parsed.city,
    address: `${parsed.city} City Centre`,
    lat: centroid.lat,
    lng: centroid.lng,
    defaultBudget,
  };
}

/**
 * Mandatory competition contract implementation for POST /api/eval/token:
 *  1. Creates a brand-new isolated User (isEvalUser = true)
 *  2. Creates 1:1 UserProfile (onboardingCompleted = true) + default UserAddress + empty Cart
 *  3. Signs an HS256 Bearer JWT (tokenType = "eval") accepted by /mcp and protected /api/* routes
 *  4. Returns the exact JSON shape { token }
 */
export async function issueEvaluationToken(rawInput: unknown): Promise<EvalTokenResponse> {
  const plan = prepareEvalUserProvisioning(rawInput);

  const createdUser = await withTransaction(async (tx) => {
    return tx.user.create({
      data: {
        name: plan.syntheticName,
        email: plan.syntheticEmail,
        passwordHash: EVAL_NON_LOGIN_PASSWORD_SENTINEL,
        isEvalUser: true,
        profile: {
          create: {
            diet: plan.diet,
            allergens: plan.allergens,
            city: plan.city,
            address: plan.address,
            lat: plan.lat,
            lng: plan.lng,
            defaultBudget: plan.defaultBudget,
            onboardingCompleted: true,
          },
        },
        addresses: {
          create: {
            label: "Eval Location",
            line1: plan.address,
            city: plan.city,
            lat: plan.lat,
            lng: plan.lng,
            isDefault: true,
          },
        },
        cart: {
          create: {
            version: 1,
          },
        },
      },
      select: {
        id: true,
        email: true,
        isEvalUser: true,
      },
    });
  });

  const token = signAuthToken(
    {
      userId: createdUser.id,
      email: createdUser.email,
      isEvalUser: true,
      tokenType: "eval",
    },
    undefined,
    EVAL_TOKEN_EXPIRES_IN,
  );

  return EvalTokenResponseSchema.parse({ token });
}
