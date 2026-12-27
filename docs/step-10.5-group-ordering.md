# Twiggy Genie — Phase 10 · Step 10.5: Group Ordering (Phase 10 Sign-Off)

## Overview

Completes **Phase 10 (Advanced User Experience & Bonus Capabilities)** by delivering collaborative **Group Ordering** (`packages/commerce/src/groupOrderService.ts`, `apps/api/src/routes/groupOrders.ts`, `apps/web/src/components/group/GroupOrderRoom.tsx`, `/group`, and `/group/[code]`), enforcing individual per-participant safety policies alongside strict host ownership and backend confirmation locks.

## All 6 Group Ordering Capabilities Delivered

1. **Group Creation (`POST /api/group-orders`):** Host creates a shared session locked to an open restaurant, with optional title, participant limit (`2–25`), per-participant budget cap, and invite TTL.
2. **Shareable Invite (`grp_inv_<16-hex>` + `/group/[code]`):** Cryptographically random invite code & deep-linkable invite route allowing authenticated teammates to inspect metadata and join idempotently.
3. **Participant-Specific Additions:** Every item records `participantUserId` & `participantName` and runs `assertDishAllowedForUser()` against **that specific participant's live dietary & allergen profile** (so a Jain/peanut-allergic participant and a non-veg colleague can safely order together from the same restaurant).
4. **Shared Cart & Reconciled Per-Participant Splits (`computeGroupParticipantSplits()`):** Calculates shared subtotal, delivery fee (`FREE` at `₹499+`), GST 5%, grand total, and proportional per-person shares whose sum equals the server grand total exactly.
5. **Cart Ownership & Participant Authorization:** Non-members are rejected (`403 FORBIDDEN`); participants can edit/remove **only their own items** (`403` on peers' items), while the host can moderate any item.
6. **Host-Only Final Confirmation (`preview` → `confirm`):** Only the host can lock/preview, confirm, or cancel (`403 GROUP_HOST_ONLY_ACTION` for participants). Any cart edit increments `group.version` and invalidates old confirmation tokens; totals strictly `>₹2,000` enforce renewed `highValueConfirmed: true` attestation and emit live SSE `PLACED` updates on confirmation.

## Group Ordering Authorization & Phase 10 Sign-Off Diagram

![Step 10.5 Group Ordering](assets/step_10_5_group_ordering.png)
