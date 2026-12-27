import { describe, expect, it } from "vitest";
import {
  CITY_CENTROIDS,
  OnboardingPayloadSchema,
  UpdateProfileRequestSchema,
} from "@twiggy/contracts";
import {
  resolveProfileUpdatePatch,
  type ExistingProfileSnapshot,
} from "../../apps/api/src/services/profileService";

const BASE_PROFILE: ExistingProfileSnapshot = {
  diet: "veg",
  allergens: ["peanut"],
  city: "Bengaluru",
  address: "City Centre",
  lat: CITY_CENTROIDS.Bengaluru.lat,
  lng: CITY_CENTROIDS.Bengaluru.lng,
  defaultBudget: 500,
  onboardingCompleted: false,
};

describe("Step 4.2 — User Onboarding & Profile Update Logic", () => {
  it("normalizes allergen aliases and invalidates confirmations on safety changes", () => {
    const patch = resolveProfileUpdatePatch(
      {
        diet: "jain",
        allergens: ["Peanuts", "Milk", "Tree Nuts", "peanuts"],
      },
      BASE_PROFILE,
    );

    expect(patch.diet).toBe("jain");
    expect(patch.allergens).toEqual(["dairy", "peanut", "tree_nut"]);
    expect(patch.shouldInvalidateConfirmations).toBe(true);
  });

  it("resolves deterministic city-centroid coordinates when switching city without lat/lng", () => {
    const patch = resolveProfileUpdatePatch(
      {
        city: "Hyderabad",
        address: "Plot 14, Madhapur, Hyderabad",
      },
      BASE_PROFILE,
    );

    expect(patch.city).toBe("Hyderabad");
    expect(patch.lat).toBe(CITY_CENTROIDS.Hyderabad.lat);
    expect(patch.lng).toBe(CITY_CENTROIDS.Hyderabad.lng);
    expect(patch.shouldInvalidateConfirmations).toBe(true);
  });

  it("does not invalidate confirmations when only non-safety identity/completion fields change", () => {
    const patch = resolveProfileUpdatePatch(
      {
        name: "Aarav Sharma",
        onboardingCompleted: true,
      },
      BASE_PROFILE,
    );

    expect(patch.onboardingCompleted).toBe(true);
    expect(patch.shouldInvalidateConfirmations).toBe(false);
  });

  it("validates paired lat/lng coordinates and complete 6-step onboarding payloads", () => {
    // Reject half-specified coordinates
    expect(
      UpdateProfileRequestSchema.safeParse({
        lat: 17.385,
      }).success,
    ).toBe(false);

    // Valid full onboarding submission
    const ok = OnboardingPayloadSchema.safeParse({
      name: "Meera Nair",
      phone: "+91 98765 43210",
      city: "Pune",
      address: "Lane 5, Koregaon Park, Pune",
      addressLabel: "Home",
      postalCode: "411001",
      diet: "eggetarian",
      allergens: ["peanuts", "shellfish"],
      defaultBudget: 650,
    });
    expect(ok.success).toBe(true);

    // Reject budget below ₹100
    expect(
      OnboardingPayloadSchema.safeParse({
        name: "Meera Nair",
        city: "Pune",
        address: "Lane 5, Koregaon Park, Pune",
        diet: "veg",
        allergens: [],
        defaultBudget: 50,
      }).success,
    ).toBe(false);
  });
});
