# Step 1.4 — Establish Product Requirements (Phase 01 Sign-Off)

**Project:** Twiggy Genie — AI-Native Food Commerce Platform  
**Track:** India AI Open · Round 2 · AI Engineer (Build)  
**Roadmap Position:** Phase 01 (Product Discovery & Requirement Engineering) → Step 1.4 (Final Step of Phase 01)  
**Master Deliverable:** [`docs/PRD.md`](PRD.md)

---

## 1. Objective & Detailed Requirements (Element 1)

Consolidate Steps 1.1 (Brief & Forensic Dataset Audit), 1.2 (5 User Personas & 13 Seed Fixtures), and 1.3 (10 User Journeys & State Machines) into the complete Phase 01 source-of-truth specification:

- `docs/PRD.md` (Master Product Requirements Document)
- Feature specification (`F01`–`F09` across Mandatory, Good-to-Have, and Bonus tiers)
- User journey & system architecture Mermaid diagrams + visual scope/risk matrix
- Complete API requirement list (21 REST/SSE endpoints + `/mcp` with all 8 tools)
- Traceable acceptance criteria (M1–M6, G1–G3, Bonus, NFR-01 to NFR-06)
- 12-item Risk Register (`RSK-01` to `RSK-12`)

## 2. Technical Architecture Locked for Phase 02 (Element 2)

- **Single Ordering Spine:** Genie Web Agent (`@ai-sdk/mcp`) and external MCP clients both call `/mcp` (Streamable HTTP, stateless per-request Bearer auth), which invokes the exact same `PolicyEngine` and `CommerceService` layer as the REST API over Neon PostgreSQL.
- **Pragmatic 2-Deployable Release Topology:** `apps/web` (Next.js + Tailwind + shadcn/ui on Vercel) + unified persistent Node backend serving `/api/*` and `/mcp` (on Railway/Fly/Render with `/api/health` keep-alive through Jan 31, 2027), while preserving clean internal modular boundaries (`packages/database`, `packages/contracts`, `packages/policy-engine`, `packages/commerce`, `packages/agent`, `packages/evaluation`).

## 3. File & Folder Structure Added in Step 1.4 (Element 3)

- `docs/PRD.md` — Authoritative Phase 01 Master Product Requirements Document
- `docs/step-1.4-product-requirements.md` — 10-element Step 1.4 engineering record
- `docs/assets/prd_risk_and_scope_matrix.png` — Rubric points breakdown & 5×5 Risk Register matrix
- `contracts/prd.spec.json` — Machine-readable feature specs, acceptance criteria, NFRs, and 12 risks
- `contracts/api.requirements.json` — Machine-readable 21 REST/SSE endpoints + 8 MCP tool specs
- `scripts/validate_prd.py` — Executable cross-contract traceability validator

## 4. Complete Implementation Summary (Element 4)

All 6 Step 1.4 roadmap deliverables are authored, cross-referenced against the real dataset (`120` restaurants, `3,000` dishes, `40` intents), and verified by automated Python contract validators.

## 5. Database Entities Ready for Phase 02/03 (Element 5)

Core Prisma models anchored by Phase 01: `User`, `UserProfile`, `Restaurant`, `Dish`, `Cart`, `CartItem`, `Order`, `OrderItem`, `OrderStatusHistory`, `OrderConfirmation`, plus lightweight `Conversation` / `ConversationMessage` and `EvaluationRun` persistence.

## 6. API & MCP Contracts Summary (Element 6)

- **21 REST/SSE endpoints** (`API-01` to `API-21`), including mandatory `POST /api/eval/token` (`API-07`) and live SSE stream `GET /api/orders/:id/stream` (`API-19`).
- **8 Mandatory MCP tools** at `/mcp` with typed Zod input/output schemas and structured `{ isError: true }` guardrail responses.

## 7. UI / UX Scope & Design Direction Locked (Element 7)

- Palette: Forest (`#0F766E`), Fresh (`#10B981`), Mint (`#CCFBF1`), Cream (`#FAF9F6`), Charcoal (`#0F172A`), White, Citrus (`#F59E0B`), Coral (`#EF4444`); Typography: Geist / Inter with tabular numerals; Lucide icons.
- Consolidated, high-craft consumer + AI workspace views: Auth & 6-Step Onboarding, 3-Pane Genie Workspace (History + Streaming Chat/Tool Trace + Live Cart/Server Preview), Restaurant & Menu Discovery, Active Order SSE Tracker & History, Profile/Allergen Settings, and Developer MCP Setup tab.

## 8. Security & Risk Coverage (Element 8)

All 12 project risks (`RSK-01` to `RSK-12`) scored and mapped to code mitigations and automated verification gates, led by Prompt Injection (`25/25`), Allergen/Diet Violations (`20/25`), Remote `/mcp` Hosting (`20/25`), and Deadline Scope Control (`20/25`).

## 9. Testing Commands & Acceptance Criteria (Element 9)

```bash
python scripts/audit_dataset.py
python scripts/validate_personas.py
python scripts/validate_journeys.py
python scripts/validate_prd.py
```

All 4 validators must exit `0` with 100% traceability across `requirements.matrix.json`, `personas.catalog.json`, `journeys.catalog.json`, `api.requirements.json`, `prd.spec.json`, and `dataset/raw/`.

## 10. Documentation & Next-Step Dependencies (Element 10)

- **Phase 01 Complete!**
- **Next Step (Phase 02 → Step 2.1 — Technology Selection):** Finalize exact package versions, runtime compatibility, Express vs. Fastify & Streamable HTTP hosting decision, and lock the architecture decision record (`ADR`) before scaffolding the runnable monorepo in Step 2.2.
