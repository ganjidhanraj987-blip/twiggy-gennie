# Twiggy Genie — Phase 11 · Step 11.5: End-to-End Testing (Phase 11 Sign-Off)

## Overview

Completes **Phase 11 (Evaluation & Quality Assurance)** by configuring Playwright (`playwright.config.ts`) with two isolated verification projects:

1. **`chromium-consumer`** (`tests/e2e/consumer-journey.spec.ts` + `tests/e2e/genie-workspace.spec.ts`) — exercises all **10 mandatory consumer user flows** end-to-end in Chromium (plus public, developer & evaluation surfaces).
2. **`mcp-independent`** (`tests/e2e/mcp-independent.spec.ts`) — tests `POST /api/eval/token` → Streamable HTTP `POST /mcp` directly over HTTP JSON-RPC across all **8 MCP tools** and cross-user security boundaries **without going through the frontend**.

## Dual E2E Architecture & Phase 11 Sign-Off Diagram

![Step 11.5 End-to-End Testing](assets/step_11_5_e2e_testing.png)
