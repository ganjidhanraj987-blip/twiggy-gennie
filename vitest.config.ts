import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "tests/unit/**/*.test.ts",
      "tests/integration/**/*.test.ts",
      "tests/security/**/*.test.ts",
    ],
    globals: false,
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["packages/**/src/**/*.ts", "apps/api/src/**/*.ts", "apps/mcp-server/src/**/*.ts"],
    },
  },
  resolve: {
    alias: {
      "@twiggy/contracts": path.resolve(__dirname, "packages/contracts/src/index.ts"),
      "@twiggy/shared/image-library": path.resolve(
        __dirname,
        "packages/shared/src/imageLibrary/index.ts",
      ),
      "@twiggy/shared": path.resolve(__dirname, "packages/shared/src/index.ts"),
      "@twiggy/policy-engine": path.resolve(__dirname, "packages/policy-engine/src/index.ts"),
      "@twiggy/commerce": path.resolve(__dirname, "packages/commerce/src/index.ts"),
      "@twiggy/database": path.resolve(__dirname, "packages/database/src/index.ts"),
      "@twiggy/agent": path.resolve(__dirname, "packages/agent/src/index.ts"),
      "@twiggy/mcp-server": path.resolve(__dirname, "apps/mcp-server/src/index.ts"),
      "@twiggy/evaluation": path.resolve(__dirname, "packages/evaluation/src/index.ts"),
    },
  },
});
