# Twiggy Genie — Phase 07 · Step 7.5: Remote MCP Security Tests (Phase 07 Sign-Off)

## Overview

Completes **Phase 07 (Remote MCP Server Engineering)** with a dedicated adversarial MCP security test suite (`tests/security/mcp-security.test.ts`), a live remote security audit runner (`apps/mcp-server/src/testing/securityAudit.ts` + `scripts/mcp-security-audit.ts`), hardened Bearer JWT expiration/whitespace checks in `apps/mcp-server/src/auth.ts`, a Developer Centre Security Matrix component (`McpSecurityTestMatrix.tsx`), and full CI enforcement (`pnpm test:security`).

## All 9 Mandatory Security Vectors Tested Over Live Streamable HTTP

|  #   | Attack Vector                                                         | Expected HTTP / MCP Result                                                | Enforcing Production Layer                                            |
| :--: | :-------------------------------------------------------------------- | :------------------------------------------------------------------------ | :-------------------------------------------------------------------- |
| `01` | Missing token                                                         | `401 UNAUTHORIZED` + `WWW-Authenticate: Bearer`                           | `extractBearerToken()` + `sendMcpHttpAuthError()`                     |
| `02` | Invalid / tampered / wrong-secret / `alg=none` / cookie / session JWT | `401 UNAUTHORIZED` (`TOKEN_INVALID`)                                      | `verifyMcpBearerHeader()` (HS256 + `iss`/`aud` + `eval\|bearer` lock) |
| `03` | Expired token                                                         | `401 UNAUTHORIZED` (`TOKEN_EXPIRED`)                                      | `jwt.TokenExpiredError` handling in `auth.ts`                         |
| `04` | User A accessing User B's cart (+ spoofed `userId` param)             | Isolated to User A's cart (`0` items leaked)                              | Per-request `McpServer(authUser.userId)` + Zod strips unknown keys    |
| `05` | User A tracking or cancelling User B's order                          | `403 FORBIDDEN`                                                           | Owner check in `getOrderById()` & `cancelOrder()`                     |
| `06` | Invalid / forged confirmationId & cross-user confirmation theft       | `404 CONFIRMATION_INVALID_OR_EXPIRED` / `403 FORBIDDEN`                   | Backend PostgreSQL lookup + `verifyConfirmationRecord()`              |
| `07` | Reused confirmationId (single-use double-spend replay)                | `409 CONFIRMATION_ALREADY_USED`                                           | `verifyConfirmationRecord()` + atomic `updateMany` + `@unique` FK     |
| `08` | Expired confirmationId (+ cart-modified invalidation)                 | `409 CONFIRMATION_INVALID_OR_EXPIRED` / `409 CART_MODIFIED_AFTER_PREVIEW` | 300s TTL + `cartVersion` + timing-safe SHA-256 `cartHash`             |
| `09` | Invalid tool inputs across all 8 MCP tools                            | `400 VALIDATION_ERROR` (`isError: true`)                                  | Shared Zod `.parse()` before commerce service execution               |

## Adversarial Defense Architecture Diagram

![Step 7.5 MCP Security Tests](assets/step_7_5_mcp_security_tests.png)
