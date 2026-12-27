import { z } from "zod";

export const APP_ENVS = ["development", "test", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

const NodeEnvSchema = z.enum(["development", "test", "production"]).default("development");
const AppEnvSchema = z.enum(APP_ENVS);

const PLACEHOLDER_TOKENS = ["dev-", "change-me", "replace_with", "replace-with", "example"];

function looksLikePlaceholder(secret: string): boolean {
  const lower = secret.toLowerCase();
  return PLACEHOLDER_TOKENS.some((tok) => lower.includes(tok));
}

export const ServerEnvSchema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    APP_ENV: AppEnvSchema.optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    MCP_PORT: z.coerce.number().int().min(1).max(65535).default(4001),
    HOST: z.string().default("0.0.0.0"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection string"),
    DIRECT_URL: z.string().url().optional(),
    JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
    COOKIE_SECRET: z.string().min(16, "COOKIE_SECRET must be at least 16 characters"),
    JWT_EXPIRES_IN: z.string().default("7d"),
    CORS_ORIGIN: z.string().default("http://localhost:3000"),
    PUBLIC_API_URL: z.string().url().default("http://localhost:4000"),
    PUBLIC_MCP_URL: z.string().url().default("http://localhost:4000/mcp"),
    DELIVERY_SPEED_KMH: z.coerce.number().positive().max(80).default(25),
    DELIVERY_HANDLING_MINUTES: z.coerce.number().int().min(0).max(30).default(0),
    ORDER_SIMULATOR_SCALE: z.coerce.number().positive().max(10).default(1),
    ORDER_SIM_ACCEPTED_SECONDS: z.coerce.number().int().positive().max(3600).default(15),
    ORDER_SIM_PREPARING_SECONDS: z.coerce.number().int().positive().max(7200).default(35),
    ORDER_SIM_OUT_FOR_DELIVERY_SECONDS: z.coerce.number().int().positive().max(10800).default(65),
    ORDER_SIM_DELIVERED_SECONDS: z.coerce.number().int().positive().max(14400).default(100),
    LLM_PROVIDER: z.enum(["google", "openai", "groq", "openrouter"]).default("google"),
    LLM_MODEL: z.string().default("gemini-2.5-flash"),
    LLM_FALLBACK_PROVIDERS: z.string().default("groq,openrouter,openai"),
    LLM_TEMPERATURE: z.coerce.number().min(0).max(1).default(0.2),
    LLM_MAX_STEPS: z.coerce.number().int().min(1).max(15).default(8),
    LLM_TIMEOUT_MS: z.coerce.number().int().min(5000).max(120000).default(30000),
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
    GROQ_API_KEY: z.string().optional(),
    OPENROUTER_API_KEY: z.string().optional(),
    EVAL_TARGET_API_URL: z.string().url().optional(),
    EVAL_TARGET_MCP_URL: z.string().url().optional(),
    EVAL_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
  })
  .transform((env) => ({
    ...env,
    APP_ENV: (env.APP_ENV ?? env.NODE_ENV) as AppEnv,
  }))
  .superRefine((env, ctx) => {
    const isHosted = env.APP_ENV === "staging" || env.APP_ENV === "production";

    if (isHosted) {
      if (env.JWT_SECRET.length < 32 || looksLikePlaceholder(env.JWT_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_SECRET"],
          message: `${env.APP_ENV} JWT_SECRET must be >= 32 chars and cannot use a placeholder.`,
        });
      }
      if (env.COOKIE_SECRET.length < 32 || looksLikePlaceholder(env.COOKIE_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["COOKIE_SECRET"],
          message: `${env.APP_ENV} COOKIE_SECRET must be >= 32 chars and cannot use a placeholder.`,
        });
      }
      if (env.JWT_SECRET === env.COOKIE_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["COOKIE_SECRET"],
          message: `${env.APP_ENV} JWT_SECRET and COOKIE_SECRET must be distinct values.`,
        });
      }
      if (!env.DATABASE_URL.includes("sslmode=require")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message: `${env.APP_ENV} DATABASE_URL must enforce TLS (sslmode=require).`,
        });
      }
      if (/localhost|127\.0\.0\.1/i.test(env.DATABASE_URL)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message: `${env.APP_ENV} DATABASE_URL cannot target localhost.`,
        });
      }
      if (
        !env.PUBLIC_API_URL.startsWith("https://") ||
        !env.PUBLIC_MCP_URL.startsWith("https://")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["PUBLIC_MCP_URL"],
          message: `${env.APP_ENV} PUBLIC_API_URL and PUBLIC_MCP_URL must use https://.`,
        });
      }
    }

    if (env.APP_ENV === "production") {
      if (/twiggy_dev|twiggy_test|staging/i.test(env.DATABASE_URL)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message: "Production DATABASE_URL must be isolated from dev/test/staging databases.",
        });
      }
      if (
        !env.GOOGLE_GENERATIVE_AI_API_KEY &&
        !env.OPENAI_API_KEY &&
        !env.GROQ_API_KEY &&
        !env.OPENROUTER_API_KEY
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["GOOGLE_GENERATIVE_AI_API_KEY"],
          message: "Production requires at least one LLM provider API key.",
        });
      }
    }

    if (env.APP_ENV === "staging" && /twiggy_prod|twiggy_dev/i.test(env.DATABASE_URL)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "Staging DATABASE_URL cannot point to production or local development databases.",
      });
    }
  });

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

export const WebEnvSchema = z.object({
  NEXT_PUBLIC_APP_ENV: AppEnvSchema.default("development"),
  NEXT_PUBLIC_API_URL: z.string().url().default("http://localhost:4000"),
  NEXT_PUBLIC_MCP_URL: z.string().url().default("http://localhost:4000/mcp"),
  INTERNAL_API_URL: z.string().url().optional(),
});

export type WebEnv = z.infer<typeof WebEnvSchema>;

export function parseServerEnv(raw: Record<string, string | undefined> = process.env): ServerEnv {
  const result = ServerEnvSchema.safeParse(raw);
  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `${i.path.join(".") || "env"}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${formatted}`);
  }
  return result.data;
}

export function parseWebEnv(raw: Record<string, string | undefined> = process.env): WebEnv {
  const result = WebEnvSchema.safeParse(raw);
  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `${i.path.join(".") || "env"}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid web environment configuration: ${formatted}`);
  }
  return result.data;
}
