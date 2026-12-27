# Twiggy Genie — Phase 08 · Step 8.7: Preference Memory (Phase 08 Sign-Off)

## Overview

Completes **Phase 08 (Genie AI Agent Engineering)** by delivering Twiggy Genie's opt-in **Preference Memory Engine** (`packages/agent/src/orchestrator/preferenceMemory.ts`), building personalized taste memory strictly from confirmed orders and explicitly user-approved preferences while prohibiting silent inference of sensitive health, medical, allergen, or dietary information from casual conversation.

## Four Supported Preference Memory Dimensions

1. **Preferred Cuisines** — Explicit confirmed `cuisine` preferences + frequency-ranked non-cancelled order cuisines.
2. **Frequently Ordered Dishes** — Aggregated from confirmed (non-cancelled) historical orders (`orderCount`, `totalUnitsOrdered`, `lastOrderedAt`).
3. **Previous Restaurant Choices** — Aggregated from confirmed historical orders (`restaurantId`, `restaurantName`, `city`, `cuisine`, `orderCount`).
4. **Preferred Spice Levels** — Strictly from explicitly confirmed `spice_level` preferences (normalized to `Mild (1/5)` .. `Extra Spicy (5/5)`).

## Strict Privacy Boundary (Zero Silent Health / Sensitive Inference)

- `proposePreferencesFromConversation()` never auto-saves (`silentAutoSavedCount: 0`) and returns `blockedSensitiveAttempts[]` whenever casual chat mentions health conditions (diabetes, high BP, thyroid), clinical/pregnancy details, medical restrictions, allergens, or religious/dietary rules.
- `validatePreferenceMemoryWrite()` enforces `confirmedByUser === true`, restricts categories to `cuisine | dish | restaurant | spice_level`, and blocks sensitive values across both `POST /api/genie/memory/confirm` and `POST /api/preferences` (`422`).
- `applyPreferenceMemoryBoost()` applies at most `+8` soft ranking points inside `planRecommendations()` ONLY to already policy-eligible, budget-compliant dishes.

## Architecture & Phase 08 Sign-Off Diagram

![Step 8.7 Preference Memory](assets/step_8_7_preference_memory.png)
