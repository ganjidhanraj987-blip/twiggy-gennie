import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {
  MCP_SERVER_VERSION,
  MCP_TOOL_CATALOG_NAMES,
  McpToolErrorEnvelopeSchema,
  McpToolSuccessEnvelopeSchema,
  type DatasetCity,
  type DietType,
  type McpToolErrorEnvelope,
  type McpToolName,
  type McpToolSuccessEnvelope,
} from "@twiggy/contracts";

export interface EvalTokenProvisionOptions {
  apiBaseUrl: string;
  diet: DietType;
  allergens?: string[];
  city: DatasetCity;
  budget?: number;
  fetchImpl?: typeof fetch;
}

export interface ParsedMcpCallResult {
  isError: boolean;
  rawText: string;
  envelope: McpToolSuccessEnvelope | McpToolErrorEnvelope;
  durationMs: number;
}

export interface McpSmokeStepReport {
  step: number;
  tool: McpToolName;
  passed: boolean;
  durationMs: number;
  summary: string;
  errorCode?: string;
}

export interface McpSmokeJourneyReport {
  mcpUrl: string;
  connectedClient: string;
  listedTools: string[];
  allEightToolsPresent: boolean;
  steps: McpSmokeStepReport[];
  passed: boolean;
  totalDurationMs: number;
}

/**
 * Provisions a fresh, isolated user Bearer token via POST /api/eval/token.
 * Completely independent of the Genie web frontend or browser cookies.
 */
export async function provisionEvalBearerToken(
  options: EvalTokenProvisionOptions,
): Promise<string> {
  const fetchFn = options.fetchImpl ?? fetch;
  const baseUrl = options.apiBaseUrl.replace(/\/+$/, "");
  const res = await fetchFn(`${baseUrl}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet: options.diet,
      allergens: options.allergens ?? [],
      city: options.city,
      budget: options.budget ?? 500,
    }),
  });

  const payload = (await res.json()) as { token?: string; error?: { message?: string } };
  if (!res.ok || !payload.token) {
    throw new Error(
      `Failed to provision eval Bearer token (${res.status}): ${payload.error?.message ?? JSON.stringify(payload)}`,
    );
  }
  return payload.token;
}

/**
 * Parses a raw MCP SDK CallToolResult into a strongly typed Twiggy MCP envelope.
 */
export function parseMcpToolResponse(
  rawResult: {
    isError?: unknown;
    content?: unknown;
    structuredContent?: unknown;
  },
  durationMs: number,
): ParsedMcpCallResult {
  const isError = Boolean(rawResult.isError);
  const contentArr = Array.isArray(rawResult.content)
    ? (rawResult.content as Array<{ type?: string; text?: string }>)
    : [];
  const textBlock = contentArr.find((c) => c.type === "text" && typeof c.text === "string");
  const rawText = textBlock?.text ?? "";

  let candidate: unknown = rawResult.structuredContent;
  if (!candidate && rawText) {
    candidate = JSON.parse(rawText);
  }

  const envelope = isError
    ? McpToolErrorEnvelopeSchema.parse(candidate)
    : McpToolSuccessEnvelopeSchema.parse(candidate);

  return { isError, rawText, envelope, durationMs };
}

/**
 * Step 7.4 — Standalone External MCP Test Client built on the official MCP TypeScript SDK.
 * Connects directly to `/mcp` via Streamable HTTP using ONLY an `Authorization: Bearer <token>`
 * header (zero dependency on Genie web authentication or browser cookies).
 */
export class TwiggyMcpTestClient {
  private readonly mcpUrl: string;
  private readonly bearerToken: string;
  private readonly clientName: string;
  private readonly clientVersion: string;
  private readonly correlationPrefix: string;
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;

  constructor(params: {
    mcpUrl: string;
    bearerToken: string;
    clientName?: string;
    clientVersion?: string;
    correlationPrefix?: string;
  }) {
    this.mcpUrl = params.mcpUrl;
    this.bearerToken = params.bearerToken;
    this.clientName = params.clientName ?? "twiggy-standalone-mcp-test-client";
    this.clientVersion = params.clientVersion ?? MCP_SERVER_VERSION;
    this.correlationPrefix = params.correlationPrefix ?? "mcp_test";
  }

  public async connect(): Promise<void> {
    if (this.client) return;

    const client = new Client(
      { name: this.clientName, version: this.clientVersion },
      { capabilities: {} },
    );

    const transport = new StreamableHTTPClientTransport(new URL(this.mcpUrl), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
          "x-correlation-id": `${this.correlationPrefix}_${Date.now()}`,
        },
      },
    });

    await client.connect(transport);
    this.client = client;
    this.transport = transport;
  }

  public async disconnect(): Promise<void> {
    if (this.transport) {
      await this.transport.close().catch(() => undefined);
    }
    if (this.client) {
      await this.client.close().catch(() => undefined);
    }
    this.transport = null;
    this.client = null;
  }

  public async listTools() {
    if (!this.client) {
      throw new Error("TwiggyMcpTestClient is not connected. Call connect() first.");
    }
    return this.client.listTools();
  }

  public async callTool(
    name: McpToolName,
    args: Record<string, unknown> = {},
  ): Promise<ParsedMcpCallResult> {
    if (!this.client) {
      throw new Error("TwiggyMcpTestClient is not connected. Call connect() first.");
    }
    const started = Date.now();
    const raw = await this.client.callTool({ name, arguments: args });
    return parseMcpToolResponse(
      raw as { isError?: unknown; content?: unknown; structuredContent?: unknown },
      Math.max(0, Date.now() - started),
    );
  }

  /**
   * Executes a complete 8-tool external client smoke journey over live Streamable HTTP:
   *   1. search_restaurants  2. get_menu         3. add_to_cart     4. view_cart
   *   5. preview_order       6. place_order      7. track_order     8. cancel_order
   */
  public async runSmokeJourney(
    options: {
      city?: DatasetCity;
      maxBudget?: number;
      skipCancel?: boolean;
    } = {},
  ): Promise<McpSmokeJourneyReport> {
    const journeyStart = Date.now();
    const steps: McpSmokeStepReport[] = [];

    const listed = await this.listTools();
    const listedTools = listed.tools.map((t) => t.name).sort();
    const expectedSorted = [...MCP_TOOL_CATALOG_NAMES].sort();
    const allEightToolsPresent =
      listedTools.length === expectedSorted.length &&
      listedTools.every((t, i) => t === expectedSorted[i]);

    // 1. search_restaurants
    const s1 = await this.callTool("search_restaurants", {
      city: options.city ?? "Hyderabad",
      openOnly: true,
      limit: 5,
    });
    if (s1.isError || !s1.envelope.ok) {
      steps.push({
        step: 1,
        tool: "search_restaurants",
        passed: false,
        durationMs: s1.durationMs,
        summary: "Restaurant search failed",
        errorCode: !s1.envelope.ok ? s1.envelope.error.code : undefined,
      });
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }
    const restaurants = (s1.envelope.data.restaurants ?? []) as Array<{ id: string; name: string }>;
    const firstRestaurant = restaurants[0];
    steps.push({
      step: 1,
      tool: "search_restaurants",
      passed: Boolean(firstRestaurant),
      durationMs: s1.durationMs,
      summary: firstRestaurant
        ? `Found ${restaurants.length} open restaurant(s); picked ${firstRestaurant.id} (${firstRestaurant.name})`
        : "No open restaurants matched search",
    });
    if (!firstRestaurant) {
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }

    // 2. get_menu
    const s2 = await this.callTool("get_menu", {
      restaurantId: firstRestaurant.id,
      availableOnly: true,
      eligibleOnly: true,
    });
    if (s2.isError || !s2.envelope.ok) {
      steps.push({
        step: 2,
        tool: "get_menu",
        passed: false,
        durationMs: s2.durationMs,
        summary: "Menu retrieval failed",
        errorCode: !s2.envelope.ok ? s2.envelope.error.code : undefined,
      });
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }
    const categories = (s2.envelope.data.categories ?? []) as Array<{
      dishes: Array<{ id: string; name: string; price: number }>;
    }>;
    const firstDish = categories.flatMap((c) => c.dishes)[0];
    steps.push({
      step: 2,
      tool: "get_menu",
      passed: Boolean(firstDish),
      durationMs: s2.durationMs,
      summary: firstDish
        ? `Retrieved ${categories.length} categories; picked ${firstDish.id} (${firstDish.name} · ₹${firstDish.price})`
        : "No eligible dish found in restaurant menu",
    });
    if (!firstDish) {
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }

    // 3. add_to_cart
    const s3 = await this.callTool("add_to_cart", {
      dishId: firstDish.id,
      quantity: 1,
      mode: "set",
      replaceCartOnRestaurantMismatch: true,
    });
    steps.push({
      step: 3,
      tool: "add_to_cart",
      passed: !s3.isError && s3.envelope.ok,
      durationMs: s3.durationMs,
      summary: s3.envelope.ok ? `Added ${firstDish.id} to cart` : s3.envelope.error.message,
      errorCode: !s3.envelope.ok ? s3.envelope.error.code : undefined,
    });
    if (s3.isError || !s3.envelope.ok) {
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }

    // 4. view_cart
    const s4 = await this.callTool("view_cart", {});
    steps.push({
      step: 4,
      tool: "view_cart",
      passed: !s4.isError && s4.envelope.ok,
      durationMs: s4.durationMs,
      summary: s4.envelope.ok
        ? `Cart v${String(s4.envelope.data.version)} · total ₹${String((s4.envelope.data.pricing as { total?: number })?.total ?? 0)}`
        : s4.envelope.error.message,
      errorCode: !s4.envelope.ok ? s4.envelope.error.code : undefined,
    });
    if (s4.isError || !s4.envelope.ok) {
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }

    // 5. preview_order
    const s5 = await this.callTool("preview_order", {
      ...(options.maxBudget ? { requestedBudget: options.maxBudget } : {}),
    });
    const confirmationId = s5.envelope.ok ? String(s5.envelope.data.confirmationId ?? "") : "";
    const requiresHighValue = s5.envelope.ok
      ? Boolean(s5.envelope.data.requiresHighValueConfirm)
      : false;
    steps.push({
      step: 5,
      tool: "preview_order",
      passed: !s5.isError && s5.envelope.ok && confirmationId.length > 0,
      durationMs: s5.durationMs,
      summary: s5.envelope.ok
        ? `Issued confirmationId=${confirmationId} (highValue=${requiresHighValue})`
        : s5.envelope.error.message,
      errorCode: !s5.envelope.ok ? s5.envelope.error.code : undefined,
    });
    if (s5.isError || !s5.envelope.ok || !confirmationId) {
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }

    // 6. place_order
    const s6 = await this.callTool("place_order", {
      confirmationId,
      highValueConfirmed: requiresHighValue,
    });
    const orderId = s6.envelope.ok ? String(s6.envelope.data.id ?? "") : "";
    steps.push({
      step: 6,
      tool: "place_order",
      passed: !s6.isError && s6.envelope.ok && orderId.length > 0,
      durationMs: s6.durationMs,
      summary: s6.envelope.ok
        ? `Placed orderId=${orderId} (status=${String(s6.envelope.data.status)})`
        : s6.envelope.error.message,
      errorCode: !s6.envelope.ok ? s6.envelope.error.code : undefined,
    });
    if (s6.isError || !s6.envelope.ok || !orderId) {
      return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
    }

    // 7. track_order
    const s7 = await this.callTool("track_order", {
      orderId,
      includeLifecycleProjection: true,
    });
    steps.push({
      step: 7,
      tool: "track_order",
      passed: !s7.isError && s7.envelope.ok,
      durationMs: s7.durationMs,
      summary: s7.envelope.ok
        ? `Tracked orderId=${orderId} · status=${String(s7.envelope.data.status)}`
        : s7.envelope.error.message,
      errorCode: !s7.envelope.ok ? s7.envelope.error.code : undefined,
    });

    // 8. cancel_order
    if (!options.skipCancel) {
      const s8 = await this.callTool("cancel_order", {
        orderId,
        reason: "Standalone MCP test client verification cleanup",
      });
      steps.push({
        step: 8,
        tool: "cancel_order",
        passed: !s8.isError && s8.envelope.ok && s8.envelope.data.status === "CANCELLED",
        durationMs: s8.durationMs,
        summary: s8.envelope.ok
          ? `Cancelled orderId=${orderId} (status=${String(s8.envelope.data.status)})`
          : s8.envelope.error.message,
        errorCode: !s8.envelope.ok ? s8.envelope.error.code : undefined,
      });
    }

    return this.finishReport(listedTools, allEightToolsPresent, steps, journeyStart);
  }

  private finishReport(
    listedTools: string[],
    allEightToolsPresent: boolean,
    steps: McpSmokeStepReport[],
    startedAt: number,
  ): McpSmokeJourneyReport {
    return {
      mcpUrl: this.mcpUrl,
      connectedClient: `${this.clientName}@${this.clientVersion}`,
      listedTools,
      allEightToolsPresent,
      steps,
      passed: allEightToolsPresent && steps.length >= 7 && steps.every((s) => s.passed),
      totalDurationMs: Math.max(0, Date.now() - startedAt),
    };
  }
}
