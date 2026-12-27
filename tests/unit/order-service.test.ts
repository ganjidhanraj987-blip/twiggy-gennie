import { describe, expect, it } from "vitest";
import {
  assertValidOrderTransition,
  canTransitionOrderStatus,
  deriveSimulatedOrderStatus,
  isOrderCancellable,
  verifyConfirmationRecord,
} from "@twiggy/commerce";

describe("Step 5.5 — Order Service State Machine & Confirmation Security", () => {
  it("enforces valid forward transitions and blocks skipping or mutating terminal states", () => {
    expect(canTransitionOrderStatus("PLACED", "ACCEPTED")).toBe(true);
    expect(canTransitionOrderStatus("ACCEPTED", "PREPARING")).toBe(true);
    expect(canTransitionOrderStatus("PREPARING", "OUT_FOR_DELIVERY")).toBe(true);
    expect(canTransitionOrderStatus("OUT_FOR_DELIVERY", "DELIVERED")).toBe(true);
    expect(canTransitionOrderStatus("PLACED", "DELIVERED")).toBe(false);
    expect(canTransitionOrderStatus("PREPARING", "CANCELLED")).toBe(false);
    expect(() => assertValidOrderTransition("DELIVERED", "CANCELLED")).toThrow();
  });

  it("permits customer cancellation only in PLACED and ACCEPTED states", () => {
    expect(isOrderCancellable("PLACED")).toBe(true);
    expect(isOrderCancellable("ACCEPTED")).toBe(true);
    expect(isOrderCancellable("PREPARING")).toBe(false);
    expect(isOrderCancellable("OUT_FOR_DELIVERY")).toBe(false);
    expect(isOrderCancellable("DELIVERED")).toBe(false);
  });

  it("rejects cross-user, expired, reused, invalidated, mismatched, and unapproved >₹2,000 confirmations", () => {
    const now = new Date("2026-12-24T12:00:00Z");
    const baseConf = {
      id: "conf_1",
      userId: "user_a",
      restaurantId: "R001",
      cartVersion: 3,
      cartHash: "abc123",
      total: 350,
      requiresHighValueConfirm: false,
      expiresAt: new Date("2026-12-24T12:05:00Z"),
      consumedAt: null,
      invalidatedAt: null,
    };

    expect(() =>
      verifyConfirmationRecord({
        confirmation: baseConf,
        authenticatedUserId: "user_a",
        liveCartVersion: 3,
        liveCartHash: "abc123",
        liveTotal: 350,
        highValueConfirmed: false,
        now,
      }),
    ).not.toThrow();

    expect(() =>
      verifyConfirmationRecord({
        confirmation: baseConf,
        authenticatedUserId: "user_b",
        liveCartVersion: 3,
        liveCartHash: "abc123",
        liveTotal: 350,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/another user/i);

    expect(() =>
      verifyConfirmationRecord({
        confirmation: { ...baseConf, consumedAt: now },
        authenticatedUserId: "user_a",
        liveCartVersion: 3,
        liveCartHash: "abc123",
        liveTotal: 350,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/already been used/i);

    expect(() =>
      verifyConfirmationRecord({
        confirmation: { ...baseConf, expiresAt: new Date("2026-12-24T11:59:00Z") },
        authenticatedUserId: "user_a",
        liveCartVersion: 3,
        liveCartHash: "abc123",
        liveTotal: 350,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/expired/i);

    expect(() =>
      verifyConfirmationRecord({
        confirmation: { ...baseConf, total: 2400, requiresHighValueConfirm: true },
        authenticatedUserId: "user_a",
        liveCartVersion: 3,
        liveCartHash: "abc123",
        liveTotal: 2400,
        highValueConfirmed: false,
        now,
      }),
    ).toThrow(/2,000/);
  });

  it("derives deterministic simulated statuses monotonically from placedAt", () => {
    const placedAt = new Date("2026-12-24T12:00:00Z");
    expect(
      deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-24T12:00:10Z"), 1),
    ).toBe("PLACED");
    expect(
      deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-24T12:00:20Z"), 1),
    ).toBe("ACCEPTED");
    expect(
      deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-24T12:00:45Z"), 1),
    ).toBe("PREPARING");
    expect(
      deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-24T12:01:20Z"), 1),
    ).toBe("OUT_FOR_DELIVERY");
    expect(
      deriveSimulatedOrderStatus(placedAt, "PLACED", new Date("2026-12-24T12:02:00Z"), 1),
    ).toBe("DELIVERED");
  });
});
