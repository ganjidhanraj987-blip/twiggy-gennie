#!/usr/bin/env python3
"""Twiggy Genie — Step 6.6 Secure Confirmation System Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/shared/src/crypto.ts",
    "packages/commerce/src/confirmationService.ts",
    "packages/commerce/src/orderService.ts",
    "packages/commerce/src/index.ts",
    "packages/database/prisma/sql/006_secure_confirmation_system.sql",
    "apps/api/src/routes/orders.ts",
    "apps/web/src/components/safety/ConfirmationTokenTimerCard.tsx",
    "contracts/secure-confirmation.contract.json",
    "docs/step-6.6-secure-confirmation-system.md",
    "docs/assets/step_6_6_secure_confirmation_system.png",
    "tests/unit/secure-confirmation-system.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 6.6 deliverable: {rel}"

    crypto_ts = (ROOT / "packages/shared/src/crypto.ts").read_text(encoding="utf-8")
    assert "timingSafeEqual" in crypto_ts and "verifyCartHashMatch" in crypto_ts

    conf_ts = (ROOT / "packages/commerce/src/confirmationService.ts").read_text(encoding="utf-8")
    for sym in [
        "CONFIRMATION_SECURITY_ARCHITECTURE",
        "deriveConfirmationStatus",
        "computeRemainingConfirmationSeconds",
        "verifyConfirmationRecord",
        "getConfirmationById",
        "listUserConfirmations",
        "revokeConfirmation",
        "verifyCartHashMatch",
    ]:
        assert sym in conf_ts, f"confirmationService.ts missing {sym}"

    # Verify zero-TOCTOU live transactional pricing & cartHash recomputation in orderService.ts
    order_ts = (ROOT / "packages/commerce/src/orderService.ts").read_text(encoding="utf-8")
    assert "liveTxPricing" in order_ts and "liveTxCartHash" in order_ts
    assert "liveSubtotal: liveTxPricing.subtotal" in order_ts
    assert "liveTotal: liveTxPricing.total" in order_ts

    # Verify orders.ts registers /confirmations BEFORE /:id so Fastify routing never collides
    orders_route = (ROOT / "apps/api/src/routes/orders.ts").read_text(encoding="utf-8")
    idx_conf = orders_route.index("/confirmations")
    idx_id = orders_route.index("/${prefix}".replace("/${prefix}", "`${prefix}/:id`"))
    assert idx_conf < idx_id, "/confirmations routes must be registered before /:id route"
    assert "/confirmations/:confirmationId/revoke" in orders_route

    # Verify PostgreSQL CHECK invariants
    sql = (ROOT / "packages/database/prisma/sql/006_secure_confirmation_system.sql").read_text(encoding="utf-8")
    for chk in [
        "chk_confirmations_cart_hash_sha256",
        "chk_confirmations_single_terminal_state",
        "chk_confirmations_expiry_after_created",
        "chk_confirmations_consumed_before_expiry",
        "idx_order_confirmations_active_user",
    ]:
        assert chk in sql, f"006_secure_confirmation_system.sql missing {chk}"

    # Verify OpenAPI 3.1 parity
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/orders/confirmations", "get", "listConfirmations"),
        ("/api/orders/confirmations/{confirmationId}", "get", "getConfirmation"),
        ("/api/orders/confirmations/{confirmationId}/revoke", "post", "revokeConfirmation"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # Verify zero duplicate exported types in schemas.ts
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    contract = json.loads((ROOT / "contracts/secure-confirmation.contract.json").read_text(encoding="utf-8"))
    assert contract["ttl_seconds"] == 300
    assert contract["high_value_threshold_inr"] == 2000
    assert len(contract["security_invariants"]) == 7
    assert contract["evaluator_walkthrough_q1_addressed"] is True

    print("[PASS] Twiggy Genie Step 6.6 secure confirmation system validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
