import {
  ALLOWED_ORDER_TRANSITIONS,
  CANCELLABLE_ORDER_STATUSES,
  DEFAULT_ORDER_SIMULATOR_INTERVALS_SECONDS,
  ERROR_CODES,
  ORDER_LIFECYCLE_STAGES,
  ORDER_STAGE_METADATA,
  TERMINAL_ORDER_STATUSES,
  type OrderLifecycleProjection,
  type OrderLifecycleStage,
  type OrderSimulatorConfig,
  type OrderStatus,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";
import { assertValidOrderTransition, isOrderCancellable } from "./orderStateMachine";

export interface SimulatorIntervalOverrides {
  scale?: number;
  acceptedSeconds?: number;
  preparingSeconds?: number;
  outForDeliverySeconds?: number;
  deliveredSeconds?: number;
}

export interface PlannedLifecycleEvent {
  status: OrderLifecycleStage;
  timestamp: Date;
  source: "simulator";
  note: string;
}

function parsePositiveIntEnv(raw: string | undefined, fallback: number): number {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : fallback;
}

/**
 * Resolves the deterministic Order Lifecycle Simulator configuration from environment
 * variables (or explicit test overrides) and validates strict interval monotonicity:
 *   0 < ACCEPTED < PREPARING < OUT_FOR_DELIVERY < DELIVERED
 */
export function resolveOrderSimulatorConfig(
  overrides: SimulatorIntervalOverrides = {},
): OrderSimulatorConfig {
  const rawScale = overrides.scale ?? Number(process.env.ORDER_SIMULATOR_SCALE ?? 1);
  const scale = Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1;

  const baseAccepted =
    overrides.acceptedSeconds ??
    parsePositiveIntEnv(
      process.env.ORDER_SIM_ACCEPTED_SECONDS,
      DEFAULT_ORDER_SIMULATOR_INTERVALS_SECONDS.ACCEPTED,
    );
  const basePreparing =
    overrides.preparingSeconds ??
    parsePositiveIntEnv(
      process.env.ORDER_SIM_PREPARING_SECONDS,
      DEFAULT_ORDER_SIMULATOR_INTERVALS_SECONDS.PREPARING,
    );
  const baseOut =
    overrides.outForDeliverySeconds ??
    parsePositiveIntEnv(
      process.env.ORDER_SIM_OUT_FOR_DELIVERY_SECONDS,
      DEFAULT_ORDER_SIMULATOR_INTERVALS_SECONDS.OUT_FOR_DELIVERY,
    );
  const baseDelivered =
    overrides.deliveredSeconds ??
    parsePositiveIntEnv(
      process.env.ORDER_SIM_DELIVERED_SECONDS,
      DEFAULT_ORDER_SIMULATOR_INTERVALS_SECONDS.DELIVERED,
    );

  const accepted = Math.max(1, Math.round(baseAccepted * scale));
  const preparing = Math.max(accepted + 1, Math.round(basePreparing * scale));
  const outForDelivery = Math.max(preparing + 1, Math.round(baseOut * scale));
  const delivered = Math.max(outForDelivery + 1, Math.round(baseDelivered * scale));

  return {
    scale,
    intervalsSeconds: {
      ACCEPTED: accepted,
      PREPARING: preparing,
      OUT_FOR_DELIVERY: outForDelivery,
      DELIVERED: delivered,
    },
    stages: [...ORDER_LIFECYCLE_STAGES],
    cancellableStatuses: [...CANCELLABLE_ORDER_STATUSES],
    terminalStatuses: [...TERMINAL_ORDER_STATUSES],
  };
}

/**
 * Returns the exact deterministic offset (seconds from placedAt) for every forward stage.
 */
export function getStageOffsetSeconds(
  stage: OrderLifecycleStage,
  config: OrderSimulatorConfig = resolveOrderSimulatorConfig(),
): number {
  if (stage === "PLACED") return 0;
  return config.intervalsSeconds[stage];
}

/**
 * Returns the next valid forward lifecycle stage in PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED.
 */
export function getNextForwardOrderStatus(current: OrderStatus): OrderLifecycleStage | null {
  const idx = ORDER_LIFECYCLE_STAGES.indexOf(current as OrderLifecycleStage);
  if (idx === -1 || idx >= ORDER_LIFECYCLE_STAGES.length - 1) {
    return null;
  }
  return ORDER_LIFECYCLE_STAGES[idx + 1] ?? null;
}

/**
 * Deterministically computes the target status for an order at timestamp `now`
 * given configurable stage intervals. Never regresses an order backwards and
 * never mutates terminal states (DELIVERED, CANCELLED).
 */
export function deriveSimulatedStatusWithConfig(
  placedAt: Date,
  currentStatus: OrderStatus,
  now: Date = new Date(),
  config: OrderSimulatorConfig = resolveOrderSimulatorConfig(),
): OrderStatus {
  if (currentStatus === "CANCELLED" || currentStatus === "DELIVERED") {
    return currentStatus;
  }

  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - placedAt.getTime()) / 1000));
  let timeDerived: OrderLifecycleStage = "PLACED";
  if (elapsedSeconds >= config.intervalsSeconds.DELIVERED) {
    timeDerived = "DELIVERED";
  } else if (elapsedSeconds >= config.intervalsSeconds.OUT_FOR_DELIVERY) {
    timeDerived = "OUT_FOR_DELIVERY";
  } else if (elapsedSeconds >= config.intervalsSeconds.PREPARING) {
    timeDerived = "PREPARING";
  } else if (elapsedSeconds >= config.intervalsSeconds.ACCEPTED) {
    timeDerived = "ACCEPTED";
  }

  // Monotonicity invariant: never regress if an order was manually/ops advanced ahead of clock
  const currentIdx = ORDER_LIFECYCLE_STAGES.indexOf(currentStatus as OrderLifecycleStage);
  const derivedIdx = ORDER_LIFECYCLE_STAGES.indexOf(timeDerived);
  if (currentIdx > derivedIdx) {
    return currentStatus;
  }
  return timeDerived;
}

/**
 * Computes the complete ordered catch-up transition plan between `currentStatus` and
 * the deterministic target status at `now`.
 *
 * Guarantees:
 *  1. Every intermediate stage is persisted (never skips ACCEPTED or PREPARING).
 *  2. Every single hop is validated via `assertValidOrderTransition(prev, next)`.
 *  3. Each catch-up event receives its exact deterministic scheduled timestamp
 *     (`placedAt + offsetSeconds`, capped at `now`) and skips any stage already recorded.
 */
export function computeMissingLifecycleEvents(params: {
  placedAt: Date;
  currentStatus: OrderStatus;
  existingEventStatuses?: ReadonlyArray<OrderStatus>;
  now?: Date;
  config?: OrderSimulatorConfig;
}): {
  targetStatus: OrderStatus;
  missingEvents: PlannedLifecycleEvent[];
} {
  const now = params.now ?? new Date();
  const config = params.config ?? resolveOrderSimulatorConfig();

  if (params.currentStatus === "CANCELLED" || params.currentStatus === "DELIVERED") {
    return { targetStatus: params.currentStatus, missingEvents: [] };
  }

  const targetStatus = deriveSimulatedStatusWithConfig(
    params.placedAt,
    params.currentStatus,
    now,
    config,
  );

  if (targetStatus === params.currentStatus) {
    return { targetStatus, missingEvents: [] };
  }

  const startIdx = ORDER_LIFECYCLE_STAGES.indexOf(params.currentStatus as OrderLifecycleStage);
  const endIdx = ORDER_LIFECYCLE_STAGES.indexOf(targetStatus as OrderLifecycleStage);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return { targetStatus: params.currentStatus, missingEvents: [] };
  }

  const existingSet = new Set(params.existingEventStatuses ?? []);
  const missingEvents: PlannedLifecycleEvent[] = [];
  let cursor: OrderStatus = params.currentStatus;

  for (let i = startIdx + 1; i <= endIdx; i++) {
    const nextStage = ORDER_LIFECYCLE_STAGES[i]!;
    // Enforce strict step-by-step FSM validity on every single simulated hop
    assertValidOrderTransition(cursor, nextStage);
    cursor = nextStage;

    if (!existingSet.has(nextStage)) {
      const offsetMs = getStageOffsetSeconds(nextStage, config) * 1000;
      const scheduledMs = params.placedAt.getTime() + offsetMs;
      const eventTimestamp = new Date(Math.min(scheduledMs, now.getTime()));
      missingEvents.push({
        status: nextStage,
        timestamp: eventTimestamp,
        source: "simulator",
        note: ORDER_STAGE_METADATA[nextStage].defaultEventNote,
      });
    }
  }

  return { targetStatus, missingEvents };
}

/**
 * Computes a rich, deterministic lifecycle projection for UI timelines, active order tracking,
 * SSE updates, and Genie tracking responses.
 */
export function computeOrderLifecycleProjection(params: {
  orderId: string;
  placedAt: Date;
  currentStatus: OrderStatus;
  events: ReadonlyArray<{ status: OrderStatus; timestamp: string | Date }>;
  now?: Date;
  config?: OrderSimulatorConfig;
}): OrderLifecycleProjection {
  const now = params.now ?? new Date();
  const config = params.config ?? resolveOrderSimulatorConfig();
  const isCancelled = params.currentStatus === "CANCELLED";
  const isTerminal = TERMINAL_ORDER_STATUSES.includes(params.currentStatus);
  const currentIdx = ORDER_LIFECYCLE_STAGES.indexOf(params.currentStatus as OrderLifecycleStage);

  const eventMap = new Map<OrderStatus, string>();
  for (const ev of params.events) {
    const iso = ev.timestamp instanceof Date ? ev.timestamp.toISOString() : ev.timestamp;
    if (!eventMap.has(ev.status)) {
      eventMap.set(ev.status, iso);
    }
  }

  const schedule = ORDER_LIFECYCLE_STAGES.map((stage, idx) => {
    const offsetSeconds = getStageOffsetSeconds(stage, config);
    const scheduledAt = new Date(params.placedAt.getTime() + offsetSeconds * 1000).toISOString();
    const completedAt = eventMap.get(stage) ?? null;

    let state: "COMPLETED" | "CURRENT" | "UPCOMING" | "SKIPPED_CANCELLED";
    if (isCancelled) {
      state = completedAt ? "COMPLETED" : "SKIPPED_CANCELLED";
    } else if (stage === params.currentStatus) {
      state = stage === "DELIVERED" ? "COMPLETED" : "CURRENT";
    } else if (currentIdx !== -1 && idx < currentIdx) {
      state = "COMPLETED";
    } else {
      state = "UPCOMING";
    }

    return {
      status: stage,
      label: ORDER_STAGE_METADATA[stage].label,
      description: ORDER_STAGE_METADATA[stage].description,
      offsetSeconds,
      scheduledAt,
      completedAt,
      state,
    };
  });

  const nextStatus = isTerminal ? null : getNextForwardOrderStatus(params.currentStatus);
  let nextTransitionAt: string | null = null;
  let secondsUntilNextTransition: number | null = null;

  if (nextStatus) {
    const nextMs = params.placedAt.getTime() + getStageOffsetSeconds(nextStatus, config) * 1000;
    nextTransitionAt = new Date(nextMs).toISOString();
    secondsUntilNextTransition = Math.max(0, Math.ceil((nextMs - now.getTime()) / 1000));
  }

  const estimatedCompletionAt = new Date(
    params.placedAt.getTime() + config.intervalsSeconds.DELIVERED * 1000,
  ).toISOString();

  return {
    orderId: params.orderId,
    currentStatus: params.currentStatus,
    progressPercent: ORDER_STAGE_METADATA[params.currentStatus].progressPercent,
    isTerminal,
    isCancellable: isOrderCancellable(params.currentStatus),
    nextStatus,
    nextTransitionAt,
    secondsUntilNextTransition,
    estimatedCompletionAt,
    schedule,
  };
}

/**
 * Validates and resolves the next status for an explicit simulator step-advance request.
 */
export function resolveNextSimulatedStep(
  currentStatus: OrderStatus,
  requestedTarget?: OrderStatus,
): OrderLifecycleStage {
  if (TERMINAL_ORDER_STATUSES.includes(currentStatus)) {
    throw new AppError(
      ERROR_CODES.INVALID_ORDER_TRANSITION,
      `Order is already in terminal state "${currentStatus}" and cannot be advanced.`,
      409,
      { currentStatus, allowed: ALLOWED_ORDER_TRANSITIONS[currentStatus] },
    );
  }

  const nextForward = getNextForwardOrderStatus(currentStatus);
  if (!nextForward) {
    throw new AppError(
      ERROR_CODES.INVALID_ORDER_TRANSITION,
      `No forward lifecycle stage exists after "${currentStatus}".`,
      409,
    );
  }

  if (requestedTarget && requestedTarget !== nextForward) {
    assertValidOrderTransition(currentStatus, requestedTarget);
    if (requestedTarget === "CANCELLED") {
      throw new AppError(
        ERROR_CODES.INVALID_ORDER_TRANSITION,
        "Use POST /api/orders/:id/cancel to cancel an order rather than simulate-advance.",
        409,
      );
    }
    return requestedTarget as OrderLifecycleStage;
  }

  assertValidOrderTransition(currentStatus, nextForward);
  return nextForward;
}
