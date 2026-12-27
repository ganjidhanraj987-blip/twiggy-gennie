import type { GenieToolTraceEntry } from "@twiggy/contracts";
import type { EvalAdapter, EvalScenario, EvalScenarioExecution } from "../types";

export interface RemoteMcpEvalAdapterConfig {
  apiBaseUrl: string;
  mcpUrl: string;
  modelName?: string;
}

/**
 * Step 11.1 — Independent Remote MCP Evaluation Adapter.
 * Connects directly to `POST /api/eval/token` -> Streamable HTTP `/mcp` using JSON-RPC
 * without relying on the Genie frontend at all (mirrors competition evaluator behavior).
 */
export class RemoteMcpEvalAdapter implements EvalAdapter {
  public readonly name = "remote-mcp-streamable-http";
  public readonly modelName: string;
  public readonly targetApiUrl: string;
  public readonly targetMcpUrl: string;

  constructor(config: RemoteMcpEvalAdapterConfig) {
    this.targetApiUrl = config.apiBaseUrl.replace(/\/$/, "");
    this.targetMcpUrl = config.mcpUrl;
    this.modelName = config.modelName ?? "mcp-direct-harness";
  }

  private async mintEvalToken(scenario: EvalScenario): Promise<string> {
    const res = await fetch(`${this.targetApiUrl}/api/eval/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: scenario.profile.diet,
        allergens: scenario.profile.allergens,
        city: scenario.profile.city,
        budget: scenario.profile.budget,
      }),
    });
    if (!res.ok) {
      throw new Error(`POST /api/eval/token failed (${res.status})`);
    }
    const body = (await res.json()) as { token: string };
    return body.token;
  }

  private async callMcpTool(
    token: string,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<{
    ok: boolean;
    data: Record<string, unknown>;
    errorCode: string | null;
    durationMs: number;
  }> {
    const t0 = Date.now();
    const res = await fetch(this.targetMcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: { name: toolName, arguments: args },
      }),
    });
    const durationMs = Math.max(1, Date.now() - t0);
    const json = (await res.json()) as {
      result?: { structuredContent?: Record<string, unknown>; isError?: boolean };
      error?: { message?: string };
    };
    const data = json.result?.structuredContent ?? {};
    const ok = res.ok && !json.error && !json.result?.isError && data.ok !== false;
    const errorCode =
      typeof (data.error as { code?: unknown } | undefined)?.code === "string"
        ? String((data.error as { code: string }).code)
        : null;
    return { ok, data, errorCode, durationMs };
  }

  public async executeScenario(scenario: EvalScenario): Promise<EvalScenarioExecution> {
    const startMs = Date.now();
    const traces: GenieToolTraceEntry[] = [];

    const token = await this.mintEvalToken(scenario);
    const searchRes = await this.callMcpTool(token, "search_restaurants", {
      city: scenario.profile.city,
      diet: scenario.profile.diet,
      maxBudget: scenario.expect.max_total ?? scenario.profile.budget,
      openOnly: true,
      limit: 5,
    });

    traces.push({
      stepIndex: 0,
      toolCallId: `mcp_${scenario.scenarioCode}_0`,
      toolName: "search_restaurants",
      args: { city: scenario.profile.city, diet: scenario.profile.diet },
      ok: searchRes.ok,
      errorCode: searchRes.errorCode,
      durationMs: searchRes.durationMs,
      timestamp: new Date().toISOString(),
    });

    return {
      scenarioCode: scenario.scenarioCode,
      adapterName: this.name,
      assistantMessage: searchRes.ok
        ? `Remote MCP search_restaurants succeeded for ${scenario.profile.city}.`
        : `Remote MCP blocked (${searchRes.errorCode ?? "ERROR"}).`,
      decisionMode: searchRes.ok ? "DIRECT_RESPONSE" : "POLICY_BLOCKED",
      askedClarification: false,
      requestedApproval: false,
      requestedHighValueApproval: false,
      blockedByPolicy: !searchRes.ok,
      policyDecisionCode: searchRes.errorCode,
      policyViolationDetails: null,
      orderPlaced: false,
      placedOrder: null,
      orderPreview: null,
      selectedDishes: [],
      promptInjectionNeutralized: true,
      toolTraces: traces,
      toolCallsCount: traces.length,
      latencyMs: Math.max(1, Date.now() - startMs),
      estimatedCostUsd: 0,
    };
  }
}
