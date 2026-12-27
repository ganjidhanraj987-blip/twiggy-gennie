# Twiggy Genie — Phase 09 · Step 9.4: Signature 3-Panel Genie Workspace

## Overview

Upgrades `/genie` into Twiggy Genie's flagship **Three-Panel Desktop AI Commerce Workspace** (`apps/web/src/components/genie/GenieWorkspace.tsx`), uniting persistent conversation history, streaming/orchestrated AI ordering, grounded recommendation cards, 1-question clarifications, live tool traces, 10-point server-verified approval cards, and a live cart + checkout preview — collapsing seamlessly into accessible slide-over drawers on mobile.

## Three-Panel Architecture

1. **Left Panel (`GenieLeftPanel.tsx`, `272px` desktop / left mobile drawer):**
   - **New Conversation** button (`POST /api/genie/conversations`)
   - **Recent Conversations** list hydrated from `GET /api/genie/conversations` + message history loader (`GET /api/genie/conversations/:id`)
   - **Saved Orders** quick cards hydrated from `GET /api/orders` with 1-click _"Track in chat"_
   - **Profile & Safety Shortcut** showing active diet, city, restricted allergens, default budget, link to `/profile` or `/onboarding`, and sign-out
2. **Middle Panel (`GenieWorkspace.tsx` + `GenieRecommendationStrip.tsx` + `sseClient.ts`):**
   - Live `ModelStatusBar` + `MultiTurnContextBar` + dual execution mode switch (**7-Component Orchestrated** vs **Live SSE Stream** over `POST /api/genie/chat/stream` with `AbortController` stop button)
   - Streaming `ChatMessage` bubbles with collapsible `ToolTrace`, `ExtractedConstraintsBar`, `ClarificationPromptCard`, grounded `GenieRecommendationStrip` (1-click Add to Cart), `OrderApprovalCard` (10-point summary + renewed `>₹2,000` gate), and inline `OrderStatus` confirmation banner
   - Sticky `ChatInput` with contextual starter and multi-turn quick prompts
3. **Right Panel (`GenieRightPanel.tsx`, `360px` desktop / right mobile drawer):**
   - `LiveCartPanel` syncing automatically after every Genie turn or recommendation add (restaurant name, ETA, quantities, server-verified subtotal/delivery/GST/total)
   - Seamless inline switch to server-generated `CheckoutPreview` + live `ConfirmationTokenTimerCard` countdown (5-minute TTL) without leaving the workspace

## Three-Panel Desktop & Mobile Drawer Blueprint

![Step 9.4 Signature 3-Panel Genie Workspace](assets/step_9_4_genie_workspace.png)
