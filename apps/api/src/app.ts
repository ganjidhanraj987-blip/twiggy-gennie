import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { API_V1_PREFIX, API_VERSION } from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { buildLoggerOptions, resolveCorsOrigins, type AppEnv } from "@twiggy/shared";
import { registerMcpRoute } from "@twiggy/mcp-server";
import { registerAuthDecorators } from "./plugins/auth";
import {
  extractOrGenerateCorrelationId,
  registerCorrelationAndVersionHooks,
} from "./plugins/correlation";
import { registerCentralErrorHandler } from "./plugins/errorHandler";
import { registerAddressRoutes } from "./routes/addresses";
import { registerAdminRoutes } from "./routes/admin";
import { registerAuthRoutes } from "./routes/auth";
import { registerCartRoutes } from "./routes/cart";
import { registerDeliveryRoutes } from "./routes/delivery";
import { registerDishRoutes } from "./routes/dishes";
import { registerDocsRoutes } from "./routes/docs";
import { registerEvalTokenRoutes } from "./routes/evalToken";
import { registerGenieRoutes } from "./routes/genie";
import { registerGroupOrderRoutes } from "./routes/groupOrders";
import { registerOrderRoutes } from "./routes/orders";
import { registerPolicyRoutes } from "./routes/policy";
import { registerPreferenceRoutes } from "./routes/preferences";
import { registerProfileRoutes } from "./routes/profile";
import { registerRestaurantRoutes } from "./routes/restaurants";

export async function buildApiApp() {
  const app = Fastify({
    logger: buildLoggerOptions("twiggy-api"),
    trustProxy: true,
    genReqId: (req) => extractOrGenerateCorrelationId(req.headers),
  });

  const appEnv = (process.env.APP_ENV ?? process.env.NODE_ENV ?? "development") as AppEnv;
  const baseCorsOrigins = resolveCorsOrigins(process.env.CORS_ORIGIN, appEnv);
  const corsOrigins =
    appEnv === "development"
      ? Array.from(new Set([...baseCorsOrigins, "http://localhost:3000", "http://127.0.0.1:3000"]))
      : baseCorsOrigins;
  const globalRateLimitMax = Number(process.env.RATE_LIMIT_MAX ?? 200);
  const globalRateLimitWindow = process.env.RATE_LIMIT_WINDOW ?? "1 minute";

  await app.register(cors, {
    origin: corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "Accept",
      "x-correlation-id",
      "Mcp-Session-Id",
      "Last-Event-ID",
      "x-twiggy-ops-key",
    ],
    exposedHeaders: [
      "x-correlation-id",
      "X-API-Version",
      "Mcp-Session-Id",
      "X-MCP-Protocol-Version",
      "X-RateLimit-Limit",
      "X-RateLimit-Remaining",
      "Retry-After",
    ],
  });
  await app.register(cookie, {
    secret: process.env.COOKIE_SECRET ?? "dev-cookie-secret-change-me",
  });
  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });
  await app.register(rateLimit, {
    max: Number.isFinite(globalRateLimitMax) && globalRateLimitMax > 0 ? globalRateLimitMax : 200,
    timeWindow: globalRateLimitWindow,
    addHeaders: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
      "retry-after": true,
    },
  });

  await registerCorrelationAndVersionHooks(app);
  await registerAuthDecorators(app);
  registerCentralErrorHandler(app);

  const healthHandler = async () => ({
    status: "ok" as const,
    service: "twiggy-api",
    apiVersion: API_VERSION,
    mcpMounted: true,
    timestamp: new Date().toISOString(),
  });

  const readinessHandler = async (
    _req: unknown,
    reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  ) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply.status(200).send({
        status: "ready",
        service: "twiggy-api",
        apiVersion: API_VERSION,
        database: "connected",
        mcpMounted: true,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      app.log.error({ err }, "Database readiness probe failed");
      return reply.status(503).send({
        status: "degraded",
        service: "twiggy-api",
        database: "unreachable",
        mcpMounted: true,
        timestamp: new Date().toISOString(),
      });
    }
  };

  // Expose exact competition contract (/api/*) alongside versioned alias (/api/v1/*)
  app.get("/api/health", healthHandler);
  app.get(`${API_V1_PREFIX}/health`, healthHandler);
  app.get("/api/ready", readinessHandler);
  app.get(`${API_V1_PREFIX}/ready`, readinessHandler);

  // Phase 04 (Steps 4.1–4.4): Identity, Profile, Addresses, Preferences & Eval Token
  await registerAuthRoutes(app);
  await registerProfileRoutes(app);
  await registerAddressRoutes(app);
  await registerPreferenceRoutes(app);
  await registerEvalTokenRoutes(app);

  // Phase 05 (Steps 5.1–5.6): Complete Commerce Backend & OpenAPI Contract
  await registerRestaurantRoutes(app);
  await registerDishRoutes(app);
  await registerDeliveryRoutes(app);
  await registerCartRoutes(app);
  await registerOrderRoutes(app);
  await registerDocsRoutes(app);

  // Phase 06 (Step 6.1): Centralized Policy Engine Evaluation & Audit Trail
  await registerPolicyRoutes(app);

  // Phase 08 (Step 8.1): Genie AI Model Integration, Probe & SSE Streaming
  await registerGenieRoutes(app);

  // Phase 10 (Step 10.5): Shared Group Ordering & Host Final Confirmation
  await registerGroupOrderRoutes(app);
  await registerAdminRoutes(app);

  // Unified persistent Node host mounts /mcp alongside /api/* (ADR-007)
  await registerMcpRoute(app);

  return app;
}
