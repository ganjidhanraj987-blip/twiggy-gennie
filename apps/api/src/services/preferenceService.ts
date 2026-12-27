import {
  CreatePreferenceRequestSchema,
  ERROR_CODES,
  type PreferenceCategoryType,
  type PreferenceSourceType,
  type UserPreferenceView,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { validatePreferenceMemoryWrite } from "@twiggy/agent";
import { AppError } from "@twiggy/shared";

const SPICE_LABELS: Record<string, string> = {
  "0": "No spice (0/5)",
  "1": "Mild (1/5)",
  "2": "Light-Medium (2/5)",
  "3": "Medium (3/5)",
  "4": "Spicy (4/5)",
  "5": "Extra Spicy (5/5)",
  mild: "Mild (1/5)",
  medium: "Medium (3/5)",
  spicy: "Spicy (4/5)",
  "extra spicy": "Extra Spicy (5/5)",
};

/**
 * Normalizes explicit food preferences (cuisine, dish, restaurant, spice_level).
 * Strictly enforces Step 8.7 privacy boundary: never stores health or allergen guesses here.
 */
export function normalizePreferenceValue(
  category: PreferenceCategoryType,
  rawValue: string,
): string {
  const trimmed = rawValue.trim().replace(/\s+/g, " ");
  if (category === "spice_level") {
    const key = trimmed.toLowerCase();
    return SPICE_LABELS[key] ?? trimmed;
  }
  return trimmed;
}

function toPreferenceView(row: {
  id: string;
  userId: string;
  category: string;
  value: string;
  source: string;
  confirmedByUser: boolean;
  confidence: number;
  createdAt: Date;
  updatedAt: Date;
}): UserPreferenceView {
  return {
    id: row.id,
    userId: row.userId,
    category: row.category as PreferenceCategoryType,
    value: row.value,
    source: row.source as PreferenceSourceType,
    confirmedByUser: row.confirmedByUser,
    confidence: row.confidence,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listUserPreferences(userId: string): Promise<UserPreferenceView[]> {
  const rows = await prisma.userPreference.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }],
  });
  return rows.map(toPreferenceView);
}

export async function saveExplicitUserPreference(
  userId: string,
  rawInput: unknown,
): Promise<UserPreferenceView> {
  const input = CreatePreferenceRequestSchema.parse(rawInput);
  const guard = validatePreferenceMemoryWrite({
    category: input.category,
    value: input.value,
    confirmedByUser: true,
  });
  if (!guard.allowed) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, guard.reason, 422, {
      blockedSensitiveCategory: guard.blockedSensitiveCategory,
    });
  }
  const normalizedValue = normalizePreferenceValue(
    input.category,
    guard.normalizedValue ?? input.value,
  );

  const saved = await prisma.userPreference.upsert({
    where: {
      userId_category_value: {
        userId,
        category: input.category,
        value: normalizedValue,
      },
    },
    update: {
      source: "explicit_user",
      confirmedByUser: true,
      confidence: 1.0,
    },
    create: {
      userId,
      category: input.category,
      value: normalizedValue,
      source: "explicit_user",
      confirmedByUser: true,
      confidence: 1.0,
    },
  });

  return toPreferenceView(saved);
}

export async function deleteUserPreference(
  userId: string,
  preferenceId: string,
): Promise<{ deletedId: string }> {
  const existing = await prisma.userPreference.findFirst({
    where: { id: preferenceId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(ERROR_CODES.NOT_FOUND, "Preference item not found for this account", 404);
  }

  await prisma.userPreference.delete({ where: { id: preferenceId } });
  return { deletedId: preferenceId };
}
