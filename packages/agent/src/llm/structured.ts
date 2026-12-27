import { generateObject, type LanguageModelV1 } from "ai";
import { z } from "zod";
import {
  CitySchema,
  DietSchema,
  type LlmProviderId,
  type LlmTokenUsage,
} from "@twiggy/contracts";
import { withLlmRetry } from "./errors";
import { resolveActiveLlmModel } from "./provider";
import { computeLlmUsageMetrics } from "./usage";

/**
 * Shared Zod schema for Step 8.1 structured output verification & Step 8.3 intent extraction.
 */
export const StructuredIntentDraftSchema = z.object({
  action: z.enum([
    "discover",
    "order",
    "modify_cart",
    "preview",
    "confirm_order",
    "track_order",
    "cancel_order",
    "clarify",
  ]),
  city: CitySchema.nullable().optional(),
  diet: DietSchema.nullable().optional(),
  cuisine: z.string().nullable().optional(),
  dishQuery: z.string().nullable().optional(),
  maxBudgetInr: z.number().int().positive().nullable().optional(),
  maxEtaMinutes: z.number().int().positive().nullable().optional(),
  allergensToAvoid: z.array(z.string()).default([]),
  spicePreference: z.enum(["mild", "medium", "spicy", "extra_spicy"]).nullable().optional(),
  quantity: z.number().int().positive().nullable().optional(),
  needsClarification: z.boolean().default(false),
  clarificationQuestion: z.string().nullable().optional(),
});

export type StructuredIntentDraft = z.infer<typeof StructuredIntentDraftSchema>;

export interface GenerateStructuredOptions<TSchema extends z.ZodTypeAny> {
  schema: TSchema;
  system: string;
  prompt: string;
  providerOverride?: LlmProviderId;
  modelOverride?: string;
  temperature?: number;
  timeoutMs?: number;
  maxRetries?: number;
  /** Optional injected model for deterministic Vitest testing */
  modelOverrideInstance?: {
    provider: LlmProviderId;
    modelId: string;
    model: LanguageModelV1;
  };
}

/**
 * Step 8.1 — Typed structured object generation via Vercel AI SDK `generateObject()`,
 * complete with AbortSignal timeout, exponential retry on transient failures, and
 * exact token/cost usage calculation.
 */
export async function generateGenieStructuredObject<TSchema extends z.ZodTypeAny>(
  options: GenerateStructuredOptions<TSchema>,
): Promise<{
  object: z.infer<TSchema>;
  provider: LlmProviderId;
  modelId: string;
  usage: LlmTokenUsage;
  latencyMs: number;
}> {
  const resolved = options.modelOverrideInstance
    ? {
        provider: options.modelOverrideInstance.provider,
        modelId: options.modelOverrideInstance.modelId,
        model: options.modelOverrideInstance.model,
        timeoutMs: options.timeoutMs ?? 30000,
        temperature: options.temperature ?? 0,
      }
    : (() => {
        const active = resolveActiveLlmModel({
          providerOverride: options.providerOverride,
          modelOverride: options.modelOverride,
        });
        return {
          provider: active.provider,
          modelId: active.modelId,
          model: active.model,
          timeoutMs: options.timeoutMs ?? active.config.timeoutMs,
          temperature: options.temperature ?? 0,
        };
      })();

  const startedAt = Date.now();
  const result = await withLlmRetry(
    async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), resolved.timeoutMs);
      try {
        return await generateObject({
          model: resolved.model,
          schema: options.schema,
          system: options.system,
          prompt: options.prompt,
          temperature: resolved.temperature,
          abortSignal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
    },
    { maxAttempts: options.maxRetries ?? 2, provider: resolved.provider },
  );

  const usage = computeLlmUsageMetrics({
    provider: resolved.provider,
    modelId: resolved.modelId,
    promptTokens: result.usage?.promptTokens,
    completionTokens: result.usage?.completionTokens,
    stepCount: 1,
  });

  return {
    object: result.object as z.infer<TSchema>,
    provider: resolved.provider,
    modelId: resolved.modelId,
    usage,
    latencyMs: Math.max(0, Date.now() - startedAt),
  };
}
