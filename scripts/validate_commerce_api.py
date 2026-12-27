#!/usr/bin/env python3
"""Twiggy Genie — Step 5.6 Commerce API Contract & Phase 05 Sign-Off Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "docs/API.md",
    "docs/openapi.json",
    "docs/twiggy-commerce.postman_collection.json",
    "docs/step-5.6-commerce-api-contract.md",
    "docs/assets/step_5_6_commerce_api_contract.png",
    "packages/contracts/src/commerceApiCatalog.ts",
    "packages/contracts/src/commerceClient.ts",
    "apps/api/src/routes/docs.ts",
    "apps/web/src/components/developer/ApiContractExplorer.tsx",
    "contracts/commerce-api.contract.json",
    "tests/unit/commerce-api-contract.test.ts",
]

MANDATORY_OPENAPI_OPS = [
    ("/api/restaurants", "get"),
    ("/api/restaurants/{id}", "get"),
    ("/api/restaurants/{id}/menu", "get"),
    ("/api/cart", "get"),
    ("/api/cart/items", "post"),
    ("/api/cart/items/{id}", "patch"),
    ("/api/cart/items/{id}", "delete"),
    ("/api/orders/preview", "post"),
    ("/api/orders", "post"),
    ("/api/orders/{id}", "get"),
    ("/api/orders/{id}/cancel", "post"),
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 5.6 deliverable: {rel}"

    spec = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert spec["openapi"] == "3.1.0"
    for p, m in MANDATORY_OPENAPI_OPS:
        assert p in spec["paths"] and m in spec["paths"][p], f"OpenAPI missing {m.upper()} {p}"

    postman = json.loads((ROOT / "docs/twiggy-commerce.postman_collection.json").read_text(encoding="utf-8"))
    assert len(postman["item"]) >= 11

    contract = json.loads((ROOT / "contracts/commerce-api.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_05_signoff_gate"]["steps_completed"] == ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6"]
    assert "registerDocsRoutes(app)" in (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")

    print("[PASS] Twiggy Genie Step 5.6 commerce API contract & Phase 05 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
