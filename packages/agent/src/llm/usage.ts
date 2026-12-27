import type { LlmProviderId, LlmTokenUsage } from "@twiggy/contracts";

export interface ModelPricingSpec {
  provider: LlmProviderId;
  modelId: string;
  displayName: string;
  supportsToolCalling: boolean;
  supportsStructuredOutputs: boolean;
  supportsStreaming: boolean;
  contextWindowTokens: number;
  maxOutputTokens: number;
  /** USD per 1,000,000 tokens */
  pricingPer1MTokensUsd: {
    input: number;
    output: number;
  };
}

/**
 * Verified model capability & cost catalog for Twiggy Genie tool-calling models.
 */
export const LLM_MODEL_CATALOG: readonly ModelPricingSpec[] = [
  {
    provider: "google",
    modelId: "gemini-2.5-flash",
    displayName: "Gemini 2.5 Flash (Primary)",
    supportsToolCalling: true,
    supportsStructuredOutputs: true,
    supportsStreaming: true,
    contextWindowTokens: 1_000_000,
    maxOutputTokens: 8192,
    pricingPer1MTokensUsd: { input: 0.15, output: 0.60 },
  },
  {
    provider: "google",
    modelId: "gemini-2.5-pro",
    displayName: "Gemini 2.5 Pro",
    supportsToolCalling: true,
    supportsStructuredOutputs: true,
    supportsStreaming: true,
    contextWindowTokens: 1_000_000,
    maxOutputTokens: 8192,
    pricingPer1MTokensUsd: { input: 1.25, output: 10.0 },
  },
  {
    provider: "openai",
    modelId: "gpt-4o-mini",
    displayName: "OpenAI GPT-4o mini",
    supportsToolCalling: true,
    supportsStructuredOutputs: true,
    supportsStreaming: true,
    contextWindowTokens: 128_000,
    maxOutputTokens: 16_384,
    pricingPer1MTokensUsd: { input: 0.15, output: 0.60 },
  },
  {
    provider: "groq",
    modelId: "llama-3.3-70b-versatile",
    displayName: "Groq Llama 3.3 70B Versatile",
    supportsToolCalling: true,
    supportsStructuredOutputs: true,
    supportsStreaming: true,
    contextWindowTokens: 128_000,
    maxOutputTokens: 8192,
    pricingPer1MTokensUsd: { input: 0.59, output: 0.79 },
  },
  {
    provider: "openrouter",
    modelId: "google/gemini-2.5-flash",
    displayName: "OpenRouter Gemini 2.5 Flash",
    supportsToolCalling: true,
    supportsStructuredOutputs: true,
    supportsStreaming: true,
    contextWindowTokens: 1_000_000,
    maxOutputTokens: 8192,
    pricingPer1MTokensUsd: { input: 0.15, output: 0.60 },
  },
] as const;

export function lookupModelPricing(
  provider: LlmProviderId,
  modelId: string,
): ModelPricingSpec {
  const exact = LLM_MODEL_CATALOG.find(
    (m) => m.provider === provider && m.modelId === modelId,
  );
  if (exact) return exact;
  const byProvider = LLM_MODEL_CATALOG.find((m) => m.provider === provider);
  if (byProvider) return byProvider;
  return LLM_MODEL_CATALOG[0]!;
}

/**
 * Deterministic token & USD cost calculator aligned with Prisma `Message.tokenUsage`
 * and `EvaluationRun.estimatedCostUsd`.
 */
export function computeLlmUsageMetrics(params: {
  provider: LlmProviderId;
  modelId: string;
  promptTokens?: number;
  completionTokens?: number;
  stepCount?: number;
}): LlmTokenUsage {
  const promptTokens = Math.max(0, Math.floor(params.promptTokens ?? 0));
  const completionTokens = Math.max(0, Math.floor(params.completionTokens ?? 0));
  const totalTokens = promptTokens + completionTokens;

  const spec = lookupModelPricing(params.provider, params.modelId);
  const inputUsd = (promptTokens / 1_000_000) * spec.pricingPer1MTokensUsd.input;
  const outputUsd = (completionTokens / 1_000_000) * spec.pricingPer1MTokensUsd.output;
  const estimatedCostUsd = Number((inputUsd + outputUsd).toFixed(8));

  return {
    provider: params.provider,
    modelId: params.modelId,
    promptTokens,
    completionTokens,
    totalTokens,
    estimatedCostUsd,
    ...(params.stepCount !== undefined ? { stepCount: params.stepCount } : {}),
  };
}

/**
 * Accumulates token usage & USD cost across multi-step tool-calling turns.
 */
export class TokenUsageAccumulator {
  private promptTokens = 0;
  private completionTokens = 0;
  private steps = 0;

  constructor(
    private readonly provider: LlmProviderId,
    private readonly modelId: string,
  ) {}

  public addStep(usage?: { promptTokens?: number; completionTokens?: number }): void {
    this.steps += 1;
    this.promptTokens += Math.max(0, Math.floor(usage?.promptTokens ?? 0));
    this.completionTokens += Math.max(0, Math.floor(usage?.completionTokens ?? 0));
  }

  public snapshot(): LlmTokenUsage {
    return computeLlmUsageMetrics({
      provider: this.provider,
      modelId: this.modelId,
      promptTokens: this.promptTokens,
      completionTokens: this.completionTokens,
      stepCount: this.steps,
    });
  }
}
