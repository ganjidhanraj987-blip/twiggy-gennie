# Twiggy Genie — Unit, Integration, Security & End-to-End Test Suites

- `tests/unit/` — PolicyEngine, ETA math, allergen normalization, cart hash, agent orchestration, frontend UX & Step 11.4 permanent regression suite (`evaluation-regressions.test.ts`)
- `tests/integration/` — Live Streamable HTTP Remote MCP integration suite (`mcp-integration.test.ts`) using official `@modelcontextprotocol/sdk/client`
- `tests/security/` — All 15 mandatory adversarial security traps (`adversarial-15.test.ts`) + 9-vector MCP security audit (`mcp-security.test.ts`)
- `tests/e2e/` — Playwright end-to-end suites (`playwright.config.ts`):
  - `consumer-journey.spec.ts` — Complete 10-step browser flow (Registration → Onboarding → Restaurant Search → Menu Selection → Cart Modifications → Preview → Approval → Order Placement → Tracking → Cancellation)
  - `genie-workspace.spec.ts` — Landing Page, MCP Developer Centre & 6-Tab Evaluation Dashboard verification
  - `mcp-independent.spec.ts` — Standalone Remote MCP Server E2E (`/api/eval/token` → `/mcp` JSON-RPC across all 8 tools + cross-user isolation) without going through the frontend
