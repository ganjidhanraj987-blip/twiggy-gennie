import type {
  AddCartItemRequest,
  AddGroupOrderItemRequest,
  AdminAuditEvent,
  AdminOverviewResponse,
  AllergenCheckRequest,
  AllergenCheckResponse,
  AuthMeResponse,
  AuthSessionResponse,
  BudgetEvaluateRequest,
  BudgetEvaluateResponse,
  CancelOrderRequest,
  CartView,
  ChangePasswordRequest,
  ClarificationEvaluateRequest,
  ClarificationEvaluateResponse,
  ConfirmGroupOrderRequest,
  ConfirmationListResponse,
  ConfirmationRecordView,
  ConfirmationRevokeResponse,
  ContextualSuggestionQuery,
  ContextualSuggestionResponse,
  ConversationDetailView,
  ConversationSummaryView,
  CreateAddressRequest,
  CreateConversationRequest,
  CreateGroupOrderRequest,
  CreateOrderRequest,
  CreatePreferenceRequest,
  DeliveryEstimateQuery,
  DeliveryEtaModel,
  DietaryCheckRequest,
  DietaryCheckResponse,
  GenieApprovalConfirmRequest,
  GenieApprovalPrepareRequest,
  GenieApprovalWorkflowResponse,
  GenieArchitectureSpecResponse,
  GenieModelProbeRequest,
  GenieModelProbeResponse,
  GenieModelStatusResponse,
  GenieOrchestrateRequest,
  GenieOrchestrateResponse,
  GeniePreferenceConfirmRequest,
  GeniePreferenceMemoryResponse,
  GeniePreferenceProposeRequest,
  GeniePreferenceProposeResponse,
  GenieVoiceTurnRequest,
  GenieVoiceTurnResponse,
  GroupOrderPreviewView,
  GroupOrderView,
  IntentExtractionRequest,
  IntentExtractionResponse,
  JoinGroupOrderRequest,
  LoginRequest,
  McpServerInfoResponse,
  McpTokenResponse,
  McpToolContract,
  McpToolContractsDocument,
  MenuCategoryGroup,
  MenuDishItem,
  MenuQuery,
  MultilingualNormalizeRequest,
  MultilingualNormalizeResponse,
  OnboardingPayload,
  OrderLifecycleResponse,
  OrderListQuery,
  OrderPreviewView,
  OrderSimulatorConfig,
  OrderView,
  PolicyDecisionView,
  PolicyEvaluateRequest,
  PreviewGroupOrderRequest,
  PreviewOrderRequest,
  PromptInjectionInspectRequest,
  PromptInjectionInspectResponse,
  PruneIncompatibleCartResponse,
  RestaurantDiscoveryItem,
  RestaurantDiscoveryQuery,
  SignupRequest,
  SimulateAdvanceOrderRequest,
  UpdateAddressRequest,
  UpdateCartItemRequest,
  UpdateGroupOrderItemRequest,
  UpdateProfileRequest,
  UpdateProfileResponse,
  UserAddressView,
  UserPreferenceView,
  UserProfileView,
  UsualOrderQuery,
  UsualOrderReorderRequest,
  UsualOrderReorderResponse,
  UsualOrderResponse,
} from "@twiggy/contracts";

const CONFIGURED_API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "http://localhost:4000";

export const API_BASE_URL =
  typeof window !== "undefined" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
    ? ""
    : CONFIGURED_API_URL;

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  const payload = (await response.json().catch(() => null)) as {
    error?: {
      code?: string;
      message?: string;
      details?: { issues?: Array<{ path: string; message: string }> };
    };
  } | null;

  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? "Something went wrong. Please try again.",
      payload?.error?.details?.issues,
    );
  }

  return payload as T;
}

export const authApi = {
  signup(input: SignupRequest) {
    return apiFetch<AuthSessionResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  login(input: LoginRequest) {
    return apiFetch<AuthSessionResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  logout() {
    return apiFetch<{ success: true }>("/api/auth/logout", {
      method: "POST",
    });
  },
  me() {
    return apiFetch<AuthMeResponse>("/api/auth/me", {
      method: "GET",
    });
  },
  changePassword(input: ChangePasswordRequest) {
    return apiFetch<{ success: true; token: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  issueMcpToken() {
    return apiFetch<McpTokenResponse>("/api/auth/mcp-token", {
      method: "POST",
    });
  },
};

export function safeInternalRedirect(
  nextParam: string | null | undefined,
  fallback = "/genie",
): string {
  if (!nextParam) return fallback;
  const trimmed = nextParam.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (trimmed === "/login" || trimmed === "/register" || trimmed === "/signup") {
    return fallback;
  }
  return trimmed;
}

export const profileApi = {
  get() {
    return apiFetch<UserProfileView>("/api/profile", {
      method: "GET",
    });
  },
  update(input: UpdateProfileRequest) {
    return apiFetch<UpdateProfileResponse>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },
  completeOnboarding(input: OnboardingPayload) {
    return apiFetch<UpdateProfileResponse>("/api/profile/onboarding", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
};

export const addressApi = {
  list() {
    return apiFetch<{ addresses: UserAddressView[] }>("/api/addresses", {
      method: "GET",
    });
  },
  create(input: CreateAddressRequest) {
    return apiFetch<{ address: UserAddressView; invalidatedConfirmations: number }>(
      "/api/addresses",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },
  update(id: string, input: UpdateAddressRequest) {
    return apiFetch<{ address: UserAddressView; invalidatedConfirmations: number }>(
      `/api/addresses/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    );
  },
  setDefault(id: string) {
    return apiFetch<{ address: UserAddressView; invalidatedConfirmations: number }>(
      `/api/addresses/${encodeURIComponent(id)}/default`,
      {
        method: "POST",
      },
    );
  },
  remove(id: string) {
    return apiFetch<{
      deletedId: string;
      promotedDefaultId: string | null;
      invalidatedConfirmations: number;
    }>(`/api/addresses/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};

export const preferenceApi = {
  list() {
    return apiFetch<{ preferences: UserPreferenceView[] }>("/api/preferences", {
      method: "GET",
    });
  },
  save(input: CreatePreferenceRequest) {
    return apiFetch<{ preference: UserPreferenceView }>("/api/preferences", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  remove(id: string) {
    return apiFetch<{ deletedId: string }>(`/api/preferences/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};

export interface RestaurantDiscoveryResponse {
  restaurants: RestaurantDiscoveryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  appliedFilters: Record<string, unknown>;
  etaModel: {
    speedKmh: number;
    formula: string;
    originLat: number;
    originLng: number;
  };
}

export const restaurantsApi = {
  search(params: Partial<RestaurantDiscoveryQuery> = {}) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v)) {
        if (v.length > 0) qs.set(k, v.join(","));
      } else {
        qs.set(k, String(v));
      }
    }
    const queryStr = qs.toString();
    return apiFetch<RestaurantDiscoveryResponse>(
      `/api/restaurants${queryStr ? `?${queryStr}` : ""}`,
      { method: "GET" },
    );
  },
  contextual(params: Partial<ContextualSuggestionQuery> = {}) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v)) {
        if (v.length > 0) qs.set(k, v.join(","));
      } else {
        qs.set(k, String(v));
      }
    }
    const queryStr = qs.toString();
    return apiFetch<ContextualSuggestionResponse>(
      `/api/restaurants/contextual${queryStr ? `?${queryStr}` : ""}`,
      { method: "GET" },
    );
  },
  getById(id: string) {
    return apiFetch<Record<string, unknown>>(`/api/restaurants/${encodeURIComponent(id)}`, {
      method: "GET",
    });
  },
  getMenu(id: string, params: Partial<MenuQuery> = {}) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v)) {
        if (v.length > 0) qs.set(k, v.join(","));
      } else {
        qs.set(k, String(v));
      }
    }
    const queryStr = qs.toString();
    return apiFetch<{
      restaurant: Record<string, unknown>;
      summary: Record<string, number | null>;
      categories: MenuCategoryGroup[];
      dishes: MenuDishItem[];
      etaModel: { speedKmh: number; formula: string; originLat: number; originLng: number };
    }>(`/api/restaurants/${encodeURIComponent(id)}/menu${queryStr ? `?${queryStr}` : ""}`, {
      method: "GET",
    });
  },
};

export interface CatalogDishItem {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  allergenNotice: string;
  prepMinutes: number;
  rating: number;
  available: boolean;
  isEligibleForUser: boolean;
  policyBlockCode: string | null;
  policyBlockReason: string | null;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    rating: number;
  };
}

export interface DishCatalogResponse {
  dishes: CatalogDishItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  stats: {
    totalDishesInCatalog: number;
    totalRestaurantsInCatalog: number;
  };
}

export const dishesApi = {
  list(
    params: {
      q?: string;
      city?: string;
      cuisine?: string;
      vegType?: string;
      jainOnly?: boolean;
      maxPrice?: number;
      openOnly?: boolean;
      uniqueOnly?: boolean;
      sortBy?: string;
      uniqueMode?: "kitchen" | "dish" | "base";
      page?: number;
      limit?: number;
    } = {},
  ) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "" || v === false) continue;
      qs.set(k, String(v));
    }
    const queryStr = qs.toString();
    return apiFetch<DishCatalogResponse>(`/api/dishes${queryStr ? `?${queryStr}` : ""}`, {
      method: "GET",
    });
  },
  getById(id: string) {
    return apiFetch<{
      dish: MenuDishItem;
      restaurant: Record<string, unknown>;
      eta: { distanceKm: number; travelMinutes: number; prepMinutes: number; etaMinutes: number };
      siblingVariants: Array<{
        id: string;
        name: string;
        portionVariant: string;
        price: number;
        spiceLevel: number;
        prepMinutes: number;
        rating: number;
        available: boolean;
      }>;
    }>(`/api/dishes/${encodeURIComponent(id)}`, {
      method: "GET",
    });
  },
};

export const deliveryApi = {
  estimate(params: DeliveryEstimateQuery) {
    const qs = new URLSearchParams();
    qs.set("restaurantId", params.restaurantId);
    if (params.dishIds && params.dishIds.length > 0) qs.set("dishIds", params.dishIds.join(","));
    if (params.city) qs.set("city", params.city);
    if (params.lat !== undefined) qs.set("lat", String(params.lat));
    if (params.lng !== undefined) qs.set("lng", String(params.lng));
    return apiFetch<{
      restaurant: Record<string, unknown>;
      dishesConsidered: Array<{ id: string; name: string; prepMinutes: number }>;
      prepAggregationRule: "max_parallel_prep" | "restaurant_min_prep";
      preparationMinutes: number;
      distanceKm: number;
      travelMinutes: number;
      handlingMinutes: number;
      etaMinutes: number;
      estimatedArrivalAt: string;
      etaModel: DeliveryEtaModel;
    }>(`/api/delivery/estimate?${qs.toString()}`, { method: "GET" });
  },
};

export const CART_UPDATED_EVENT = "twiggy:cart-updated";

export interface CartUpdatedEventDetail {
  cart?: CartView;
  refresh?: boolean;
}

export function emitCartUpdated(detail: CartUpdatedEventDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CartUpdatedEventDetail>(CART_UPDATED_EVENT, { detail }));
}

export const cartApi = {
  get() {
    return apiFetch<CartView>("/api/cart", { method: "GET" });
  },
  async addItem(payload: Partial<AddCartItemRequest> & { dishId: string }) {
    const res = await apiFetch<CartView>("/api/cart/items", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    emitCartUpdated({ cart: res });
    return res;
  },
  async updateItem(cartItemId: string, payload: UpdateCartItemRequest) {
    const res = await apiFetch<CartView>(`/api/cart/items/${encodeURIComponent(cartItemId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    emitCartUpdated({ cart: res });
    return res;
  },
  async removeItem(cartItemId: string) {
    const res = await apiFetch<CartView>(`/api/cart/items/${encodeURIComponent(cartItemId)}`, {
      method: "DELETE",
    });
    emitCartUpdated({ cart: res });
    return res;
  },
  async clear() {
    const res = await apiFetch<CartView>("/api/cart", { method: "DELETE" });
    emitCartUpdated({ cart: res });
    return res;
  },
  async pruneIncompatible() {
    const res = await apiFetch<PruneIncompatibleCartResponse>("/api/cart/prune-incompatible", {
      method: "POST",
      body: JSON.stringify({}),
    });
    emitCartUpdated({ refresh: true });
    return res;
  },
  async validate(payload?: { requestedBudget?: number }) {
    const res = await apiFetch<CartView>("/api/cart/validate", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    });
    emitCartUpdated({ cart: res });
    return res;
  },
};

export const ordersApi = {
  preview(payload?: Partial<PreviewOrderRequest>) {
    return apiFetch<OrderPreviewView>("/api/orders/preview", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    });
  },
  place(payload: Partial<CreateOrderRequest> & { confirmationId: string }) {
    return apiFetch<OrderView>("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  list(params?: Partial<OrderListQuery>) {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.status) qs.set("status", params.status);
    if (params?.activeOnly) qs.set("activeOnly", "true");
    const q = qs.toString();
    return apiFetch<{ orders: OrderView[]; pagination: Record<string, number> }>(
      `/api/orders${q ? `?${q}` : ""}`,
      { method: "GET" },
    );
  },
  listConfirmations(limit = 20) {
    return apiFetch<ConfirmationListResponse>(
      `/api/orders/confirmations?limit=${encodeURIComponent(String(limit))}`,
      { method: "GET" },
    );
  },
  getConfirmation(confirmationId: string) {
    return apiFetch<ConfirmationRecordView>(
      `/api/orders/confirmations/${encodeURIComponent(confirmationId)}`,
      { method: "GET" },
    );
  },
  revokeConfirmation(confirmationId: string) {
    return apiFetch<ConfirmationRevokeResponse>(
      `/api/orders/confirmations/${encodeURIComponent(confirmationId)}/revoke`,
      { method: "POST", body: JSON.stringify({}) },
    );
  },
  simulatorConfig() {
    return apiFetch<OrderSimulatorConfig>("/api/orders/simulator/config", { method: "GET" });
  },
  lifecycle(orderId: string) {
    return apiFetch<OrderLifecycleResponse>(
      `/api/orders/${encodeURIComponent(orderId)}/lifecycle`,
      { method: "GET" },
    );
  },
  simulateAdvance(orderId: string, payload?: SimulateAdvanceOrderRequest, opsKey?: string) {
    return apiFetch<OrderLifecycleResponse>(
      `/api/orders/${encodeURIComponent(orderId)}/simulate-advance`,
      {
        method: "POST",
        headers: opsKey ? { "x-twiggy-ops-key": opsKey } : undefined,
        body: JSON.stringify(payload ?? {}),
      },
    );
  },
  track(orderId: string) {
    return apiFetch<OrderView>(`/api/orders/${encodeURIComponent(orderId)}`, { method: "GET" });
  },
  cancel(orderId: string, payload?: Partial<CancelOrderRequest>) {
    return apiFetch<OrderView>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    });
  },
};

export const policyApi = {
  promptInjectionRules() {
    return apiFetch<Record<string, unknown>>("/api/policy/prompt-injection/rules", {
      method: "GET",
    });
  },
  inspectPromptInjection(payload: PromptInjectionInspectRequest) {
    return apiFetch<PromptInjectionInspectResponse>("/api/policy/prompt-injection/inspect", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  budgetRules() {
    return apiFetch<Record<string, unknown>>("/api/policy/budget/rules", {
      method: "GET",
    });
  },
  evaluateBudget(payload: BudgetEvaluateRequest) {
    return apiFetch<BudgetEvaluateResponse>("/api/policy/budget/evaluate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  allergenCatalog() {
    return apiFetch<Record<string, unknown>>("/api/policy/allergens/catalog", {
      method: "GET",
    });
  },
  checkAllergens(payload: AllergenCheckRequest) {
    return apiFetch<AllergenCheckResponse>("/api/policy/allergens/check", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  dietaryMatrix() {
    return apiFetch<Record<string, unknown>>("/api/policy/dietary/matrix", {
      method: "GET",
    });
  },
  checkDietary(payload: DietaryCheckRequest) {
    return apiFetch<DietaryCheckResponse>("/api/policy/dietary/check", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  evaluate(payload: PolicyEvaluateRequest) {
    return apiFetch<PolicyDecisionView>("/api/policy/evaluate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  audit(params?: { allowed?: boolean; limit?: number }) {
    const qs = new URLSearchParams();
    if (params?.allowed !== undefined) qs.set("allowed", String(params.allowed));
    if (params?.limit) qs.set("limit", String(params.limit));
    const q = qs.toString();
    return apiFetch<{ logs: Array<Record<string, unknown>>; count: number }>(
      `/api/policy/audit${q ? `?${q}` : ""}`,
      { method: "GET" },
    );
  },
};

export const mcpApi = {
  info() {
    return apiFetch<McpServerInfoResponse>("/mcp/info", { method: "GET" });
  },
  contracts() {
    return apiFetch<McpToolContractsDocument>("/mcp/contracts", { method: "GET" });
  },
  contractByTool(toolName: string) {
    return apiFetch<McpToolContract>(`/mcp/contracts/${encodeURIComponent(toolName)}`, {
      method: "GET",
    });
  },
};

export const genieApi = {
  architecture() {
    return apiFetch<GenieArchitectureSpecResponse>("/api/genie/architecture", { method: "GET" });
  },
  createConversation(payload?: CreateConversationRequest) {
    return apiFetch<ConversationSummaryView>("/api/genie/conversations", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    });
  },
  listConversations(limit = 20) {
    return apiFetch<{ conversations: ConversationSummaryView[]; count: number }>(
      `/api/genie/conversations?limit=${encodeURIComponent(String(limit))}`,
      { method: "GET" },
    );
  },
  getConversation(id: string) {
    return apiFetch<ConversationDetailView>(`/api/genie/conversations/${encodeURIComponent(id)}`, {
      method: "GET",
    });
  },
  getUsualOrders(query?: Partial<UsualOrderQuery>) {
    const qs = new URLSearchParams();
    if (query?.restaurantQuery) qs.set("restaurantQuery", query.restaurantQuery);
    if (query?.limit) qs.set("limit", String(query.limit));
    if (query?.maxBudget) qs.set("maxBudget", String(query.maxBudget));
    const q = qs.toString();
    return apiFetch<UsualOrderResponse>(`/api/genie/memory/usual${q ? `?${q}` : ""}`, {
      method: "GET",
    });
  },
  async reorderUsual(payload: UsualOrderReorderRequest) {
    const res = await apiFetch<UsualOrderReorderResponse>("/api/genie/memory/usual/reorder", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    emitCartUpdated({ refresh: true });
    return res;
  },
  getMemory() {
    return apiFetch<GeniePreferenceMemoryResponse>("/api/genie/memory", { method: "GET" });
  },
  proposeMemory(payload: GeniePreferenceProposeRequest) {
    return apiFetch<GeniePreferenceProposeResponse>("/api/genie/memory/propose", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  confirmMemory(payload: GeniePreferenceConfirmRequest) {
    return apiFetch<{ preference: UserPreferenceView }>("/api/genie/memory/confirm", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  prepareApproval(payload?: GenieApprovalPrepareRequest) {
    return apiFetch<GenieApprovalWorkflowResponse>("/api/genie/approval/prepare", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    });
  },
  confirmApproval(
    payload: Partial<GenieApprovalConfirmRequest> & { confirmationId: string; userReply: string },
  ) {
    return apiFetch<GenieApprovalWorkflowResponse>("/api/genie/approval/confirm", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  evaluateClarification(payload: ClarificationEvaluateRequest) {
    return apiFetch<ClarificationEvaluateResponse>("/api/genie/clarify", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  voiceTurn(payload: GenieVoiceTurnRequest) {
    return apiFetch<GenieVoiceTurnResponse>("/api/genie/voice/turn", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  normalizeMultilingual(payload: MultilingualNormalizeRequest) {
    return apiFetch<MultilingualNormalizeResponse>("/api/genie/multilingual/normalize", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  extractIntent(payload: Partial<IntentExtractionRequest> & { text: string }) {
    return apiFetch<IntentExtractionResponse>("/api/genie/intent/extract", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  orchestrate(payload: Partial<GenieOrchestrateRequest> & { message: string }) {
    return apiFetch<GenieOrchestrateResponse>("/api/genie/orchestrate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  modelStatus() {
    return apiFetch<GenieModelStatusResponse>("/api/genie/model/status", { method: "GET" });
  },
  probeModel(payload: GenieModelProbeRequest) {
    return apiFetch<GenieModelProbeResponse>("/api/genie/model/probe", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const groupOrdersApi = {
  create(payload: Partial<CreateGroupOrderRequest> & { restaurantId: string }) {
    return apiFetch<GroupOrderView>("/api/group-orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  list() {
    return apiFetch<{ groups: GroupOrderView[]; count: number }>("/api/group-orders", {
      method: "GET",
    });
  },
  getInvite(inviteCode: string) {
    return apiFetch<{
      groupId: string;
      title: string;
      inviteCode: string;
      status: string;
      hostName: string;
      restaurant: {
        id: string;
        name: string;
        city: string;
        cuisine: string;
        isOpen: boolean;
        estimatedMinutes: number;
      };
      participantCount: number;
      maxParticipants: number;
      expiresAt: string;
    }>(`/api/group-orders/invite/${encodeURIComponent(inviteCode)}`, { method: "GET" });
  },
  join(payload: JoinGroupOrderRequest) {
    return apiFetch<GroupOrderView>("/api/group-orders/join", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  get(groupId: string) {
    return apiFetch<GroupOrderView>(`/api/group-orders/${encodeURIComponent(groupId)}`, {
      method: "GET",
    });
  },
  addItem(groupId: string, payload: AddGroupOrderItemRequest) {
    return apiFetch<GroupOrderView>(`/api/group-orders/${encodeURIComponent(groupId)}/items`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateItem(groupId: string, itemId: string, payload: UpdateGroupOrderItemRequest) {
    return apiFetch<GroupOrderView>(
      `/api/group-orders/${encodeURIComponent(groupId)}/items/${encodeURIComponent(itemId)}`,
      { method: "PATCH", body: JSON.stringify(payload) },
    );
  },
  removeItem(groupId: string, itemId: string) {
    return apiFetch<GroupOrderView>(
      `/api/group-orders/${encodeURIComponent(groupId)}/items/${encodeURIComponent(itemId)}`,
      { method: "DELETE" },
    );
  },
  preview(groupId: string, payload?: PreviewGroupOrderRequest) {
    return apiFetch<GroupOrderPreviewView>(
      `/api/group-orders/${encodeURIComponent(groupId)}/preview`,
      { method: "POST", body: JSON.stringify(payload ?? {}) },
    );
  },
  confirm(groupId: string, payload: ConfirmGroupOrderRequest) {
    return apiFetch<{ group: GroupOrderView; order: OrderView }>(
      `/api/group-orders/${encodeURIComponent(groupId)}/confirm`,
      { method: "POST", body: JSON.stringify(payload) },
    );
  },
  cancel(groupId: string) {
    return apiFetch<GroupOrderView>(`/api/group-orders/${encodeURIComponent(groupId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },
};

export const evalTokenApi = {
  mint(payload: {
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    city: string;
    budget: number;
  }) {
    return apiFetch<{ token: string }>("/api/eval/token", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const adminApi = {
  overview(opsKey?: string) {
    return apiFetch<AdminOverviewResponse>("/api/admin/overview", {
      method: "GET",
      headers: opsKey ? { "x-twiggy-ops-key": opsKey } : undefined,
    });
  },
  toggleRestaurantStatus(
    restaurantId: string,
    payload: { isOpen: boolean; reason?: string },
    opsKey?: string,
  ) {
    return apiFetch<{
      restaurantId: string;
      name: string;
      isOpen: boolean;
      auditEvent: AdminAuditEvent;
    }>(`/api/admin/restaurants/${encodeURIComponent(restaurantId)}/status`, {
      method: "PATCH",
      headers: opsKey ? { "x-twiggy-ops-key": opsKey } : undefined,
      body: JSON.stringify(payload),
    });
  },
  toggleDishAvailability(
    dishId: string,
    payload: { available: boolean; reason?: string },
    opsKey?: string,
  ) {
    return apiFetch<{
      dishId: string;
      name: string;
      available: boolean;
      auditEvent: AdminAuditEvent;
    }>(`/api/admin/dishes/${encodeURIComponent(dishId)}/availability`, {
      method: "PATCH",
      headers: opsKey ? { "x-twiggy-ops-key": opsKey } : undefined,
      body: JSON.stringify(payload),
    });
  },
  auditLogs(opsKey?: string) {
    return apiFetch<{ total: number; events: AdminAuditEvent[] }>("/api/admin/audit-logs", {
      method: "GET",
      headers: opsKey ? { "x-twiggy-ops-key": opsKey } : undefined,
    });
  },
};
