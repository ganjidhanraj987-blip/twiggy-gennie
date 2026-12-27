import { prisma } from "@twiggy/database";
import { assertProductionStartupConfig } from "@twiggy/shared";
import { buildApiApp } from "./app";

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "0.0.0.0";

// Fail fast in production if any secret, DB TLS, CORS, LLM key, or MCP URL is invalid
assertProductionStartupConfig(process.env);

const app = await buildApiApp();

// Tune persistent Node HTTP server for long-lived SSE (/api/orders/stream, /api/genie/chat/stream)
// and Streamable HTTP Remote MCP (/mcp) behind Railway / Render / Fly.io load balancers.
app.server.keepAliveTimeout = 65_000;
app.server.headersTimeout = 66_000;
app.server.requestTimeout = 0;

await app.listen({ port, host });
app.log.info(
  {
    port,
    host,
    env: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
    mcpPath: "/mcp",
  },
  "Twiggy Genie Commerce API + Remote MCP Server listening",
);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, "Graceful shutdown initiated");
  try {
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, "Error during graceful shutdown");
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  app.log.fatal({ reason }, "Unhandled promise rejection in twiggy-api");
});

process.on("uncaughtException", (err) => {
  app.log.fatal({ err }, "Uncaught exception in twiggy-api");
  void shutdown("uncaughtException");
});
