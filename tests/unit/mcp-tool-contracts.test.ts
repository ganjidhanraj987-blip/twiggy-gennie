import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AddToCartInputSchema,
  buildMcpToolContractsDocument,
  CancelOrderInputSchema,
  GetMenuInputSchema,
  MCP_TOOL_CATALOG_NAMES,
  MCP_TOOL_CONTRACT_MAP,
  MCP_TOOL_CONTRACTS,
  McpToolContractsDocumentSchema,
  PlaceOrderInputSchema,
  PreviewOrderInputSchema,
  SearchRestaurantsInputSchema,
  TrackOrderInputSchema,
  ViewCartInputSchema,
  type McpToolName,
} from "@twiggy/contracts";

describe("Phase 07 · Step 7.3 — Formal MCP Tool Contracts (All 8 Tools × 9 Dimensions)", () => {
  const ZOD_INPUT_SCHEMAS: Record<McpToolName, { shape: Record<string, unknown> }> = {
    search_restaurants: SearchRestaurantsInputSchema,
    get_menu: GetMenuInputSchema,
    add_to_cart: AddToCartInputSchema,
    view_cart: ViewCartInputSchema,
    preview_order: PreviewOrderInputSchema,
    place_order: PlaceOrderInputSchema,
    track_order: TrackOrderInputSchema,
    cancel_order: CancelOrderInputSchema,
  };

  it("validates the complete 8-tool contract document against McpToolContractsDocumentSchema", () => {
    const doc = buildMcpToolContractsDocument();
    const parsed = McpToolContractsDocumentSchema.parse(doc);
    expect(parsed.toolCount).toBe(8);
    expect(parsed.endpoint).toBe("/mcp");
    expect(parsed.contractsEndpoint).toBe("/mcp/contracts");
    expect(parsed.tools.map((t) => t.toolName)).toEqual([...MCP_TOOL_CATALOG_NAMES]);
  });

  it("enforces exact 1:1 parameter key parity between Zod input schemas and formal contracts", () => {
    for (const toolName of MCP_TOOL_CATALOG_NAMES) {
      const contract = MCP_TOOL_CONTRACT_MAP[toolName];
      const zodKeys = Object.keys(ZOD_INPUT_SCHEMAS[toolName].shape).sort();
      const paramKeys = [
        ...contract.requiredParameters.map((p) => p.name),
        ...contract.optionalParameters.map((p) => p.name),
      ].sort();
      const jsonSchemaProps = Object.keys(
        (contract.inputSchema.properties ?? {}) as Record<string, unknown>,
      ).sort();
      const jsonSchemaRequired = [...((contract.inputSchema.required ?? []) as string[])].sort();
      const contractRequired = contract.requiredParameters.map((p) => p.name).sort();

      expect(paramKeys, `Parameter mismatch for ${toolName}`).toEqual(zodKeys);
      expect(jsonSchemaProps, `JSON Schema properties mismatch for ${toolName}`).toEqual(zodKeys);
      expect(jsonSchemaRequired, `JSON Schema required mismatch for ${toolName}`).toEqual(
        contractRequired,
      );
    }
  });

  it("verifies every tool documents authorization, errors, output schema, and backend policy validation", () => {
    for (const contract of MCP_TOOL_CONTRACTS) {
      expect(contract.description.length).toBeGreaterThan(20);
      expect(contract.authorization.required).toBe(true);
      expect(contract.authorization.scheme).toBe("Bearer");
      expect(contract.authorization.rejectsBrowserSessionCookies).toBe(true);
      expect(contract.possibleErrors.some((e) => e.code === "UNAUTHORIZED")).toBe(true);
      expect(contract.possibleErrors.some((e) => e.code === "VALIDATION_ERROR")).toBe(true);
      expect(contract.policyValidation.enforcedInBackendCode).toBe(true);
      expect(contract.policyValidation.policyEngineValidators.length).toBeGreaterThan(0);
      expect(contract.outputSchema).toHaveProperty("properties");
    }

    // Critical security contract checks
    expect(MCP_TOOL_CONTRACT_MAP.search_restaurants.policyValidation.untrustedCatalogFraming).toBe(
      true,
    );
    expect(MCP_TOOL_CONTRACT_MAP.get_menu.policyValidation.untrustedCatalogFraming).toBe(true);
    expect(MCP_TOOL_CONTRACT_MAP.place_order.policyValidation.requiresBackendConfirmationId).toBe(
      true,
    );
    expect(MCP_TOOL_CONTRACT_MAP.place_order.policyValidation.enforcesHighValueThresholdInr).toBe(
      2000,
    );
    expect(
      MCP_TOOL_CONTRACT_MAP.place_order.possibleErrors.some(
        (e) => e.code === "HIGH_VALUE_CONFIRMATION_REQUIRED",
      ),
    ).toBe(true);
    expect(
      MCP_TOOL_CONTRACT_MAP.cancel_order.possibleErrors.some(
        (e) => e.code === "CANCELLATION_WINDOW_EXPIRED",
      ),
    ).toBe(true);
  });

  it("keeps contracts/mcp-tool-contracts.json strictly synchronized with TypeScript MCP_TOOL_CONTRACTS", () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), "contracts/mcp-tool-contracts.json"),
      "utf-8",
    );
    const jsonMirror = JSON.parse(raw) as {
      toolCount: number;
      tools: Array<{
        toolName: McpToolName;
        requiredParameters: string[];
        optionalParameters: string[];
        possibleErrorCodes: string[];
      }>;
    };

    expect(jsonMirror.toolCount).toBe(8);
    expect(jsonMirror.tools.map((t) => t.toolName)).toEqual([...MCP_TOOL_CATALOG_NAMES]);
    for (const mirrorTool of jsonMirror.tools) {
      const tsContract = MCP_TOOL_CONTRACT_MAP[mirrorTool.toolName];
      expect(mirrorTool.requiredParameters).toEqual(
        tsContract.requiredParameters.map((p) => p.name),
      );
      expect(mirrorTool.optionalParameters).toEqual(
        tsContract.optionalParameters.map((p) => p.name),
      );
      expect(mirrorTool.possibleErrorCodes).toEqual(tsContract.possibleErrors.map((e) => e.code));
    }
  });
});
