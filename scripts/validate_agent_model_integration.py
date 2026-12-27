#!/usr/bin/env python3
"""Twiggy Genie — Phase 08 · Step 8.1 AI Model Integration Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/llm/apiKeys.ts",
    "packages/agent/src/llm/usage.ts",
    "packages/agent/src/llm/errors.ts",
    "packages/agent/src/llm/provider.ts",
    "packages/agent/src/llm/tools.ts",
    "packages/agent/src/llm/structured.ts",
    "packages/agent/src/llm/streaming.ts",
    "packages/agent/src/llm/benchmark.ts",
    "packages/agent/src/llm/index.ts",
    "packages/agent/src/index.ts",
    "apps/api/src/routes/genie.ts",
    "apps/api/src/app.ts",
    "packages/database/prisma/sql/009_genie_model_telemetry.sql",
    "apps/web/src/components/ai/ModelStatusBar.tsx",
    "scripts/llm-tool-smoke.ts",
    "contracts/agent-model-integration.contract.json",
    "docs/step-8.1-ai-model-integration.md",
    "docs/assets/step_8_1_ai_model_integration.png",
    "tests/unit/agent-model-integration.test.ts",
]

EIGHT_TOOLS = [
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        assert (ROOT / rel).exists(), f"Missing Step 8.1 deliverable: {rel}"

    provider_ts = (ROOT / "packages/agent/src/llm/provider.ts").read_text(encoding="utf-8")
    keys_ts = (ROOT / "packages/agent/src/llm/apiKeys.ts").read_text(encoding="utf-8")
    stream_ts = (ROOT / "packages/agent/src/llm/streaming.ts").read_text(encoding="utf-8")
    tools_ts = (ROOT / "packages/agent/src/llm/tools.ts").read_text(encoding="utf-8")
    struct_ts = (ROOT / "packages/agent/src/llm/structured.ts").read_text(encoding="utf-8")
    usage_ts = (ROOT / "packages/agent/src/llm/usage.ts").read_text(encoding="utf-8")
    err_ts = (ROOT / "packages/agent/src/llm/errors.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    app_ts = (ROOT / "apps/api/src/app.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify Vercel AI SDK multi-provider, key masking, streaming, structured, usage & retry
    assert "createGoogleGenerativeAI" in provider_ts and "createOpenAI" in provider_ts
    assert "resolveActiveLlmModel" in provider_ts and "getLlmProviderStatusReport" in provider_ts
    assert "isUsableApiKey" in keys_ts and "maskApiKey" in keys_ts and "resolveProviderApiKey" in keys_ts
    assert "streamText" in stream_ts and "formatGenieSseEvent" in stream_ts and "AbortController" in stream_ts
    assert "generateObject" in struct_ts and "generateGenieStructuredObject" in struct_ts
    assert "computeLlmUsageMetrics" in usage_ts and "TokenUsageAccumulator" in usage_ts
    assert "classifyLlmError" in err_ts and "withLlmRetry" in err_ts

    # 2. Verify all 8 shared commerce tools bound cleanly with untrusted catalog framing
    for t in EIGHT_TOOLS:
        assert f"{t}:" in tools_ts, f"tools.ts missing Vercel AI SDK tool binding: {t}"
    assert "UNTRUSTED_CATALOG_TRUST_LEVEL" in tools_ts

    # 3. Verify Genie routes mounted in apps/api/src/app.ts & OpenAPI parity
    assert "registerGenieRoutes(app)" in app_ts
    for ep in ["/model/status", "/model/probe", "/chat/stream"]:
        assert ep in route_ts, f"routes/genie.ts missing {ep}"

    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    for p, m, op_id in [
        ("/api/genie/model/status", "get", "getGenieModelStatus"),
        ("/api/genie/model/probe", "post", "probeGenieModel"),
        ("/api/genie/chat/stream", "post", "streamGenieChat"),
    ]:
        assert openapi["paths"][p][m]["operationId"] == op_id, f"OpenAPI mismatch for {p}"

    # 4. Verify PG telemetry indexes, web client, zero duplicate types & contract JSON
    sql = (ROOT / "packages/database/prisma/sql/009_genie_model_telemetry.sql").read_text(encoding="utf-8")
    assert "idx_messages_token_usage_present" in sql and "idx_messages_tool_calls_present" in sql
    assert "genieApi" in (ROOT / "apps/web/src/lib/api.ts").read_text(encoding="utf-8")

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    contract = json.loads((ROOT / "contracts/agent-model-integration.contract.json").read_text(encoding="utf-8"))
    assert contract["primary_provider"] == "google"
    assert len(contract["bound_tools"]) == 8
    assert len(contract["sse_event_types"]) == 7

    print("[PASS] Twiggy Genie Step 8.1 AI model integration validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
