import { describe, expect, it, vi } from "vitest";
import type { LanguageModelV1 } from "ai";
import {
  buildGenieCommerceTools,
  classifyLlmError,
  computeLlmUsageMetrics,
  formatGenieSseEvent,
  generateGenieStructuredObject,
  getLlmProviderStatusReport,
  isUsableApiKey,
  maskApiKey,
  probeGenieModelReadiness,
  resolveActiveLlmModel,
  resolveLlmRuntimeConfig,
  streamGenieModelResponse,
  StructuredIntentDraftSchema,
  TokenUsageAccumulator,
  withLlmRetry,
  type GenieSseFrame,
  type GenieToolCommerceDeps,
} from "@twiggy/agent";
import {
  ERROR_CODES,
  GenieModelProbeResponseSchema,
  GenieModelStatusResponseSchema,
  MCP_TOOL_CATALOG_NAMES,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";

describe("Phase 08 · Step 8.1 — Genie AI Model Integration", () => {
  it("validates API keys, rejects placeholders, masks secrets & resolves provider fallback chains", () => {
    expect(isUsableApiKey(undefined)).toBe(false);
    expect(isUsableApiKey("short")).toBe(false);
    expect(isUsableApiKey("replace-with-local-dev-gemini-key")).toBe(false);
    expect(isUsableApiKey("AIzaSyRealKeyValueForTesting998877")).toBe(true);
    expect(maskApiKey("AIzaSyRealKeyValueForTesting998877")).toBe("AIza...8877");
    expect(maskApiKey("replace-with-key")).toBeNull();

    // Primary missing -> seamlessly falls back to Groq without crashing
    const envWithFallback = {
      LLM_PROVIDER: "google",
      LLM_MODEL: "gemini-2.5-flash",
      LLM_FALLBACK_PROVIDERS: "groq,openrouter,openai",
      GOOGLE_GENERATIVE_AI_API_KEY: "replace-with-local-dev-gemini-key",
      GROQ_API_KEY: "gsk_real_valid_groq_key_1234567890",
    };

    const resolved = resolveActiveLlmModel({ env: envWithFallback });
    expect(resolved.provider).toBe("groq");
    expect(resolved.modelId).toBe("llama-3.3-70b-versatile");
    expect(resolved.usedFallback).toBe(true);

    const status = GenieModelStatusResponseSchema.parse(
      getLlmProviderStatusReport(envWithFallback),
    );
    expect(status.ready).toBe(true);
    expect(status.activeProvider).toBe("groq");
    expect(status.registeredTools).toEqual([...MCP_TOOL_CATALOG_NAMES]);
    // Ensure raw key is NEVER exposed in status payload
    expect(JSON.stringify(status)).not.toContain("gsk_real_valid_groq_key_1234567890");

    // Zero usable keys throws clean 503 LLM_MISCONFIGURED
    expect(() => resolveActiveLlmModel({ env: {} })).toThrow(/No configured LLM provider API key/i);
  });

  it("computes deterministic token usage & USD cost across multi-step tool-calling turns", () => {
    const single = computeLlmUsageMetrics({
      provider: "google",
      modelId: "gemini-2.5-flash",
      promptTokens: 1000,
      completionTokens: 500,
      stepCount: 2,
    });
    expect(single.totalTokens).toBe(1500);
    // 1000 * 0.15/1e6 + 500 * 0.60/1e6 = 0.00015 + 0.0003 = 0.00045
    expect(single.estimatedCostUsd).toBeCloseTo(0.00045, 7);

    const acc = new TokenUsageAccumulator("google", "gemini-2.5-flash");
    acc.addStep({ promptTokens: 600, completionTokens: 200 });
    acc.addStep({ promptTokens: 400, completionTokens: 300 });
    const snap = acc.snapshot();
    expect(snap.stepCount).toBe(2);
    expect(snap.totalTokens).toBe(1500);
    expect(snap.estimatedCostUsd).toBeCloseTo(0.00045, 7);
  });

  it("classifies provider errors accurately and retries transient 429/503 failures with backoff", async () => {
    expect(classifyLlmError(new Error("429 Rate limit exceeded"), "google")).toMatchObject({
      category: "RATE_LIMITED",
      code: "LLM_RATE_LIMITED",
      httpStatus: 429,
      retryable: true,
    });
    expect(classifyLlmError(new Error("Request timed out / AbortError"), "google")).toMatchObject({
      category: "TIMEOUT",
      code: "LLM_TIMEOUT",
      httpStatus: 504,
      retryable: true,
    });
    expect(classifyLlmError(new Error("401 Invalid API key provided"), "openai")).toMatchObject({
      category: "AUTH_INVALID_KEY",
      code: "LLM_MISCONFIGURED",
      httpStatus: 503,
      retryable: false,
    });

    // Retry succeeds on attempt 3 for transient 429
    let attempts = 0;
    const sleeps: number[] = [];
    const value = await withLlmRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("429 Too many requests");
        return "recovered";
      },
      {
        maxAttempts: 3,
        baseDelayMs: 10,
        provider: "google",
        sleepImpl: async (ms) => {
          sleeps.push(ms);
        },
      },
    );
    expect(value).toBe("recovered");
    expect(attempts).toBe(3);
    expect(sleeps).toEqual([10, 20]);

    // Non-retryable 401 fails immediately on attempt 1
    let authAttempts = 0;
    await expect(
      withLlmRetry(
        async () => {
          authAttempts += 1;
          throw new Error("401 Invalid API key");
        },
        { maxAttempts: 3, baseDelayMs: 5, sleepImpl: async () => undefined },
      ),
    ).rejects.toThrow(/credentials are invalid/i);
    expect(authAttempts).toBe(1);
  });

  it("binds all 8 shared commerce tools with untrusted catalog framing, trace recording & policy error safety", async () => {
    const mockDeps: GenieToolCommerceDeps = {
      discoverRestaurants: vi.fn().mockResolvedValue({
        restaurants: [{ id: "R001", name: "Spice House" }],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
      getRestaurantMenu: vi.fn().mockResolvedValue({
        restaurant: { id: "R001", name: "Spice House" },
        categories: [],
      }),
      addCartItem: vi
        .fn()
        .mockRejectedValue(
          new AppError(ERROR_CODES.ALLERGEN_CONFLICT, "Blocked peanut allergen", 422),
        ),
      removeCartItemByDishId: vi.fn().mockResolvedValue({ id: "cart_1", items: [] }),
      viewCart: vi.fn().mockResolvedValue({ id: "cart_1", items: [] }),
      validateCartForCheckout: vi.fn().mockResolvedValue({ id: "cart_1", items: [] }),
      previewOrder: vi.fn().mockResolvedValue({ confirmationId: "conf_81" }),
      placeOrder: vi.fn().mockResolvedValue({ id: "ord_81", status: "PLACED" }),
      getOrderById: vi.fn().mockResolvedValue({
        id: "ord_81",
        status: "PLACED",
        placedAt: "2026-12-24T10:00:00.000Z",
        statusEvents: [{ status: "PLACED", timestamp: "2026-12-24T10:00:00.000Z" }],
      }),
      cancelOrder: vi.fn().mockResolvedValue({ id: "ord_81", status: "CANCELLED" }),
    };

    const { tools, traces } = buildGenieCommerceTools({
      userId: "user_agent_81",
      correlationId: "corr_81",
      deps: mockDeps,
    });

    expect(Object.keys(tools).sort()).toEqual([...MCP_TOOL_CATALOG_NAMES].sort());

    const searchOut = (await tools.search_restaurants.execute!(
      { city: "Hyderabad", openOnly: true, sortBy: "rating_desc", page: 1, limit: 10 },
      { toolCallId: "t1", messages: [] },
    )) as { ok: boolean; _security?: { trustLevel: string } };
    expect(searchOut.ok).toBe(true);
    expect(searchOut._security?.trustLevel).toBe("UNTRUSTED_CATALOG_DATA");

    // Policy error does NOT crash agent loop — returns structured { ok: false, error: { code: "ALLERGEN_CONFLICT" } }
    const addErr = (await tools.add_to_cart.execute!(
      {
        dishId: "D_PEANUT",
        quantity: 1,
        mode: "increment",
        replaceCartOnRestaurantMismatch: false,
      },
      { toolCallId: "t2", messages: [] },
    )) as { ok: boolean; error: { code: string } };
    expect(addErr.ok).toBe(false);
    expect(addErr.error.code).toBe("ALLERGEN_CONFLICT");

    expect(traces).toHaveLength(2);
    expect(traces[0]?.toolName).toBe("search_restaurants");
    expect(traces[1]?.errorCode).toBe("ALLERGEN_CONFLICT");
  });

  it("supports typed structured outputs (generateObject), SSE streaming (streamText) & dry-run probes", async () => {
    // 1. Mock LanguageModelV1 for generateGenieStructuredObject
    const mockJsonModel = {
      specificationVersion: "v1",
      provider: "mock-google",
      modelId: "gemini-2.5-flash",
      defaultObjectGenerationMode: "json",
      doGenerate: async () => ({
        text: JSON.stringify({
          action: "order",
          city: "Hyderabad",
          diet: "veg",
          maxBudgetInr: 300,
          maxEtaMinutes: 30,
          allergensToAvoid: ["peanut"],
          spicePreference: "spicy",
          needsClarification: false,
        }),
        finishReason: "stop",
        usage: { promptTokens: 120, completionTokens: 45 },
        rawCall: { rawPrompt: null, rawSettings: {} },
      }),
      doStream: async () => {
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue({ type: "text-delta", textDelta: "Found spicy veg options " });
            controller.enqueue({ type: "text-delta", textDelta: "under ₹300!" });
            controller.enqueue({
              type: "finish",
              finishReason: "stop",
              usage: { promptTokens: 200, completionTokens: 60 },
            });
            controller.close();
          },
        });
        return { stream, rawCall: { rawPrompt: null, rawSettings: {} } };
      },
    } as unknown as LanguageModelV1;

    const structured = await generateGenieStructuredObject({
      schema: StructuredIntentDraftSchema,
      system: "Extract food ordering constraints.",
      prompt: "Order something spicy under ₹300 in Hyderabad within 30 mins, no peanuts, veg",
      modelOverrideInstance: {
        provider: "google",
        modelId: "gemini-2.5-flash",
        model: mockJsonModel,
      },
    });
    expect(structured.object.diet).toBe("veg");
    expect(structured.object.maxBudgetInr).toBe(300);
    expect(structured.object.allergensToAvoid).toEqual(["peanut"]);
    expect(structured.usage.totalTokens).toBe(165);

    // 2. SSE streaming test
    const frames: GenieSseFrame[] = [];
    const summary = await streamGenieModelResponse(
      {
        userId: "user_stream_81",
        systemPrompt: "You are Twiggy Genie.",
        messages: [{ role: "user", content: "Find spicy veg food under 300" }],
        correlationId: "corr_sse_81",
        modelOverrideInstance: {
          provider: "google",
          modelId: "gemini-2.5-flash",
          model: mockJsonModel,
        },
      },
      (frame) => frames.push(frame),
    );

    expect(summary.text).toBe("Found spicy veg options under ₹300!");
    expect(frames.map((f) => f.event)).toEqual([
      "meta",
      "text-delta",
      "text-delta",
      "usage",
      "done",
    ]);
    const sseWire = formatGenieSseEvent("text-delta", { delta: "hi" });
    expect(sseWire).toBe('event: text-delta\ndata: {"delta":"hi"}\n\n');

    // 3. Dry-run probe matches GenieModelProbeResponseSchema & runtime config defaults
    const cfg = resolveLlmRuntimeConfig({});
    expect(cfg.primaryProvider).toBe("google");
    const probe = GenieModelProbeResponseSchema.parse(
      await probeGenieModelReadiness({
        prompt:
          "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.",
        mode: "dry-run",
      }),
    );
    expect(probe.ok).toBe(true);
    expect(probe.structuredOutputSample.diet).toBe("veg");
    expect(probe.structuredOutputSample.maxBudgetInr).toBe(300);
    expect(probe.structuredOutputSample.maxEtaMinutes).toBe(30);
    expect(probe.structuredOutputSample.allergensToAvoid).toEqual(["peanut"]);
  });
});
