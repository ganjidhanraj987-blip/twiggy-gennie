import { describe, expect, it } from "vitest";
import { parseDotEnvContent, parseServerEnv, parseWebEnv } from "@twiggy/shared";

const STRONG_JWT = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
const STRONG_COOKIE = "9f8e7d6c5b4a9f8e7d6c5b4a9f8e7d6c5b4a9f8e7d6c5b4a9f8e7d6c5b4a9f8e";

describe("Step 2.4 — Multi-Environment Separation & Security Guards", () => {
  it("accepts valid local development configuration", () => {
    const env = parseServerEnv({
      NODE_ENV: "development",
      APP_ENV: "development",
      DATABASE_URL: "postgresql://twiggy_dev:twiggy_dev_pass@localhost:5432/twiggy_dev",
      JWT_SECRET: "dev-local-jwt-secret-key-001",
      COOKIE_SECRET: "dev-local-cookie-secret-key-002",
    });
    expect(env.APP_ENV).toBe("development");
    expect(env.DELIVERY_SPEED_KMH).toBe(25);
  });

  it("enforces TLS, HTTPS, distinct secrets, and DB isolation in staging", () => {
    const validStaging = parseServerEnv({
      NODE_ENV: "production",
      APP_ENV: "staging",
      DATABASE_URL: "postgresql://owner:pass@ep-staging.neon.tech/twiggy_staging?sslmode=require",
      JWT_SECRET: STRONG_JWT,
      COOKIE_SECRET: STRONG_COOKIE,
      PUBLIC_API_URL: "https://twiggy-api-staging.up.railway.app",
      PUBLIC_MCP_URL: "https://twiggy-api-staging.up.railway.app/mcp",
    });
    expect(validStaging.APP_ENV).toBe("staging");

    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        APP_ENV: "staging",
        DATABASE_URL: "postgresql://owner:pass@ep-prod.neon.tech/twiggy_prod?sslmode=require",
        JWT_SECRET: STRONG_JWT,
        COOKIE_SECRET: STRONG_COOKIE,
        PUBLIC_API_URL: "https://twiggy-api-staging.up.railway.app",
        PUBLIC_MCP_URL: "https://twiggy-api-staging.up.railway.app/mcp",
      }),
    ).toThrow(/Staging DATABASE_URL/);
  });

  it("blocks production boot if JWT_SECRET equals COOKIE_SECRET or lacks TLS/HTTPS", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        APP_ENV: "production",
        DATABASE_URL: "postgresql://owner:pass@ep-prod.neon.tech/twiggy_prod?sslmode=require",
        JWT_SECRET: STRONG_JWT,
        COOKIE_SECRET: STRONG_JWT,
        PUBLIC_API_URL: "https://twiggy-api.up.railway.app",
        PUBLIC_MCP_URL: "https://twiggy-api.up.railway.app/mcp",
        GOOGLE_GENERATIVE_AI_API_KEY: "real-prod-key-123",
      }),
    ).toThrow(/distinct/);

    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        APP_ENV: "production",
        DATABASE_URL: "postgresql://owner:pass@ep-prod.neon.tech/twiggy_prod",
        JWT_SECRET: STRONG_JWT,
        COOKIE_SECRET: STRONG_COOKIE,
        PUBLIC_API_URL: "https://twiggy-api.up.railway.app",
        PUBLIC_MCP_URL: "https://twiggy-api.up.railway.app/mcp",
        GOOGLE_GENERATIVE_AI_API_KEY: "real-prod-key-123",
      }),
    ).toThrow(/sslmode=require/);
  });

  it("parses .env files with comments and quotes cleanly", () => {
    const parsed = parseDotEnvContent(`
      # comment line
      APP_ENV=staging
      CORS_ORIGIN="https://twiggy-genie-staging.vercel.app"
      PORT=4000
    `);
    expect(parsed).toEqual({
      APP_ENV: "staging",
      CORS_ORIGIN: "https://twiggy-genie-staging.vercel.app",
      PORT: "4000",
    });

    const web = parseWebEnv({
      NEXT_PUBLIC_APP_ENV: "production",
      NEXT_PUBLIC_API_URL: "https://twiggy-api.up.railway.app",
      NEXT_PUBLIC_MCP_URL: "https://twiggy-api.up.railway.app/mcp",
    });
    expect(web.NEXT_PUBLIC_APP_ENV).toBe("production");
  });
});
