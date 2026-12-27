import { readFileSync } from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { API_V1_PREFIX, COMMERCE_API_ENDPOINTS } from "@twiggy/contracts";

function loadOpenApiSpec(): Record<string, unknown> {
  const candidates = [
    path.resolve(process.cwd(), "docs/openapi.json"),
    path.resolve(process.cwd(), "../../docs/openapi.json"),
  ];
  for (const p of candidates) {
    try {
      return JSON.parse(readFileSync(p, "utf-8")) as Record<string, unknown>;
    } catch {
      // try next path
    }
  }
  return {
    openapi: "3.1.0",
    info: { title: "Twiggy Genie Commerce API", version: "1.0.0" },
    endpoints: COMMERCE_API_ENDPOINTS,
  };
}

/**
 * Registers Step 5.6 OpenAPI 3.1 contract endpoint: GET /api/openapi.json (+ /api/v1/openapi.json).
 */
export async function registerDocsRoutes(app: FastifyInstance): Promise<void> {
  const spec = loadOpenApiSpec();
  for (const prefix of ["/api", API_V1_PREFIX]) {
    app.get(`${prefix}/openapi.json`, async (_request, reply) => {
      return reply.status(200).type("application/json").send(spec);
    });
  }
}
