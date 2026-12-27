import {
  MCP_ALLOWED_HTTP_METHODS,
  MCP_DEFAULT_RATE_LIMIT_MAX,
  MCP_DEFAULT_REQUEST_TIMEOUT_MS,
  MCP_ENDPOINT_PATH,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  MCP_TOOL_CATALOG_NAMES,
  type McpServerInfoResponse,
} from "@twiggy/contracts";

export interface McpServerRuntimeConfig {
  serverName: string;
  serverVersion: string;
  protocolVersion: string;
  endpointPath: string;
  port: number;
  host: string;
  corsOrigins: string[];
  enableJsonResponse: boolean;
  requestTimeoutMs: number;
  rateLimitMax: number;
  publicBaseUrl: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function resolveMcpServerConfig(
  env: Record<string, string | undefined> = process.env,
): McpServerRuntimeConfig {
  const port = parsePositiveInt(env.MCP_PORT, 4001);
  const host = env.HOST?.trim() || "0.0.0.0";
  const corsOrigins = (env.CORS_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    serverName: MCP_SERVER_NAME,
    serverVersion: MCP_SERVER_VERSION,
    protocolVersion: MCP_PROTOCOL_VERSION,
    endpointPath: MCP_ENDPOINT_PATH,
    port,
    host,
    corsOrigins,
    enableJsonResponse: env.MCP_ENABLE_JSON_RESPONSE === "true",
    requestTimeoutMs: parsePositiveInt(env.MCP_REQUEST_TIMEOUT_MS, MCP_DEFAULT_REQUEST_TIMEOUT_MS),
    rateLimitMax: parsePositiveInt(env.MCP_RATE_LIMIT_MAX, MCP_DEFAULT_RATE_LIMIT_MAX),
    publicBaseUrl: (env.MCP_PUBLIC_URL ?? `http://localhost:${port}`).replace(/\/+$/, ""),
  };
}

export function buildMcpServerInfo(
  config: McpServerRuntimeConfig = resolveMcpServerConfig(),
): McpServerInfoResponse {
  return {
    name: config.serverName,
    version: config.serverVersion,
    protocolVersion: config.protocolVersion,
    transport: "streamable-http",
    sessionMode: "stateless-per-request",
    endpoint: config.endpointPath,
    allowedMethods: [...MCP_ALLOWED_HTTP_METHODS],
    auth: {
      scheme: "Bearer",
      algorithm: "HS256",
      acceptedTokenTypes: ["eval", "bearer"],
      acceptsBrowserSessionCookies: false,
      evalTokenEndpoint: "POST /api/eval/token",
    },
    toolCount: MCP_TOOL_CATALOG_NAMES.length,
    tools: [...MCP_TOOL_CATALOG_NAMES],
    structuredOutputs: true,
    untrustedCatalogFraming: true,
  };
}
