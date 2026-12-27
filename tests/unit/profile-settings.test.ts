import { describe, expect, it } from "vitest";
import {
  CITY_CENTROIDS,
  ChangePasswordRequestSchema,
  CreateAddressRequestSchema,
  CreatePreferenceRequestSchema,
} from "@twiggy/contracts";
import { resolveAddressCoordinates } from "../../apps/api/src/services/addressService";
import { normalizePreferenceValue } from "../../apps/api/src/services/preferenceService";

describe("Step 4.4 — User Profile Settings, Addresses, Preferences & Security", () => {
  it("resolves city-centroid coordinates when an address omits explicit lat/lng", () => {
    expect(resolveAddressCoordinates({ city: "Hyderabad" })).toEqual(CITY_CENTROIDS.Hyderabad);
    expect(resolveAddressCoordinates({ city: "Hyderabad", lat: 17.44, lng: 78.38 })).toEqual({
      lat: 17.44,
      lng: 78.38,
    });
  });

  it("validates address creation payloads and rejects half-specified coordinates", () => {
    const ok = CreateAddressRequestSchema.safeParse({
      label: "Office",
      line1: "Cyber Towers, HITEC City",
      city: "Hyderabad",
      postalCode: "500081",
      isDefault: true,
    });
    expect(ok.success).toBe(true);

    const halfCoords = CreateAddressRequestSchema.safeParse({
      label: "Office",
      line1: "Cyber Towers, HITEC City",
      city: "Hyderabad",
      lat: 17.44,
    });
    expect(halfCoords.success).toBe(false);
  });

  it("normalizes explicit food preferences and rejects non-food / unconfirmed entries", () => {
    expect(normalizePreferenceValue("spice_level", "4")).toBe("Spicy (4/5)");
    expect(normalizePreferenceValue("spice_level", "mild")).toBe("Mild (1/5)");
    expect(normalizePreferenceValue("cuisine", "  South   Indian ")).toBe("South Indian");

    const okPref = CreatePreferenceRequestSchema.safeParse({
      category: "dish",
      value: "Mysore Masala Dosa",
      confirmedByUser: true,
    });
    expect(okPref.success).toBe(true);

    // Reject unapproved / unconfirmed entries or non-catalogue categories
    expect(
      CreatePreferenceRequestSchema.safeParse({
        category: "medical_condition",
        value: "diabetic",
        confirmedByUser: true,
      }).success,
    ).toBe(false);

    expect(
      CreatePreferenceRequestSchema.safeParse({
        category: "cuisine",
        value: "Biryani",
        confirmedByUser: false,
      }).success,
    ).toBe(false);
  });

  it("enforces strong password rotation rules and blocks reusing current password", () => {
    expect(
      ChangePasswordRequestSchema.safeParse({
        currentPassword: "OldPassword1",
        newPassword: "NewPassword2",
      }).success,
    ).toBe(true);

    expect(
      ChangePasswordRequestSchema.safeParse({
        currentPassword: "SamePassword1",
        newPassword: "SamePassword1",
      }).success,
    ).toBe(false);

    expect(
      ChangePasswordRequestSchema.safeParse({
        currentPassword: "OldPassword1",
        newPassword: "weak",
      }).success,
    ).toBe(false);
  });
});
