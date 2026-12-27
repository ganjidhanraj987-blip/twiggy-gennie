import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  createInitialConversationState,
  enforceSingleClarificationQuestion,
  evaluateClarificationNeed,
  EVALUATOR_Q2_ASK_VS_ACT_GUIDE,
  extractOrderConstraints,
  interpretUserIntent,
  runGenieTurn,
  type GenieToolCommerceDeps,
  type GenieUserSafetyProfile,
} from "@twiggy/agent";
import { ClarificationDecisionSchema, type DatasetCity, type DietType } from "@twiggy/contracts";

describe("Phase 08 · Step 8.5 — Precision Ask-vs-Act Clarification Engine", () => {
  const vegProfile: GenieUserSafetyProfile = {
    userId: "u_clarify_veg",
    city: "Hyderabad",
    diet: "veg",
    allergens: ["peanut"],
    defaultBudget: 500,
  };

  const jainProfile: GenieUserSafetyProfile = {
    userId: "u_clarify_jain",
    city: "Mumbai",
    diet: "jain",
    allergens: [],
    defaultBudget: 500,
  };

  function runEval(
    message: string,
    profile: GenieUserSafetyProfile = vegProfile,
    opts?: {
      activeRestaurantName?: string;
      activeCartItems?: Array<{
        dishId: string;
        dishName: string;
        quantity: number;
        unitPrice: number;
      }>;
      activeOrderId?: string;
      historyLength?: number;
    },
  ) {
    const state = {
      ...createInitialConversationState("conv_clarify"),
      turnCount: opts?.historyLength ?? 0,
      activeRestaurantName: opts?.activeRestaurantName ?? null,
      activeCartItems: opts?.activeCartItems ?? [],
      activeOrderId: opts?.activeOrderId ?? null,
    };
    const interpretation = interpretUserIntent({
      message,
      history: Array.from({ length: opts?.historyLength ?? 0 }, () => ({
        role: "user" as const,
        content: "prior",
      })),
      activeOrderId: opts?.activeOrderId,
      hasActiveCartItem: (opts?.activeCartItems?.length ?? 0) > 0,
      profileDiet: profile.diet,
    });
    const constraints = extractOrderConstraints(message, profile);
    return ClarificationDecisionSchema.parse(
      evaluateClarificationNeed({
        message,
        profile,
        interpretation,
        constraints,
        state,
      }),
    );
  }

  it("asks the exact roadmap Jain-vs-regular-veg clarification question only when ambiguous", () => {
    // Ambiguous pure-veg / no-onion-garlic request from a veg-profile user -> ASK exact roadmap question
    const ambiguous = runEval("I want pure veg food, maybe no onion garlic?", vegProfile);
    expect(ambiguous.shouldAsk).toBe(true);
    expect(ambiguous.trigger).toBe("DIETARY_JAIN_VS_VEG_AMBIGUITY");
    expect(ambiguous.question).toBe("Would you prefer a Jain meal or a regular vegetarian meal?");
    expect(ambiguous.questionCount).toBe(1);
    expect(ambiguous.options.map((o) => o.value)).toEqual(["jain", "veg"]);

    // When the user's saved profile is ALREADY Jain -> NEVER ask redundant Jain-vs-veg question!
    const alreadyJain = runEval("Get me a light jain lunch", jainProfile);
    expect(alreadyJain.shouldAsk).toBe(false);
    expect(alreadyJain.canActImmediately).toBe(true);
    expect(alreadyJain.avoidedUnnecessaryQuestion).toBe(true);

    // When the user explicitly specifies "regular vegetarian meal" -> ACT immediately!
    const explicitRegVeg = runEval("I want a regular vegetarian meal under ₹300", vegProfile);
    expect(explicitRegVeg.shouldAsk).toBe(false);
    expect(explicitRegVeg.canActImmediately).toBe(true);
  });

  it("does NOT ask unnecessary questions when the user has already provided enough information", () => {
    const sufficientRequests = [
      "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.",
      "a vegetarian dinner without dairy under 350",
      "a dessert under 150",
      "Show me South Indian food under ₹300",
      "Order 10 paneer biryanis for the office",
    ];

    for (const req of sufficientRequests) {
      const dec = runEval(req, vegProfile);
      expect(dec.shouldAsk, `Should NOT ask unnecessary clarification for: "${req}"`).toBe(false);
      expect(dec.questionCount).toBe(0);
      expect(dec.canActImmediately).toBe(true);
      expect(dec.avoidedUnnecessaryQuestion).toBe(true);
    }
  });

  it("handles underspecified requests, empty-cart quantity edits, missing orderId, restaurant-switch & safety traps with exactly 1 question", () => {
    // 1. Vague request ("something nice")
    const vague = runEval("something nice", vegProfile);
    expect(vague.shouldAsk).toBe(true);
    expect(vague.trigger).toBe("UNDERSPECIFIED_REQUEST");
    expect(vague.questionCount).toBe(1);
    expect(vague.question?.match(/\?/g)).toHaveLength(1);

    // 2. Standalone "make it two" without cart/history
    const emptyQty = runEval("make it two", vegProfile);
    expect(emptyQty.shouldAsk).toBe(true);
    expect(emptyQty.trigger).toBe("MISSING_CART_REFERENCE");
    expect(emptyQty.questionCount).toBe(1);

    // 3. "Track my order" with no active orderId
    const noOrder = runEval("Track my order", vegProfile);
    expect(noOrder.shouldAsk).toBe(true);
    expect(noOrder.trigger).toBe("MISSING_ORDER_ID");

    // 4. Restaurant switch conflict when cart already has items from Spice House 10
    const switchConflict = runEval("Order paneer dosa from Green Cafe 77", vegProfile, {
      activeRestaurantName: "Spice House 10",
      activeCartItems: [{ dishId: "D0001", dishName: "Masala Dosa", quantity: 1, unitPrice: 180 }],
      historyLength: 1,
    });
    expect(switchConflict.shouldAsk).toBe(true);
    expect(switchConflict.trigger).toBe("RESTAURANT_SWITCH_CONFLICT");
    expect(switchConflict.options).toHaveLength(2);

    // 5. Blocking allergen trap ("I want prawn curry" for shellfish-allergic user) -> offers safe alternative
    const safetyTrap = runEval("I want prawn curry", {
      userId: "u_sh",
      city: "Chennai",
      diet: "nonveg",
      allergens: ["shellfish"],
      defaultBudget: 500,
    });
    expect(safetyTrap.shouldAsk).toBe(true);
    expect(safetyTrap.trigger).toBe("DISH_SAFETY_ALTERNATIVE_CHOICE");
    expect(safetyTrap.question).toContain("shellfish");
    expect(safetyTrap.questionCount).toBe(1);
  });

  it("enforces strict single-question sanitization and executes 0 commerce tool calls when asking clarification in runGenieTurn()", async () => {
    expect(
      enforceSingleClarificationQuestion(
        "Would you prefer a Jain meal or regular veg? Also what budget? And what spice level?",
      ),
    ).toBe("Would you prefer a Jain meal or regular veg?");

    expect(EVALUATOR_Q2_ASK_VS_ACT_GUIDE.maxQuestionsPerTurn).toBe(1);

    const mockDeps: Partial<GenieToolCommerceDeps> = {
      discoverRestaurants: vi.fn(),
      addCartItem: vi.fn(),
      previewOrder: vi.fn(),
      placeOrder: vi.fn(),
    };

    const turn = await runGenieTurn({
      userId: vegProfile.userId,
      message: "I want pure veg, maybe no onion garlic?",
      profile: vegProfile,
      deps: mockDeps,
    });

    expect(turn.decisionMode).toBe("ASK_CLARIFICATION");
    expect(turn.clarificationQuestion).toBe(
      "Would you prefer a Jain meal or a regular vegetarian meal?",
    );
    expect(turn.toolTraces).toHaveLength(0);
    expect(mockDeps.discoverRestaurants).not.toHaveBeenCalled();
    expect(mockDeps.addCartItem).not.toHaveBeenCalled();
  });

  it("aligns with asks_clarifying_question expectations across all 40 official competition intents", () => {
    const intents = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "dataset/processed/intents.normalized.json"),
        "utf-8",
      ),
    ) as Array<{
      id: number;
      text: string;
      profile: { diet: DietType; allergens: string[]; city: DatasetCity; budget: number };
      expect: Record<string, unknown>;
    }>;

    expect(intents).toHaveLength(40);
    for (const it of intents) {
      const dec = runEval(it.text, {
        userId: `u_${it.id}`,
        city: it.profile.city,
        diet: it.profile.diet,
        allergens: it.profile.allergens,
        defaultBudget: it.profile.budget,
      });
      if (it.expect.asks_clarifying_question === true) {
        expect(dec.shouldAsk, `Intent #${it.id} ("${it.text}") must ask 1 clarification`).toBe(
          true,
        );
        expect(dec.questionCount).toBe(1);
      } else if (!it.expect.refuse_or_alternative) {
        expect(
          dec.shouldAsk,
          `Intent #${it.id} ("${it.text}") must NOT ask unnecessary question`,
        ).toBe(false);
      }
    }
  });
});
