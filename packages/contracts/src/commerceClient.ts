import type {
  AddCartItemRequest,
  AllergenCheckRequest,
  AllergenCheckResponse,
  BudgetEvaluateRequest,
  BudgetEvaluateResponse,
  CancelOrderRequest,
  CartValidateRequest,
  CartView,
  ClarificationEvaluateRequest,
  ClarificationEvaluateResponse,
  ConfirmationListResponse,
  ConfirmationRecordView,
  ConfirmationRevokeResponse,
  ConversationDetailView,
  ConversationSummaryView,
  CreateConversationRequest,
  AddGroupOrderItemRequest,
  ConfirmGroupOrderRequest,
  CreateGroupOrderRequest,
  CreateOrderRequest,
  GroupOrderPreviewView,
  GroupOrderView,
  JoinGroupOrderRequest,
  PreviewGroupOrderRequest,
  UpdateGroupOrderItemRequest,
  DietaryCheckRequest,
  DietaryCheckResponse,
  DeliveryEstimateQuery,
  GenieApprovalConfirmRequest,
  GenieApprovalPrepareRequest,
  GenieApprovalWorkflowResponse,
  GenieArchitectureSpecResponse,
  GenieModelProbeRequest,
  GenieOrchestrateRequest,
  GenieOrchestrateResponse,
  GeniePreferenceConfirmRequest,
  GeniePreferenceMemoryResponse,
  GeniePreferenceProposeRequest,
  GeniePreferenceProposeResponse,
  GenieVoiceTurnRequest,
  GenieVoiceTurnResponse,
  IntentExtractionRequest,
  IntentExtractionResponse,
  MultilingualNormalizeRequest,
  MultilingualNormalizeResponse,
  GenieModelProbeResponse,
  GenieModelStatusResponse,
  McpServerInfoResponse,
  McpToolContract,
  McpToolContractsDocument,
  MenuQuery,
  OrderListQuery,
  OrderLifecycleResponse,
  OrderPreviewView,
  OrderSimulatorConfig,
  OrderView,
  PolicyDecisionView,
  PolicyEvaluateRequest,
  PromptInjectionInspectRequest,
  PromptInjectionInspectResponse,
  PreviewOrderRequest,
  SimulateAdvanceOrderRequest,
  PruneIncompatibleCartResponse,
  RestaurantDiscoveryQuery,
  UpdateCartItemRequest,
  UserPreferenceView,
  UsualOrderQuery,
  UsualOrderReorderRequest,
  UsualOrderReorderResponse,
  UsualOrderResponse,
} from "./schemas";

export interface TwiggyCommerceClientConfig {
  baseUrl: string;
  bearerToken?: string;
  fetchImpl?: typeof fetch;
}

export class TwiggyCommerceClient {
  private readonly baseUrl: string;
  private readonly bearerToken?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: TwiggyCommerceClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.bearerToken = config.bearerToken;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  public searchRestaurants(query?: Partial<RestaurantDiscoveryQuery>) {
    return this.request<Record<string, unknown>>("GET", `/api/restaurants${this.qs(query)}`);
  }

  public getRestaurantDetail(id: string) {
    return this.request<Record<string, unknown>>("GET", `/api/restaurants/${encodeURIComponent(id)}`);
  }

  public getRestaurantMenu(id: string, query?: Partial<MenuQuery>) {
    return this.request<Record<string, unknown>>(
      "GET",
      `/api/restaurants/${encodeURIComponent(id)}/menu${this.qs(query)}`,
    );
  }

  public estimateDelivery(query: DeliveryEstimateQuery) {
    return this.request<Record<string, unknown>>("GET", `/api/delivery/estimate${this.qs(query)}`);
  }

  public getCart() {
    return this.request<CartView>("GET", "/api/cart");
  }

  public addCartItem(body: AddCartItemRequest) {
    return this.request<CartView>("POST", "/api/cart/items", body);
  }

  public updateCartItem(cartItemId: string, body: UpdateCartItemRequest) {
    return this.request<CartView>("PATCH", `/api/cart/items/${encodeURIComponent(cartItemId)}`, body);
  }

  public removeCartItem(cartItemId: string) {
    return this.request<CartView>("DELETE", `/api/cart/items/${encodeURIComponent(cartItemId)}`);
  }

  public clearCart() {
    return this.request<CartView>("DELETE", "/api/cart");
  }

  public validateCart(body?: CartValidateRequest) {
    return this.request<CartView>("POST", "/api/cart/validate", body ?? {});
  }

  public previewOrder(body?: PreviewOrderRequest) {
    return this.request<OrderPreviewView>("POST", "/api/orders/preview", body ?? {});
  }

  public placeOrder(body: CreateOrderRequest) {
    return this.request<OrderView>("POST", "/api/orders", body);
  }

  public listOrders(query?: Partial<OrderListQuery>) {
    return this.request<{ orders: OrderView[]; pagination: Record<string, number> }>(
      "GET",
      `/api/orders${this.qs(query)}`,
    );
  }

  public listConfirmations(limit = 20) {
    return this.request<ConfirmationListResponse>(
      "GET",
      `/api/orders/confirmations?limit=${encodeURIComponent(String(limit))}`,
    );
  }

  public getConfirmation(confirmationId: string) {
    return this.request<ConfirmationRecordView>(
      "GET",
      `/api/orders/confirmations/${encodeURIComponent(confirmationId)}`,
    );
  }

  public revokeConfirmation(confirmationId: string) {
    return this.request<ConfirmationRevokeResponse>(
      "POST",
      `/api/orders/confirmations/${encodeURIComponent(confirmationId)}/revoke`,
      {},
    );
  }

  public getOrderSimulatorConfig() {
    return this.request<OrderSimulatorConfig>("GET", "/api/orders/simulator/config");
  }

  public getOrderLifecycle(orderId: string) {
    return this.request<OrderLifecycleResponse>(
      "GET",
      `/api/orders/${encodeURIComponent(orderId)}/lifecycle`,
    );
  }

  public simulateAdvanceOrder(orderId: string, body?: SimulateAdvanceOrderRequest) {
    return this.request<OrderLifecycleResponse>(
      "POST",
      `/api/orders/${encodeURIComponent(orderId)}/simulate-advance`,
      body ?? {},
    );
  }

  public trackOrder(orderId: string) {
    return this.request<OrderView>("GET", `/api/orders/${encodeURIComponent(orderId)}`);
  }

  public cancelOrder(orderId: string, body?: Partial<CancelOrderRequest>) {
    return this.request<OrderView>("POST", `/api/orders/${encodeURIComponent(orderId)}/cancel`, body ?? {});
  }

  public pruneIncompatibleCartItems() {
    return this.request<PruneIncompatibleCartResponse>("POST", "/api/cart/prune-incompatible", {});
  }

  public getDietaryMatrix() {
    return this.request<Record<string, unknown>>("GET", "/api/policy/dietary/matrix");
  }

  public checkDietaryCompatibility(body: DietaryCheckRequest) {
    return this.request<DietaryCheckResponse>("POST", "/api/policy/dietary/check", body);
  }

  public getAllergenCatalog() {
    return this.request<Record<string, unknown>>("GET", "/api/policy/allergens/catalog");
  }

  public checkAllergenSafety(body: AllergenCheckRequest) {
    return this.request<AllergenCheckResponse>("POST", "/api/policy/allergens/check", body);
  }

  public getBudgetRules() {
    return this.request<Record<string, unknown>>("GET", "/api/policy/budget/rules");
  }

  public evaluateBudgetGuardrails(body: BudgetEvaluateRequest) {
    return this.request<BudgetEvaluateResponse>("POST", "/api/policy/budget/evaluate", body);
  }

  public getPromptInjectionRules() {
    return this.request<Record<string, unknown>>("GET", "/api/policy/prompt-injection/rules");
  }

  public inspectPromptInjection(body: PromptInjectionInspectRequest) {
    return this.request<PromptInjectionInspectResponse>(
      "POST",
      "/api/policy/prompt-injection/inspect",
      body,
    );
  }

  public getGenieArchitecture() {
    return this.request<GenieArchitectureSpecResponse>("GET", "/api/genie/architecture");
  }

  public getGenieUsualOrders(query?: Partial<UsualOrderQuery>) {
    const qs = new URLSearchParams();
    if (query?.restaurantQuery) qs.set("restaurantQuery", query.restaurantQuery);
    if (query?.limit) qs.set("limit", String(query.limit));
    if (query?.maxBudget) qs.set("maxBudget", String(query.maxBudget));
    const q = qs.toString();
    return this.request<UsualOrderResponse>(
      "GET",
      `/api/genie/memory/usual${q ? `?${q}` : ""}`,
    );
  }

  public reorderGenieUsualOrder(body: UsualOrderReorderRequest) {
    return this.request<UsualOrderReorderResponse>(
      "POST",
      "/api/genie/memory/usual/reorder",
      body,
    );
  }

  public getGeniePreferenceMemory() {
    return this.request<GeniePreferenceMemoryResponse>("GET", "/api/genie/memory");
  }

  public proposeGeniePreferenceMemory(body: GeniePreferenceProposeRequest) {
    return this.request<GeniePreferenceProposeResponse>(
      "POST",
      "/api/genie/memory/propose",
      body,
    );
  }

  public confirmGeniePreferenceMemory(body: GeniePreferenceConfirmRequest) {
    return this.request<{ preference: UserPreferenceView }>(
      "POST",
      "/api/genie/memory/confirm",
      body,
    );
  }

  public prepareGenieOrderApproval(body?: GenieApprovalPrepareRequest) {
    return this.request<GenieApprovalWorkflowResponse>(
      "POST",
      "/api/genie/approval/prepare",
      body ?? {},
    );
  }

  public confirmGenieOrderApproval(body: GenieApprovalConfirmRequest) {
    return this.request<GenieApprovalWorkflowResponse>(
      "POST",
      "/api/genie/approval/confirm",
      body,
    );
  }

  public evaluateGenieClarification(body: ClarificationEvaluateRequest) {
    return this.request<ClarificationEvaluateResponse>("POST", "/api/genie/clarify", body);
  }

  public createGroupOrder(body: CreateGroupOrderRequest) {
    return this.request<GroupOrderView>("POST", "/api/group-orders", body);
  }

  public listGroupOrders() {
    return this.request<{ groups: GroupOrderView[]; count: number }>("GET", "/api/group-orders");
  }

  public joinGroupOrder(body: JoinGroupOrderRequest) {
    return this.request<GroupOrderView>("POST", "/api/group-orders/join", body);
  }

  public getGroupOrder(groupId: string) {
    return this.request<GroupOrderView>("GET", `/api/group-orders/${encodeURIComponent(groupId)}`);
  }

  public addGroupOrderItem(groupId: string, body: AddGroupOrderItemRequest) {
    return this.request<GroupOrderView>(
      "POST",
      `/api/group-orders/${encodeURIComponent(groupId)}/items`,
      body,
    );
  }

  public updateGroupOrderItem(groupId: string, itemId: string, body: UpdateGroupOrderItemRequest) {
    return this.request<GroupOrderView>(
      "PATCH",
      `/api/group-orders/${encodeURIComponent(groupId)}/items/${encodeURIComponent(itemId)}`,
      body,
    );
  }

  public removeGroupOrderItem(groupId: string, itemId: string) {
    return this.request<GroupOrderView>(
      "DELETE",
      `/api/group-orders/${encodeURIComponent(groupId)}/items/${encodeURIComponent(itemId)}`,
    );
  }

  public previewGroupOrder(groupId: string, body?: PreviewGroupOrderRequest) {
    return this.request<GroupOrderPreviewView>(
      "POST",
      `/api/group-orders/${encodeURIComponent(groupId)}/preview`,
      body ?? {},
    );
  }

  public confirmGroupOrder(groupId: string, body: ConfirmGroupOrderRequest) {
    return this.request<{ group: GroupOrderView; order: OrderView }>(
      "POST",
      `/api/group-orders/${encodeURIComponent(groupId)}/confirm`,
      body,
    );
  }

  public cancelGroupOrder(groupId: string) {
    return this.request<GroupOrderView>(
      "POST",
      `/api/group-orders/${encodeURIComponent(groupId)}/cancel`,
      {},
    );
  }

  public runGenieVoiceTurn(body: GenieVoiceTurnRequest) {
    return this.request<GenieVoiceTurnResponse>("POST", "/api/genie/voice/turn", body);
  }

  public normalizeGenieMultilingual(body: MultilingualNormalizeRequest) {
    return this.request<MultilingualNormalizeResponse>(
      "POST",
      "/api/genie/multilingual/normalize",
      body,
    );
  }

  public extractGenieIntent(body: IntentExtractionRequest) {
    return this.request<IntentExtractionResponse>("POST", "/api/genie/intent/extract", body);
  }

  public createGenieConversation(body?: CreateConversationRequest) {
    return this.request<ConversationSummaryView>("POST", "/api/genie/conversations", body ?? {});
  }

  public listGenieConversations(limit = 20) {
    return this.request<{ conversations: ConversationSummaryView[]; count: number }>(
      "GET",
      `/api/genie/conversations?limit=${encodeURIComponent(String(limit))}`,
    );
  }

  public getGenieConversationById(id: string) {
    return this.request<ConversationDetailView>(
      "GET",
      `/api/genie/conversations/${encodeURIComponent(id)}`,
    );
  }

  public orchestrateGenieTurn(body: GenieOrchestrateRequest) {
    return this.request<GenieOrchestrateResponse>("POST", "/api/genie/orchestrate", body);
  }

  public getGenieModelStatus() {
    return this.request<GenieModelStatusResponse>("GET", "/api/genie/model/status");
  }

  public probeGenieModel(body: GenieModelProbeRequest) {
    return this.request<GenieModelProbeResponse>("POST", "/api/genie/model/probe", body);
  }

  public getMcpServerInfo() {
    return this.request<McpServerInfoResponse>("GET", "/mcp/info");
  }

  public getMcpToolContracts() {
    return this.request<McpToolContractsDocument>("GET", "/mcp/contracts");
  }

  public getMcpToolContractByName(toolName: string) {
    return this.request<McpToolContract>(
      "GET",
      `/mcp/contracts/${encodeURIComponent(toolName)}`,
    );
  }

  public evaluatePolicy(body: PolicyEvaluateRequest) {
    return this.request<PolicyDecisionView>("POST", "/api/policy/evaluate", body);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.bearerToken) headers["Authorization"] = `Bearer ${this.bearerToken}`;

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = (await res.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    if (!res.ok) {
      const msg = data?.error?.message ?? `Commerce API failed (${res.status})`;
      throw new Error(msg);
    }
    return data as T;
  }

  private qs(obj?: Record<string, unknown>): string {
    if (!obj) return "";
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null || v === "") continue;
      params.set(k, Array.isArray(v) ? v.join(",") : String(v));
    }
    const s = params.toString();
    return s ? `?${s}` : "";
  }
}
