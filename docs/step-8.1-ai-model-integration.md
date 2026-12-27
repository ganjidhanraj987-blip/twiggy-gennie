# Twiggy Genie — Phase 08 · Step 8.1: AI Model Integration

## Overview

Configures Twiggy Genie's multi-provider LLM foundation inside `packages/agent/src/llm/` using the **Vercel AI SDK (`ai@^4.3.0`, `@ai-sdk/google`, `@ai-sdk/openai`)**, binding all 8 shared commerce tools (`@twiggy/commerce` + `@twiggy/policy-engine`), typed Zod structured outputs, Server-Sent Events (SSE) streaming, per-turn token & USD cost accounting, and resilient provider error classification + retry.

## All 7 Step 8.1 Capabilities Delivered

1. **Multi-Provider LLM Layer (`provider.ts`):** Primary `google` (`gemini-2.5-flash`) with deterministic fallback across `groq` (`llama-3.3-70b-versatile`), `openrouter` (`google/gemini-2.5-flash`), and `openai` (`gpt-4o-mini`).
2. **Server-Only API Key Management (`apiKeys.ts`):** Rejects unedited template placeholders (`replace-with`, `dev-`, `change-me`), masks keys (`AIza...abcd`) for safe status reporting, and redacts all 4 LLM keys in Pino logs.
3. **SSE Streaming Responses (`streaming.ts`):** `streamGenieModelResponse()` wraps `streamText()` with `AbortController` timeout guard, `maxSteps`, live tool traces, and 7 typed SSE frames (`meta`, `text-delta`, `tool-call`, `tool-result`, `usage`, `done`, `error`).
4. **8-Tool Commerce Calling (`tools.ts`):** `buildGenieCommerceTools()` binds all 8 tools directly to `@twiggy/commerce` (identical spine to `/mcp`), attaches `_security: UNTRUSTED_CATALOG_DATA` framing on `search_restaurants` & `get_menu`, and catches PolicyEngine errors cleanly.
5. **Typed Structured Outputs (`structured.ts`):** `generateGenieStructuredObject<T>()` wraps `generateObject()` with Zod validation, timeout, retry, and cost accounting (`StructuredIntentDraftSchema`).
6. **Token Usage & USD Cost Telemetry (`usage.ts`):** `computeLlmUsageMetrics()` & `TokenUsageAccumulator` compute exact token counts & USD cost matching Prisma `Message.tokenUsage` and `EvaluationRun.estimatedCostUsd`.
7. **Resilient Model Error Handling & Smoke Testing (`errors.ts`, `benchmark.ts`, `scripts/llm-tool-smoke.ts`):** Classifies 9 error categories (`429`, `504`, `401/403`, context overflow, schema parse, upstream `5xx`) with exponential backoff retry (`withLlmRetry`) and provides `pnpm agent:smoke` to test model readiness on the 40 supplied competition intents.

## Architecture Diagram

![Step 8.1 AI Model Integration](assets/step_8_1_ai_model_integration.png)
