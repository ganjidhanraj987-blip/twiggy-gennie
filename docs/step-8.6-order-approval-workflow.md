# Twiggy Genie — Phase 08 · Step 8.6: Order Approval Workflow

## Overview

Implements Twiggy Genie's strict two-phase **Order Approval Workflow** (`packages/agent/src/orchestrator/orderApprovalWorkflow.ts`), guaranteeing that the agent displays every required server-verified checkout detail and invokes `place_order` **only after explicit user approval and a valid backend `confirmationId`** (plus renewed confirmation strictly above `₹2,000`).

## All 10 Mandatory Approval Checklist Requirements Enforced (`OrderApprovalChecklist`)

1. `cartCompleted` — Verifies non-empty, policy-valid cart via backend `preview_order`.
2. `showsItems` — Lists every dish name in the cart.
3. `showsQuantities` — Lists exact integer quantity per dish (`2×`, `1×`).
4. `showsUnitPrices` — Lists individual unit price (`₹210 each`) alongside line total (`₹420`).
5. `showsSubtotalAndTotal` — Displays server-calculated `subtotal`, `deliveryFee` (`FREE` at `₹499+`), `GST`, and `finalTotal`.
6. `showsRestaurant` — Displays restaurant name, city, and delivery address.
7. `showsEta` — Displays deterministic Haversine `estimatedMinutes`.
8. `showsDietaryInfo` — Displays per-item `vegType`, `jainFriendly`, honest `allergenNotice`, and overall `dietaryComplianceLabel`.
9. `asksForApproval` — Appends explicit approval prompt (or renewed `>₹2,000` prompt).
10. `requiresExplicitApprovalAndValidConfirmation` — Blocks casual commentary (_"looks good"_, _"nice"_) via `classifyApprovalReply()` (`AMBIGUOUS_NOT_APPROVAL`), revokes pending `confirmationId` on decline (_"No, edit cart"_), and requires renewed high-value approval above `₹2,000`.

## Two-Phase Approval State Machine Diagram

![Step 8.6 Order Approval Workflow](assets/step_8_6_order_approval_workflow.png)
