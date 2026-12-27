import {
  CITY_CENTROIDS,
  ERROR_CODES,
  OnboardingPayloadSchema,
  UpdateProfileRequestSchema,
  type DatasetCity,
  type DietType,
  type UpdateProfileRequest,
  type UpdateProfileResponse,
  type UserProfileView,
} from "@twiggy/contracts";
import { prisma, withTransaction } from "@twiggy/database";
import { AppError, normalizeAllergens } from "@twiggy/shared";

export interface ExistingProfileSnapshot {
  diet: DietType;
  allergens: string[];
  city: DatasetCity;
  address: string;
  lat: number;
  lng: number;
  defaultBudget: number;
  onboardingCompleted: boolean;
}

export interface ResolvedProfilePatch {
  diet: DietType;
  allergens: string[];
  city: DatasetCity;
  address: string;
  lat: number;
  lng: number;
  defaultBudget: number;
  onboardingCompleted: boolean;
  shouldInvalidateConfirmations: boolean;
}

/**
 * Pure, deterministic profile patch resolver:
 *  - Normalizes all allergen aliases into sorted canonical values (e.g. "Peanuts" -> "peanut")
 *  - Falls back to deterministic CITY_CENTROIDS[city] whenever city changes without explicit lat/lng
 *  - Flags confirmation invalidation whenever diet, allergens, city, address, coords, or budget changes
 */
export function resolveProfileUpdatePatch(
  input: UpdateProfileRequest,
  existing: ExistingProfileSnapshot,
): ResolvedProfilePatch {
  const nextDiet = input.diet ?? existing.diet;
  const nextAllergens =
    input.allergens !== undefined ? normalizeAllergens(input.allergens) : existing.allergens;
  const nextCity = input.city ?? existing.city;
  const nextAddress = input.address ?? existing.address;
  const nextBudget = input.defaultBudget ?? existing.defaultBudget;
  const nextOnboardingCompleted = input.onboardingCompleted ?? existing.onboardingCompleted;

  let nextLat = existing.lat;
  let nextLng = existing.lng;
  if (input.lat !== undefined && input.lng !== undefined) {
    nextLat = input.lat;
    nextLng = input.lng;
  } else if (input.city !== undefined && input.city !== existing.city) {
    const centroid = CITY_CENTROIDS[input.city];
    nextLat = centroid.lat;
    nextLng = centroid.lng;
  }

  const prevAllergensSorted = [...existing.allergens].sort().join("|");
  const nextAllergensSorted = [...nextAllergens].sort().join("|");

  const shouldInvalidateConfirmations =
    nextDiet !== existing.diet ||
    nextAllergensSorted !== prevAllergensSorted ||
    nextCity !== existing.city ||
    nextAddress !== existing.address ||
    nextLat !== existing.lat ||
    nextLng !== existing.lng ||
    nextBudget !== existing.defaultBudget;

  return {
    diet: nextDiet,
    allergens: nextAllergens,
    city: nextCity,
    address: nextAddress,
    lat: nextLat,
    lng: nextLng,
    defaultBudget: nextBudget,
    onboardingCompleted: nextOnboardingCompleted,
    shouldInvalidateConfirmations,
  };
}

export async function getUserProfile(userId: string): Promise<UserProfileView> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      profile: true,
      addresses: {
        where: { isDefault: true },
        take: 1,
        select: { label: true, postalCode: true },
      },
    },
  });

  if (!user) {
    throw new AppError(ERROR_CODES.NOT_FOUND, "User account not found", 404);
  }

  const defaultCity: DatasetCity = "Bengaluru";
  const centroid = CITY_CENTROIDS[defaultCity];
  const profile = user.profile;
  const defaultAddr = user.addresses[0];

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    diet: (profile?.diet ?? "veg") as DietType,
    allergens: profile?.allergens ?? [],
    city: (profile?.city ?? defaultCity) as DatasetCity,
    address: profile?.address ?? "City Centre",
    addressLabel: defaultAddr?.label ?? "Home",
    postalCode: defaultAddr?.postalCode ?? null,
    lat: profile?.lat ?? centroid.lat,
    lng: profile?.lng ?? centroid.lng,
    defaultBudget: profile?.defaultBudget ?? 500,
    onboardingCompleted: profile?.onboardingCompleted ?? false,
    updatedAt: (profile?.updatedAt ?? new Date()).toISOString(),
  };
}

export async function updateUserProfile(
  userId: string,
  rawInput: unknown,
): Promise<UpdateProfileResponse> {
  const input = UpdateProfileRequestSchema.parse(rawInput);

  return withTransaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        profile: true,
        addresses: {
          where: { isDefault: true },
          take: 1,
        },
      },
    });

    if (!user) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "User account not found", 404);
    }

    const fallbackCity: DatasetCity = "Bengaluru";
    const fallbackCentroid = CITY_CENTROIDS[fallbackCity];

    const existingSnapshot: ExistingProfileSnapshot = {
      diet: (user.profile?.diet ?? "veg") as DietType,
      allergens: user.profile?.allergens ?? [],
      city: (user.profile?.city ?? fallbackCity) as DatasetCity,
      address: user.profile?.address ?? "City Centre",
      lat: user.profile?.lat ?? fallbackCentroid.lat,
      lng: user.profile?.lng ?? fallbackCentroid.lng,
      defaultBudget: user.profile?.defaultBudget ?? 500,
      onboardingCompleted: user.profile?.onboardingCompleted ?? false,
    };

    const resolved = resolveProfileUpdatePatch(input, existingSnapshot);

    // 1. Update User identity fields when supplied
    const updatedUser =
      input.name !== undefined || input.phone !== undefined
        ? await tx.user.update({
            where: { id: userId },
            data: {
              ...(input.name !== undefined ? { name: input.name } : {}),
              ...(input.phone !== undefined ? { phone: input.phone ?? null } : {}),
            },
            select: { id: true, name: true, email: true, phone: true },
          })
        : { id: user.id, name: user.name, email: user.email, phone: user.phone };

    // 2. Upsert 1:1 UserProfile
    const savedProfile = await tx.userProfile.upsert({
      where: { userId },
      update: {
        diet: resolved.diet,
        allergens: resolved.allergens,
        city: resolved.city,
        address: resolved.address,
        lat: resolved.lat,
        lng: resolved.lng,
        defaultBudget: resolved.defaultBudget,
        onboardingCompleted: resolved.onboardingCompleted,
      },
      create: {
        userId,
        diet: resolved.diet,
        allergens: resolved.allergens,
        city: resolved.city,
        address: resolved.address,
        lat: resolved.lat,
        lng: resolved.lng,
        defaultBudget: resolved.defaultBudget,
        onboardingCompleted: resolved.onboardingCompleted,
      },
    });

    // 3. Synchronize default UserAddress row when address/city/label/postalCode is provided
    let defaultAddressLabel = user.addresses[0]?.label ?? "Home";
    let defaultPostalCode = user.addresses[0]?.postalCode ?? null;

    if (
      input.address !== undefined ||
      input.city !== undefined ||
      input.addressLabel !== undefined ||
      input.postalCode !== undefined
    ) {
      const existingDefault = user.addresses[0];
      defaultAddressLabel = input.addressLabel ?? existingDefault?.label ?? "Home";
      defaultPostalCode =
        input.postalCode !== undefined
          ? input.postalCode || null
          : (existingDefault?.postalCode ?? null);

      if (existingDefault) {
        await tx.userAddress.update({
          where: { id: existingDefault.id },
          data: {
            label: defaultAddressLabel,
            line1: resolved.address,
            city: resolved.city,
            postalCode: defaultPostalCode,
            lat: resolved.lat,
            lng: resolved.lng,
            isDefault: true,
          },
        });
      } else {
        await tx.userAddress.create({
          data: {
            userId,
            label: defaultAddressLabel,
            line1: resolved.address,
            city: resolved.city,
            postalCode: defaultPostalCode,
            lat: resolved.lat,
            lng: resolved.lng,
            isDefault: true,
          },
        });
      }
    }

    // 4. Invalidate any unconsumed OrderConfirmations if safety/location/budget changed
    let invalidatedConfirmations = 0;
    if (resolved.shouldInvalidateConfirmations) {
      const inv = await tx.orderConfirmation.updateMany({
        where: {
          userId,
          consumedAt: null,
          invalidatedAt: null,
        },
        data: {
          invalidatedAt: new Date(),
        },
      });
      invalidatedConfirmations = inv.count;
    }

    return {
      profile: {
        userId: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        diet: savedProfile.diet as DietType,
        allergens: savedProfile.allergens,
        city: savedProfile.city as DatasetCity,
        address: savedProfile.address,
        addressLabel: defaultAddressLabel,
        postalCode: defaultPostalCode,
        lat: savedProfile.lat,
        lng: savedProfile.lng,
        defaultBudget: savedProfile.defaultBudget,
        onboardingCompleted: savedProfile.onboardingCompleted,
        updatedAt: savedProfile.updatedAt.toISOString(),
      },
      invalidatedConfirmations,
    };
  });
}

export async function completeUserOnboarding(
  userId: string,
  rawInput: unknown,
): Promise<UpdateProfileResponse> {
  const parsed = OnboardingPayloadSchema.parse(rawInput);
  return updateUserProfile(userId, {
    ...parsed,
    onboardingCompleted: true,
  });
}
