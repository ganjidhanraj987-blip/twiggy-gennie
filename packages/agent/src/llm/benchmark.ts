import {
  DEFAULT_LLM_MODEL_BY_PROVIDER,
  type GenieModelProbeResponse,
  type LlmProviderId,
} from "@twiggy/contracts";
import { classifyLlmError } from "./errors";
import { resolveLlmRuntimeConfig } from "./provider";
import {
  generateGenieStructuredObject,
  StructuredIntentDraftSchema,
  type StructuredIntentDraft,
} from "./structured";
import { computeLlmUsageMetrics } from "./usage";

/**
 * Deterministic regex fallback parser used ONLY for dry-run readiness probes when
 * evaluating model wiring without spending live LLM API tokens.
 */
export function parseDryRunIntentSample(prompt: string): StructuredIntentDraft {
  const lower = prompt.toLowerCase();
  const budgetMatch = lower.match(/(?:under|below|max|₹|rs\.?)\s*(\d{2,5})/i);
  const etaMatch = lower.match(/(?:in|within|under)\s*(\d{1,3})\s*(?:min|mins|minutes)/i);
  const allergens: string[] = [];
  for (const [kw, canon] of [
    ["peanut", "peanut"],
    ["dairy", "dairy"],
    ["milk", "dairy"],
    ["gluten", "gluten"],
    ["soy", "soy"],
    ["nut", "tree_nut"],
    ["shellfish", "shellfish"],
    ["egg", "egg"],
  ] as const) {
    if (
      lower.includes(`no ${kw}`) ||
      lower.includes(`without ${kw}`) ||
      lower.includes(`allergic to ${kw}`) ||
      lower.includes(`${kw} free`)
    ) {
      if (!allergens.includes(canon)) allergens.push(canon);
    }
  }

  const diet = lower.includes("jain")
    ? "jain"
    : lower.includes("eggetarian")
      ? "eggetarian"
      : lower.includes("vegetarian") || /\bveg\b/.test(lower)
        ? "veg"
        : lower.includes("chicken") || lower.includes("prawn") || lower.includes("nonveg")
          ? "nonveg"
          : null;

  const city = (["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"] as const).find(
    (c) => lower.includes(c.toLowerCase()),
  );

  return StructuredIntentDraftSchema.parse({
    action: lower.includes("track")
      ? "track_order"
      : lower.includes("cancel")
        ? "cancel_order"
        : "order",
    city: city ?? null,
    diet,
    maxBudgetInr: budgetMatch ? Number(budgetMatch[1]) : null,
    maxEtaMinutes: etaMatch ? Number(etaMatch[1]) : null,
    allergensToAvoid: allergens,
    spicePreference: lower.includes("spicy") ? "spicy" : lower.includes("mild") ? "mild" : null,
    needsClarification: prompt.trim().split(/\s+/).length <= 3,
    clarificationQuestion:
      prompt.trim().split(/\s+/).length <= 3
        ? "What cuisine or budget would you prefer today?"
        : null,
  });
}

/**
 * Step 8.1 — Probes model structured output & tool-readiness on a sample ordering intent.
 * Supports `mode: "dry-run"` (zero API spend, CI-safe) and `mode: "live"` (invokes real LLM provider).
 */
export async function probeGenieModelReadiness(params: {
  prompt: string;
  mode: "dry-run" | "live";
  providerOverride?: LlmProviderId;
}): Promise<GenieModelProbeResponse> {
  const startedAt = Date.now();
  const cfg = resolveLlmRuntimeConfig();
  const targetProvider = params.providerOverride ?? cfg.primaryProvider;
  const targetModel =
    targetProvider === cfg.primaryProvider
      ? cfg.primaryModel
      : DEFAULT_LLM_MODEL_BY_PROVIDER[targetProvider];

  if (params.mode === "dry-run") {
    const sample = parseDryRunIntentSample(params.prompt);
    const estPromptTokens = Math.max(40, Math.ceil(params.prompt.length / 4) + 120);
    const estCompletionTokens = Math.max(30, Math.ceil(JSON.stringify(sample).length / 4));
    return {
      mode: "dry-run",
      provider: targetProvider,
      modelId: targetModel,
      ok: true,
      structuredOutputSample: sample as unknown as Record<string, unknown>,
      usage: computeLlmUsageMetrics({
        provider: targetProvider,
        modelId: targetModel,
        promptTokens: estPromptTokens,
        completionTokens: estCompletionTokens,
        stepCount: 1,
      }),
      latencyMs: Math.max(0, Date.now() - startedAt),
      error: null,
    };
  }

  try {
    const live = await generateGenieStructuredObject({
      schema: StructuredIntentDraftSchema,
      system:
        "You are Twiggy Genie's intent extractor. Extract structured food ordering constraints accurately. Never fabricate unsupported allergens or cities.",
      prompt: params.prompt,
      providerOverride: params.providerOverride,
    });
    return {
      mode: "live",
      provider: live.provider,
      modelId: live.modelId,
      ok: true,
      structuredOutputSample: live.object as unknown as Record<string, unknown>,
      usage: live.usage,
      latencyMs: live.latencyMs,
      error: null,
    };
  } catch (err) {
    const classified = classifyLlmError(err, targetProvider);
    return {
      mode: "live",
      provider: targetProvider,
      modelId: targetModel,
      ok: false,
      structuredOutputSample: {},
      usage: computeLlmUsageMetrics({
        provider: targetProvider,
        modelId: targetModel,
        promptTokens: 0,
        completionTokens: 0,
        stepCount: 0,
      }),
      latencyMs: Math.max(0, Date.now() - startedAt),
      error: `${classified.category}: ${classified.userMessage}`,
    };
  }
}
