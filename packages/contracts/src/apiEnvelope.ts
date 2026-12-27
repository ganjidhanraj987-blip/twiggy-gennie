import { z } from "zod";
import { ERROR_CODES } from "./constants";

export const API_VERSION = "1" as const;
export const API_VERSION_HEADER = "x-api-version" as const;
export const CORRELATION_ID_HEADER = "x-correlation-id" as const;
export const API_V1_PREFIX = "/api/v1" as const;
export const API_LEGACY_PREFIX = "/api" as const;

export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: z.nativeEnum(ERROR_CODES),
    message: z.string().min(1),
    correlationId: z.string().optional(),
    details: z.record(z.unknown()).optional(),
  }),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});

export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.string(),
  apiVersion: z.string(),
  mcpMounted: z.boolean(),
  timestamp: z.string(),
});

export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;
