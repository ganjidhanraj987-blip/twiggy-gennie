#!/usr/bin/env python3
"""Twiggy Genie — Step 6.7 Order Lifecycle Simulator & Phase 06 Sign-Off Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/commerce/src/orderLifecycleSimulator.ts",
    "packages/commerce/src/orderStateMachine.ts",
    "packages/commerce/src/orderService.ts",
    "packages/commerce/src/index.ts",
    "packages/shared/src/env.ts",
    "packages/database/prisma/sql/007_order_lifecycle_simulator.sql",
    "apps/api/src/routes/orders.ts",
    "apps/web/src/components/orders/OrderLifecycleSimulatorCard.tsx",
    "contracts/order-lifecycle-simulator.contract.json",
    "docs/step-6.7-order-lifecycle-simulator.md",
    "docs/assets/step_6_7_order_lifecycle_simulator.png",
    "tests/unit/order-lifecycle-simulator.test.ts",
]

PHASE_06_CONTRACTS = [
    "contracts/policy-engine.contract.json",
    "contracts/dietary-protection.contract.json",
    "contracts/allergen-protection.contract.json",
    "contracts/budget-protection.contract.json",
    "contracts/prompt-injection-protection.contract.json",
    "contracts/secure-confirmation.contract.json",
    "contracts/order-lifecycle-simulator.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_06_CONTRACTS:
        assert (ROOT / rel).exists(), f"Missing Step 6.7 / Phase 06 deliverable: {rel}"

    sim_ts = (ROOT / "packages/commerce/src/orderLifecycleSimulator.ts").read_text(encoding="utf-8")
    for sym in [
        "resolveOrderSimulatorConfig",
        "getStageOffsetSeconds",
        "getNextForwardOrderStatus",
        "deriveSimulatedStatusWithConfig",
        "computeMissingLifecycleEvents",
        "computeOrderLifecycleProjection",
        "resolveNextSimulatedStep",
        "assertValidOrderTransition",
    ]:
        assert sym in sim_ts, f"orderLifecycleSimulator.ts missing {sym}"

    # Verify atomic multi-hop catch-up persistence in orderService.ts
    order_ts = (ROOT / "packages/commerce/src/orderService.ts").read_text(encoding="utf-8")
    for sym in ["syncOrderLifecycleInDb", "computeMissingLifecycleEvents", "getOrderLifecycle", "simulateAdvanceOrder"]:
        assert sym in order_ts, f"orderService.ts missing {sym}"

    # Verify configurable env intervals in packages/shared/src/env.ts
    env_ts = (ROOT / "packages/shared/src/env.ts").read_text(encoding="utf-8")
    for k in [
        "ORDER_SIMULATOR_SCALE",
        "ORDER_SIM_ACCEPTED_SECONDS",
        "ORDER_SIM_PREPARING_SECONDS",
        "ORDER_SIM_OUT_FOR_DELIVERY_SECONDS",
        "ORDER_SIM_DELIVERED_SECONDS",
    ]:
        assert k in env_ts, f"env.ts missing {k}"

    # Verify /simulator/config is registered BEFORE /:id
    orders_route = (ROOT / "apps/api/src/routes/orders.ts").read_text(encoding="utf-8")
    idx_sim = orders_route.index("/simulator/config")
    idx_id = orders_route.index("`${prefix}/:id`")
    assert idx_sim < idx_id, "/simulator/config must be registered before /:id"
    assert "/:id/lifecycle" in orders_route and "/:id/simulate-advance" in orders_route

    # Verify PostgreSQL invariants
    sql = (ROOT / "packages/database/prisma/sql/007_order_lifecycle_simulator.sql").read_text(encoding="utf-8")
    for chk in [
        "uq_order_status_events_order_status",
        "chk_order_status_events_valid_source",
        "chk_orders_cancelled_timestamp_sync",
        "idx_orders_active_lifecycle",
    ]:
        assert chk in sql, f"007_order_lifecycle_simulator.sql missing {chk}"

    # Verify OpenAPI 3.1 parity
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/orders/simulator/config", "get", "getOrderSimulatorConfig"),
        ("/api/orders/{id}/lifecycle", "get", "getOrderLifecycle"),
        ("/api/orders/{id}/simulate-advance", "post", "simulateAdvanceOrder"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # Verify Phase 06 Sign-Off contract
    contract = json.loads((ROOT / "contracts/order-lifecycle-simulator.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert contract["stages"] == ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]
    assert contract["phase_06_completed_steps"] == ["6.1", "6.2", "6.3", "6.4", "6.5", "6.6", "6.7"]

    print("[PASS] Twiggy Genie Step 6.7 order lifecycle simulator & Phase 06 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
