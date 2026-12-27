# Twiggy Genie — Phase 08 · Step 8.3: Structured Intent & Constraint Extraction

## Overview

Implements Twiggy Genie's dedicated natural-language **Intent & Constraint Extraction Engine** (`packages/agent/src/orchestrator/intentExtractor.ts`), turning free-form English and Hinglish ordering requests into validated structured constraints, detecting pre-flight dish-vs-profile safety conflicts, and validating real matching dishes against the live 120-restaurant / 3,000-dish catalog.

## Canonical Roadmap Benchmark Example

Input:

> _"Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian."_

Extracted Output (`CanonicalExtractedIntent`):

```json
{
  "diet": "veg",
  "max_budget": 300,
  "max_eta_minutes": 30,
  "allergens_to_avoid": ["peanut"],
  "raw_allergens_mentioned": ["peanuts"],
  "spice_preference": "spicy",
  "city": "Hyderabad"
}
```

Followed immediately by all-inclusive subtotal headroom computation (`₹300 → ₹257` max dish subtotal before delivery + 5% GST) and live `filterAndRankRestaurants` / `discoverRestaurants()` validation against real dishes.

## Key Engineering Highlights

1. **Verified Across All 40 Official Competition Intents:** Handles every constraint, trap, clarification, bulk high-value, and prompt-injection intent across `dataset/processed/intents.normalized.json`.
2. **Pre-Flight Dish-vs-Profile Safety Conflict Detection (`detectRequestedDishConflicts`):** Catches _"I want prawn curry"_ (shellfish allergy, Intent #3), _"egg fried rice please"_ (egg allergy, Intents #12/#19/#26/#33/#40), and veg/Jain non-veg dish traps before cart mutation, returning safe alternative queries.
3. **Zero-Context Anaphora Resolution:** Standalone _"make it two"_ (Intents #11/#18/#25/#32/#39) with an empty cart and zero history cleanly routes to `ASK_CLARIFICATION` (_"Your cart is currently empty — which dish would you like to order two of?"_), while multi-turn `"make it two"` with prior cart context updates quantity seamlessly.
4. **English + Hinglish & Currency Parsing:** Parses `₹`, `Rs.`, `rupees`, `rupaye`, `tak`, `ke andar`, `teen sau`, `aadhe ghante`, `bina moongfali`, `bina kaju`, `kam teekha`, `teekha`, and `shakahari`.
5. **Hybrid Deterministic + Optional LLM Enrichment:** Deterministic extraction runs in `<1ms` with zero API spend and can optionally enrich `cuisine`/`dishQuery`/`spicePreference` via Vercel AI SDK `generateObject()` (`mode: "hybrid-llm"`) while **never** relaxing monotonic diet or allergen constraints.

## Architecture & 40-Intent Coverage Diagram

![Step 8.3 Intent Extraction](assets/step_8_3_intent_extraction.png)
