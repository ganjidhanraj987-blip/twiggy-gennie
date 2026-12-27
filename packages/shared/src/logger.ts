import pino, { type Logger, type LoggerOptions } from "pino";

/**
 * Redaction paths guaranteeing Bearer tokens, session cookies, passwords, and API keys
 * never appear in structured application logs (NFR-01).
 */
export const LOG_REDACT_PATHS: string[] = [
  "req.headers.authorization",
  "req.headers.cookie",
  "headers.authorization",
  "headers.cookie",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.bearerToken",
  "*.jwt",
  "*.apiKey",
  "*.JWT_SECRET",
  "*.COOKIE_SECRET",
  "*.GOOGLE_GENERATIVE_AI_API_KEY",
  "*.OPENAI_API_KEY",
  "*.GROQ_API_KEY",
  "*.OPENROUTER_API_KEY",
  "*.DATABASE_URL",
  "*.DIRECT_URL",
];

export function buildLoggerOptions(serviceName: string, level?: string): LoggerOptions {
  return {
    name: serviceName,
    level: level ?? process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
    redact: {
      paths: LOG_REDACT_PATHS,
      censor: "[REDACTED]",
    },
    base: {
      service: serviceName,
      env: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  };
}

export function createLogger(serviceName: string, level?: string): Logger {
  return pino(buildLoggerOptions(serviceName, level));
}
