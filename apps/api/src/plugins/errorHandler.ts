import type { FastifyInstance } from "fastify";
import { normalizeUnknownError } from "@twiggy/shared";

/**
 * Optional fire-and-forget structured webhook alert for critical 5xx errors in production
 * (e.g. Slack, Discord, PagerDuty, or Sentry relay). Never blocks API responses.
 */
function dispatchProductionErrorAlert(payload: {
  correlationId: string;
  method: string;
  url: string;
  code: string;
  statusCode: number;
  message: string;
}): void {
  const webhookUrl = process.env.ERROR_ALERT_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith("https://")) return;

  void fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service: "twiggy-api",
      env: process.env.APP_ENV ?? process.env.NODE_ENV ?? "production",
      severity: "error",
      timestamp: new Date().toISOString(),
      ...payload,
    }),
  }).catch(() => undefined);
}

export function registerCentralErrorHandler(app: FastifyInstance): void {
  const isProd = (process.env.APP_ENV ?? process.env.NODE_ENV) === "production";

  app.setErrorHandler((error, request, reply) => {
    const normalized = normalizeUnknownError(error, String(request.id));
    if (normalized.statusCode >= 500) {
      request.log.error(
        {
          err: error,
          correlationId: request.id,
          url: request.url,
          method: request.method,
          statusCode: normalized.statusCode,
        },
        "Unhandled API error",
      );
      dispatchProductionErrorAlert({
        correlationId: String(request.id),
        method: request.method,
        url: request.url,
        code: normalized.body.error.code,
        statusCode: normalized.statusCode,
        message: normalized.body.error.message,
      });

      // Never leak raw internal stack or SQL messages to clients in production
      if (isProd) {
        return reply.code(normalized.statusCode).send({
          error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected server error occurred. Reference correlationId for support.",
            correlationId: String(request.id),
          },
        });
      }
    } else {
      request.log.warn(
        {
          code: normalized.body.error.code,
          statusCode: normalized.statusCode,
          correlationId: request.id,
          url: request.url,
        },
        normalized.body.error.message,
      );
    }
    return reply.code(normalized.statusCode).send(normalized.body);
  });
}
