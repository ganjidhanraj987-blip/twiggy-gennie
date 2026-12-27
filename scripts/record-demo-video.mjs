import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";

const WEB_URL = process.env.DEMO_WEB_URL || "http://localhost:3000";
const API_URL = process.env.DEMO_API_URL || "http://localhost:4000";
const OUT_DIR = path.resolve("demo-video");
const RAW_DIR = path.join(OUT_DIR, "raw");

fs.rmSync(RAW_DIR, { recursive: true, force: true });
fs.mkdirSync(RAW_DIR, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function checkServers() {
  for (const [label, url] of [
    ["API (:4000)", `${API_URL}/api/ready`],
    ["Web (:3000)", WEB_URL],
  ]) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      console.log(`[ok] ${label} is reachable`);
    } catch (err) {
      throw new Error(
        `${label} is not running at ${url}. Start pnpm dev:api and pnpm dev:web first. (${err.message})`,
      );
    }
  }
}

async function setBanner(page, stepNum, title, subtitle) {
  console.log(`[Scene ${stepNum}] ${title} - ${subtitle}`);
  await page
    .evaluate(
      ({ stepNum, title, subtitle }) => {
        let el = document.getElementById("__twiggy_demo_hud");
        if (!el) {
          el = document.createElement("div");
          el.id = "__twiggy_demo_hud";
          Object.assign(el.style, {
            position: "fixed",
            left: "24px",
            bottom: "24px",
            zIndex: "2147483647",
            maxWidth: "560px",
            padding: "14px 18px",
            borderRadius: "16px",
            background: "rgba(11, 17, 32, 0.92)",
            border: "1px solid rgba(52, 211, 153, 0.45)",
            boxShadow: "0 18px 42px rgba(0, 0, 0, 0.45)",
            backdropFilter: "blur(12px)",
            color: "#ffffff",
            fontFamily: "Inter, system-ui, sans-serif",
            pointerEvents: "none",
          });
          document.body.appendChild(el);
        }
        el.innerHTML =
          `<div style="font-size:10px;font-weight:800;letter-spacing:0.12em;color:#fb923c;text-transform:uppercase;">SCENE ${stepNum} / 10 &middot; TWIGGY GENIE LIVE DEMO</div>` +
          `<div style="margin-top:4px;font-size:16px;font-weight:800;color:#ffffff;">${title}</div>` +
          `<div style="margin-top:3px;font-size:12px;color:#cbd5e1;line-height:1.4;">${subtitle}</div>`;
      },
      { stepNum, title, subtitle },
    )
    .catch(() => {});
}

async function smoothScroll(page, deltaY, steps = 8, pauseMs = 120) {
  const step = Math.round(deltaY / steps);
  for (let i = 0; i < steps; i++) {
    await page
      .evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), step)
      .catch(() => {});
    await wait(pauseMs);
  }
}

async function safeAction(label, fn) {
  try {
    await fn();
  } catch (err) {
    console.warn(`[warn] Skipping optional sub-step (${label}): ${err.message}`);
  }
}

async function main() {
  await checkServers();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: RAW_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  const stamp = Date.now();
  const demoEmail = `demo_${stamp}@twiggy.local`;
  const demoPass = "TwiggyDemo2026";

  try {
    // SCENE 1: Editorial Home + Mood-to-Meal AI Studio + Weather Contextual Picks
    await page.goto(`${WEB_URL}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "01",
      "Editorial Home & AI Mood Studio",
      "120 kitchens, 3,000 real-photo dishes, Sensory Mood-to-Meal Studio & Weather Cravings.",
    );
    await wait(2400);
    await smoothScroll(page, 620);
    await wait(1600);
    await safeAction("mood-click", async () => {
      await page.getByRole("button", { name: /Rainy Evening Spice/i }).click();
      await wait(1200);
    });
    await smoothScroll(page, 620);
    await wait(1800);

    // SCENE 2: Sign Up & 6-Step Dietary/Allergen/Budget Onboarding
    await page.goto(`${WEB_URL}/register`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "02",
      "Account Creation & 6-Step Safety Profile",
      "Setting Vegetarian diet, Peanut allergy guardrail & Rs 500 default budget.",
    );
    await page.getByPlaceholder("Aarav Sharma").fill("Vignesh Demo");
    await page.getByPlaceholder("aarav@example.com").fill(demoEmail);
    await page.getByPlaceholder("+91 98765 43210").fill("+91 98765 43210");
    await page.getByPlaceholder("Minimum 8 chars with letter & number").fill(demoPass);
    await page.getByPlaceholder("Re-enter your password").fill(demoPass);
    await wait(800);
    await page.getByRole("button", { name: /Create account/i }).click();
    await page.waitForURL(/\/onboarding/, { timeout: 30000 });
    await wait(900);
    await setBanner(
      page,
      "02",
      "6-Step Dietary & Allergen Onboarding",
      "Saving city, address, Vegetarian profile, allergens & per-order budget.",
    );
    await wait(900);
    await page.getByRole("button", { name: /Continue/i }).click();
    await wait(700);
    await page
      .getByPlaceholder("Flat 402, Green Park Residency, Indiranagar")
      .fill("Flat 402, Jubilee Hills, Hyderabad");
    await page.getByPlaceholder("560038").fill("500033");
    await page.getByRole("button", { name: /Continue/i }).click();
    await wait(700);
    await page.getByRole("button", { name: /Continue/i }).click();
    await wait(700);
    await page.getByRole("button", { name: /Continue/i }).click();
    await wait(700);
    await page.getByRole("button", { name: /Continue/i }).click();
    await wait(800);
    await page.getByRole("button", { name: /Save profile & open Genie/i }).click();
    await page.waitForURL(/\/genie/, { timeout: 30000 });
    await wait(1500);

    // SCENE 3: All 3,000 Dishes Catalog with Real Photography
    await page.goto(`${WEB_URL}/dishes`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "03",
      "All 3,000 Dishes Live Catalog",
      "Real culinary photography, city/cuisine/diet/price filters & instant cart ordering.",
    );
    await wait(2000);
    await safeAction("dishes-search", async () => {
      await page.getByPlaceholder(/Search dosa, biryani/i).fill("biryani");
      await wait(1400);
      await smoothScroll(page, 480);
      await wait(1400);
    });

    // SCENE 4: 120 Partner Kitchens & Grounded Menu Detail
    await page.goto(`${WEB_URL}/restaurants`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "04",
      "120 Partner Kitchens Across 6 Cities",
      "Deterministic Haversine ETA, Filter Drawer & honest allergen disclosures.",
    );
    await wait(1800);
    await safeAction("filter-drawer", async () => {
      await page.getByRole("button", { name: /Filters/i }).click();
      await wait(1300);
      await page.getByRole("button", { name: /Show .* Restaurant/i }).click();
      await wait(900);
    });
    await page.goto(`${WEB_URL}/restaurants/R001`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await wait(900);
    await setBanner(
      page,
      "04",
      "Menu & Policy-Validated Add to Cart",
      "Adding an eligible dish from Chaat Hub 1 (R001) with live allergen notice.",
    );
    await wait(1500);
    await safeAction("menu-add-dish", async () => {
      await smoothScroll(page, 380);
      await page
        .getByRole("button", { name: /^Add to Cart$/i })
        .first()
        .click();
      await wait(1500);
    });

    // SCENE 5: Global Ctrl+K AI Command Palette & Ambient Genie Orb
    await wait(900);
    await setBanner(
      page,
      "05",
      "Global Ctrl+K AI Command Palette",
      "Instant natural-language search across 3,000 dishes & quick workspace jumps.",
    );
    await page.keyboard.press("Control+k");
    await wait(1200);
    await safeAction("cmdk-search", async () => {
      await page.getByPlaceholder(/Ask Genie anything/i).fill("masala dosa");
      await wait(1800);
      await page.keyboard.press("Escape");
      await wait(700);
    });

    // SCENE 6: Flagship Genie AI Workspace & Neural Thinking Beam
    await page.goto(`${WEB_URL}/genie`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "06",
      "Genie AI 3-Panel Ordering Workspace",
      "Natural-language constraints, 5-node Neural Pipeline, Voice/Hinglish & Live Cart.",
    );
    await wait(1600);
    await safeAction("genie-turn", async () => {
      const box = page.getByLabel("Message Genie");
      await box.fill("Order something spicy under 300 in 30 minutes, no peanuts, I am vegetarian");
      await wait(700);
      await page.getByRole("button", { name: /Send message to Genie/i }).click();
      await wait(4500);
    });

    // SCENE 7: Cart, Server Preview, Atomic Placement & Live SSE Order Tracking
    await page.goto(`${WEB_URL}/cart`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "07",
      "Cart, 300s Confirmation ID & Live Tracking",
      "Server-verified totals, single-use confirmationId & deterministic delivery simulator.",
    );
    await wait(1600);
    await safeAction("checkout-flow", async () => {
      await page.getByRole("link", { name: /Continue to Server Preview/i }).click();
      await page.waitForURL(/\/checkout/);
      await wait(1200);
      await page
        .getByRole("button", { name: /Generate Server Preview & Confirmation ID/i })
        .click();
      await wait(1800);
      const placeBtn = page.getByRole("button", { name: /Place Order/i });
      if (await placeBtn.isEnabled()) {
        await placeBtn.click();
        await wait(2000);
        const trackLink = page.getByRole("link", { name: /Track Order Live/i });
        if (await trackLink.isVisible()) {
          await trackLink.click();
          await page.waitForURL(/\/orders\//);
          await wait(900);
          await setBanner(
            page,
            "07",
            "Live SSE Order Tracking & Simulator",
            "Real-time PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED.",
          );
          await wait(1800);
          const advBtn = page.getByRole("button", { name: /Advance/i }).first();
          if (await advBtn.isVisible()) {
            await advBtn.click();
            await wait(1800);
          }
        }
      }
    });

    // SCENE 8: Dark MCP Inspector Playground (Live Bearer Auth + tools/list + search_restaurants)
    await page.goto(`${WEB_URL}/developer`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "08",
      "Dark MCP Inspector Playground (/mcp)",
      "1-click POST /api/eval/token -> live Streamable HTTP tools/list & search_restaurants.",
    );
    await wait(1500);
    await safeAction("mcp-playground", async () => {
      await page.getByRole("button", { name: /Mint Eval Token/i }).click();
      await wait(1600);
      await page.getByRole("button", { name: /tools\/list/i }).click();
      await wait(1800);
      await page.getByRole("button", { name: /^Execute$/i }).click();
      await wait(2400);
      await smoothScroll(page, 320);
      await wait(1200);
    });

    // SCENE 9: Role-Gated WeEats Admin Operations Console
    await page.goto(`${WEB_URL}/admin`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "09",
      "Role-Gated Admin Operations Console",
      "Live KPIs, SVG order performance rings, 6-city coverage, image library & audit trail.",
    );
    await wait(2000);
    await safeAction("admin-tabs", async () => {
      await page.getByRole("button", { name: /Image Library/i }).click();
      await wait(1600);
      await page.getByRole("button", { name: /Audit Logs/i }).click();
      await wait(1400);
    });

    // SCENE 10: Internal Evaluation Dashboard (40/40 + 15/15 + FA-01..04 + Walkthrough)
    await page.goto(`${WEB_URL}/evaluation`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await wait(900);
    await setBanner(
      page,
      "10",
      "Reproducible Evaluation & Security Suite",
      "40/40 Official Intents, 15/15 Adversarial Traps, 0 Violations & 29/29 Walkthrough.",
    );
    await wait(2000);
    await safeAction("eval-tabs", async () => {
      await page.getByRole("tab", { name: /Adversarial Security/i }).click();
      await wait(1600);
      await page.getByRole("tab", { name: /Evaluator Walkthrough/i }).click();
      await wait(2200);
    });
  } finally {
    const video = page.video();
    await context.close();
    await browser.close();

    if (video) {
      const rawPath = await video.path();
      const webmDest = path.join(OUT_DIR, "twiggy-genie-full-demo.webm");
      const mp4Dest = path.join(OUT_DIR, "twiggy-genie-full-demo.mp4");
      fs.copyFileSync(rawPath, webmDest);
      console.log(`\n[VIDEO SAVED] ${webmDest}`);

      // Convert .webm -> crisp shareable .mp4 using FFmpeg if installed
      const ff = spawnSync(
        "ffmpeg",
        [
          "-y",
          "-i",
          webmDest,
          "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "22",
          "-pix_fmt",
          "yuv420p",
          "-movflags",
          "+faststart",
          mp4Dest,
        ],
        { stdio: "inherit" },
      );
      if (ff.status === 0 && fs.existsSync(mp4Dest)) {
        console.log(`[MP4 READY]   ${mp4Dest}`);
      } else {
        console.log("[info] FFmpeg not on PATH — your HD video is ready at:", webmDest);
      }
    }
  }
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
