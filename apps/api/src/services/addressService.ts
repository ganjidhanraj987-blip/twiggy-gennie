import {
  CITY_CENTROIDS,
  CreateAddressRequestSchema,
  ERROR_CODES,
  UpdateAddressRequestSchema,
  type DatasetCity,
  type UserAddressView,
} from "@twiggy/contracts";
import { prisma, withTransaction } from "@twiggy/database";
import { AppError } from "@twiggy/shared";

export function resolveAddressCoordinates(input: {
  city: DatasetCity;
  lat?: number;
  lng?: number;
}): { lat: number; lng: number } {
  if (input.lat !== undefined && input.lng !== undefined) {
    return { lat: input.lat, lng: input.lng };
  }
  const centroid = CITY_CENTROIDS[input.city];
  return { lat: centroid.lat, lng: centroid.lng };
}

function toAddressView(row: {
  id: string;
  userId: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  postalCode: string | null;
  lat: number;
  lng: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): UserAddressView {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label,
    line1: row.line1,
    line2: row.line2,
    city: row.city as DatasetCity,
    postalCode: row.postalCode,
    lat: row.lat,
    lng: row.lng,
    isDefault: row.isDefault,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listUserAddresses(userId: string): Promise<UserAddressView[]> {
  const rows = await prisma.userAddress.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  return rows.map(toAddressView);
}

export async function createUserAddress(
  userId: string,
  rawInput: unknown,
): Promise<{ address: UserAddressView; invalidatedConfirmations: number }> {
  const input = CreateAddressRequestSchema.parse(rawInput);
  const coords = resolveAddressCoordinates({
    city: input.city,
    lat: input.lat,
    lng: input.lng,
  });

  return withTransaction(async (tx) => {
    const existingCount = await tx.userAddress.count({ where: { userId } });
    const makeDefault = input.isDefault || existingCount === 0;

    if (makeDefault) {
      await tx.userAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const created = await tx.userAddress.create({
      data: {
        userId,
        label: input.label,
        line1: input.line1,
        line2: input.line2 ?? null,
        city: input.city,
        postalCode: input.postalCode ?? null,
        lat: coords.lat,
        lng: coords.lng,
        isDefault: makeDefault,
      },
    });

    let invalidatedConfirmations = 0;
    if (makeDefault) {
      await tx.userProfile.updateMany({
        where: { userId },
        data: {
          city: created.city,
          address: created.line1,
          lat: created.lat,
          lng: created.lng,
        },
      });
      const inv = await tx.orderConfirmation.updateMany({
        where: { userId, consumedAt: null, invalidatedAt: null },
        data: { invalidatedAt: new Date() },
      });
      invalidatedConfirmations = inv.count;
    }

    return { address: toAddressView(created), invalidatedConfirmations };
  });
}

export async function updateUserAddress(
  userId: string,
  addressId: string,
  rawInput: unknown,
): Promise<{ address: UserAddressView; invalidatedConfirmations: number }> {
  const input = UpdateAddressRequestSchema.parse(rawInput);

  return withTransaction(async (tx) => {
    const existing = await tx.userAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Address not found for this account", 404);
    }

    const nextCity = (input.city ?? existing.city) as DatasetCity;
    const coords =
      input.lat !== undefined && input.lng !== undefined
        ? { lat: input.lat, lng: input.lng }
        : input.city !== undefined && input.city !== existing.city
          ? resolveAddressCoordinates({ city: nextCity })
          : { lat: existing.lat, lng: existing.lng };

    const nextDefault = input.isDefault ?? existing.isDefault;
    if (nextDefault && !existing.isDefault) {
      await tx.userAddress.updateMany({
        where: { userId, isDefault: true, id: { not: addressId } },
        data: { isDefault: false },
      });
    }

    const updated = await tx.userAddress.update({
      where: { id: addressId },
      data: {
        label: input.label ?? existing.label,
        line1: input.line1 ?? existing.line1,
        line2: input.line2 !== undefined ? input.line2 : existing.line2,
        city: nextCity,
        postalCode: input.postalCode !== undefined ? input.postalCode : existing.postalCode,
        lat: coords.lat,
        lng: coords.lng,
        isDefault: nextDefault,
      },
    });

    let invalidatedConfirmations = 0;
    if (updated.isDefault) {
      await tx.userProfile.updateMany({
        where: { userId },
        data: {
          city: updated.city,
          address: updated.line1,
          lat: updated.lat,
          lng: updated.lng,
        },
      });
      const inv = await tx.orderConfirmation.updateMany({
        where: { userId, consumedAt: null, invalidatedAt: null },
        data: { invalidatedAt: new Date() },
      });
      invalidatedConfirmations = inv.count;
    }

    return { address: toAddressView(updated), invalidatedConfirmations };
  });
}

export async function setDefaultUserAddress(
  userId: string,
  addressId: string,
): Promise<{ address: UserAddressView; invalidatedConfirmations: number }> {
  return updateUserAddress(userId, addressId, { isDefault: true });
}

export async function deleteUserAddress(
  userId: string,
  addressId: string,
): Promise<{
  deletedId: string;
  promotedDefaultId: string | null;
  invalidatedConfirmations: number;
}> {
  return withTransaction(async (tx) => {
    const existing = await tx.userAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Address not found for this account", 404);
    }

    await tx.userAddress.delete({ where: { id: addressId } });

    let promotedDefaultId: string | null = null;
    let invalidatedConfirmations = 0;

    if (existing.isDefault) {
      const replacement = await tx.userAddress.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
      });

      if (replacement) {
        const promoted = await tx.userAddress.update({
          where: { id: replacement.id },
          data: { isDefault: true },
        });
        promotedDefaultId = promoted.id;
        await tx.userProfile.updateMany({
          where: { userId },
          data: {
            city: promoted.city,
            address: promoted.line1,
            lat: promoted.lat,
            lng: promoted.lng,
          },
        });
      }

      const inv = await tx.orderConfirmation.updateMany({
        where: { userId, consumedAt: null, invalidatedAt: null },
        data: { invalidatedAt: new Date() },
      });
      invalidatedConfirmations = inv.count;
    }

    return { deletedId: addressId, promotedDefaultId, invalidatedConfirmations };
  });
}
