import { LLM_PROVIDERS, type LlmProviderId } from "@twiggy/contracts";

export const PROVIDER_ENV_KEY_MAP: Readonly<Record<LlmProviderId, string>> = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  openai: "OPENAI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
} as const;

const PLACEHOLDER_MARKERS = [
  "replace-with",
  "replace_with",
  "your-api-key",
  "your_api_key",
  "change-me",
  "example",
  "dummy",
  "placeholder",
];

/**
 * Validates that an API key is non-empty and not an unedited template placeholder.
 */
export function isUsableApiKey(rawKey: string | undefined): rawKey is string {
  if (!rawKey) return false;
  const trimmed = rawKey.trim();
  if (trimmed.length < 12) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

/**
 * Safely masks an API key for diagnostics/UI without ever exposing secret material.
 * Example: "AIzaSyD1234567890abcd" -> "AIza...abcd"
 */
export function maskApiKey(rawKey: string | undefined): string | null {
  if (!isUsableApiKey(rawKey)) return null;
  const trimmed = rawKey.trim();
  if (trimmed.length <= 10) return "****";
  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}

/**
 * Server-side API key resolver for a specific LLM provider.
 */
export function resolveProviderApiKey(
  provider: LlmProviderId,
  env: Record<string, string | undefined> = process.env,
): string | null {
  const envVarName = PROVIDER_ENV_KEY_MAP[provider];
  const raw = env[envVarName];
  return isUsableApiKey(raw) ? raw.trim() : null;
}

/**
 * Inspects which providers have valid, non-placeholder keys configured.
 */
export function inspectConfiguredProviders(
  env: Record<string, string | undefined> = process.env,
): Record<LlmProviderId, { configured: boolean; envVar: string; keyPreview: string | null }> {
  const out = {} as Record<
    LlmProviderId,
    { configured: boolean; envVar: string; keyPreview: string | null }
  >;

  for (const provider of LLM_PROVIDERS) {
    const key = resolveProviderApiKey(provider, env);
    out[provider] = {
      configured: Boolean(key),
      envVar: PROVIDER_ENV_KEY_MAP[provider],
      keyPreview: maskApiKey(key ?? undefined),
    };
  }
  return out;
}
