# Twiggy Genie — Step 6.6: Secure Confirmation System

## Overview

Formalizes and hardens Twiggy's backend-owned `OrderConfirmation` authorization system in `packages/commerce/src/confirmationService.ts`, closes the preview-to-placement live-price/cart-hash TOCTOU window inside `orderService.ts`, introduces timing-safe SHA-256 verification (`verifyCartHashMatch`), enforces 4 PostgreSQL lifecycle `CHECK` invariants (`006_secure_confirmation_system.sql`), exposes owner-scoped confirmation inspection & revocation APIs, and delivers a live countdown checkout safety card.

## Evaluator Walkthrough Q1 — _"Why does the confirmation ID live in code?"_

An LLM's statement of approval is untrusted text, not a secure transaction authorization. Persisting `OrderConfirmation` in PostgreSQL and validating it inside a `Serializable` transaction guarantees:

- **User binding** (`403 FORBIDDEN` on cross-user replay)
- **Cart lock** (`cartVersion` + constant-time SHA-256 `cartHash` + exact `subtotal`/`deliveryFee`/`taxAmount`/`total` recomputed from live DB rows inside TX)
- **300s TTL** (`409 CONFIRMATION_INVALID_OR_EXPIRED`)
- **Single-use consumption** (atomic conditional update + `Order.confirmationId @unique`, `409 CONFIRMATION_ALREADY_USED`)
- **Automatic invalidation** on any material cart edit, profile edit, superseding preview, or user revocation (`409 CART_MODIFIED_AFTER_PREVIEW`)
- **Live policy & >₹2,000 revalidation** at placement

## Architecture & Confirmation Lifecycle Diagram

![Step 6.6 Secure Confirmation System](assets/step_6_6_secure_confirmation_system.png)
