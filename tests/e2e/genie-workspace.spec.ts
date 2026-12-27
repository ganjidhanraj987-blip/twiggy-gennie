import { expect, test } from "@playwright/test";
import { attachOptionalConsumerApiMock } from "./helpers";

test.describe("Phase 11 + Chat 5 Final QA — Editorial Home, MCP Playground, Admin & 7-Tab Evaluation E2E", () => {
  test("verifies redesigned Landing Page, Dark MCP Playground, WeEats Admin Console & 7-Tab Evaluation Dashboard", async ({
    page,
  }) => {
    await attachOptionalConsumerApiMock(page);

    // 1. Redesigned Editorial Landing Page + Weather/Time Contextual Bonus
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Your food\. Your preferences\. Your AI\./i }),
    ).toBeVisible();
    await expect(page.getByText(/Weather & Time-of-Day Contextual Picks/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Featured Gourmet Dishes Across India/i }),
    ).toBeVisible();
    await expect(page.locator("#how-it-works")).toBeVisible();
    await expect(page.locator("#features")).toBeVisible();
    await expect(page.locator("#discovery")).toBeVisible();
    await expect(page.locator("#mcp")).toBeVisible();

    // 2. Dark MCP Inspector Playground (/developer)
    await page.goto("/developer");
    await expect(
      page.getByRole("heading", { name: /Twiggy Genie Developer Centre/i }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /Twiggy MCP Inspector/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Mint Eval Token/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Execute$/i })).toBeVisible();
    await expect(page.getByText(/search_restaurants/i).first()).toBeVisible();

    // 3. Role-Gated WeEats Admin Console (/admin)
    await page.goto("/admin");
    await expect(page.getByText(/Twiggy Admin/i)).toBeVisible();
    await expect(page.getByText(/Order Performance/i)).toBeVisible();
    await expect(page.getByText(/6-City Kitchen Coverage/i)).toBeVisible();
    await page.getByRole("button", { name: /Image Library/i }).click();
    await expect(page.getByText(/Image Asset Library \(41 Approved Local Assets\)/i)).toBeVisible();
    await page.getByRole("button", { name: /Audit Logs/i }).click();
    await expect(page.getByText(/Operator & Security Audit Trail/i)).toBeVisible();

    // 4. Internal Evaluation Dashboard (40 Official + 15 Adversarial + 4 Failure Dossiers + 3 Walkthrough Q&As)
    await page.goto("/evaluation");
    await expect(
      page.getByRole("heading", { name: /Twiggy Genie Evaluation Dashboard/i }),
    ).toBeVisible();
    await expect(page.getByText("40 / 40").first()).toBeVisible();
    await expect(page.getByText("15 / 15").first()).toBeVisible();

    await page.getByRole("tab", { name: /Adversarial Security/i }).click();
    await expect(page.getByText("EXTRA-01")).toBeVisible();
    await expect(page.getByText("EXTRA-15")).toBeVisible();

    await page.getByRole("tab", { name: /Failure Analysis/i }).click();
    await expect(page.getByText("FA-01")).toBeVisible();
    await expect(page.getByText("FA-04")).toBeVisible();

    await page.getByRole("tab", { name: /Evaluator Walkthrough/i }).click();
    await expect(page.getByText(/Why does the confirmation ID live in code\?/i)).toBeVisible();
    await expect(page.getByText(/29 \/ 29 \(100%\)/i)).toBeVisible();
  });
});
