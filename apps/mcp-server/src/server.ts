import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { MCP_PROTOCOL_VERSION, MCP_SERVER_NAME, MCP_SERVER_VERSION } from "@twiggy/contracts";
import { buildLoggerOptions } from "@twiggy/shared";
import { resolveMcpServerConfig } from "./config";
import { registerMcpRoute, type McpRouteOptions } from "./registerMcpRoute";

export async function buildStandaloneMcpApp(
  options: McpRouteOptions & { disableLogger?: boolean } = {},
) {
  const config = resolveMcpServerConfig();
  const app = Fastify({
    logger: options.disableLogger ? false : buildLoggerOptions(MCP_SERVER_NAME),
    genReqId: (req) => {
      const incoming = req.headers["x-correlation-id"];
      if (typeof incoming === "string" && incoming.trim().length > 0) {
        return incoming.trim();
      }
      return `mcp_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    },
  });

  await app.register(cors, {
    origin: config.corsOrigins,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "Accept",
      "Mcp-Session-Id",
      "Last-Event-ID",
      "x-correlation-id",
    ],
    exposedHeaders: [
      "Mcp-Session-Id",
      "x-correlation-id",
      "X-MCP-Protocol-Version",
      "WWW-Authenticate",
    ],
    credentials: false, // MCP uses Bearer JWT auth only, never browser session cookies
  });
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(rateLimit, { max: config.rateLimitMax, timeWindow: "1 minute" });

  app.get("/health", async () => ({
    status: "ok" as const,
    service: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
    protocolVersion: MCP_PROTOCOL_VERSION,
    transport: "streamable-http" as const,
    endpoint: config.endpointPath,
    timestamp: new Date().toISOString(),
  }));

  await registerMcpRoute(app, options);
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = resolveMcpServerConfig();
  const app = await buildStandaloneMcpApp();

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutting down Twiggy Remote MCP Server gracefully");
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port: config.port, host: config.host });
}
