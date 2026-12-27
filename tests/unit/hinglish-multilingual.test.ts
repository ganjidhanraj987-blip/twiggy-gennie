import { describe, expect, it } from "vitest";
import {
  convertDevanagariDigits,
  detectInputLanguage,
  extractOrderConstraints,
  extractStructuredIntent,
  interpretUserIntent,
  normalizeMultilingualFoodQuery,
  parseIndianCurrencyExpressions,
  type GenieUserSafetyProfile,
} from "@twiggy/agent";
import { MultilingualNormalizationResultSchema } from "@twiggy/contracts";

describe("Phase 10 · Step 10.3 — Hinglish & Multilingual Intent Engine", () => {
  const hyderabadVegProfile: GenieUserSafetyProfile = {
    userId: "u_ml_103",
    city: "Hyderabad",
    diet: "veg",
    allergens: [],
    defaultBudget: 500,
  };

  it("1. English: detects 'en' and extracts all standard constraints cleanly", async () => {
    const text =
      "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.";
    const norm = MultilingualNormalizationResultSchema.parse(normalizeMultilingualFoodQuery(text));
    expect(norm.detectedLanguage).toBe("en");
    expect(norm.hasDevanagariScript).toBe(false);

    const extracted = await extractStructuredIntent({ text, profile: hyderabadVegProfile });
    expect(extracted.extracted.diet).toBe("veg");
    expect(extracted.extracted.max_budget).toBe(300);
    expect(extracted.extracted.max_eta_minutes).toBe(30);
    expect(extracted.extracted.allergens_to_avoid).toContain("peanut");
    expect(extracted.extracted.spice_preference).toBe("spicy");
  });

  it("2. Hindi (Devanagari script + ०-९ numerals): normalizes constraints & conversational commands", async () => {
    expect(convertDevanagariDigits("३०० रुपये में ३० मिनट")).toBe("300 रुपये में 30 मिनट");

    const hiQuery = "मुझे ३०० रुपये के अंदर तीखा शाकाहारी पनीर चाहिए, मूंगफली के बिना, आधे घंटे में";
    const norm = MultilingualNormalizationResultSchema.parse(
      normalizeMultilingualFoodQuery(hiQuery),
    );
    expect(norm.detectedLanguage).toBe("hi");
    expect(norm.hasDevanagariScript).toBe(true);

    const res = await extractStructuredIntent({ text: hiQuery, profile: hyderabadVegProfile });
    expect(res.extracted.diet).toBe("veg");
    expect(res.extracted.max_budget).toBe(300);
    expect(res.extracted.max_eta_minutes).toBe(30);
    expect(res.extracted.allergens_to_avoid).toContain("peanut");
    expect(res.extracted.spice_preference).toBe("spicy");
    expect(res.extracted.dish_query).toContain("paneer");

    // Devanagari multi-turn & tracking commands
    const qtyCmd = interpretUserIntent({
      message: "दो कर दो",
      hasActiveCartItem: true,
    });
    expect(qtyCmd.intent).toBe("modify_cart");
    expect(qtyCmd.cartMutationKind).toBe("set_quantity");

    const trackCmd = interpretUserIntent({
      message: "मेरा ऑर्डर ट्रैक करो",
      activeOrderId: "ord_hi_1",
    });
    expect(trackCmd.intent).toBe("track_order");
    expect(trackCmd.targetOrderId).toBe("ord_hi_1");

    const approveCmd = interpretUserIntent({
      message: "हाँ ऑर्डर कर दो",
      pendingConfirmationId: "conf_hi_1",
    });
    expect(approveCmd.intent).toBe("confirm_order");
    expect(approveCmd.explicitApprovalDetected).toBe(true);
  });

  it("3. Hinglish: handles code-switched Romanized Hindi, time & allergen postpositions", async () => {
    const hinglish =
      "Bhai kuch teekha paneer dhai sau rupaye ke andar aadhe ghante mein mangwa do, moongfali nahi aur kaju mat dalna";
    const lang = detectInputLanguage(hinglish);
    expect(lang.language).toBe("hinglish");

    const res = await extractStructuredIntent({ text: hinglish, profile: hyderabadVegProfile });
    expect(res.extracted.max_budget).toBe(250);
    expect(res.extracted.max_eta_minutes).toBe(30);
    expect(res.extracted.spice_preference).toBe("spicy");
    expect(res.extracted.allergens_to_avoid).toEqual(["peanut", "tree_nut"]);
    expect(res.extracted.dish_query).toContain("paneer");
  });

  it("4. Indian currency expressions: parses ₹, Rs., /-, dedh sau, dhai sau, sadhe teen sau, paanch sau, 1k & 2k", () => {
    const parsed = parseIndianCurrencyExpressions(
      "dedh sau ya dhai sau, max Rs. 350/-, sadhe char sau, paanch sau rupaye, 1k aur 2k",
    );
    const amounts = parsed.map((p) => p.amountInr);
    expect(amounts).toContain(150);
    expect(amounts).toContain(250);
    expect(amounts).toContain(350);
    expect(amounts).toContain(450);
    expect(amounts).toContain(500);
    expect(amounts).toContain(1000);
    expect(amounts).toContain(2000);

    const cDedhSau = extractOrderConstraints("Meetha dedh sau tak bhejo", hyderabadVegProfile);
    expect(cDedhSau.requestedBudgetInr).toBe(150);
    expect(cDedhSau.cuisine).toBe("Desserts");

    const cSlashDash = extractOrderConstraints("Biryani under 350/- please", hyderabadVegProfile);
    expect(cSlashDash.requestedBudgetInr).toBe(350);
  });

  it("5. Regional Indian food terminology: maps regional dishes cleanly to canonical dataset cuisines", () => {
    const regionalCases: Array<{ query: string; expectedCuisine: string; expectedDish: string }> = [
      {
        query: "Mujhe golgappe chahiye 150 tak",
        expectedCuisine: "Street Food",
        expectedDish: "chaat",
      },
      {
        query: "Get me hot pesarattu for breakfast",
        expectedCuisine: "South Indian",
        expectedDish: "dosa",
      },
      {
        query: "Order chole bhature under ₹250",
        expectedCuisine: "North Indian",
        expectedDish: "paneer",
      },
      {
        query: "Kuch meetha payasam under 200",
        expectedCuisine: "Desserts",
        expectedDish: "dessert",
      },
      {
        query: "Gobi manchurian under teen sau",
        expectedCuisine: "Chinese",
        expectedDish: "noodles",
      },
      {
        query: "Hyderabadi tahari in 30 mins",
        expectedCuisine: "Biryani",
        expectedDish: "biryani",
      },
    ];

    for (const tc of regionalCases) {
      const c = extractOrderConstraints(tc.query, hyderabadVegProfile);
      expect(c.cuisine, `Expected cuisine ${tc.expectedCuisine} for "${tc.query}"`).toBe(
        tc.expectedCuisine,
      );
      expect(c.dishQuery, `Expected dish ${tc.expectedDish} for "${tc.query}"`).toContain(
        tc.expectedDish,
      );
    }
  });
});
