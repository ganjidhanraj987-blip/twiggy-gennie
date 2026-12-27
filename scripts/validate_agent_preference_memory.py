#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.7 Preference Memory & Phase 08 Sign-Off Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/preferenceMemory.ts",
    "packages/agent/src/orchestrator/systemPrompt.ts",
    "packages/agent/src/orchestrator/recommendationPlanner.ts",
    "packages/agent/src/orchestrator/orchestrator.ts",
    "apps/api/src/services/preferenceService.ts",
    "apps/api/src/routes/genie.ts",
    "packages/database/prisma/sql/010_preference_memory_indexes.sql",
    "apps/web/src/components/ai/PreferenceMemoryPanel.tsx",
    "contracts/agent-preference-memory.contract.json",
    "docs/step-8.7-preference-memory.md",
    "docs/assets/step_8_7_preference_memory.png",
    "tests/unit/agent-preference-memory.test.ts",
]

PHASE_08_CONTRACTS = [
    "contracts/agent-model-integration.contract.json",
    "contracts/agent-architecture.contract.json",
    "contracts/agent-intent-extraction.contract.json",
    "contracts/agent-multi-turn.contract.json",
    "contracts/agent-clarification-engine.contract.json",
    "contracts/agent-order-approval.contract.json",
    "contracts/agent-preference-memory.contract.json",
]

def main() -> int:
    for rel in REQUIRED_FILES + PHASE_08_CONTRACTS:
        assert (ROOT / rel).exists(), f"Missing Step 8.7 / Phase 08 deliverable: {rel}"

    # 1. Global hygiene check: ZERO accidental  control characters across all TS/TSX files
    for ext in ("*.ts", "*.tsx"):
        for p in ROOT.rglob(ext):
            assert chr(8) not in p.read_text(encoding="utf-8"), (
                f"Control character \x08 found in {p.relative_to(ROOT)}"
            )

    pm_ts = (ROOT / "packages/agent/src/orchestrator/preferenceMemory.ts").read_text(encoding="utf-8")
    ps_ts = (ROOT / "apps/api/src/services/preferenceService.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 2. Verify core preference memory & privacy guard symbols
    for sym in [
        "validatePreferenceMemoryWrite",
        "proposePreferencesFromConversation",
        "buildPreferenceMemorySummary",
        "formatPreferenceMemoryForPrompt",
        "applyPreferenceMemoryBoost",
        "PREFERENCE_MEMORY_PRIVACY_POLICY",
        "silentAutoSavedCount: 0",
        "health_condition",
        "pregnancy_or_clinical",
        "allergen_inference",
        "diet_inference",
    ]:
        assert sym in pm_ts, f"preferenceMemory.ts missing {sym}"

    assert "validatePreferenceMemoryWrite" in ps_ts
    assert "/memory" in route_ts and "/memory/propose" in route_ts and "/memory/confirm" in route_ts
    assert "getMemory(" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    # 3. Verify SQL partial indexes & OpenAPI parity
    sql = (ROOT / "packages/database/prisma/sql/010_preference_memory_indexes.sql").read_text(encoding="utf-8")
    assert "idx_user_preferences_confirmed_by_user" in sql
    assert "idx_orders_confirmed_history_by_user" in sql

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/memory"]["get"]["operationId"] == "getGeniePreferenceMemory"
    assert openapi["paths"]["/api/genie/memory/propose"]["post"]["operationId"] == "proposeGeniePreferenceMemory"
    assert openapi["paths"]["/api/genie/memory/confirm"]["post"]["operationId"] == "confirmGeniePreferenceMemory"

    # 4. Verify zero duplicate exported types in schemas.ts
    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    # 5. Verify Phase 08 Sign-Off contract
    contract = json.loads((ROOT / "contracts/agent-preference-memory.contract.json").read_text(encoding="utf-8"))
    assert contract["phase_signoff"] is True
    assert contract["phase_08_completed_steps"] == ["8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7"]
    assert contract["privacy_invariants"]["silent_health_or_sensitive_inference_blocked"] is True

    print("[PASS] Twiggy Genie Step 8.7 preference memory & Phase 08 sign-off validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
