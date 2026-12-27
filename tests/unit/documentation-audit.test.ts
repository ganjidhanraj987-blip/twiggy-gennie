import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

const SIX_REQUIRED_DOCS = [
  "README.md",
  "docs/ARCHITECTURE.md",
  "docs/API.md",
  "docs/MCP.md",
  "docs/SECURITY.md",
  "docs/EVALUATION.md",
] as const;

describe("Phase 12 · Step 12.3 — Final Documentation Suite Parity & Link Audit", () => {
  it("verifies all 6 flagship competition documents exist and contain required core sections", () => {
    for (const rel of SIX_REQUIRED_DOCS) {
      const full = path.resolve(ROOT, rel);
      expect(fs.existsSync(full), `Missing required document ${rel}`).toBe(true);
      const txt = fs.readFileSync(full, "utf-8");
      expect(txt.length).toBeGreaterThan(1500);
    }

    const readme = fs.readFileSync(path.resolve(ROOT, "README.md"), "utf-8");
    expect(readme).toContain("POST /api/eval/token");
    expect(readme).toContain("40 / 40");
    expect(readme).toContain("15 / 15");
    expect(readme).toContain("pnpm dev");

    const arch = fs.readFileSync(path.resolve(ROOT, "docs/ARCHITECTURE.md"), "utf-8");
    expect(arch).toContain("ADR-001");
    expect(arch).toContain("ADR-007");
    expect(arch).toContain("Six-System Architecture");

    const api = fs.readFileSync(path.resolve(ROOT, "docs/API.md"), "utf-8");
    expect(api).toContain("`79`");
    expect(api).toContain("/api/orders/preview");
    expect(api).toContain("/api/ready");

    const mcp = fs.readFileSync(path.resolve(ROOT, "docs/MCP.md"), "utf-8");
    expect(mcp).toContain("streamable-http");
    expect(mcp).toContain("search_restaurants");
    expect(mcp).toContain("cancel_order");
    expect(mcp).toContain("Production Connection & Verification Checklist");

    const sec = fs.readFileSync(path.resolve(ROOT, "docs/SECURITY.md"), "utf-8");
    expect(sec).toContain("assertProductionStartupConfig");
    expect(sec).toContain("scan_secrets.py");

    const ev = fs.readFileSync(path.resolve(ROOT, "docs/EVALUATION.md"), "utf-8");
    expect(ev).toContain("40 / 40");
    expect(ev).toContain("15 / 15");
    expect(ev).toContain("FA-01");
  });

  it("verifies zero broken relative markdown links across all 6 flagship documents", () => {
    const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
    for (const rel of SIX_REQUIRED_DOCS) {
      const full = path.resolve(ROOT, rel);
      const dir = path.dirname(full);
      const txt = fs.readFileSync(full, "utf-8");
      for (const match of txt.matchAll(linkRe)) {
        const target = match[1]!;
        if (
          target.startsWith("http://") ||
          target.startsWith("https://") ||
          target.startsWith("#")
        ) {
          continue;
        }
        const cleanPath = target.split("#")[0]!;
        const resolved = path.resolve(dir, cleanPath);
        expect(fs.existsSync(resolved), `Broken link in ${rel} -> ${target}`).toBe(true);
      }
    }
  });

  it("verifies exact metric parity between OpenAPI spec, evaluation reports, and documentation", () => {
    const openapi = JSON.parse(
      fs.readFileSync(path.resolve(ROOT, "docs/openapi.json"), "utf-8"),
    ) as { paths: Record<string, Record<string, unknown>> };
    const opCount = Object.values(openapi.paths).reduce(
      (sum, methods) => sum + Object.keys(methods).length,
      0,
    );
    expect(opCount).toBe(79);

    const apiMd = fs.readFileSync(path.resolve(ROOT, "docs/API.md"), "utf-8");
    expect(apiMd).toContain(`\`${opCount}\``);
  });
});
