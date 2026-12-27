import {
  ChangePasswordRequestSchema,
  ERROR_CODES,
  McpTokenResponseSchema,
  type McpTokenResponse,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { AppError } from "@twiggy/shared";
import {
  getJwtExpiresIn,
  hashPassword,
  signAuthToken,
  verifyPassword,
} from "./authSecurity";

export interface PasswordChangeResult {
  success: true;
  sessionToken: string;
  bearerToken: string;
}

/**
 * Changes password for a non-eval customer account:
 *  - Verifies current password via bcryptjs
 *  - Blocks eval-only accounts from password mutation
 *  - Persists new cost-10 bcrypt hash
 *  - Rotates both HTTP-only session token and API Bearer token
 */
export async function changeUserPassword(
  userId: string,
  rawInput: unknown,
): Promise<PasswordChangeResult> {
  const input = ChangePasswordRequestSchema.parse(rawInput);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, passwordHash: true, isEvalUser: true },
  });

  if (!user) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Account not found", 401);
  }

  if (user.isEvalUser) {
    throw new AppError(
      ERROR_CODES.FORBIDDEN,
      "Evaluation-only accounts do not support password login or password changes",
      403,
    );
  }

  const currentValid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!currentValid) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Current password is incorrect", 401);
  }

  const nextHash = await hashPassword(input.newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: nextHash },
  });

  const sessionToken = signAuthToken({
    userId: user.id,
    email: user.email,
    isEvalUser: false,
    tokenType: "session",
  });

  const bearerToken = signAuthToken({
    userId: user.id,
    email: user.email,
    isEvalUser: false,
    tokenType: "bearer",
  });

  return {
    success: true,
    sessionToken,
    bearerToken,
  };
}

/**
 * Issues a dedicated personal MCP Bearer JWT (tokenType: "bearer") so a logged-in user
 * can connect Claude Desktop, Cursor, ChatGPT, or MCP Inspector directly to /mcp
 * without exposing their browser cookie.
 */
export async function issuePersonalMcpBearerToken(userId: string): Promise<McpTokenResponse> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, isEvalUser: true },
  });

  if (!user) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Account not found", 401);
  }

  const expiresIn = getJwtExpiresIn();
  const token = signAuthToken(
    {
      userId: user.id,
      email: user.email,
      isEvalUser: user.isEvalUser,
      tokenType: "bearer",
    },
    undefined,
    expiresIn,
  );

  const mcpUrl = process.env.PUBLIC_MCP_URL ?? "http://localhost:4000/mcp";
  return McpTokenResponseSchema.parse({
    token,
    tokenType: "bearer",
    expiresIn,
    mcpEndpointHint: mcpUrl,
  });
}
