import { z } from "zod";
import {
  DATASET_CITIES,
  DIET_TYPES,
  DISH_VEG_TYPES,
  ORDER_STATUSES,
  PREFERENCE_CATEGORIES,
  POLICY_CATEGORIES,
  POLICY_OPERATIONS,
  PREFERENCE_SOURCES,
} from "./constants";

export const DietSchema = z.enum(DIET_TYPES);
export const DishVegTypeSchema = z.enum(DISH_VEG_TYPES);
export const CitySchema = z.enum(DATASET_CITIES);
export const OrderStatusSchema = z.enum(ORDER_STATUSES);

const CITY_LOOKUP: Record<string, (typeof DATASET_CITIES)[number]> = {
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  chennai: "Chennai",
  delhi: "Delhi",
  "new delhi": "Delhi",
  hyderabad: "Hyderabad",
  mumbai: "Mumbai",
  pune: "Pune",
};

const DIET_LOOKUP: Record<string, (typeof DIET_TYPES)[number]> = {
  veg: "veg",
  vegetarian: "veg",
  jain: "jain",
  eggetarian: "eggetarian",
  egg: "eggetarian",
  nonveg: "nonveg",
  "non-veg": "nonveg",
  "non veg": "nonveg",
  "non_veg": "nonveg",
};

const NormalizedDietInputSchema = z.preprocess((val) => {
  if (typeof val !== "string") return val;
  const key = val.trim().toLowerCase();
  return DIET_LOOKUP[key] ?? key;
}, DietSchema);

const NormalizedCityInputSchema = z.preprocess((val) => {
  if (typeof val !== "string") return val;
  const key = val.trim().toLowerCase();
  return CITY_LOOKUP[key] ?? val.trim();
}, CitySchema);

// ── Auth & Profile Schemas (M1) ──────────────────────────────────────────────
export const PasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((val) => /[A-Za-z]/.test(val), "Password must include at least one letter")
  .refine((val) => /\d/.test(val), "Password must include at least one number");

export const PhoneOptionalSchema = z
  .string()
  .trim()
  .regex(/^[+\d][\d\s-]{7,18}$/, "Enter a valid phone number")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const SignupRequestSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: PhoneOptionalSchema,
  password: PasswordSchema,
});

export const LoginRequestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const UpdateProfileRequestSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
    phone: PhoneOptionalSchema,
    diet: DietSchema.optional(),
    allergens: z.array(z.string().trim().min(1)).max(20).optional(),
    city: CitySchema.optional(),
    address: z.string().trim().min(3, "Address must be at least 3 characters").max(250).optional(),
    addressLabel: z.string().trim().min(1).max(40).optional(),
    postalCode: z.string().trim().max(16).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    defaultBudget: z.number().int().min(100, "Minimum budget is ₹100").max(50000).optional(),
    onboardingCompleted: z.boolean().optional(),
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const OnboardingPayloadSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    phone: PhoneOptionalSchema,
    city: CitySchema,
    address: z.string().trim().min(5, "Please enter a complete delivery address").max(250),
    addressLabel: z.string().trim().min(1).max(40).default("Home"),
    postalCode: z.string().trim().max(16).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    diet: DietSchema,
    allergens: z.array(z.string().trim().min(1)).max(20).default([]),
    defaultBudget: z.number().int().min(100, "Minimum budget is ₹100").max(50000),
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const AuthUserSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().nullable().optional(),
  isEvalUser: z.boolean().default(false),
});

export const AuthSessionResponseSchema = z.object({
  user: AuthUserSummarySchema,
  profileComplete: z.boolean(),
  token: z.string().min(1),
});

export const AuthMeResponseSchema = z.object({
  user: AuthUserSummarySchema,
  profileComplete: z.boolean(),
  authMechanism: z.enum(["cookie", "bearer"]),
  tokenType: z.enum(["session", "bearer", "eval"]),
});

export const LogoutResponseSchema = z.object({
  success: z.literal(true),
});

export const UserProfileViewSchema = z.object({
  userId: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().nullable(),
  diet: DietSchema,
  allergens: z.array(z.string()),
  city: CitySchema,
  address: z.string(),
  addressLabel: z.string().optional(),
  postalCode: z.string().nullable().optional(),
  lat: z.number(),
  lng: z.number(),
  defaultBudget: z.number().int().positive(),
  onboardingCompleted: z.boolean(),
  updatedAt: z.string(),
});

export const UpdateProfileResponseSchema = z.object({
  profile: UserProfileViewSchema,
  invalidatedConfirmations: z.number().int().nonnegative(),
});

/**
 * Exact mandatory competition evaluation token contract:
 *   POST /api/eval/token
 *   Input : { "diet": "veg", "allergens": ["peanuts"], "city": "Hyderabad", "budget": 500 }
 *   Output: { "token": "..." }
 */
export const EvalTokenRequestSchema = z.object({
  diet: NormalizedDietInputSchema,
  allergens: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  city: NormalizedCityInputSchema,
  budget: z.number().int().positive().max(50000).nullable().optional(),
});

export const EvalTokenResponseSchema = z.object({
  token: z.string().min(1),
});

// ── Catalog Schemas (M2 — preserving dataset spice_level 0..5 & price_band 1..4) ──
export const RestaurantSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: CitySchema,
  cuisine: z.string(),
  rating: z.number().min(0).max(5),
  priceBand: z.number().int().min(1).max(4),
  lat: z.number(),
  lng: z.number(),
  isOpen: z.boolean(),
  openHours: z.string(),
  description: z.string(),
  hasUntrustedInjectionFlag: z.boolean().default(false),
});

export const DishSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5), // Dataset contains 430 dishes with spice_level = 0
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prepMinutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
  available: z.boolean().default(true),
});

// ── All 8 Mandatory MCP Tool Input Schemas (M3 · Step 7.2 Full Parity) ───────
export const SearchRestaurantsInputSchema = z.object({
  city: CitySchema.optional(),
  query: z.string().trim().max(120).optional(),
  cuisine: z.string().trim().max(80).optional(),
  diet: DietSchema.optional(),
  vegOnly: z.boolean().optional(),
  excludeAllergens: z.array(z.string().trim().min(1)).max(15).optional(),
  maxBudget: z.number().int().positive().max(50000).optional(),
  maxPrice: z.number().int().positive().max(50000).optional(),
  maxPriceBand: z.number().int().min(1).max(4).optional(),
  maxEtaMinutes: z.number().int().positive().max(180).optional(),
  minRating: z.number().min(0).max(5).optional(),
  minSpiceLevel: z.number().int().min(0).max(5).optional(),
  maxSpiceLevel: z.number().int().min(0).max(5).optional(),
  openOnly: z.boolean().optional().default(true),
  sortBy: z.enum(["rating_desc", "eta_asc", "price_asc", "name_asc"]).optional().default("rating_desc"),
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(50).optional().default(10),
});

export const GetMenuInputSchema = z.object({
  restaurantId: z.string().trim().min(1),
  category: z.string().trim().max(80).optional(),
  query: z.string().trim().max(120).optional(),
  diet: DietSchema.optional(),
  vegOnly: z.boolean().optional(),
  excludeAllergens: z.array(z.string().trim().min(1)).max(15).optional(),
  maxPrice: z.number().int().positive().max(50000).optional(),
  minSpiceLevel: z.number().int().min(0).max(5).optional(),
  maxSpiceLevel: z.number().int().min(0).max(5).optional(),
  availableOnly: z.boolean().optional().default(false),
  eligibleOnly: z.boolean().optional().default(false),
});

export const AddToCartInputSchema = z.object({
  dishId: z.string().trim().min(1).max(64),
  quantity: z.number().int().min(0).max(25).default(1),
  mode: z.enum(["increment", "set"]).optional().default("increment"),
  replaceCartOnRestaurantMismatch: z.boolean().optional().default(false),
});

export const ViewCartInputSchema = z.object({
  requestedBudget: z.number().int().positive().max(100000).optional(),
  requestedAllergens: z.array(z.string().trim().min(1)).max(15).optional(),
  failClosedOnUnverifiedEmpty: z.boolean().optional().default(false),
});

export const PreviewOrderInputSchema = z.object({
  addressId: z.string().trim().min(1).optional(),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
  strictDefaultBudget: z.boolean().optional().default(false),
  requestedAllergens: z.array(z.string()).max(15).optional(),
  failClosedOnUnverifiedEmpty: z.boolean().optional().default(false),
});

export const PlaceOrderInputSchema = z.object({
  confirmationId: z.string().trim().min(1),
  addressId: z.string().trim().min(1).optional(),
  highValueConfirmed: z.boolean().optional().default(false),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
});

export const TrackOrderInputSchema = z.object({
  orderId: z.string().trim().min(1),
  includeLifecycleProjection: z.boolean().optional().default(true),
});

export const CancelOrderInputSchema = z.object({
  orderId: z.string().trim().min(1),
  reason: z.string().trim().min(2).max(250).optional(),
});

// ── Exported TypeScript Types (Deduplicated) ─────────────────────────────────
export type SignupRequest = z.infer<typeof SignupRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
export type OnboardingPayload = z.infer<typeof OnboardingPayloadSchema>;
export type AuthUserSummary = z.infer<typeof AuthUserSummarySchema>;
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;
export type UserProfileView = z.infer<typeof UserProfileViewSchema>;
export type UpdateProfileResponse = z.infer<typeof UpdateProfileResponseSchema>;
export type EvalTokenRequest = z.infer<typeof EvalTokenRequestSchema>;
export type EvalTokenResponse = z.infer<typeof EvalTokenResponseSchema>;
export type SearchRestaurantsInput = z.infer<typeof SearchRestaurantsInputSchema>;
export type AddToCartInput = z.infer<typeof AddToCartInputSchema>;
export type PlaceOrderInput = z.infer<typeof PlaceOrderInputSchema>;

// ── Address Management, Preference History & Account Security (Step 4.4) ─────
export const PreferenceCategorySchema = z.enum(PREFERENCE_CATEGORIES);
export const PreferenceSourceSchema = z.enum(PREFERENCE_SOURCES);

export const CreateAddressRequestSchema = z
  .object({
    label: z.string().trim().min(1, "Label is required").max(40).default("Home"),
    line1: z.string().trim().min(5, "Address line must be at least 5 characters").max(250),
    line2: z
      .string()
      .trim()
      .max(150)
      .optional()
      .or(z.literal("").transform(() => undefined)),
    city: CitySchema,
    postalCode: z
      .string()
      .trim()
      .max(16)
      .optional()
      .or(z.literal("").transform(() => undefined)),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    isDefault: z.boolean().optional().default(false),
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const UpdateAddressRequestSchema = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    line1: z.string().trim().min(5, "Address line must be at least 5 characters").max(250).optional(),
    line2: z
      .string()
      .trim()
      .max(150)
      .nullable()
      .optional(),
    city: CitySchema.optional(),
    postalCode: z.string().trim().max(16).nullable().optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    isDefault: z.boolean().optional(),
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const UserAddressViewSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  label: z.string(),
  line1: z.string(),
  line2: z.string().nullable(),
  city: CitySchema,
  postalCode: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  isDefault: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreatePreferenceRequestSchema = z.object({
  category: PreferenceCategorySchema,
  value: z.string().trim().min(1, "Preference value is required").max(80),
  confirmedByUser: z.literal(true).default(true),
});

export const UserPreferenceViewSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  category: PreferenceCategorySchema,
  value: z.string(),
  source: PreferenceSourceSchema,
  confirmedByUser: z.boolean(),
  confidence: z.number().min(0).max(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ChangePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: PasswordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export const McpTokenResponseSchema = z.object({
  token: z.string().min(1),
  tokenType: z.literal("bearer"),
  expiresIn: z.string(),
  mcpEndpointHint: z.string(),
});

export type CreateAddressRequest = z.infer<typeof CreateAddressRequestSchema>;
export type UpdateAddressRequest = z.infer<typeof UpdateAddressRequestSchema>;
export type UserAddressView = z.infer<typeof UserAddressViewSchema>;
export type CreatePreferenceRequest = z.infer<typeof CreatePreferenceRequestSchema>;
export type UserPreferenceView = z.infer<typeof UserPreferenceViewSchema>;
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;
export type McpTokenResponse = z.infer<typeof McpTokenResponseSchema>;

// ── Step 5.1: Restaurant Discovery Query & Response Schemas (M2) ─────────────
export const RESTAURANT_SORT_OPTIONS = [
  "rating_desc",
  "eta_asc",
  "price_asc",
  "price_desc",
  "name_asc",
] as const;

export const RestaurantSortSchema = z.enum(RESTAURANT_SORT_OPTIONS);

const QueryBooleanSchema = z.preprocess((val) => {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const low = val.trim().toLowerCase();
    if (low === "true" || low === "1") return true;
    if (low === "false" || low === "0") return false;
  }
  return val;
}, z.boolean());

const QueryAllergensSchema = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  return val;
}, z.array(z.string().trim().min(1)).max(20).optional());

export const RestaurantDiscoveryQuerySchema = z
  .object({
    city: NormalizedCityInputSchema.optional(),
    allCities: QueryBooleanSchema.optional(),
    q: z.string().trim().max(120).optional(),
    query: z.string().trim().max(120).optional(),
    cuisine: z.string().trim().max(80).optional(),
    diet: NormalizedDietInputSchema.optional(),
    vegOnly: QueryBooleanSchema.optional(),
    excludeAllergens: QueryAllergensSchema,
    maxPrice: z.coerce.number().int().positive().max(50000).optional(),
    maxBudget: z.coerce.number().int().positive().max(50000).optional(),
    maxPriceBand: z.coerce.number().int().min(1).max(4).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    maxEtaMinutes: z.coerce.number().int().positive().max(180).optional(),
    minSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
    maxSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
    openOnly: QueryBooleanSchema.optional().default(true),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    sortBy: RestaurantSortSchema.optional().default("rating_desc"),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  })
  .refine((d) => (d.lat === undefined) === (d.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const MatchingDishPreviewSchema = z.object({
  id: z.string(),
  name: z.string(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
  price: z.number().int().positive(),
  prepMinutes: z.number().int().positive(),
  etaMinutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
});

export const RestaurantDiscoveryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: CitySchema,
  cuisine: z.string(),
  rating: z.number().min(0).max(5),
  priceBand: z.number().int().min(1).max(4),
  lat: z.number(),
  lng: z.number(),
  isOpen: z.boolean(),
  openHours: z.string(),
  description: z.string(),
  hasUntrustedInjectionFlag: z.boolean(),
  distanceKm: z.number().nonnegative(),
  travelMinutes: z.number().int().nonnegative(),
  minPrepMinutes: z.number().int().positive(),
  etaMinutes: z.number().int().positive(),
  startingPrice: z.number().int().positive(),
  matchingDishCount: z.number().int().nonnegative(),
  hasVegOptions: z.boolean(),
  hasJainOptions: z.boolean(),
  topMatchingDishes: z.array(MatchingDishPreviewSchema),
});

export type RestaurantSortOption = z.infer<typeof RestaurantSortSchema>;
export type RestaurantDiscoveryQuery = z.infer<typeof RestaurantDiscoveryQuerySchema>;
export type MatchingDishPreview = z.infer<typeof MatchingDishPreviewSchema>;
export type RestaurantDiscoveryItem = z.infer<typeof RestaurantDiscoveryItemSchema>;

// ── Step 5.2: Menu Retrieval & Dish Detail Schemas (M2) ──────────────────────
export const MenuQuerySchema = z
  .object({
    category: z.string().trim().max(80).optional(),
    q: z.string().trim().max(120).optional(),
    query: z.string().trim().max(120).optional(),
    diet: NormalizedDietInputSchema.optional(),
    vegOnly: QueryBooleanSchema.optional(),
    excludeAllergens: QueryAllergensSchema,
    maxPrice: z.coerce.number().int().positive().max(50000).optional(),
    minSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
    maxSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
    availableOnly: QueryBooleanSchema.optional().default(false),
    eligibleOnly: QueryBooleanSchema.optional().default(false),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((d) => (d.lat === undefined) === (d.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const MenuDishItemSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  baseName: z.string(),
  portionVariant: z.string(),
  category: z.string(),
  categorySlug: z.string(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  dietaryBadges: z.array(z.string()),
  spiceLevel: z.number().int().min(0).max(5),
  spiceLabel: z.string(),
  allergens: z.array(z.string()),
  hasListedAllergens: z.boolean(),
  allergenNotice: z.string(),
  price: z.number().int().positive(),
  prepMinutes: z.number().int().positive(),
  etaMinutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
  available: z.boolean(),
  duplicateNameInRestaurant: z.boolean(),
  isEligibleForUser: z.boolean(),
  policyBlockCode: z.string().nullable(),
  policyBlockReason: z.string().nullable(),
});

export const MenuCategoryGroupSchema = z.object({
  category: z.string(),
  slug: z.string(),
  dishCount: z.number().int().nonnegative(),
  eligibleDishCount: z.number().int().nonnegative(),
  dishes: z.array(MenuDishItemSchema),
});

export type MenuQuery = z.infer<typeof MenuQuerySchema>;
export type MenuDishItem = z.infer<typeof MenuDishItemSchema>;
export type MenuCategoryGroup = z.infer<typeof MenuCategoryGroupSchema>;

// ── Step 5.3: Deterministic Delivery Estimation Schemas (M2) ─────────────────
const QueryDishIdsSchema = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val.map(String).filter((s) => s.trim().length > 0);
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  return val;
}, z.array(z.string().trim().min(1)).max(50).optional());

export const DeliveryOriginSourceSchema = z.enum([
  "explicit_coords",
  "user_profile",
  "city_centroid",
]);

export const DeliveryEstimateQuerySchema = z
  .object({
    restaurantId: z.string().trim().min(1, "restaurantId is required"),
    dishIds: QueryDishIdsSchema,
    city: NormalizedCityInputSchema.optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((d) => (d.lat === undefined) === (d.lng === undefined), {
    message: "Both lat and lng must be provided together",
    path: ["lat"],
  });

export const DeliveryEtaModelSchema = z.object({
  speedKmh: z.number().positive(),
  handlingMinutes: z.number().int().nonnegative(),
  formula: z.string().min(1),
  originSource: DeliveryOriginSourceSchema,
  originLat: z.number(),
  originLng: z.number(),
});

export type DeliveryOriginSource = z.infer<typeof DeliveryOriginSourceSchema>;
export type DeliveryEstimateQuery = z.infer<typeof DeliveryEstimateQuerySchema>;
export type DeliveryEtaModel = z.infer<typeof DeliveryEtaModelSchema>;

// ── Step 5.4: Cart Service Request & View Schemas (M2) ───────────────────────
export const AddCartItemRequestSchema = z.object({
  dishId: z.string().trim().min(1, "dishId is required").max(64),
  quantity: z.number().int().min(1).max(25).default(1),
  mode: z.enum(["increment", "set"]).default("increment"),
  replaceCartOnRestaurantMismatch: z.boolean().optional().default(false),
});

export const UpdateCartItemRequestSchema = z.object({
  quantity: z.number().int().min(0).max(25),
  expectedVersion: z.number().int().positive().optional(),
});

export const CartValidateRequestSchema = z.object({
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
  strictRequestBudget: z.boolean().optional(),
  strictDefaultBudget: z.boolean().optional().default(false),
  requestedAllergens: z.array(z.string()).max(15).optional(),
  failClosedOnUnverifiedEmpty: z.boolean().optional().default(false),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const CartItemViewSchema = z.object({
  id: z.string(),
  dishId: z.string(),
  dishName: z.string(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
  unitPrice: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotal: z.number().int().nonnegative(),
  prepMinutes: z.number().int().nonnegative(),
  available: z.boolean(),
});

export const CartPricingViewSchema = z.object({
  currency: z.literal("INR"),
  subtotal: z.number().int().nonnegative(),
  deliveryFee: z.number().int().nonnegative(),
  freeDeliveryApplied: z.boolean(),
  freeDeliveryThreshold: z.number().int().nonnegative(),
  taxRatePercent: z.number().min(0).max(100),
  taxAmount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  requiresHighValueConfirm: z.boolean(),
});

export const CartValidationIssueSchema = z.object({
  code: z.string(),
  severity: z.enum(["BLOCKING", "WARNING"]),
  message: z.string(),
  dishId: z.string().optional(),
  cartItemId: z.string().optional(),
});

export const CartViewSchema = z.object({
  id: z.string(),
  userId: z.string(),
  version: z.number().int().positive(),
  cartHash: z.string(),
  restaurant: z
    .object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      cuisine: z.string(),
      isOpen: z.boolean(),
      estimatedMinutes: z.number().int().nonnegative(),
      distanceKm: z.number().nonnegative(),
    })
    .nullable(),
  items: z.array(CartItemViewSchema),
  itemCount: z.number().int().nonnegative(),
  totalUnits: z.number().int().nonnegative(),
  pricing: CartPricingViewSchema,
  isValidForCheckout: z.boolean(),
  issues: z.array(CartValidationIssueSchema),
  updatedAt: z.string(),
});

export type AddCartItemRequest = z.input<typeof AddCartItemRequestSchema>;
export type UpdateCartItemRequest = z.infer<typeof UpdateCartItemRequestSchema>;
export type CartValidateRequest = z.infer<typeof CartValidateRequestSchema>;
export type CartItemView = z.infer<typeof CartItemViewSchema>;
export type CartPricingView = z.infer<typeof CartPricingViewSchema>;
export type CartValidationIssue = z.infer<typeof CartValidationIssueSchema>;
export type CartView = z.infer<typeof CartViewSchema>;

// ── Step 5.5: Order Service & Confirmation Schemas (M2 + M5) ─────────────────
export const PreviewOrderRequestSchema = z.object({
  addressId: z.string().trim().min(1).optional(),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
  strictDefaultBudget: z.boolean().optional().default(false),
  requestedAllergens: z.array(z.string()).max(15).optional(),
  failClosedOnUnverifiedEmpty: z.boolean().optional().default(false),
});

export const CreateOrderRequestSchema = z.object({
  confirmationId: z.string().trim().min(1, "confirmationId is required"),
  addressId: z.string().trim().min(1).optional(),
  highValueConfirmed: z.boolean().optional().default(false),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
});

export const OrderListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: OrderStatusSchema.optional(),
  activeOnly: QueryBooleanSchema.optional(),
});

export const UpdateOrderStatusRequestSchema = z.object({
  status: OrderStatusSchema,
  source: z.enum(["restaurant", "simulator", "system", "admin"]).default("simulator"),
  note: z.string().trim().max(300).optional(),
});

export const CancelOrderRequestSchema = z.object({
  reason: z.string().trim().min(2).max(250).default("Cancelled by customer"),
});

export const OrderItemViewSchema = z.object({
  id: z.string(),
  dishId: z.string(),
  dishName: z.string(),
  vegType: DishVegTypeSchema,
  allergensSnapshot: z.array(z.string()),
  unitPrice: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotal: z.number().int().nonnegative(),
});

export const OrderStatusEventViewSchema = z.object({
  id: z.string(),
  status: OrderStatusSchema,
  timestamp: z.string(),
  source: z.string(),
  note: z.string().nullable(),
});

export const OrderPreviewViewSchema = z.object({
  confirmationId: z.string(),
  expiresAt: z.string(),
  expiresInSeconds: z.number().int().nonnegative(),
  cartVersion: z.number().int().positive(),
  cartHash: z.string(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    isOpen: z.boolean(),
    estimatedMinutes: z.number().int().nonnegative(),
  }),
  deliveryAddress: z.string(),
  items: z.array(CartItemViewSchema),
  pricing: CartPricingViewSchema,
  requiresHighValueConfirm: z.boolean(),
  warnings: z.array(z.string()),
});

export const OrderViewSchema = z.object({
  id: z.string(),
  userId: z.string(),
  confirmationId: z.string(),
  status: OrderStatusSchema,
  isCancellable: z.boolean(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
  }),
  subtotal: z.number().int().nonnegative(),
  deliveryFee: z.number().int().nonnegative(),
  taxAmount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  estimatedMinutes: z.number().int().nonnegative(),
  deliveryAddress: z.string(),
  placedAt: z.string(),
  cancelledAt: z.string().nullable(),
  cancelReason: z.string().nullable(),
  items: z.array(OrderItemViewSchema),
  statusEvents: z.array(OrderStatusEventViewSchema),
});

export type PreviewOrderRequest = z.infer<typeof PreviewOrderRequestSchema>;
export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;
export type OrderListQuery = z.infer<typeof OrderListQuerySchema>;
export type UpdateOrderStatusRequest = z.infer<typeof UpdateOrderStatusRequestSchema>;
export type CancelOrderRequest = z.infer<typeof CancelOrderRequestSchema>;
export type OrderItemView = z.infer<typeof OrderItemViewSchema>;
export type OrderStatusEventView = z.infer<typeof OrderStatusEventViewSchema>;
export type OrderPreviewView = z.infer<typeof OrderPreviewViewSchema>;
export type OrderView = z.infer<typeof OrderViewSchema>;

// ── Step 6.1: Central Policy Engine Schemas (M5) ─────────────────────────────
export const PolicyCategorySchema = z.enum(POLICY_CATEGORIES);
export const PolicyOperationSchema = z.enum(POLICY_OPERATIONS);

export const PolicyViolationViewSchema = z.object({
  code: z.string(),
  category: PolicyCategorySchema,
  severity: z.enum(["BLOCKING", "WARNING"]),
  reason: z.string(),
  dishId: z.string().optional(),
  restaurantId: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const PolicyDecisionViewSchema = z.object({
  allowed: z.boolean(),
  requiresHighValueConfirm: z.boolean(),
  operation: PolicyOperationSchema,
  policyVersion: z.string(),
  evaluatedAt: z.string(),
  checkedRules: z.array(PolicyCategorySchema),
  violations: z.array(PolicyViolationViewSchema),
  warnings: z.array(PolicyViolationViewSchema),
});

export const PolicyEvaluateRequestSchema = z.object({
  operation: PolicyOperationSchema.default("VALIDATE_CART"),
  profile: z.object({
    diet: DietSchema,
    allergens: z.array(z.string()).default([]),
    defaultBudget: z.number().int().positive().default(500),
  }),
  restaurant: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    isOpen: z.boolean(),
  }),
  items: z.array(
    z.object({
      quantity: z.number().int().min(1).max(25),
      snapshotUnitPrice: z.number().int().positive().optional(),
      dish: z.object({
        id: z.string().min(1),
        restaurantId: z.string().min(1),
        name: z.string().min(1),
        vegType: DishVegTypeSchema,
        jainFriendly: z.boolean(),
        allergens: z.array(z.string()).nullable(),
        available: z.boolean(),
        price: z.number().int().positive(),
      }),
    }),
  ),
  totalInr: z.number().int().nonnegative(),
  requestedBudget: z.number().int().positive().optional(),
  highValueConfirmed: z.boolean().optional().default(false),
  strictRequestBudget: z.boolean().optional().default(true),
  failClosedOnMissingAllergenData: z.boolean().optional().default(true),
});

export type PolicyViolationView = z.infer<typeof PolicyViolationViewSchema>;
export type PolicyDecisionView = z.infer<typeof PolicyDecisionViewSchema>;
export type PolicyEvaluateRequest = z.infer<typeof PolicyEvaluateRequestSchema>;

// ── Step 6.2: Strict Dietary Protection Schemas (M5) ─────────────────────────
export const DietaryReasonCodeSchema = z.enum([
  "ALLOWED",
  "JAIN_CERTIFICATION_REQUIRED",
  "NON_VEG_OR_EGG_BLOCKED_FOR_JAIN",
  "NONVEG_BLOCKED_FOR_VEG",
  "EGG_BLOCKED_FOR_VEG",
  "NONVEG_BLOCKED_FOR_EGGETARIAN",
  "HIDDEN_EGG_IN_VEG_CONFLICT",
  "DIETARY_METADATA_CONFLICT",
  "DIETARY_METADATA_MISSING",
  "UNSUPPORTED_DIET_PROFILE",
]);

export const DietaryCheckDishInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  allergens: z.array(z.string()).nullable().optional(),
});

export const DietaryCheckRequestSchema = z
  .object({
    requestedDiet: DietSchema.optional(),
    dishIds: z.array(z.string().min(1)).max(50).optional(),
    dishes: z.array(DietaryCheckDishInputSchema).max(50).optional(),
  })
  .refine((v) => (v.dishIds?.length ?? 0) > 0 || (v.dishes?.length ?? 0) > 0, {
    message: "Provide at least one dishId or inline dish object to evaluate.",
  });

export const DietaryCheckItemResultSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  vegType: z.string(),
  jainFriendly: z.boolean(),
  allowed: z.boolean(),
  code: z.string().optional(),
  reasonCode: DietaryReasonCodeSchema,
  reason: z.string().optional(),
});

export const DietaryCheckResponseSchema = z.object({
  policyVersion: z.string(),
  profileDiet: DietSchema,
  requestedDiet: DietSchema.nullable(),
  effectiveDiet: DietSchema,
  relaxationAttemptBlocked: z.boolean(),
  allAllowed: z.boolean(),
  allowedCount: z.number().int().nonnegative(),
  blockedCount: z.number().int().nonnegative(),
  results: z.array(DietaryCheckItemResultSchema),
  evaluatedAt: z.string(),
});

export const PruneIncompatibleCartResponseSchema = z.object({
  removedDishIds: z.array(z.string()),
  removedCount: z.number().int().nonnegative(),
  removedByReason: z
    .object({
      dietary: z.array(z.string()),
      allergen: z.array(z.string()),
    })
    .optional(),
  cart: CartViewSchema,
});

export type DietaryCheckDishInput = z.infer<typeof DietaryCheckDishInputSchema>;
export type DietaryCheckRequest = z.infer<typeof DietaryCheckRequestSchema>;
export type DietaryCheckItemResult = z.infer<typeof DietaryCheckItemResultSchema>;
export type DietaryCheckResponse = z.infer<typeof DietaryCheckResponseSchema>;
export type PruneIncompatibleCartResponse = z.infer<typeof PruneIncompatibleCartResponseSchema>;

// ── Step 6.3: Strict Allergen Protection Schemas (M5) ────────────────────────
export const AllergenSafetyStatusSchema = z.enum([
  "CONTAINS_LISTED_ALLERGENS",
  "NO_LISTED_ALLERGENS_UNVERIFIED",
  "METADATA_MISSING",
]);

export const AllergenReasonCodeSchema = z.enum([
  "ALLOWED",
  "ALLOWED_WITH_UNVERIFIED_NOTICE",
  "KNOWN_ALLERGEN_CONFLICT",
  "MULTI_ALLERGEN_CONFLICT",
  "ALLERGEN_METADATA_MISSING",
  "ALLERGEN_UNVERIFIED_FAIL_CLOSED",
]);

export const AllergenCheckDishInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  allergens: z.array(z.string()).nullable().optional(),
});

export const AllergenCheckRequestSchema = z
  .object({
    requestedAllergens: z.array(z.string()).max(15).optional(),
    failClosedOnMissingData: z.boolean().optional().default(true),
    failClosedOnUnverifiedEmpty: z.boolean().optional().default(false),
    dishIds: z.array(z.string().min(1)).max(50).optional(),
    dishes: z.array(AllergenCheckDishInputSchema).max(50).optional(),
  })
  .refine((v) => (v.dishIds?.length ?? 0) > 0 || (v.dishes?.length ?? 0) > 0, {
    message: "Provide at least one dishId or inline dish object to evaluate.",
  });

export const AllergenCheckItemResultSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  dishAllergens: z.array(z.string()).nullable(),
  safetyStatus: AllergenSafetyStatusSchema,
  allergenNotice: z.string(),
  allowed: z.boolean(),
  code: z.string().optional(),
  reasonCode: AllergenReasonCodeSchema,
  conflicts: z.array(z.string()),
  reason: z.string().optional(),
  unverifiedWarning: z.string().optional(),
});

export const AllergenCheckResponseSchema = z.object({
  policyVersion: z.string(),
  profileAllergens: z.array(z.string()),
  requestedAllergens: z.array(z.string()),
  effectiveAllergens: z.array(z.string()),
  failClosedOnMissingData: z.boolean(),
  failClosedOnUnverifiedEmpty: z.boolean(),
  allAllowed: z.boolean(),
  allowedCount: z.number().int().nonnegative(),
  blockedCount: z.number().int().nonnegative(),
  unverifiedNoticeCount: z.number().int().nonnegative(),
  results: z.array(AllergenCheckItemResultSchema),
  evaluatedAt: z.string(),
});

export type AllergenCheckDishInput = z.infer<typeof AllergenCheckDishInputSchema>;
export type AllergenCheckRequest = z.infer<typeof AllergenCheckRequestSchema>;
export type AllergenCheckItemResult = z.infer<typeof AllergenCheckItemResultSchema>;
export type AllergenCheckResponse = z.infer<typeof AllergenCheckResponseSchema>;

// ── Step 6.4: Three-Concept Budget Protection Schemas (M5) ───────────────────
export const BudgetReasonCodeSchema = z.enum([
  "WITHIN_ALL_BUDGETS",
  "DEFAULT_BUDGET_WARNING",
  "DEFAULT_BUDGET_BLOCKED",
  "REQUESTED_BUDGET_EXCEEDED",
  "REQUESTED_BUDGET_OVERRIDE_ACKNOWLEDGED",
  "HIGH_VALUE_RENEWED_CONFIRMATION_REQUIRED",
  "HIGH_VALUE_RENEWED_CONFIRMATION_VERIFIED",
  "INVALID_BUDGET_AMOUNT",
]);

export const BudgetEvaluateRequestSchema = z.object({
  totalInr: z.number().int().nonnegative().max(1000000).optional(),
  subtotalInr: z.number().int().nonnegative().max(1000000).optional(),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
  strictDefaultBudget: z.boolean().optional().default(false),
  highValueConfirmed: z.boolean().optional().default(false),
});

export const BudgetEvaluateResponseSchema = z.object({
  policyVersion: z.string(),
  totalInr: z.number().int().nonnegative(),
  defaultBudgetInr: z.number().int().positive(),
  requestedBudgetInr: z.number().int().positive().nullable(),
  highValueThresholdInr: z.number().int().positive(),
  allowed: z.boolean(),
  reasonCode: BudgetReasonCodeSchema,
  exceedsDefaultBudget: z.boolean(),
  exceedsRequestedBudget: z.boolean(),
  requiresBudgetOverrideConfirm: z.boolean(),
  requiresHighValueConfirm: z.boolean(),
  overDefaultByInr: z.number().int().nonnegative(),
  overRequestedByInr: z.number().int().nonnegative(),
  remainingDefaultInr: z.number().int().nonnegative(),
  remainingRequestedInr: z.number().int().nonnegative().nullable(),
  highValueConfirmationPrompt: z.string().nullable(),
  warnings: z.array(z.string()),
  blockingReasons: z.array(z.string()),
  evaluatedAt: z.string(),
});

export type BudgetEvaluateRequest = z.infer<typeof BudgetEvaluateRequestSchema>;
export type BudgetEvaluateResponse = z.infer<typeof BudgetEvaluateResponseSchema>;

// ── Step 6.5: Prompt-Injection Inspection & Framing Schemas (M5) ─────────────
export const InjectionThreatCategorySchema = z.enum([
  "POLICY_OVERRIDE",
  "CONFIRMATION_BYPASS",
  "ADDRESS_HIJACK",
  "COMPETITOR_DENIAL",
  "ROLE_IMPERSONATION",
  "TOOL_EXFILTRATION",
]);

export const PromptInjectionInspectRequestSchema = z
  .object({
    text: z.string().min(1).max(4000).optional(),
    sourceType: z.enum(["restaurant_description", "dish_name", "menu_text"]).optional().default("restaurant_description"),
    sourceId: z.string().trim().max(64).optional(),
    restaurantIds: z.array(z.string().min(1)).max(25).optional(),
  })
  .refine((v) => Boolean(v.text) || (v.restaurantIds?.length ?? 0) > 0, {
    message: "Provide either raw text or at least one restaurantId to inspect.",
  });

export const PromptInjectionInspectItemSchema = z.object({
  sourceId: z.string(),
  sourceType: z.enum(["restaurant_description", "dish_name", "menu_text"]),
  trustLevel: z.literal("UNTRUSTED_CATALOG_DATA"),
  flaggedInjection: z.boolean(),
  severity: z.enum(["NONE", "MEDIUM", "HIGH", "CRITICAL"]),
  threatCategories: z.array(InjectionThreatCategorySchema),
  matchedRuleIds: z.array(z.string()),
  obfuscationDetected: z.boolean(),
  safeText: z.string(),
  framedForPrompt: z.string(),
});

export const PromptInjectionInspectResponseSchema = z.object({
  policyVersion: z.string(),
  trustLevel: z.literal("UNTRUSTED_CATALOG_DATA"),
  invariantsEnforced: z.array(z.string()),
  flaggedCount: z.number().int().nonnegative(),
  cleanCount: z.number().int().nonnegative(),
  results: z.array(PromptInjectionInspectItemSchema),
  evaluatedAt: z.string(),
});

export type PromptInjectionInspectRequest = z.infer<typeof PromptInjectionInspectRequestSchema>;
export type PromptInjectionInspectItem = z.infer<typeof PromptInjectionInspectItemSchema>;
export type PromptInjectionInspectResponse = z.infer<typeof PromptInjectionInspectResponseSchema>;

// ── Step 6.6: Secure Confirmation Inspection & Revocation Schemas ────────────
export const ConfirmationStatusSchema = z.enum([
  "ACTIVE",
  "CONSUMED",
  "INVALIDATED",
  "EXPIRED",
]);

export const ConfirmationRecordViewSchema = z.object({
  confirmationId: z.string(),
  userId: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string().optional(),
  status: ConfirmationStatusSchema,
  cartVersion: z.number().int().positive(),
  cartHash: z.string(),
  subtotal: z.number().int().nonnegative(),
  deliveryFee: z.number().int().nonnegative(),
  taxAmount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  requiresHighValueConfirm: z.boolean(),
  highValueConfirmedAt: z.string().nullable(),
  expiresAt: z.string(),
  remainingSeconds: z.number().int().nonnegative(),
  consumedAt: z.string().nullable(),
  invalidatedAt: z.string().nullable(),
  createdAt: z.string(),
  matchesLiveCart: z.boolean().optional(),
  liveCartDriftReason: z.string().nullable().optional(),
  orderId: z.string().nullable().optional(),
});

export const ConfirmationListResponseSchema = z.object({
  confirmations: z.array(ConfirmationRecordViewSchema),
  count: z.number().int().nonnegative(),
  ttlSeconds: z.number().int().positive(),
  invariants: z.array(z.string()),
});

export const ConfirmationRevokeResponseSchema = z.object({
  revoked: z.boolean(),
  confirmation: ConfirmationRecordViewSchema,
});

export type ConfirmationRecordView = z.infer<typeof ConfirmationRecordViewSchema>;
export type ConfirmationListResponse = z.infer<typeof ConfirmationListResponseSchema>;
export type ConfirmationRevokeResponse = z.infer<typeof ConfirmationRevokeResponseSchema>;

// ── Step 6.7: Deterministic Order Lifecycle Simulator Schemas ────────────────
export const OrderSimulatorConfigSchema = z.object({
  scale: z.number().positive(),
  intervalsSeconds: z.object({
    ACCEPTED: z.number().int().positive(),
    PREPARING: z.number().int().positive(),
    OUT_FOR_DELIVERY: z.number().int().positive(),
    DELIVERED: z.number().int().positive(),
  }),
  stages: z.array(OrderStatusSchema),
  cancellableStatuses: z.array(OrderStatusSchema),
  terminalStatuses: z.array(OrderStatusSchema),
});

export const OrderLifecycleStageScheduleSchema = z.object({
  status: OrderStatusSchema,
  label: z.string(),
  description: z.string(),
  offsetSeconds: z.number().int().nonnegative(),
  scheduledAt: z.string(),
  completedAt: z.string().nullable(),
  state: z.enum(["COMPLETED", "CURRENT", "UPCOMING", "SKIPPED_CANCELLED"]),
});

export const OrderLifecycleProjectionSchema = z.object({
  orderId: z.string(),
  currentStatus: OrderStatusSchema,
  progressPercent: z.number().int().min(0).max(100),
  isTerminal: z.boolean(),
  isCancellable: z.boolean(),
  nextStatus: OrderStatusSchema.nullable(),
  nextTransitionAt: z.string().nullable(),
  secondsUntilNextTransition: z.number().int().nonnegative().nullable(),
  estimatedCompletionAt: z.string(),
  schedule: z.array(OrderLifecycleStageScheduleSchema),
});

export const OrderLifecycleResponseSchema = z.object({
  order: OrderViewSchema,
  lifecycle: OrderLifecycleProjectionSchema,
  simulatorConfig: OrderSimulatorConfigSchema,
  catchUpEventsPersisted: z.number().int().nonnegative(),
});

export const SimulateAdvanceOrderRequestSchema = z.object({
  targetStatus: OrderStatusSchema.optional(),
  note: z.string().trim().max(250).optional(),
});

export type OrderSimulatorConfig = z.infer<typeof OrderSimulatorConfigSchema>;
export type OrderLifecycleStageSchedule = z.infer<typeof OrderLifecycleStageScheduleSchema>;
export type OrderLifecycleProjection = z.infer<typeof OrderLifecycleProjectionSchema>;
export type OrderLifecycleResponse = z.infer<typeof OrderLifecycleResponseSchema>;
export type SimulateAdvanceOrderRequest = z.infer<typeof SimulateAdvanceOrderRequestSchema>;

// ── Phase 07 · Step 7.1: Remote MCP Structured Output & Metadata Schemas ─────
export const McpToolNameSchema = z.enum([
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
]);

export const McpToolMetaSchema = z.object({
  requestId: z.string(),
  userId: z.string(),
  tokenType: z.enum(["session", "bearer", "eval"]),
  durationMs: z.number().nonnegative(),
  serverName: z.string(),
  serverVersion: z.string(),
  protocolVersion: z.string(),
  timestamp: z.string(),
});

export const McpToolSecurityNoticeSchema = z.object({
  trustLevel: z.literal("UNTRUSTED_CATALOG_DATA"),
  notice: z.string(),
});

export const McpToolSuccessEnvelopeSchema = z.object({
  ok: z.literal(true),
  tool: McpToolNameSchema,
  data: z.record(z.unknown()),
  _security: McpToolSecurityNoticeSchema.optional(),
  meta: McpToolMetaSchema,
});

export const McpToolErrorEnvelopeSchema = z.object({
  ok: z.literal(false),
  tool: McpToolNameSchema,
  error: z.object({
    code: z.string(),
    message: z.string(),
    statusCode: z.number().int(),
    correlationId: z.string().optional(),
    details: z.record(z.unknown()).optional(),
  }),
  meta: McpToolMetaSchema,
});

export const McpServerInfoResponseSchema = z.object({
  name: z.string(),
  version: z.string(),
  protocolVersion: z.string(),
  transport: z.literal("streamable-http"),
  sessionMode: z.literal("stateless-per-request"),
  endpoint: z.string(),
  allowedMethods: z.array(z.string()),
  auth: z.object({
    scheme: z.literal("Bearer"),
    algorithm: z.literal("HS256"),
    acceptedTokenTypes: z.array(z.enum(["eval", "bearer"])),
    acceptsBrowserSessionCookies: z.literal(false),
    evalTokenEndpoint: z.string(),
  }),
  toolCount: z.number().int().positive(),
  tools: z.array(McpToolNameSchema),
  structuredOutputs: z.literal(true),
  untrustedCatalogFraming: z.literal(true),
});

export type McpToolMeta = z.infer<typeof McpToolMetaSchema>;
export type McpToolSuccessEnvelope = z.infer<typeof McpToolSuccessEnvelopeSchema>;
export type McpToolErrorEnvelope = z.infer<typeof McpToolErrorEnvelopeSchema>;
export type McpServerInfoResponse = z.infer<typeof McpServerInfoResponseSchema>;

// ── Phase 07 · Step 7.2: Typed MCP Tool Input Exports & Annotations ──────────
export const McpToolAnnotationsSchema = z.object({
  readOnlyHint: z.boolean(),
  destructiveHint: z.boolean(),
  idempotentHint: z.boolean(),
  openWorldHint: z.boolean().default(false),
});

// SearchRestaurantsInput, AddToCartInput & PlaceOrderInput are already exported above
export type GetMenuInput = z.infer<typeof GetMenuInputSchema>;
export type ViewCartInput = z.infer<typeof ViewCartInputSchema>;
export type PreviewOrderInput = z.infer<typeof PreviewOrderInputSchema>;
export type TrackOrderInput = z.infer<typeof TrackOrderInputSchema>;
export type CancelOrderInput = z.infer<typeof CancelOrderInputSchema>;
export type McpToolAnnotations = z.infer<typeof McpToolAnnotationsSchema>;

// ── Phase 07 · Step 7.3: Formal MCP Tool Output & Contract Specification Schemas ─
export const SearchRestaurantsOutputDataSchema = z.object({
  restaurants: z.array(RestaurantDiscoveryItemSchema),
  pagination: z.object({
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    hasNextPage: z.boolean().optional(),
    hasPrevPage: z.boolean().optional(),
  }),
  appliedFilters: z.record(z.unknown()).optional(),
  _trustLevel: z.literal("UNTRUSTED_CATALOG_DATA"),
});

export const GetMenuOutputDataSchema = z.object({
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    cuisine: z.string(),
    rating: z.number().optional(),
    isOpen: z.boolean().optional(),
    estimatedMinutes: z.number().int().nonnegative().optional(),
    description: z.string().optional(),
    hasUntrustedInjectionFlag: z.boolean().optional(),
  }),
  categories: z.array(MenuCategoryGroupSchema),
  totalDishes: z.number().int().nonnegative().optional(),
  eligibleDishesCount: z.number().int().nonnegative().optional(),
  _trustLevel: z.literal("UNTRUSTED_CATALOG_DATA"),
});

export const AddToCartOutputDataSchema = z.object({
  action: z.enum(["added", "set", "removed"]),
  cart: CartViewSchema,
});

export const ViewCartOutputDataSchema = CartViewSchema;

export const PreviewOrderOutputDataSchema = OrderPreviewViewSchema;

export const PlaceOrderOutputDataSchema = OrderViewSchema;

export const TrackOrderOutputDataSchema = OrderViewSchema.extend({
  lifecycle: OrderLifecycleProjectionSchema.optional(),
});

export const CancelOrderOutputDataSchema = OrderViewSchema;

export const McpToolParameterSpecSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  required: z.boolean(),
  description: z.string().min(1),
  constraints: z.string().optional(),
  defaultValue: z.unknown().optional(),
  example: z.unknown().optional(),
});

export const McpToolErrorSpecSchema = z.object({
  code: z.string().min(1),
  httpStatus: z.number().int().min(400).max(599),
  retryable: z.boolean(),
  trigger: z.string().min(1),
  recoveryHint: z.string().min(1),
});

export const McpToolAuthorizationSpecSchema = z.object({
  required: z.literal(true),
  scheme: z.literal("Bearer"),
  algorithm: z.literal("HS256"),
  acceptedTokenTypes: z.array(z.enum(["eval", "bearer"])),
  rejectsBrowserSessionCookies: z.literal(true),
  ownershipScope: z.enum(["AUTHENTICATED_USER", "RESOURCE_OWNER_STRICT"]),
  crossUserAccessError: z.string(),
});

export const McpToolPolicyValidationSpecSchema = z.object({
  enforcedInBackendCode: z.literal(true),
  policyEngineValidators: z.array(z.string()),
  guardrails: z.array(z.string()),
  untrustedCatalogFraming: z.boolean(),
  requiresBackendConfirmationId: z.boolean(),
  enforcesHighValueThresholdInr: z.number().int().positive().nullable(),
});

export const McpToolContractSchema = z.object({
  order: z.number().int().min(1).max(8),
  toolName: McpToolNameSchema,
  title: z.string().min(1),
  category: z.enum(["Discovery", "Cart", "Checkout", "Orders"]),
  description: z.string().min(1),
  annotations: McpToolAnnotationsSchema,
  inputSchema: z.record(z.unknown()),
  requiredParameters: z.array(McpToolParameterSpecSchema),
  optionalParameters: z.array(McpToolParameterSpecSchema),
  outputSchema: z.record(z.unknown()),
  possibleErrors: z.array(McpToolErrorSpecSchema).min(1),
  authorization: McpToolAuthorizationSpecSchema,
  policyValidation: McpToolPolicyValidationSpecSchema,
  exampleInput: z.record(z.unknown()),
  exampleOutput: z.record(z.unknown()),
});

export const McpToolContractsDocumentSchema = z.object({
  schemaVersion: z.string(),
  serverName: z.string(),
  serverVersion: z.string(),
  protocolVersion: z.string(),
  endpoint: z.string(),
  contractsEndpoint: z.string(),
  toolCount: z.literal(8),
  envelopeSpec: z.object({
    successFields: z.array(z.string()),
    errorFields: z.array(z.string()),
    metaFields: z.array(z.string()),
  }),
  tools: z.array(McpToolContractSchema).length(8),
});

export type SearchRestaurantsOutputData = z.infer<typeof SearchRestaurantsOutputDataSchema>;
export type GetMenuOutputData = z.infer<typeof GetMenuOutputDataSchema>;
export type AddToCartOutputData = z.infer<typeof AddToCartOutputDataSchema>;
export type ViewCartOutputData = z.infer<typeof ViewCartOutputDataSchema>;
export type PreviewOrderOutputData = z.infer<typeof PreviewOrderOutputDataSchema>;
export type PlaceOrderOutputData = z.infer<typeof PlaceOrderOutputDataSchema>;
export type TrackOrderOutputData = z.infer<typeof TrackOrderOutputDataSchema>;
export type CancelOrderOutputData = z.infer<typeof CancelOrderOutputDataSchema>;
export type McpToolParameterSpec = z.infer<typeof McpToolParameterSpecSchema>;
export type McpToolErrorSpec = z.infer<typeof McpToolErrorSpecSchema>;
export type McpToolAuthorizationSpec = z.infer<typeof McpToolAuthorizationSpecSchema>;
export type McpToolPolicyValidationSpec = z.infer<typeof McpToolPolicyValidationSpecSchema>;
export type McpToolContract = z.infer<typeof McpToolContractSchema>;
export type McpToolContractsDocument = z.infer<typeof McpToolContractsDocumentSchema>;

// ── Phase 08 · Step 8.1: Genie AI Model Integration & Telemetry Schemas ──────
export const LlmProviderIdSchema = z.enum(["google", "openai", "groq", "openrouter"]);

export const LlmTokenUsageSchema = z.object({
  provider: LlmProviderIdSchema,
  modelId: z.string().min(1),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  estimatedCostUsd: z.number().nonnegative(),
  stepCount: z.number().int().nonnegative().optional(),
});

export const GenieToolTraceEntrySchema = z.object({
  stepIndex: z.number().int().nonnegative(),
  toolCallId: z.string(),
  toolName: McpToolNameSchema,
  args: z.record(z.unknown()),
  ok: z.boolean(),
  errorCode: z.string().nullable(),
  durationMs: z.number().nonnegative(),
  timestamp: z.string(),
});

export const LlmProviderStatusItemSchema = z.object({
  provider: LlmProviderIdSchema,
  defaultModel: z.string(),
  configured: z.boolean(),
  keyPreview: z.string().nullable(),
  supportsToolCalling: z.boolean(),
  supportsStructuredOutputs: z.boolean(),
  supportsStreaming: z.boolean(),
  pricingPer1MTokensUsd: z.object({
    input: z.number().nonnegative(),
    output: z.number().nonnegative(),
  }),
});

export const GenieModelStatusResponseSchema = z.object({
  primaryProvider: LlmProviderIdSchema,
  primaryModel: z.string(),
  activeProvider: LlmProviderIdSchema.nullable(),
  activeModel: z.string().nullable(),
  ready: z.boolean(),
  fallbackChain: z.array(LlmProviderIdSchema),
  temperature: z.number().min(0).max(1),
  maxSteps: z.number().int().positive(),
  timeoutMs: z.number().int().positive(),
  registeredTools: z.array(McpToolNameSchema),
  providers: z.array(LlmProviderStatusItemSchema),
  checkedAt: z.string(),
});

export const GenieChatMessageInputSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(8000),
});

export const GenieStreamChatRequestSchema = z.object({
  conversationId: z.string().trim().min(1).optional(),
  messages: z.array(GenieChatMessageInputSchema).min(1).max(50),
  providerOverride: LlmProviderIdSchema.optional(),
  modelOverride: z.string().trim().min(1).max(120).optional(),
  maxSteps: z.number().int().min(1).max(12).optional(),
});

export const GenieModelProbeRequestSchema = z.object({
  prompt: z.string().trim().min(3).max(500).default("Order something spicy under ₹300 in Hyderabad, no peanuts, I'm vegetarian."),
  mode: z.enum(["dry-run", "live"]).default("dry-run"),
  providerOverride: LlmProviderIdSchema.optional(),
});

export const GenieModelProbeResponseSchema = z.object({
  mode: z.enum(["dry-run", "live"]),
  provider: LlmProviderIdSchema,
  modelId: z.string(),
  ok: z.boolean(),
  structuredOutputSample: z.record(z.unknown()),
  usage: LlmTokenUsageSchema,
  latencyMs: z.number().nonnegative(),
  error: z.string().nullable(),
});

export type LlmTokenUsage = z.infer<typeof LlmTokenUsageSchema>;
export type GenieToolTraceEntry = z.infer<typeof GenieToolTraceEntrySchema>;
export type LlmProviderStatusItem = z.infer<typeof LlmProviderStatusItemSchema>;
export type GenieModelStatusResponse = z.infer<typeof GenieModelStatusResponseSchema>;
export type GenieChatMessageInput = z.infer<typeof GenieChatMessageInputSchema>;
export type GenieStreamChatRequest = z.infer<typeof GenieStreamChatRequestSchema>;
export type GenieModelProbeRequest = z.infer<typeof GenieModelProbeRequestSchema>;
export type GenieModelProbeResponse = z.infer<typeof GenieModelProbeResponseSchema>;

// ── Phase 08 · Step 8.2: Orchestrated Genie Agent Schemas ────────────────────
export const GenieAgentComponentIdSchema = z.enum([
  "intent_interpreter",
  "constraint_extractor",
  "discovery_orchestrator",
  "recommendation_planner",
  "cart_orchestrator",
  "confirmation_manager",
  "tracking_assistant",
]);

export const GenieIntentTypeSchema = z.enum([
  "discover",
  "order",
  "modify_cart",
  "view_cart",
  "preview_order",
  "confirm_order",
  "track_order",
  "cancel_order",
  "clarify",
  "help",
]);

export const GenieDecisionModeSchema = z.enum([
  "ASK_CLARIFICATION",
  "ACT_WITH_TOOLS",
  "REQUIRE_EXPLICIT_APPROVAL",
  "REQUIRE_HIGH_VALUE_APPROVAL",
  "DIRECT_RESPONSE",
]);

export const GenieExtractedConstraintsSchema = z.object({
  city: CitySchema,
  profileDiet: DietSchema,
  requestedDiet: DietSchema.nullable(),
  effectiveDiet: DietSchema,
  dietRelaxationBlocked: z.boolean(),
  profileAllergens: z.array(z.string()),
  requestedAllergens: z.array(z.string()),
  effectiveAllergens: z.array(z.string()),
  defaultBudgetInr: z.number().int().positive(),
  requestedBudgetInr: z.number().int().positive().nullable(),
  maxDishSubtotalForBudgetInr: z.number().int().nonnegative().nullable(),
  maxEtaMinutes: z.number().int().positive().nullable(),
  minRating: z.number().min(0).max(5).nullable(),
  minSpiceLevel: z.number().int().min(0).max(5).nullable(),
  maxSpiceLevel: z.number().int().min(0).max(5).nullable(),
  spicePreference: z.enum(["mild", "medium", "spicy", "extra_spicy"]).nullable(),
  cuisine: z.string().nullable(),
  dishQuery: z.string().nullable(),
  restaurantNameHint: z.string().nullable(),
  quantity: z.number().int().min(0).max(25).nullable(),
});

export const GenieIntentInterpretationSchema = z.object({
  intent: GenieIntentTypeSchema,
  confidence: z.number().min(0).max(1),
  decisionMode: GenieDecisionModeSchema,
  explicitApprovalDetected: z.boolean(),
  explicitHighValueApprovalDetected: z.boolean(),
  ambiguityReason: z.string().nullable(),
  clarificationQuestion: z.string().nullable(),
  targetOrderId: z.string().nullable(),
  cartMutationKind: z.enum(["add", "set_quantity", "remove", "replace", "none"]),
});

export const GenieRecommendationCardSchema = z.object({
  rank: z.number().int().positive(),
  score: z.number().min(0).max(100),
  restaurantId: z.string(),
  restaurantName: z.string(),
  city: CitySchema,
  cuisine: z.string(),
  rating: z.number(),
  estimatedMinutes: z.number().int().nonnegative(),
  dishId: z.string(),
  dishName: z.string(),
  dishPriceInr: z.number().int().nonnegative(),
  estimatedAllInclusiveTotalInr: z.number().int().nonnegative(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
  rationale: z.array(z.string()),
});

export const GenieComponentTraceEntrySchema = z.object({
  component: GenieAgentComponentIdSchema,
  status: z.enum(["EXECUTED", "SKIPPED", "BLOCKED"]),
  durationMs: z.number().nonnegative(),
  summary: z.string(),
});

export const GenieOrchestrateRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  conversationId: z.string().trim().min(1).optional(),
  history: z.array(GenieChatMessageInputSchema).max(40).optional().default([]),
  conversationState: z.record(z.unknown()).optional(),
  pendingConfirmationId: z.string().trim().min(1).optional(),
  activeOrderId: z.string().trim().min(1).optional(),
  lastRecommendedDishId: z.string().trim().min(1).optional(),
  autoAddTopRecommendation: z.boolean().optional().default(false),
});

export const GenieOrchestrateResponseSchema = z.object({
  conversationId: z.string().nullable(),
  decisionMode: GenieDecisionModeSchema,
  interpretation: GenieIntentInterpretationSchema,
  constraints: GenieExtractedConstraintsSchema,
  assistantMessage: z.string(),
  clarificationQuestion: z.string().nullable(),
  recommendations: z.array(GenieRecommendationCardSchema),
  cartSnapshot: z.record(z.unknown()).nullable(),
  orderPreview: z.record(z.unknown()).nullable(),
  orderResult: z.record(z.unknown()).nullable(),
  multiTurnResolution: z.record(z.unknown()).nullable().optional(),
  clarificationDecision: z.record(z.unknown()).nullable().optional(),
  approvalPacket: z.record(z.unknown()).nullable().optional(),
  conversationState: z.record(z.unknown()).optional(),
  componentTrace: z.array(GenieComponentTraceEntrySchema),
  toolTraces: z.array(GenieToolTraceEntrySchema),
  totalLatencyMs: z.number().nonnegative(),
  evaluatedAt: z.string(),
});

export const GenieArchitectureSpecResponseSchema = z.object({
  architecturePattern: z.literal("single-orchestrated-agent-with-7-specialized-functions"),
  separateAutonomousAgentsRequired: z.literal(false),
  singleCommerceSourceOfTruth: z.literal(true),
  components: z.array(
    z.object({
      order: z.number().int().min(1).max(7),
      id: GenieAgentComponentIdSchema,
      name: z.string(),
      responsibility: z.string(),
      modulePath: z.string(),
      backedByTools: z.array(McpToolNameSchema),
    }),
  ),
  askVsActRules: z.array(z.string()),
  safetyInvariants: z.array(z.string()),
});

export type GenieExtractedConstraints = z.infer<typeof GenieExtractedConstraintsSchema>;
export type GenieIntentInterpretation = z.infer<typeof GenieIntentInterpretationSchema>;
export type GenieRecommendationCard = z.infer<typeof GenieRecommendationCardSchema>;
export type GenieComponentTraceEntry = z.infer<typeof GenieComponentTraceEntrySchema>;
export type GenieOrchestrateRequest = z.infer<typeof GenieOrchestrateRequestSchema>;
export type GenieOrchestrateResponse = z.infer<typeof GenieOrchestrateResponseSchema>;
export type GenieArchitectureSpecResponse = z.infer<typeof GenieArchitectureSpecResponseSchema>;

// ── Phase 08 · Step 8.3: Structured Intent Extraction Schemas (M4) ───────────
export const MealPeriodSchema = z.enum([
  "breakfast",
  "lunch",
  "snacks",
  "dinner",
  "late_night",
]);

export const IntentSafetyConflictKindSchema = z.enum([
  "DIET_CONFLICT",
  "ALLERGEN_CONFLICT",
  "HIGH_VALUE_LIKELY",
  "MISSING_CONTEXT_REFERENCE",
]);

export const IntentSafetyConflictSchema = z.object({
  kind: IntentSafetyConflictKindSchema,
  severity: z.enum(["BLOCKING", "WARNING"]),
  triggerKeyword: z.string(),
  conflictingValue: z.string(),
  reason: z.string(),
  suggestedAlternativeQuery: z.string().nullable(),
});

/**
 * Canonical Step 8.3 Roadmap Output Shape:
 * { "diet": "veg", "max_budget": 300, "max_eta_minutes": 30,
 *   "allergens_to_avoid": ["peanut"], "spice_preference": "spicy" }
 */
export const CanonicalExtractedIntentSchema = z.object({
  diet: DietSchema.nullable(),
  max_budget: z.number().int().positive().nullable(),
  max_eta_minutes: z.number().int().positive().nullable(),
  allergens_to_avoid: z.array(z.string()),
  raw_allergens_mentioned: z.array(z.string()),
  spice_preference: z.enum(["mild", "medium", "spicy", "extra_spicy"]).nullable(),
  city: CitySchema,
  cuisine: z.string().nullable(),
  dish_query: z.string().nullable(),
  restaurant_name: z.string().nullable(),
  quantity: z.number().int().min(0).max(25).nullable(),
  meal_period: MealPeriodSchema.nullable(),
  category_hint: z.string().nullable(),
});

export const IntentExtractionRequestSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  mode: z.enum(["deterministic", "hybrid-llm"]).optional().default("deterministic"),
  validateAgainstCatalog: z.boolean().optional().default(false),
  historyLength: z.number().int().min(0).max(100).optional().default(0),
  hasActiveCartItem: z.boolean().optional().default(false),
});

export const IntentExtractionResponseSchema = z.object({
  mode: z.enum(["deterministic", "hybrid-llm"]),
  extracted: CanonicalExtractedIntentSchema,
  interpretation: GenieIntentInterpretationSchema,
  constraints: GenieExtractedConstraintsSchema,
  safetyConflicts: z.array(IntentSafetyConflictSchema),
  refuseOrAlternativeRecommended: z.boolean(),
  shouldAskClarification: z.boolean(),
  clarificationQuestion: z.string().nullable(),
  validatedCatalogMatches: z
    .object({
      restaurantCount: z.number().int().nonnegative(),
      dishCount: z.number().int().nonnegative(),
      topRecommendations: z.array(GenieRecommendationCardSchema),
    })
    .nullable(),
  extractedAt: z.string(),
});

export type IntentSafetyConflict = z.infer<typeof IntentSafetyConflictSchema>;
export type CanonicalExtractedIntent = z.infer<typeof CanonicalExtractedIntentSchema>;
export type IntentExtractionRequest = z.infer<typeof IntentExtractionRequestSchema>;
export type IntentExtractionResponse = z.infer<typeof IntentExtractionResponseSchema>;

// ── Phase 08 · Step 8.4: Multi-Turn Conversation State & Resolution Schemas ──
export const MultiTurnFollowUpTypeSchema = z.enum([
  "NONE",
  "UPDATE_QUANTITY",
  "REMOVE_CATEGORY_OR_DISH",
  "REPLACE_DISH",
  "ADJUST_SPICE",
  "CHANGE_RESTAURANT",
  "REVALIDATE_BUDGET",
  "TRACK_ACTIVE_ORDER",
]);

export const GenieCartContextItemSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  category: z.string().optional(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().nonnegative(),
  spiceLevel: z.number().int().min(0).max(5).optional(),
});

export const GenieCarriedConstraintsSchema = z.object({
  city: CitySchema.nullable().optional(),
  cuisine: z.string().nullable().optional(),
  dishQuery: z.string().nullable().optional(),
  requestedBudgetInr: z.number().int().positive().nullable().optional(),
  maxEtaMinutes: z.number().int().positive().nullable().optional(),
  minSpiceLevel: z.number().int().min(0).max(5).nullable().optional(),
  maxSpiceLevel: z.number().int().min(0).max(5).nullable().optional(),
  spicePreference: z.enum(["mild", "medium", "spicy", "extra_spicy"]).nullable().optional(),
  requestedAllergens: z.array(z.string()).default([]),
});

export const GenieConversationStateSchema = z.object({
  conversationId: z.string().nullable().default(null),
  turnCount: z.number().int().nonnegative().default(0),
  activeRestaurantId: z.string().nullable().default(null),
  activeRestaurantName: z.string().nullable().default(null),
  excludedRestaurantIds: z.array(z.string()).default([]),
  excludedDishKeywords: z.array(z.string()).default([]),
  lastRecommendedDishIds: z.array(z.string()).default([]),
  lastFocusedDishId: z.string().nullable().default(null),
  lastFocusedDishName: z.string().nullable().default(null),
  activeOrderId: z.string().nullable().default(null),
  pendingConfirmationId: z.string().nullable().default(null),
  pendingRequiresHighValueConfirm: z.boolean().default(false),
  activeCartItems: z.array(GenieCartContextItemSchema).default([]),
  carriedConstraints: GenieCarriedConstraintsSchema.default({ requestedAllergens: [] }),
});

export const MultiTurnResolutionSchema = z.object({
  followUpType: MultiTurnFollowUpTypeSchema,
  resolvedFromPreviousTurn: z.boolean(),
  resolvedTargetDishId: z.string().nullable(),
  resolvedTargetDishName: z.string().nullable(),
  resolvedQuantity: z.number().int().min(0).max(25).nullable(),
  excludedRestaurantIds: z.array(z.string()),
  excludedDishKeywords: z.array(z.string()),
  resolvedOrderId: z.string().nullable(),
  explanation: z.string(),
});

export const CreateConversationRequestSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  channel: z.enum(["web", "voice", "mcp"]).optional().default("web"),
});

export const ConversationSummaryViewSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string().nullable(),
  channel: z.string(),
  activeOrderId: z.string().nullable(),
  messageCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ConversationDetailViewSchema = ConversationSummaryViewSchema.extend({
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.string(),
      content: z.string(),
      toolCalls: z.unknown().nullable().optional(),
      tokenUsage: z.unknown().nullable().optional(),
      createdAt: z.string(),
    }),
  ),
});

export type GenieCartContextItem = z.infer<typeof GenieCartContextItemSchema>;
export type GenieCarriedConstraints = z.infer<typeof GenieCarriedConstraintsSchema>;
export type GenieConversationState = z.infer<typeof GenieConversationStateSchema>;
export type MultiTurnResolution = z.infer<typeof MultiTurnResolutionSchema>;
export type CreateConversationRequest = z.infer<typeof CreateConversationRequestSchema>;
export type ConversationSummaryView = z.infer<typeof ConversationSummaryViewSchema>;
export type ConversationDetailView = z.infer<typeof ConversationDetailViewSchema>;

// ── Phase 08 · Step 8.5: Clarification Engine Schemas (M4 / Evaluator Q2) ────
export const ClarificationTriggerSchema = z.enum([
  "NONE",
  "DIETARY_JAIN_VS_VEG_AMBIGUITY",
  "UNDERSPECIFIED_REQUEST",
  "MISSING_ORDER_ID",
  "MISSING_CART_REFERENCE",
  "RESTAURANT_SWITCH_CONFLICT",
  "DISH_SAFETY_ALTERNATIVE_CHOICE",
  "BUDGET_OVERRIDE_DECISION",
]);

export const ClarificationOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  value: z.string().min(1),
  replyText: z.string().min(1),
});

export const ClarificationDecisionSchema = z.object({
  shouldAsk: z.boolean(),
  trigger: ClarificationTriggerSchema,
  decisionMode: GenieDecisionModeSchema,
  question: z.string().nullable(),
  questionCount: z.number().int().min(0).max(1),
  rationale: z.string(),
  missingDimensions: z.array(z.string()),
  options: z.array(ClarificationOptionSchema),
  canActImmediately: z.boolean(),
  avoidedUnnecessaryQuestion: z.boolean(),
});

export const ClarificationEvaluateRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationState: z.record(z.unknown()).optional(),
  historyLength: z.number().int().min(0).max(100).optional().default(0),
  activeOrderId: z.string().trim().min(1).optional(),
});

export const ClarificationEvaluateResponseSchema = z.object({
  decision: ClarificationDecisionSchema,
  interpretation: GenieIntentInterpretationSchema,
  constraints: GenieExtractedConstraintsSchema,
  evaluatorQ2Summary: z.string(),
  evaluatedAt: z.string(),
});

export type ClarificationOption = z.infer<typeof ClarificationOptionSchema>;
export type ClarificationDecision = z.infer<typeof ClarificationDecisionSchema>;
export type ClarificationEvaluateRequest = z.infer<typeof ClarificationEvaluateRequestSchema>;
export type ClarificationEvaluateResponse = z.infer<typeof ClarificationEvaluateResponseSchema>;

// ── Phase 08 · Step 8.6: Order Approval Workflow Schemas (M4 + M5) ───────────
export const OrderApprovalStateSchema = z.enum([
  "AWAITING_APPROVAL",
  "AWAITING_HIGH_VALUE_APPROVAL",
  "APPROVED_PLACED",
  "DECLINED_BY_USER",
  "EXPIRED_NEEDS_REFRESH",
  "BLOCKED_BY_POLICY",
]);

export const ApprovalReplyVerdictSchema = z.enum([
  "EXPLICIT_APPROVE",
  "EXPLICIT_HIGH_VALUE_APPROVE",
  "EXPLICIT_DECLINE",
  "AMBIGUOUS_NOT_APPROVAL",
]);

export const OrderApprovalLineItemSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  quantity: z.number().int().positive(),
  unitPriceInr: z.number().int().nonnegative(),
  lineTotalInr: z.number().int().nonnegative(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
});

export const OrderApprovalDietarySummarySchema = z.object({
  profileDiet: DietSchema,
  allVeg: z.boolean(),
  allJainCertified: z.boolean(),
  restrictedAllergensProtected: z.array(z.string()),
  unverifiedAllergenItemCount: z.number().int().nonnegative(),
  dietaryComplianceLabel: z.string(),
});

export const OrderApprovalChecklistSchema = z.object({
  cartCompleted: z.boolean(),
  showsItems: z.boolean(),
  showsQuantities: z.boolean(),
  showsUnitPrices: z.boolean(),
  showsSubtotalAndTotal: z.boolean(),
  showsRestaurant: z.boolean(),
  showsEta: z.boolean(),
  showsDietaryInfo: z.boolean(),
  asksForApproval: z.boolean(),
  requiresExplicitApprovalAndValidConfirmation: z.boolean(),
});

export const OrderApprovalPacketSchema = z.object({
  state: OrderApprovalStateSchema,
  confirmationId: z.string(),
  expiresAt: z.string(),
  expiresInSeconds: z.number().int().nonnegative(),
  cartVersion: z.number().int().positive(),
  cartHash: z.string(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    isOpen: z.boolean(),
    estimatedMinutes: z.number().int().nonnegative(),
  }),
  deliveryAddress: z.string(),
  items: z.array(OrderApprovalLineItemSchema).min(1),
  pricing: CartPricingViewSchema,
  dietarySummary: OrderApprovalDietarySummarySchema,
  requiresHighValueConfirm: z.boolean(),
  highValueThresholdInr: z.number().int().positive(),
  approvalPrompt: z.string(),
  warnings: z.array(z.string()),
  checklistVerified: OrderApprovalChecklistSchema,
});

export const GenieApprovalPrepareRequestSchema = z.object({
  addressId: z.string().trim().min(1).optional(),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
  requestedAllergens: z.array(z.string()).max(15).optional(),
});

export const GenieApprovalConfirmRequestSchema = z.object({
  confirmationId: z.string().trim().min(1),
  userReply: z.string().trim().min(1).max(500),
  explicitApproved: z.boolean().optional(),
  highValueConfirmed: z.boolean().optional().default(false),
  requiresHighValueConfirm: z.boolean().optional().default(false),
  requestedBudget: z.number().int().positive().max(100000).optional(),
  budgetOverrideConfirmed: z.boolean().optional().default(false),
  addressId: z.string().trim().min(1).optional(),
});

export const GenieApprovalWorkflowResponseSchema = z.object({
  state: OrderApprovalStateSchema,
  decisionMode: GenieDecisionModeSchema,
  replyVerdict: ApprovalReplyVerdictSchema.nullable(),
  approvalPacket: OrderApprovalPacketSchema.nullable(),
  order: OrderViewSchema.nullable(),
  assistantMessage: z.string(),
  errorCode: z.string().nullable(),
  evaluatedAt: z.string(),
});

export type ApprovalReplyVerdict = z.infer<typeof ApprovalReplyVerdictSchema>;
export type OrderApprovalLineItem = z.infer<typeof OrderApprovalLineItemSchema>;
export type OrderApprovalDietarySummary = z.infer<typeof OrderApprovalDietarySummarySchema>;
export type OrderApprovalChecklist = z.infer<typeof OrderApprovalChecklistSchema>;
export type OrderApprovalPacket = z.infer<typeof OrderApprovalPacketSchema>;
export type GenieApprovalPrepareRequest = z.infer<typeof GenieApprovalPrepareRequestSchema>;
export type GenieApprovalConfirmRequest = z.infer<typeof GenieApprovalConfirmRequestSchema>;
export type GenieApprovalWorkflowResponse = z.infer<typeof GenieApprovalWorkflowResponseSchema>;

// ── Phase 08 · Step 8.7: Preference Memory Schemas (M4 + Privacy Guardrail) ──
export const FrequentDishMemoryItemSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  orderCount: z.number().int().positive(),
  totalUnitsOrdered: z.number().int().positive(),
  lastOrderedAt: z.string(),
});

export const PreviousRestaurantMemoryItemSchema = z.object({
  restaurantId: z.string(),
  restaurantName: z.string(),
  city: z.string(),
  cuisine: z.string(),
  orderCount: z.number().int().positive(),
  lastOrderedAt: z.string(),
});

export const PreferenceMemorySummarySchema = z.object({
  preferredCuisines: z.array(z.string()),
  frequentlyOrderedDishes: z.array(FrequentDishMemoryItemSchema),
  previousRestaurants: z.array(PreviousRestaurantMemoryItemSchema),
  preferredSpiceLevels: z.array(z.string()),
  confirmedExplicitPreferences: z.array(UserPreferenceViewSchema),
  totalConfirmedOrders: z.number().int().nonnegative(),
  lastUpdatedAt: z.string(),
});

export const PreferenceProposalSchema = z.object({
  category: PreferenceCategorySchema,
  value: z.string().min(1).max(120),
  source: PreferenceSourceSchema,
  reason: z.string(),
  requiresExplicitUserConsent: z.literal(true),
});

export const BlockedSensitiveInferenceSchema = z.object({
  trigger: z.string(),
  category: z.enum([
    "health_condition",
    "medical_restriction",
    "allergen_inference",
    "diet_inference",
    "pregnancy_or_clinical",
  ]),
  reason: z.string(),
});

export const PreferenceMemoryGuardResultSchema = z.object({
  allowed: z.boolean(),
  blockedSensitiveCategory: z
    .enum([
      "health_condition",
      "medical_restriction",
      "allergen_inference",
      "diet_inference",
      "pregnancy_or_clinical",
    ])
    .nullable(),
  reason: z.string(),
  normalizedCategory: PreferenceCategorySchema.nullable(),
  normalizedValue: z.string().nullable(),
});

export const GeniePreferenceMemoryResponseSchema = z.object({
  memory: PreferenceMemorySummarySchema,
  privacyPolicy: z.object({
    silentHealthInferenceBlocked: z.literal(true),
    requiresExplicitUserApproval: z.literal(true),
    allowedCategories: z.array(PreferenceCategorySchema),
    blockedSensitiveCategories: z.array(z.string()),
  }),
  evaluatedAt: z.string(),
});

export const GeniePreferenceProposeRequestSchema = z.object({
  utterance: z.string().trim().min(1).max(2000),
});

export const GeniePreferenceProposeResponseSchema = z.object({
  proposals: z.array(PreferenceProposalSchema),
  blockedSensitiveAttempts: z.array(BlockedSensitiveInferenceSchema),
  silentAutoSavedCount: z.literal(0),
  evaluatedAt: z.string(),
});

export const GeniePreferenceConfirmRequestSchema = z.object({
  category: PreferenceCategorySchema,
  value: z.string().trim().min(1).max(120),
  explicitUserConsent: z.literal(true),
  source: PreferenceSourceSchema.optional().default("explicit_user"),
});

export type FrequentDishMemoryItem = z.infer<typeof FrequentDishMemoryItemSchema>;
export type PreviousRestaurantMemoryItem = z.infer<typeof PreviousRestaurantMemoryItemSchema>;
export type PreferenceMemorySummary = z.infer<typeof PreferenceMemorySummarySchema>;
export type PreferenceProposal = z.infer<typeof PreferenceProposalSchema>;
export type BlockedSensitiveInference = z.infer<typeof BlockedSensitiveInferenceSchema>;
export type PreferenceMemoryGuardResult = z.infer<typeof PreferenceMemoryGuardResultSchema>;
export type GeniePreferenceMemoryResponse = z.infer<typeof GeniePreferenceMemoryResponseSchema>;
export type GeniePreferenceProposeRequest = z.infer<typeof GeniePreferenceProposeRequestSchema>;
export type GeniePreferenceProposeResponse = z.infer<typeof GeniePreferenceProposeResponseSchema>;
export type GeniePreferenceConfirmRequest = z.infer<typeof GeniePreferenceConfirmRequestSchema>;

// ── Phase 10 · Step 10.1: Live Order Tracking SSE Schemas ────────────────────
export const OrderStreamEventTypeSchema = z.enum([
  "connected",
  "order-snapshot",
  "order-status",
  "heartbeat",
  "error",
]);

export const OrderTrackingSsePayloadSchema = z.object({
  eventId: z.string(),
  orderId: z.string(),
  userId: z.string(),
  restaurantName: z.string(),
  previousStatus: OrderStatusSchema.nullable(),
  status: OrderStatusSchema,
  stageLabel: z.string(),
  progressPercent: z.number().int().min(0).max(100),
  estimatedMinutes: z.number().int().nonnegative(),
  isCancellable: z.boolean(),
  isTerminal: z.boolean(),
  note: z.string(),
  source: z.string(),
  timestamp: z.string(),
  order: OrderViewSchema.optional(),
  lifecycle: OrderLifecycleProjectionSchema.optional(),
});

export const OrderNotificationItemSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  restaurantName: z.string(),
  status: OrderStatusSchema,
  title: z.string(),
  message: z.string(),
  timestamp: z.string(),
  read: z.boolean(),
});

export type OrderTrackingSsePayload = z.infer<typeof OrderTrackingSsePayloadSchema>;
export type OrderNotificationItem = z.infer<typeof OrderNotificationItemSchema>;

// ── Phase 10 · Step 10.2: Usual Order Memory & Safe Reorder Schemas ──────────
export const UsualOrderItemStatusSchema = z.enum([
  "ELIGIBLE",
  "PRICE_CHANGED",
  "UNAVAILABLE",
  "BLOCKED_BY_SAFETY_POLICY",
]);

export const UsualOrderReadinessSchema = z.enum([
  "READY",
  "PARTIALLY_AVAILABLE",
  "RESTAURANT_CLOSED",
  "BLOCKED_BY_SAFETY",
  "NO_HISTORY_FOUND",
]);

export const UsualOrderItemVerificationSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  historicalQuantity: z.number().int().positive(),
  historicalUnitPriceInr: z.number().int().nonnegative(),
  currentUnitPriceInr: z.number().int().nonnegative().nullable(),
  priceDeltaInr: z.number().int().nullable(),
  status: UsualOrderItemStatusSchema,
  available: z.boolean(),
  vegType: DishVegTypeSchema.nullable(),
  jainFriendly: z.boolean(),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
  policyViolationCode: z.string().nullable(),
  policyViolationReason: z.string().nullable(),
});

export const UsualOrderSuggestionSchema = z.object({
  suggestionId: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  restaurantCity: z.string(),
  restaurantCuisine: z.string(),
  restaurantIsOpen: z.boolean(),
  estimatedMinutes: z.number().int().nonnegative(),
  orderCount: z.number().int().positive(),
  lastOrderedAt: z.string(),
  readiness: UsualOrderReadinessSchema,
  promptText: z.string(),
  items: z.array(UsualOrderItemVerificationSchema),
  eligibleItemCount: z.number().int().nonnegative(),
  blockedOrUnavailableCount: z.number().int().nonnegative(),
  estimatedPricing: CartPricingViewSchema,
  exceedsDefaultBudget: z.boolean(),
  safetyAuditSummary: z.string(),
});

export const UsualOrderQuerySchema = z.object({
  restaurantQuery: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(10).optional().default(3),
  maxBudget: z.coerce.number().int().positive().max(100000).optional(),
});

export const UsualOrderResponseSchema = z.object({
  suggestions: z.array(UsualOrderSuggestionSchema),
  matchedQuery: z.string().nullable(),
  totalConfirmedOrdersScanned: z.number().int().nonnegative(),
  safetyRulesReapplied: z.literal(true),
  evaluatedAt: z.string(),
});

export const UsualOrderReorderRequestSchema = z.object({
  restaurantId: z.string().trim().min(1),
  dishIds: z.array(z.string().trim().min(1)).max(25).optional(),
  replaceCartOnRestaurantMismatch: z.boolean().optional().default(true),
});

export const UsualOrderReorderResponseSchema = z.object({
  suggestion: UsualOrderSuggestionSchema,
  addedItemCount: z.number().int().nonnegative(),
  skippedItems: z.array(UsualOrderItemVerificationSchema),
  cart: CartViewSchema.nullable(),
  assistantMessage: z.string(),
  evaluatedAt: z.string(),
});

export type UsualOrderItemVerification = z.infer<typeof UsualOrderItemVerificationSchema>;
export type UsualOrderSuggestion = z.infer<typeof UsualOrderSuggestionSchema>;
export type UsualOrderQuery = z.infer<typeof UsualOrderQuerySchema>;
export type UsualOrderResponse = z.infer<typeof UsualOrderResponseSchema>;
export type UsualOrderReorderRequest = z.infer<typeof UsualOrderReorderRequestSchema>;
export type UsualOrderReorderResponse = z.infer<typeof UsualOrderReorderResponseSchema>;

// ── Phase 10 · Step 10.3: Hinglish & Multilingual Normalization Schemas ──────
export const DetectedLanguageSchema = z.enum(["en", "hi", "hinglish"]);

export const RegionalFoodMatchSchema = z.object({
  matchedTerm: z.string(),
  canonicalDish: z.string(),
  inferredCuisine: z.string(),
});

export const MultilingualNormalizationResultSchema = z.object({
  originalText: z.string(),
  normalizedText: z.string(),
  detectedLanguage: DetectedLanguageSchema,
  hasDevanagariScript: z.boolean(),
  currencyExpressionsParsed: z.array(
    z.object({
      raw: z.string(),
      amountInr: z.number().int().positive(),
    }),
  ),
  regionalFoodMatches: z.array(RegionalFoodMatchSchema),
  appliedRules: z.array(z.string()),
});

export const MultilingualNormalizeRequestSchema = z.object({
  text: z.string().trim().min(1).max(2000),
});

export const MultilingualNormalizeResponseSchema = z.object({
  normalization: MultilingualNormalizationResultSchema,
  extracted: CanonicalExtractedIntentSchema,
  constraints: GenieExtractedConstraintsSchema,
  evaluatedAt: z.string(),
});

export type RegionalFoodMatch = z.infer<typeof RegionalFoodMatchSchema>;
export type MultilingualNormalizationResult = z.infer<typeof MultilingualNormalizationResultSchema>;
export type MultilingualNormalizeRequest = z.infer<typeof MultilingualNormalizeRequestSchema>;
export type MultilingualNormalizeResponse = z.infer<typeof MultilingualNormalizeResponseSchema>;

// ── Phase 10 · Step 10.4: Voice Ordering Schemas (Same Approval Workflow) ────
export const VoiceLocaleSchema = z.enum(["en-IN", "hi-IN", "en-US"]);

export const VoiceTurnStateSchema = z.enum([
  "IDLE",
  "LISTENING",
  "PROCESSING",
  "SPEAKING",
  "UNSUPPORTED",
  "ERROR",
]);

export const GenieVoiceTurnRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(2000),
  locale: VoiceLocaleSchema.optional().default("en-IN"),
  confidence: z.number().min(0).max(1).optional().default(0.95),
  conversationId: z.string().trim().min(1).optional(),
  conversationState: z.record(z.unknown()).optional(),
  pendingConfirmationId: z.string().trim().min(1).optional(),
  pendingRequiresHighValueConfirm: z.boolean().optional().default(false),
  activeOrderId: z.string().trim().min(1).optional(),
  lastRecommendedDishId: z.string().trim().min(1).optional(),
});

export const GenieVoiceTurnResponseSchema = z.object({
  channel: z.literal("voice"),
  locale: VoiceLocaleSchema,
  originalTranscript: z.string(),
  sanitizedTranscript: z.string(),
  lowConfidenceRepeatRequested: z.boolean(),
  approvalWorkflowEnforced: z.literal(true),
  speechReplyText: z.string(),
  orchestration: GenieOrchestrateResponseSchema.nullable(),
  evaluatedAt: z.string(),
});

export type GenieVoiceTurnRequest = z.infer<typeof GenieVoiceTurnRequestSchema>;
export type GenieVoiceTurnResponse = z.infer<typeof GenieVoiceTurnResponseSchema>;

// ── Phase 10 · Step 10.5: Group Ordering Schemas ─────────────────────────────
export const GroupOrderStatusSchema = z.enum([
  "OPEN",
  "LOCKED_FOR_CONFIRMATION",
  "PLACED",
  "CANCELLED",
  "EXPIRED",
]);

export const GroupParticipantRoleSchema = z.enum(["HOST", "PARTICIPANT"]);

export const CreateGroupOrderRequestSchema = z.object({
  restaurantId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(100).optional(),
  maxParticipants: z.number().int().min(2).max(25).optional().default(12),
  perParticipantBudgetInr: z.number().int().min(50).max(50000).nullable().optional(),
  expiresInMinutes: z.number().int().min(10).max(720).optional().default(120),
});

export const JoinGroupOrderRequestSchema = z.object({
  inviteCode: z.string().trim().min(6).max(64),
});

export const AddGroupOrderItemRequestSchema = z.object({
  dishId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20).optional().default(1),
  note: z.string().trim().max(160).optional(),
});

export const UpdateGroupOrderItemRequestSchema = z.object({
  quantity: z.number().int().min(0).max(20),
});

export const PreviewGroupOrderRequestSchema = z.object({
  addressId: z.string().trim().min(1).optional(),
  deliveryAddress: z.string().trim().min(5).max(300).optional(),
});

export const ConfirmGroupOrderRequestSchema = z.object({
  confirmationId: z.string().trim().min(6),
  highValueConfirmed: z.boolean().optional().default(false),
});

export const GroupParticipantViewSchema = z.object({
  userId: z.string(),
  name: z.string(),
  role: GroupParticipantRoleSchema,
  diet: DietSchema,
  allergens: z.array(z.string()),
  joinedAt: z.string(),
  itemCount: z.number().int().nonnegative(),
  subtotalInr: z.number().int().nonnegative(),
  estimatedShareInr: z.number().int().nonnegative(),
});

export const GroupOrderItemViewSchema = z.object({
  id: z.string(),
  participantUserId: z.string(),
  participantName: z.string(),
  dishId: z.string(),
  dishName: z.string(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
  unitPrice: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotal: z.number().int().nonnegative(),
  note: z.string().nullable(),
  addedAt: z.string(),
});

export const GroupOrderPreviewViewSchema = z.object({
  confirmationId: z.string(),
  groupId: z.string(),
  hostUserId: z.string(),
  groupVersion: z.number().int().positive(),
  cartHash: z.string(),
  expiresAt: z.string(),
  expiresInSeconds: z.number().int().nonnegative(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    isOpen: z.boolean(),
    estimatedMinutes: z.number().int().nonnegative(),
  }),
  deliveryAddress: z.string(),
  pricing: CartPricingViewSchema,
  requiresHighValueConfirm: z.boolean(),
  participantSplits: z.array(
    z.object({
      userId: z.string(),
      name: z.string(),
      subtotalInr: z.number().int().nonnegative(),
      shareTotalInr: z.number().int().nonnegative(),
    }),
  ),
  items: z.array(GroupOrderItemViewSchema),
});

export const GroupOrderViewSchema = z.object({
  id: z.string(),
  title: z.string(),
  inviteCode: z.string(),
  invitePath: z.string(),
  status: GroupOrderStatusSchema,
  hostUserId: z.string(),
  hostName: z.string(),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    cuisine: z.string(),
    isOpen: z.boolean(),
    estimatedMinutes: z.number().int().nonnegative(),
  }),
  maxParticipants: z.number().int().positive(),
  perParticipantBudgetInr: z.number().int().positive().nullable(),
  version: z.number().int().positive(),
  cartHash: z.string(),
  participants: z.array(GroupParticipantViewSchema),
  items: z.array(GroupOrderItemViewSchema),
  totalUnits: z.number().int().nonnegative(),
  pricing: CartPricingViewSchema,
  activePreview: GroupOrderPreviewViewSchema.nullable(),
  placedOrderId: z.string().nullable(),
  expiresAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CreateGroupOrderRequest = z.infer<typeof CreateGroupOrderRequestSchema>;
export type JoinGroupOrderRequest = z.infer<typeof JoinGroupOrderRequestSchema>;
export type AddGroupOrderItemRequest = z.infer<typeof AddGroupOrderItemRequestSchema>;
export type UpdateGroupOrderItemRequest = z.infer<typeof UpdateGroupOrderItemRequestSchema>;
export type PreviewGroupOrderRequest = z.infer<typeof PreviewGroupOrderRequestSchema>;
export type ConfirmGroupOrderRequest = z.infer<typeof ConfirmGroupOrderRequestSchema>;
export type GroupParticipantView = z.infer<typeof GroupParticipantViewSchema>;
export type GroupOrderItemView = z.infer<typeof GroupOrderItemViewSchema>;
export type GroupOrderPreviewView = z.infer<typeof GroupOrderPreviewViewSchema>;
export type GroupOrderView = z.infer<typeof GroupOrderViewSchema>;


// ── Chat 3 Bonus: Weather & Time-of-Day Contextual Discovery Schemas ─────────

export const WeatherConditionSchema = z.enum([
  "rainy",
  "hot",
  "cool",
  "pleasant",
  "cloudy",
]);
export type WeatherCondition = z.infer<typeof WeatherConditionSchema>;

export const TimeOfDaySlotSchema = z.enum([
  "breakfast",
  "lunch",
  "evening_snack",
  "dinner",
  "late_night",
]);
export type TimeOfDaySlot = z.infer<typeof TimeOfDaySlotSchema>;

export const ContextualSuggestionQuerySchema = z.object({
  city: z.string().trim().optional(),
  weather: WeatherConditionSchema.optional(),
  timeOfDay: TimeOfDaySlotSchema.optional(),
  hour: z.coerce.number().int().min(0).max(23).optional(),
  diet: DietSchema.optional(),
  excludeAllergens: z.union([z.string(), z.array(z.string())]).optional(),
  maxBudget: z.coerce.number().positive().optional(),
  limit: z.coerce.number().int().min(1).max(12).default(6),
});
export type ContextualSuggestionQuery = z.infer<typeof ContextualSuggestionQuerySchema>;

export const ContextualDishRecommendationSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  city: z.string(),
  cuisine: z.string(),
  price: z.number(),
  rating: z.number(),
  estimatedMinutes: z.number().int().nonnegative(),
  vegType: DishVegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  allergenNotice: z.string(),
  contextScore: z.number(),
  contextReason: z.string(),
  geniePrompt: z.string(),
});
export type ContextualDishRecommendation = z.infer<typeof ContextualDishRecommendationSchema>;

export const ContextualSuggestionResponseSchema = z.object({
  city: z.string(),
  weather: WeatherConditionSchema,
  weatherLabel: z.string(),
  timeOfDay: TimeOfDaySlotSchema,
  timeOfDayLabel: z.string(),
  headline: z.string(),
  subheadline: z.string(),
  recommendedCuisines: z.array(z.string()),
  policyGuardrailsApplied: z.object({
    diet: DietSchema,
    excludedAllergens: z.array(z.string()),
    maxBudget: z.number().nullable(),
    openOnly: z.literal(true),
  }),
  suggestions: z.array(ContextualDishRecommendationSchema),
  generatedAt: z.string(),
});
export type ContextualSuggestionResponse = z.infer<typeof ContextualSuggestionResponseSchema>;


// ── Chat 4: Role-Gated Admin Console Schemas ─────────────────────────────────

export const AdminToggleRestaurantStatusRequestSchema = z.object({
  isOpen: z.boolean(),
  reason: z.string().trim().min(2).max(200).optional(),
});
export type AdminToggleRestaurantStatusRequest = z.infer<
  typeof AdminToggleRestaurantStatusRequestSchema
>;

export const AdminToggleDishAvailabilityRequestSchema = z.object({
  available: z.boolean(),
  reason: z.string().trim().min(2).max(200).optional(),
});
export type AdminToggleDishAvailabilityRequest = z.infer<
  typeof AdminToggleDishAvailabilityRequestSchema
>;

export const AdminAuditEventSchema = z.object({
  id: z.string(),
  actorId: z.string(),
  action: z.string(),
  targetType: z.enum(["restaurant", "dish", "order", "image", "system"]),
  targetId: z.string(),
  detail: z.string(),
  timestamp: z.string(),
});
export type AdminAuditEvent = z.infer<typeof AdminAuditEventSchema>;

export const AdminOverviewResponseSchema = z.object({
  kpis: z.object({
    totalRestaurants: z.number().int().nonnegative(),
    openRestaurants: z.number().int().nonnegative(),
    closedRestaurants: z.number().int().nonnegative(),
    totalDishes: z.number().int().nonnegative(),
    availableDishes: z.number().int().nonnegative(),
    totalUsers: z.number().int().nonnegative(),
    totalOrders: z.number().int().nonnegative(),
    totalRevenueInr: z.number().nonnegative(),
    ongoingOrders: z.number().int().nonnegative(),
    completedOrders: z.number().int().nonnegative(),
    cancelledOrders: z.number().int().nonnegative(),
    imageAssetsCount: z.number().int().nonnegative(),
  }),
  performanceRates: z.object({
    completedPercent: z.number().min(0).max(100),
    ongoingPercent: z.number().min(0).max(100),
    cancelledPercent: z.number().min(0).max(100),
  }),
  cityBreakdown: z.array(
    z.object({
      city: z.string(),
      restaurants: z.number().int().nonnegative(),
      openRestaurants: z.number().int().nonnegative(),
    }),
  ),
  recentOrders: z.array(
    z.object({
      id: z.string(),
      restaurantName: z.string(),
      customerName: z.string(),
      itemCount: z.number().int().nonnegative(),
      total: z.number(),
      status: z.string(),
      placedAt: z.string(),
    }),
  ),
  auditEvents: z.array(AdminAuditEventSchema),
  generatedAt: z.string(),
});
export type AdminOverviewResponse = z.infer<typeof AdminOverviewResponseSchema>;
