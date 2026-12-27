import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { API_VERSION, API_VERSION_HEADER, CORRELATION_ID_HEADER } from "@twiggy/contracts";

export function extractOrGenerateCorrelationId(headers: FastifyRequest["headers"]): string {
  const incoming = headers[CORRELATION_ID_HEADER];
  if (typeof incoming === "string" && incoming.trim().length > 0 && incoming.length <= 128) {
    return incoming.trim();
  }
  return randomUUID();
}

export async function registerCorrelationAndVersionHooks(app: FastifyInstance): Promise<void> {
  app.addHook("onSend", async (request, reply) => {
    reply.header(CORRELATION_ID_HEADER, request.id);
    reply.header(API_VERSION_HEADER, API_VERSION);
  });
}
