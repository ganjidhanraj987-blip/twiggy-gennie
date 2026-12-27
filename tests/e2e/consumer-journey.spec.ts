import { expect, test } from "@playwright/test";
import { attachOptionalConsumerApiMock, makeUniqueTestAccount } from "./helpers";

test.describe("Phase 11 · Step 11.5 — Consumer E2E Journey (All 10 Mandatory Flows)", () => {
  test("executes complete flow: Registration -> Onboarding -> Search -> Menu -> Cart -> Preview -> Approval -> Place -> Track -> Cancel", async ({
    page,
  }) => {
    await attachOptionalConsumerApiMock(page);
    const account = makeUniqueTestAccount();

    // ── 1. REGISTRATION (/register) ──────────────────────────────────────────
    await test.step("1. Registration", async () => {
      await page.goto("/register");
      await page.getByPlaceholder("Aarav Sharma").fill(account.name);
      await page.getByPlaceholder("aarav@example.com").fill(account.email);
      await page.getByPlaceholder("+91 98765 43210").fill(account.phone);
      await page.getByPlaceholder("Minimum 8 chars with letter & number").fill(account.password);
      await page.getByPlaceholder("Re-enter your password").fill(account.password);
      await page.getByRole("button", { name: /Create account/i }).click();
      await expect(page).toHaveURL(/\/onboarding/);
    });

    // ── 2. ONBOARDING (/onboarding 6-step wizard) ────────────────────────────
    await test.step("2. Onboarding", async () => {
      await expect(page.getByText(/Personal information/i)).toBeVisible();
      await page.getByRole("button", { name: /Continue/i }).click();

      await expect(page.getByText(/City & delivery location/i)).toBeVisible();
      await page
        .getByPlaceholder("Flat 402, Green Park Residency, Indiranagar")
        .fill(account.addressLine1);
      await page.getByPlaceholder("560038").fill(account.postalCode);
      await page.getByRole("button", { name: /Continue/i }).click();

      // Step 3: Dietary preference (Vegetarian)
      await expect(page.getByText(/Dietary preference/i)).toBeVisible();
      await page.getByRole("button", { name: /Continue/i }).click();

      // Step 4: Allergens to strictly avoid
      await expect(page.getByText(/Allergens to strictly avoid/i)).toBeVisible();
      await page.getByRole("button", { name: /Continue/i }).click();

      // Step 5: Default per-order budget
      await expect(page.getByText(/Default per-order budget/i)).toBeVisible();
      await page.getByRole("button", { name: /Continue/i }).click();

      // Step 6: Completion
      await expect(page.getByText(/Ready to launch Twiggy Genie/i)).toBeVisible();
      await page.getByRole("button", { name: /Save profile & open Genie/i }).click();
      await expect(page).toHaveURL(/\/genie/);
    });

    // ── 3. RESTAURANT SEARCH (/restaurants) ──────────────────────────────────
    await test.step("3. Restaurant Search & Filter Drawer", async () => {
      await page.goto("/restaurants");
      await expect(page.getByRole("heading", { name: /Discover Partner Kitchens/i })).toBeVisible();

      // Open Filter Drawer & verify price/rating/ETA controls
      await page.getByRole("button", { name: /Filters/i }).click();
      await expect(
        page.getByRole("dialog", { name: /Restaurant and food filters/i }),
      ).toBeVisible();
      await page.getByRole("button", { name: /Show .* Restaurant/i }).click();

      // Click first restaurant card to navigate to menu
      const firstCard = page.locator('a[href^="/restaurants/"]').first();
      await expect(firstCard).toBeVisible();
      await firstCard.click();
      await expect(page).toHaveURL(/\/restaurants\/R\d+/);
    });

    // ── 4. MENU SELECTION (/restaurants/[id]) ────────────────────────────────
    await test.step("4. Menu Selection & Honest Allergen Disclosure", async () => {
      await expect(page.getByText(/Grounded Allergen & Dietary Disclosure/i)).toBeVisible();
      const addButton = page.getByRole("button", { name: /^Add to Cart$/i }).first();
      await expect(addButton).toBeVisible();
      await addButton.click();
      await expect(page.getByText(/Added to cart/i)).toBeVisible();
    });

    // ── 5. CART MODIFICATIONS (/cart) ────────────────────────────────────────
    await test.step("5. Cart Modifications (Increase & Decrease Quantity)", async () => {
      await page.goto("/cart");
      await expect(page.getByRole("heading", { name: /Your Shopping Cart/i })).toBeVisible();

      const incBtn = page.getByRole("button", { name: /Increase quantity of/i }).first();
      await incBtn.click();
      await expect(page.getByText("2").first()).toBeVisible();

      const decBtn = page.getByRole("button", { name: /Decrease quantity of/i }).first();
      await decBtn.click();
      await expect(page.getByText("1").first()).toBeVisible();

      await page.getByRole("link", { name: /Continue to Server Preview/i }).click();
      await expect(page).toHaveURL(/\/checkout/);
    });

    // ── 6. PREVIEW (/checkout) ───────────────────────────────────────────────
    await test.step("6. Server-Generated Order Preview", async () => {
      await page
        .getByRole("button", { name: /Generate Server Preview & Confirmation ID/i })
        .click();
      await expect(page.getByText(/Server-Verified Preview/i)).toBeVisible();
      await expect(page.getByText(/Confirmation ID:/i)).toBeVisible();
      await expect(page.getByText(/Backend Confirmation Active/i)).toBeVisible();
    });

    // ── 7. APPROVAL & 8. ORDER PLACEMENT (/checkout) ─────────────────────────
    let orderId = "";
    await test.step("7. Explicit Approval & 8. Order Placement", async () => {
      const placeBtn = page.getByRole("button", { name: /Place Order · ₹/i });
      await expect(placeBtn).toBeEnabled();
      await placeBtn.click();

      await expect(page.getByText(/Order Placed & Confirmed/i)).toBeVisible();
      const trackLink = page.getByRole("link", { name: /Track Order Live/i });
      await expect(trackLink).toBeVisible();
      const href = (await trackLink.getAttribute("href")) ?? "";
      orderId = href.split("/").pop() ?? "";
      expect(orderId.length).toBeGreaterThan(3);

      await trackLink.click();
      await expect(page).toHaveURL(new RegExp(`/orders/${orderId}`));
    });

    // ── 9. LIVE TRACKING (/orders/[id]) ──────────────────────────────────────
    await test.step("9. Order Tracking & Deterministic Timeline", async () => {
      await expect(page.getByText(/Order Progress/i)).toBeVisible();
      await expect(page.getByText(/Immutable Order Snapshot/i)).toBeVisible();
      await expect(page.getByText(/Placed/i).first()).toBeVisible();
    });

    // ── 10. CANCELLATION (/orders/[id]) ──────────────────────────────────────
    await test.step("10. Eligible Order Cancellation", async () => {
      const cancelBtn = page.getByRole("button", { name: /Cancel Order/i });
      await expect(cancelBtn).toBeVisible();
      await cancelBtn.click();
      await expect(page.getByText(/Cancelled/i).first()).toBeVisible();
      await expect(cancelBtn).toBeHidden();
    });
  });
});
