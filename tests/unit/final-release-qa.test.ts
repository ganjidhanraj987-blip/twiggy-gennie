import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

describe("Chat 5 — Final Visual QA, E2E Sync & Production Deployment Runbook", () => {
  it("verifies docs/DEPLOYMENT.md and docs/USER_GUIDE.md cover the full live rollout pipeline", () => {
    const deployDoc = fs.readFileSync(path.resolve(ROOT, "docs/DEPLOYMENT.md"), "utf-8");
    for (const tok of [
      "scripts/scan_secrets.py",
      "DATABASE_URL",
      "DIRECT_URL",
      "012_image_assets.sql",
      "Dockerfile.api",
      "TWIGGY_ADMIN_OPS_KEY",
      "apps/web",
      "pnpm deploy:verify",
      "pnpm test:e2e:mcp",
      "January 31, 2027",
    ]) {
      expect(deployDoc).toContain(tok);
    }

    const userGuide = fs.readFileSync(path.resolve(ROOT, "docs/USER_GUIDE.md"), "utf-8");
    expect(userGuide).toContain("/genie");
    expect(userGuide).toContain("/developer");
    expect(userGuide).toContain("/group");
    expect(userGuide).toContain("POST /api/eval/token");
  });

  it("verifies Playwright E2E suite covers Home contextual picks, Dark MCP Playground, Admin Console & Walkthrough tab", () => {
    const spec = fs.readFileSync(path.resolve(ROOT, "tests/e2e/genie-workspace.spec.ts"), "utf-8");
    expect(spec).toContain("Weather & Time-of-Day Contextual Picks");
    expect(spec).toContain("Twiggy MCP Inspector");
    expect(spec).toContain("Mint Eval Token");
    expect(spec).toContain('page.goto("/admin")');
    expect(spec).toContain("Image Asset Library \\(41 Approved Local Assets\\)");
    expect(spec).toContain("Evaluator Walkthrough");
  });

  it("verifies final release contract reports 100% completion with 0 violations, 0 secrets & 0 emojis", () => {
    const contract = JSON.parse(
      fs.readFileSync(
        path.resolve(ROOT, "contracts/final-visual-qa-release.contract.json"),
        "utf-8",
      ),
    ) as {
      completed_phases: string[];
      completed_overhaul_chats: string[];
      final_verified_metrics: {
        openapi_operations: number;
        mcp_tools: number;
        local_curated_image_assets: number;
        constraint_violations: number;
        bonus_features_complete: number;
        committed_secrets: number;
        emojis_in_web_src: number;
      };
      status: string;
    };

    expect(contract.completed_phases).toHaveLength(12);
    expect(contract.completed_overhaul_chats).toEqual([
      "chat_1",
      "chat_2",
      "chat_3",
      "chat_4",
      "chat_5",
    ]);
    expect(contract.final_verified_metrics.openapi_operations).toBe(79);
    expect(contract.final_verified_metrics.mcp_tools).toBe(8);
    expect(contract.final_verified_metrics.local_curated_image_assets).toBe(41);
    expect(contract.final_verified_metrics.constraint_violations).toBe(0);
    expect(contract.final_verified_metrics.bonus_features_complete).toBe(4);
    expect(contract.final_verified_metrics.committed_secrets).toBe(0);
    expect(contract.final_verified_metrics.emojis_in_web_src).toBe(0);
    expect(contract.status).toBe("READY_FOR_FINAL_SUBMISSION");
  });
});
