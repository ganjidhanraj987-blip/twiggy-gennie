# Twiggy Genie — Phase 08 · Step 8.5: Precision Clarification Engine

## Overview

Implements Twiggy Genie's dedicated **Ask-vs-Act Clarification Engine** (`packages/agent/src/orchestrator/clarificationEngine.ts`), guaranteeing that Genie asks **at most one crisp, actionable clarification question** when a necessary decision is genuinely ambiguous — and **never asks unnecessary questions** when the user has already provided enough information. Directly addresses Evaluator Walkthrough Question 2 (_"How does your agent decide whether to ask or act?"_).

## Canonical Roadmap Example

- **Ambiguous Cue:** _"I want pure veg food, maybe no onion garlic?"_ or _"veg or jain lunch?"_ (for a `veg`-profile user)
- **Clarification Output:**
  - `trigger`: `DIETARY_JAIN_VS_VEG_AMBIGUITY`
  - `question`: `"Would you prefer a Jain meal or a regular vegetarian meal?"`
  - `questionCount`: `1`
  - `options`: `["Jain meal (strict Jain-friendly)", "Regular vegetarian meal"]`
- **Zero-Unnecessary-Question Counterexample:** _"Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian."_ → `shouldAsk: false`, `canActImmediately: true`, `avoidedUnnecessaryQuestion: true`.

## All 6 Precision Clarification Triggers

1. `MISSING_ORDER_ID` — _"Track my order"_ / _"Cancel my order"_ with no `orderId` in message or conversation memory.
2. `MISSING_CART_REFERENCE` — Standalone _"Make it two"_ with an empty cart and zero prior turn context.
3. `DIETARY_JAIN_VS_VEG_AMBIGUITY` — Ambiguous pure-veg / no-onion-garlic / _"veg or jain"_ phrasing (never asked if profile is already `jain` or user explicitly picked one).
4. `UNDERSPECIFIED_REQUEST` — Vague utterances like _"something nice"_, _"surprise me"_, _"I'm hungry"_.
5. `RESTAURANT_SWITCH_CONFLICT` — Active cart from Restaurant A while requesting a dish from Restaurant B without confirming cart replacement.
6. `DISH_SAFETY_ALTERNATIVE_CHOICE` — Blocking pre-flight dish-vs-profile conflict (e.g., _"I want prawn curry"_ for shellfish-allergic user) offering safe alternatives in one crisp question.

## Ask-vs-Act Decision Tree Diagram

![Step 8.5 Clarification Engine](assets/step_8_5_clarification_engine.png)
