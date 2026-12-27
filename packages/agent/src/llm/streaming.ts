import { streamText, type CoreMessage, type LanguageModelV1 } from "ai";
import {
  type GenieSseEventType,
  type GenieToolTraceEntry,
  type LlmProviderId,
  type LlmTokenUsage,
} from "@twiggy/contracts";
import { toLlmAppError } from "./errors";
import { resolveActiveLlmModel } from "./provider";
import { buildGenieCommerceTools, type GenieToolCommerceDeps } from "./tools";
import { computeLlmUsageMetrics } from "./usage";

export interface GenieSseFrame {
  event: GenieSseEventType;
  data: Record<string, unknown>;
}

/**
 * Formats a typed Server-Sent Event (SSE) frame for Fastify streaming responses.
 */
export function formatGenieSseEvent(
  event: GenieSseEventType,
  data: Record<string, unknown>,
): string {
  return `event: ${event}
data: ${JSON.stringify(data)}

`;
}

export interface StreamGenieOptions {
  userId: string;
  systemPrompt: string;
  messages: CoreMessage[];
  correlationId?: string;
  providerOverride?: LlmProviderId;
  modelOverride?: string;
  temperature?: number;
  maxSteps?: number;
  timeoutMs?: number;
  commerceDeps?: Partial<GenieToolCommerceDeps>;
  onTrace?: (entry: GenieToolTraceEntry) => void;
  /** Optional injected model for deterministic Vitest testing */
  modelOverrideInstance?: {
    provider: LlmProviderId;
    modelId: string;
    model: LanguageModelV1;
  };
}

export interface StreamGenieCompletionSummary {
  provider: LlmProviderId;
  modelId: string;
  text: string;
  traces: GenieToolTraceEntry[];
  usage: LlmTokenUsage;
  finishReason: string;
  latencyMs: number;
}

/**
 * Step 8.1 — Multi-step tool-calling streaming runner using Vercel AI SDK `streamText()`.
 * Yields structured SSE frames (`meta`, `text-delta`, `tool-call`, `tool-result`, `usage`,
 * `done`, or `error`) and returns full text, tool traces, and USD cost telemetry.
 */
export async function streamGenieModelResponse(
  options: StreamGenieOptions,
  emit: (frame: GenieSseFrame) => void,
): Promise<StreamGenieCompletionSummary> {
  const startedAt = Date.now();
  const resolved = options.modelOverrideInstance
    ? {
        provider: options.modelOverrideInstance.provider,
        modelId: options.modelOverrideInstance.modelId,
        model: options.modelOverrideInstance.model,
        temperature: options.temperature ?? 0.2,
        maxSteps: options.maxSteps ?? 8,
        timeoutMs: options.timeoutMs ?? 30000,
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
          temperature: options.temperature ?? active.config.temperature,
          maxSteps: options.maxSteps ?? active.config.maxSteps,
          timeoutMs: options.timeoutMs ?? active.config.timeoutMs,
        };
      })();

  emit({
    event: "meta",
    data: {
      provider: resolved.provider,
      modelId: resolved.modelId,
      maxSteps: resolved.maxSteps,
      correlationId: options.correlationId ?? null,
      startedAt: new Date(startedAt).toISOString(),
    },
  });

  const { tools, traces } = buildGenieCommerceTools({
    userId: options.userId,
    correlationId: options.correlationId,
    deps: options.commerceDeps,
    onTrace: (entry) => {
      options.onTrace?.(entry);
    },
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), resolved.timeoutMs);

  let fullText = "";
  try {
    const result = streamText({
      model: resolved.model,
      system: options.systemPrompt,
      messages: options.messages,
      tools,
      maxSteps: resolved.maxSteps,
      temperature: resolved.temperature,
      abortSignal: controller.signal,
    });

    for await (const part of result.fullStream) {
      if (part.type === "text-delta") {
        fullText += part.textDelta;
        emit({ event: "text-delta", data: { delta: part.textDelta } });
      } else if (part.type === "tool-call") {
        emit({
          event: "tool-call",
          data: {
            toolCallId: part.toolCallId,
            toolName: part.toolName,
            args: part.args,
          },
        });
      } else if (part.type === "tool-result") {
        emit({
          event: "tool-result",
          data: {
            toolCallId: part.toolCallId,
            toolName: part.toolName,
            result: part.result,
          },
        });
      } else if (part.type === "error") {
        throw part.error;
      }
    }

    const [rawUsage, finishReason, steps] = await Promise.all([
      result.usage,
      result.finishReason,
      result.steps,
    ]);

    const usage = computeLlmUsageMetrics({
      provider: resolved.provider,
      modelId: resolved.modelId,
      promptTokens: rawUsage?.promptTokens,
      completionTokens: rawUsage?.completionTokens,
      stepCount: Array.isArray(steps) ? steps.length : 1,
    });

    const latencyMs = Math.max(0, Date.now() - startedAt);
    emit({ event: "usage", data: usage as unknown as Record<string, unknown> });
    emit({
      event: "done",
      data: {
        finishReason: String(finishReason ?? "stop"),
        toolCallCount: traces.length,
        latencyMs,
      },
    });

    return {
      provider: resolved.provider,
      modelId: resolved.modelId,
      text: fullText,
      traces,
      usage,
      finishReason: String(finishReason ?? "stop"),
      latencyMs,
    };
  } catch (err) {
    const appErr = toLlmAppError(err, resolved.provider);
    emit({
      event: "error",
      data: {
        code: appErr.code,
        message: appErr.message,
        statusCode: appErr.statusCode,
        details: appErr.details ?? {},
      },
    });
    throw appErr;
  } finally {
    clearTimeout(timer);
  }
}
