import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV1 } from "ai";
import {
  DEFAULT_LLM_MODEL_BY_PROVIDER,
  DEFAULT_LLM_PROVIDER,
  ERROR_CODES,
  LLM_PROVIDERS,
  MCP_TOOL_CATALOG_NAMES,
  type GenieModelStatusResponse,
  type LlmProviderId,
} from "@twiggy/contracts";
import { AppError } from "@twiggy/shared";
import { inspectConfiguredProviders, resolveProviderApiKey } from "./apiKeys";
import { lookupModelPricing } from "./usage";

export interface LlmRuntimeConfig {
  primaryProvider: LlmProviderId;
  primaryModel: string;
  fallbackChain: LlmProviderId[];
  temperature: number;
  maxSteps: number;
  timeoutMs: number;
}

export interface ResolvedLlmModel {
  provider: LlmProviderId;
  modelId: string;
  model: LanguageModelV1;
  usedFallback: boolean;
  config: LlmRuntimeConfig;
}

function isProviderId(value: string | undefined): value is LlmProviderId {
  return typeof value === "string" && (LLM_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Parses LLM provider, model, fallback chain, temperature, maxSteps & timeout from env.
 */
export function resolveLlmRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
): LlmRuntimeConfig {
  const rawPrimary = env.LLM_PROVIDER?.trim().toLowerCase();
  const primaryProvider: LlmProviderId = isProviderId(rawPrimary)
    ? rawPrimary
    : DEFAULT_LLM_PROVIDER;

  const primaryModel = env.LLM_MODEL?.trim() || DEFAULT_LLM_MODEL_BY_PROVIDER[primaryProvider];

  const rawFallbacks = (env.LLM_FALLBACK_PROVIDERS ?? "groq,openrouter,openai")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is LlmProviderId => isProviderId(s) && s !== primaryProvider);

  const fallbackChain = Array.from(new Set<LlmProviderId>([primaryProvider, ...rawFallbacks]));

  const parsedTemp = Number(env.LLM_TEMPERATURE ?? 0.2);
  const temperature =
    Number.isFinite(parsedTemp) && parsedTemp >= 0 && parsedTemp <= 1 ? parsedTemp : 0.2;

  const parsedSteps = Number(env.LLM_MAX_STEPS ?? 8);
  const maxSteps =
    Number.isFinite(parsedSteps) && parsedSteps >= 1 && parsedSteps <= 15
      ? Math.floor(parsedSteps)
      : 8;

  const parsedTimeout = Number(env.LLM_TIMEOUT_MS ?? 30000);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 5000 && parsedTimeout <= 120000
      ? Math.floor(parsedTimeout)
      : 30000;

  return {
    primaryProvider,
    primaryModel,
    fallbackChain,
    temperature,
    maxSteps,
    timeoutMs,
  };
}

/**
 * Instantiates a Vercel AI SDK LanguageModelV1 for the requested provider & modelId.
 * Uses `@ai-sdk/google` for Gemini and `@ai-sdk/openai` (with custom baseURL) for
 * OpenAI, Groq, and OpenRouter.
 */
export function createProviderLanguageModel(params: {
  provider: LlmProviderId;
  modelId: string;
  apiKey: string;
}): LanguageModelV1 {
  switch (params.provider) {
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey: params.apiKey });
      return google(params.modelId);
    }
    case "openai": {
      const openai = createOpenAI({ apiKey: params.apiKey, compatibility: "strict" });
      return openai(params.modelId);
    }
    case "groq": {
      const groq = createOpenAI({
        apiKey: params.apiKey,
        baseURL: "https://api.groq.com/openai/v1",
        compatibility: "compatible",
      });
      return groq(params.modelId);
    }
    case "openrouter": {
      const openrouter = createOpenAI({
        apiKey: params.apiKey,
        baseURL: "https://openrouter.ai/api/v1",
        compatibility: "compatible",
        headers: {
          "HTTP-Referer": process.env.PUBLIC_API_URL ?? "http://localhost:4000",
          "X-Title": "Twiggy Genie",
        },
      });
      return openrouter(params.modelId);
    }
  }
}

/**
 * Resolves the active LanguageModelV1 from primaryProvider -> fallbackChain.
 * Throws a clean, secret-free `503 LLM_MISCONFIGURED` error if no usable API key exists.
 */
export function resolveActiveLlmModel(
  options: {
    env?: Record<string, string | undefined>;
    providerOverride?: LlmProviderId;
    modelOverride?: string;
  } = {},
): ResolvedLlmModel {
  const env = options.env ?? process.env;
  const config = resolveLlmRuntimeConfig(env);

  const candidates: LlmProviderId[] = options.providerOverride
    ? [
        options.providerOverride,
        ...config.fallbackChain.filter((p) => p !== options.providerOverride),
      ]
    : config.fallbackChain;

  for (let i = 0; i < candidates.length; i++) {
    const provider = candidates[i]!;
    const apiKey = resolveProviderApiKey(provider, env);
    if (!apiKey) continue;

    const modelId =
      i === 0 && options.modelOverride
        ? options.modelOverride
        : provider === config.primaryProvider
          ? config.primaryModel
          : DEFAULT_LLM_MODEL_BY_PROVIDER[provider];

    return {
      provider,
      modelId,
      model: createProviderLanguageModel({ provider, modelId, apiKey }),
      usedFallback: provider !== (options.providerOverride ?? config.primaryProvider),
      config,
    };
  }

  throw new AppError(
    ERROR_CODES.LLM_MISCONFIGURED,
    "No configured LLM provider API key found. Set GOOGLE_GENERATIVE_AI_API_KEY (or OPENAI_API_KEY / GROQ_API_KEY / OPENROUTER_API_KEY).",
    503,
    {
      primaryProvider: config.primaryProvider,
      checkedProviders: candidates,
    },
  );
}

/**
 * Public-safe provider & model readiness status report (zero raw keys exposed).
 */
export function getLlmProviderStatusReport(
  env: Record<string, string | undefined> = process.env,
): GenieModelStatusResponse {
  const config = resolveLlmRuntimeConfig(env);
  const keyHealth = inspectConfiguredProviders(env);

  let activeProvider: LlmProviderId | null = null;
  let activeModel: string | null = null;
  for (const candidate of config.fallbackChain) {
    if (keyHealth[candidate].configured) {
      activeProvider = candidate;
      activeModel =
        candidate === config.primaryProvider
          ? config.primaryModel
          : DEFAULT_LLM_MODEL_BY_PROVIDER[candidate];
      break;
    }
  }

  const providers = LLM_PROVIDERS.map((provider) => {
    const defaultModel =
      provider === config.primaryProvider
        ? config.primaryModel
        : DEFAULT_LLM_MODEL_BY_PROVIDER[provider];
    const pricing = lookupModelPricing(provider, defaultModel);
    return {
      provider,
      defaultModel,
      configured: keyHealth[provider].configured,
      keyPreview: keyHealth[provider].keyPreview,
      supportsToolCalling: pricing.supportsToolCalling,
      supportsStructuredOutputs: pricing.supportsStructuredOutputs,
      supportsStreaming: pricing.supportsStreaming,
      pricingPer1MTokensUsd: pricing.pricingPer1MTokensUsd,
    };
  });

  return {
    primaryProvider: config.primaryProvider,
    primaryModel: config.primaryModel,
    activeProvider,
    activeModel,
    ready: activeProvider !== null,
    fallbackChain: config.fallbackChain,
    temperature: config.temperature,
    maxSteps: config.maxSteps,
    timeoutMs: config.timeoutMs,
    registeredTools: [...MCP_TOOL_CATALOG_NAMES],
    providers,
    checkedAt: new Date().toISOString(),
  };
}
