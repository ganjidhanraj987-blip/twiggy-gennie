import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COMMERCE_API_ENDPOINTS } from "@twiggy/contracts";

describe("Step 5.6 — Commerce API Contract & OpenAPI 3.1 Parity", () => {
  const spec = JSON.parse(
    readFileSync(path.resolve(process.cwd(), "docs/openapi.json"), "utf-8"),
  ) as {
    openapi: string;
    paths: Record<
      string,
      Record<string, { operationId?: string; responses?: Record<string, unknown> }>
    >;
  };

  it("covers all 11 mandatory Step 5.6 roadmap endpoints", () => {
    const mandatory = COMMERCE_API_ENDPOINTS.filter((ep) => ep.mandatoryStep56);
    expect(mandatory).toHaveLength(11);
  });

  it("matches every COMMERCE_API_ENDPOINTS entry in docs/openapi.json with operationId & success status", () => {
    expect(spec.openapi).toBe("3.1.0");
    for (const ep of COMMERCE_API_ENDPOINTS) {
      const oaPath = ep.path.replace(/:([a-zA-Z0-9_]+)/g, "{$1}");
      const op = spec.paths[oaPath]?.[ep.method.toLowerCase()];
      expect(op, `Missing ${ep.method} ${oaPath}`).toBeDefined();
      expect(op?.operationId).toBe(ep.id);
      expect(op?.responses).toHaveProperty(String(ep.successStatus));
    }
  });
});
