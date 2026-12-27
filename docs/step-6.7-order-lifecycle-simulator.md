# Twiggy Genie — Step 6.7: Deterministic Order Lifecycle Simulator (Phase 06 Sign-Off)

## Overview

Completes **Phase 06 (Trust, Safety & Order Management)** by introducing a dedicated, crash-proof, deterministic order lifecycle simulator (`packages/commerce/src/orderLifecycleSimulator.ts`) with configurable per-stage intervals, atomic multi-hop event catch-up persistence, strict FSM validation, PostgreSQL uniqueness/synchronization invariants (`007_order_lifecycle_simulator.sql`), lifecycle inspection/step-advance REST endpoints, and a live consumer tracker UI.

## Five Lifecycle Stages & Default Schedule

| Stage              | Default Offset | Progress | Cancellable | Meaning                          |
| :----------------- | :------------: | :------: | :---------: | :------------------------------- |
| `PLACED`           |     `+0s`      |  `10%`   |     Yes     | Order accepted by Twiggy         |
| `ACCEPTED`         |     `+15s`     |  `35%`   |     Yes     | Restaurant accepts order         |
| `PREPARING`        |     `+35s`     |  `60%`   |     No      | Food preparation starts          |
| `OUT_FOR_DELIVERY` |     `+65s`     |  `85%`   |     No      | Delivery partner starts delivery |
| `DELIVERED`        |    `+100s`     |  `100%`  |     No      | Delivery completed (terminal)    |

## Key Engineering Improvements Over Basic Status Derivation

1. **Zero Skipped Intermediate Events:** If an order placed at `t=0` is first polled at `t=75s`, `syncOrderLifecycleInDb()` validates and persists `ACCEPTED (+15s)`, `PREPARING (+35s)`, and `OUT_FOR_DELIVERY (+65s)` in order inside a `Serializable` transaction.
2. **Cross-Endpoint Parity:** `listUserOrders()`, `getOrderById()`, `getOrderLifecycle()`, `cancelOrder()`, and MCP `track_order` all synchronize through the exact same simulator engine.
3. **Monotonicity & Idempotency:** Never regresses an ops/simulator-advanced order backwards, and `uq_order_status_events_order_status` prevents duplicate stage events under concurrent tracking requests.

## Architecture & Timeline Diagram

![Step 6.7 Order Lifecycle Simulator](assets/step_6_7_order_lifecycle_simulator.png)
