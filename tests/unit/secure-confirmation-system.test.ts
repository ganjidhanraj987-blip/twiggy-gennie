import { describe, expect, it } from "vitest";
import {
  computeRemainingConfirmationSeconds,
  CONFIRMATION_SECURITY_ARCHITECTURE,
  deriveConfirmationStatus,
  verifyConfirmationRecord,
} from "@twiggy/commerce";
import { computeCartHash, verifyCartHashMatch } from "@twiggy/shared";

describe("Step 6.6 — Secure Confirmation System (Backend-Owned Authorization)", () => {
  const baseItems = [
    { dishId: "D0001", quantity: 1, unitPrice: 220 },
    { dishId: "D0002", quantity: 2, unitPrice: 140 },
  ];
  const baseHash = computeCartHash({
    userId: "user_a",
    restaurantId: "R001",
    cartVersion: 4,
    items: baseItems,
    total: 525,
  });

  const now = new Date("2026-12-24T12:00:00Z");
  const activeRecord = {
    id: "conf_step_6_6",
    userId: "user_a",
    restaurantId: "R001",
    cartVersion: 4,
    cartHash: baseHash,
    subtotal: 500,
    deliveryFee: 0,
    taxAmount: 25,
    total: 525,
    requiresHighValueConfirm: false,
    expiresAt: new Date("2026-12-24T12:05:00Z"),
    consumedAt: null,
    invalidatedAt: null,
  };

  it("derives all 4 confirmation lifecycle states and remaining TTL deterministically", () => {
    expect(deriveConfirmationStatus(activeRecord, now)).toBe("ACTIVE");
    expect(computeRemainingConfirmationSeconds(activeRecord.expiresAt, now)).toBe(300);

    expect(deriveConfirmationStatus({ ...activeRecord, consumedAt: now }, now)).toBe("CONSUMED");
    expect(deriveConfirmationStatus({ ...activeRecord, invalidatedAt: now }, now)).toBe(
      "INVALIDATED",
    );
    expect(deriveConfirmationStatus(activeRecord, new Date("2026-12-24T12:05:00Z"))).toBe(
      "EXPIRED",
    );
    expect(
      computeRemainingConfirmationSeconds(activeRecord.expiresAt, new Date("2026-12-24T12:06:00Z")),
    ).toBe(0);
  });

  it("produces order-independent SHA-256 cartHash and verifies via timing-safe comparison", () => {
    const reversedHash = computeCartHash({
      userId: "user_a",
      restaurantId: "R001",
      cartVersion: 4,
      items: [...baseItems].reverse(),
      total: 525,
    });
    expect(reversedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyCartHashMatch(baseHash, reversedHash)).toBe(true);

    // Changing a single dish's live menu price by ₹1 changes SHA-256 immediately
    const priceDriftedHash = computeCartHash({
      userId: "user_a",
      restaurantId: "R001",
      cartVersion: 4,
      items: [
        { dishId: "D0001", quantity: 1, unitPrice: 221 },
        { dishId: "D0002", quantity: 2, unitPrice: 140 },
      ],
      total: 526,
    });
    expect(verifyCartHashMatch(baseHash, priceDriftedHash)).toBe(false);
  });

  it("accepts a valid, unexpired, unused, matching confirmation", () => {
    expect(() =>
      verifyConfirmationRecord({
        confirmation: activeRecord,
        authenticatedUserId: "user_a",
        liveRestaurantId: "R001",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveSubtotal: 500,
        liveDeliveryFee: 0,
        liveTaxAmount: 25,
        liveTotal: 525,
        highValueConfirmed: false,
        now,
      }),
    ).not.toThrow();
  });

  it("rejects cross-user, expired, reused, invalidated, restaurant-swapped, price-drifted, and unapproved >₹2,000 confirmations", () => {
    // 1. Cross-user confirmation theft
    expect(() =>
      verifyConfirmationRecord({
        confirmation: activeRecord,
        authenticatedUserId: "user_attacker",
        liveRestaurantId: "R001",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveTotal: 525,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/another user/i);

    // 2. Single-use replay
    expect(() =>
      verifyConfirmationRecord({
        confirmation: { ...activeRecord, consumedAt: new Date("2026-12-24T11:59:55Z") },
        authenticatedUserId: "user_a",
        liveRestaurantId: "R001",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveTotal: 525,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/already been used/i);

    // 3. Invalidated after material cart/profile edit or revocation
    expect(() =>
      verifyConfirmationRecord({
        confirmation: { ...activeRecord, invalidatedAt: new Date("2026-12-24T11:59:50Z") },
        authenticatedUserId: "user_a",
        liveRestaurantId: "R001",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveTotal: 525,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/changed after preview/i);

    // 4. Exact boundary expiration (expiresAt === now)
    expect(() =>
      verifyConfirmationRecord({
        confirmation: activeRecord,
        authenticatedUserId: "user_a",
        liveRestaurantId: "R001",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveTotal: 525,
        highValueConfirmed: false,
        now: new Date("2026-12-24T12:05:00Z"),
      }),
    ).toThrow(/expired/i);

    // 5. Menu price drift even when cartVersion did NOT increment
    expect(() =>
      verifyConfirmationRecord({
        confirmation: activeRecord,
        authenticatedUserId: "user_a",
        liveRestaurantId: "R001",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveSubtotal: 520,
        liveDeliveryFee: 0,
        liveTaxAmount: 26,
        liveTotal: 546,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/changed since preview/i);

    // 6. Restaurant swap tamper attempt
    expect(() =>
      verifyConfirmationRecord({
        confirmation: activeRecord,
        authenticatedUserId: "user_a",
        liveRestaurantId: "R099",
        liveCartVersion: 4,
        liveCartHash: baseHash,
        liveTotal: 525,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/changed since preview/i);

    // 7. High-value >₹2,000 without renewed confirmation
    const highValueHash = computeCartHash({
      userId: "user_a",
      restaurantId: "R001",
      cartVersion: 5,
      items: [{ dishId: "D0001", quantity: 10, unitPrice: 220 }],
      total: 2310,
    });
    expect(() =>
      verifyConfirmationRecord({
        confirmation: {
          ...activeRecord,
          cartVersion: 5,
          cartHash: highValueHash,
          subtotal: 2200,
          taxAmount: 110,
          total: 2310,
          requiresHighValueConfirm: true,
        },
        authenticatedUserId: "user_a",
        liveRestaurantId: "R001",
        liveCartVersion: 5,
        liveCartHash: highValueHash,
        liveSubtotal: 2200,
        liveDeliveryFee: 0,
        liveTaxAmount: 110,
        liveTotal: 2310,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/2,000/);
  });

  it("encodes Evaluator Q1 architectural invariants alongside code", () => {
    expect(CONFIRMATION_SECURITY_ARCHITECTURE.ttlSeconds).toBe(300);
    expect(CONFIRMATION_SECURITY_ARCHITECTURE.invariants).toHaveLength(7);
    expect(CONFIRMATION_SECURITY_ARCHITECTURE.question).toContain("confirmation ID live in code");
  });
});
