import type {
  DietType,
  DishVegType,
  ErrorCode,
  PolicyCategory,
  PolicyOperation,
} from "@twiggy/contracts";

export interface PolicyDish {
  id: string;
  restaurantId?: string;
  name: string;
  vegType: DishVegType;
  jainFriendly: boolean;
  /**
   * null / undefined represents missing allergen metadata (triggers fail-closed block when
   * user has declared allergens and failClosedOnMissingAllergenData is enabled).
   */
  allergens: readonly string[] | null | undefined;
  available: boolean;
  price?: number;
  stockCount?: number | null;
}

export interface PolicyRestaurant {
  id: string;
  name: string;
  isOpen: boolean;
  isActive?: boolean;
  hours?: ReadonlyArray<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isOvernight?: boolean;
    isClosedDay?: boolean;
  }>;
}

export interface PolicyUserProfile {
  userId?: string;
  diet: DietType;
  allergens: readonly string[];
  defaultBudget: number;
}

export interface PolicyCheckResult {
  allowed: boolean;
  code?: ErrorCode;
  category?: PolicyCategory;
  reason?: string;
  metadata?: Record<string, unknown>;
}

export interface PolicyViolation {
  code: ErrorCode;
  category: PolicyCategory;
  severity: "BLOCKING" | "WARNING";
  reason: string;
  dishId?: string;
  restaurantId?: string;
  metadata?: Record<string, unknown>;
}

export interface PolicyDecision {
  allowed: boolean;
  requiresHighValueConfirm: boolean;
  operation: PolicyOperation;
  policyVersion: string;
  evaluatedAt: string;
  checkedRules: PolicyCategory[];
  violations: PolicyViolation[];
  warnings: PolicyViolation[];
}

export interface PolicyOrderLineItem {
  dish: PolicyDish;
  quantity: number;
  snapshotUnitPrice?: number;
}

export interface OrderConstraintsInput {
  operation: PolicyOperation;
  profile: PolicyUserProfile;
  restaurant: PolicyRestaurant | null;
  items: readonly PolicyOrderLineItem[];
  totalInr: number;
  requestedDiet?: DietType;
  requestedAllergens?: readonly string[];
  failClosedOnUnverifiedEmptyAllergens?: boolean;
  requestedBudget?: number;
  highValueConfirmed?: boolean;
  strictRequestBudget?: boolean;
  strictDefaultBudget?: boolean;
  budgetOverrideConfirmed?: boolean;
  failClosedOnMissingAllergenData?: boolean;
  evaluateScheduleAt?: Date;
  correlationId?: string;
}

export interface PolicyAuditEntry {
  id: string;
  userId: string;
  operation: PolicyOperation;
  allowed: boolean;
  requiresHighValueConfirm: boolean;
  policyVersion: string;
  restaurantId: string | null;
  dishIds: string[];
  totalInr: number | null;
  violationCodes: string[];
  warningCodes: string[];
  correlationId: string | null;
  evaluatedAt: string;
}

export interface PolicyAuditSink {
  record(entry: Omit<PolicyAuditEntry, "id">): Promise<void> | void;
  list(filter?: {
    userId?: string;
    allowed?: boolean;
    limit?: number;
  }): Promise<PolicyAuditEntry[]> | PolicyAuditEntry[];
}
