import { describe, expect, it } from "vitest";
import {
  computeMissingLifecycleEvents,
  computeOrderLifecycleProjection,
  deriveSimulatedStatusWithConfig,
  getNextForwardOrderStatus,
  resolveNextSimulatedStep,
  resolveOrderSimulatorConfig,
} from "@twiggy/commerce";

describe("Step 6.7 — Deterministic Order Lifecycle Simulator (Phase 06 Sign-Off)", () => {
  const placedAt = new Date("2026-12-24T12:00:00Z");

  it("resolves configurable intervals and enforces strict monotonicity", () => {
    const defCfg = resolveOrderSimulatorConfig({ scale: 1 });
    expect(defCfg.intervalsSeconds).toEqual({
      ACCEPTED: 15,
      PREPARING: 35,
      OUT_FOR_DELIVERY: 65,
      DELIVERED: 100,
    });

    const fastCfg = resolveOrderSimulatorConfig({
      scale: 1,
      acceptedSeconds: 5,
      preparingSeconds: 12,
      outForDeliverySeconds: 20,
      deliveredSeconds: 30,
    });
    expect(fastCfg.intervalsSeconds).toEqual({
      ACCEPTED: 5,
      PREPARING: 12,
      OUT_FOR_DELIVERY: 20,
      DELIVERED: 30,
    });

    // Even if misconfigured with non-monotonic inputs, strictly enforces ACCEPTED < PREPARING < OUT < DELIVERED
    const clamped = resolveOrderSimulatorConfig({
      scale: 1,
      acceptedSeconds: 40,
      preparingSeconds: 20,
      outForDeliverySeconds: 10,
      deliveredSeconds: 5,
    });
    expect(clamped.intervalsSeconds.ACCEPTED).toBe(40);
    expect(clamped.intervalsSeconds.PREPARING).toBe(41);
    expect(clamped.intervalsSeconds.OUT_FOR_DELIVERY).toBe(42);
    expect(clamped.intervalsSeconds.DELIVERED).toBe(43);
  });

  it("computes complete multi-hop catch-up events without skipping intermediate stages", () => {
    const config = resolveOrderSimulatorConfig({ scale: 1 });
    // Order placed at 12:00:00, first tracked at 12:01:15 (+75s -> OUT_FOR_DELIVERY)
    const now = new Date("2026-12-24T12:01:15Z");
    const plan = computeMissingLifecycleEvents({
      placedAt,
      currentStatus: "PLACED",
      existingEventStatuses: ["PLACED"],
      now,
      config,
    });

    expect(plan.targetStatus).toBe("OUT_FOR_DELIVERY");
    expect(plan.missingEvents.map((e) => e.status)).toEqual([
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
    ]);
    // Exact deterministic scheduled timestamps preserved
    expect(plan.missingEvents[0]?.timestamp.toISOString()).toBe("2026-12-24T12:00:15.000Z");
    expect(plan.missingEvents[1]?.timestamp.toISOString()).toBe("2026-12-24T12:00:35.000Z");
    expect(plan.missingEvents[2]?.timestamp.toISOString()).toBe("2026-12-24T12:01:05.000Z");
  });

  it("is idempotent on already-logged events and never regresses ops-advanced orders", () => {
    const config = resolveOrderSimulatorConfig({ scale: 1 });

    // Order manually advanced to PREPARING at +10s (ahead of clock) must NOT regress to PLACED
    const noRegress = deriveSimulatedStatusWithConfig(
      placedAt,
      "PREPARING",
      new Date("2026-12-24T12:00:10Z"),
      config,
    );
    expect(noRegress).toBe("PREPARING");

    // Re-running catch-up when ACCEPTED was already recorded skips ACCEPTED cleanly
    const partial = computeMissingLifecycleEvents({
      placedAt,
      currentStatus: "PLACED",
      existingEventStatuses: ["PLACED", "ACCEPTED"],
      now: new Date("2026-12-24T12:00:40Z"),
      config,
    });
    expect(partial.targetStatus).toBe("PREPARING");
    expect(partial.missingEvents.map((e) => e.status)).toEqual(["PREPARING"]);
  });

  it("never mutates terminal DELIVERED or CANCELLED orders", () => {
    const config = resolveOrderSimulatorConfig({ scale: 1 });
    const later = new Date("2026-12-24T13:00:00Z");

    expect(
      computeMissingLifecycleEvents({
        placedAt,
        currentStatus: "CANCELLED",
        existingEventStatuses: ["PLACED", "CANCELLED"],
        now: later,
        config,
      }),
    ).toEqual({ targetStatus: "CANCELLED", missingEvents: [] });

    expect(
      computeMissingLifecycleEvents({
        placedAt,
        currentStatus: "DELIVERED",
        existingEventStatuses: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"],
        now: later,
        config,
      }),
    ).toEqual({ targetStatus: "DELIVERED", missingEvents: [] });

    expect(() => resolveNextSimulatedStep("DELIVERED")).toThrow(/terminal state/i);
    expect(() => resolveNextSimulatedStep("CANCELLED")).toThrow(/terminal state/i);
  });

  it("enforces strict single-step FSM on simulate-advance and blocks stage skipping", () => {
    expect(getNextForwardOrderStatus("PLACED")).toBe("ACCEPTED");
    expect(getNextForwardOrderStatus("ACCEPTED")).toBe("PREPARING");
    expect(getNextForwardOrderStatus("PREPARING")).toBe("OUT_FOR_DELIVERY");
    expect(getNextForwardOrderStatus("OUT_FOR_DELIVERY")).toBe("DELIVERED");
    expect(getNextForwardOrderStatus("DELIVERED")).toBeNull();

    expect(resolveNextSimulatedStep("PLACED")).toBe("ACCEPTED");
    expect(() => resolveNextSimulatedStep("PLACED", "DELIVERED")).toThrow(/Cannot transition/);
    expect(() => resolveNextSimulatedStep("ACCEPTED", "CANCELLED")).toThrow(/cancel/i);
  });

  it("projects accurate progress %, countdown & cancellation window across lifecycle stages", () => {
    const config = resolveOrderSimulatorConfig({ scale: 1 });
    const proj = computeOrderLifecycleProjection({
      orderId: "ord_sim_1",
      placedAt,
      currentStatus: "ACCEPTED",
      events: [
        { status: "PLACED", timestamp: "2026-12-24T12:00:00.000Z" },
        { status: "ACCEPTED", timestamp: "2026-12-24T12:00:15.000Z" },
      ],
      now: new Date("2026-12-24T12:00:25Z"),
      config,
    });

    expect(proj.progressPercent).toBe(35);
    expect(proj.isCancellable).toBe(true);
    expect(proj.isTerminal).toBe(false);
    expect(proj.nextStatus).toBe("PREPARING");
    expect(proj.secondsUntilNextTransition).toBe(10);
    expect(proj.schedule).toHaveLength(5);
    expect(proj.schedule[0]?.state).toBe("COMPLETED");
    expect(proj.schedule[1]?.state).toBe("CURRENT");
    expect(proj.schedule[2]?.state).toBe("UPCOMING");
  });
});
