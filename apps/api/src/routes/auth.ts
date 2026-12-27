import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX, SESSION_COOKIE_NAME } from "@twiggy/contracts";
import { requireAuth } from "../plugins/auth";
import {
  changeUserPassword,
  issuePersonalMcpBearerToken,
} from "../services/accountSecurityService";
import {
  getClearSessionCookieOptions,
  getSessionCookieOptions,
} from "../services/authSecurity";
import {
  getAuthenticatedUserSummary,
  loginUser,
  registerUser,
} from "../services/authService";

const AUTH_RATE_LIMIT = {
  rateLimit: {
    max: 20,
    timeWindow: "1 minute",
  },
};

const SECURITY_RATE_LIMIT = {
  rateLimit: {
    max: 10,
    timeWindow: "1 minute",
  },
};

async function handleSignup(request: FastifyRequest, reply: FastifyReply) {
  const session = await registerUser(request.body);
  reply.setCookie(SESSION_COOKIE_NAME, session.sessionToken, getSessionCookieOptions());
  return reply.status(201).send({
    user: session.user,
    profileComplete: session.profileComplete,
    token: session.bearerToken,
  });
}

async function handleLogin(request: FastifyRequest, reply: FastifyReply) {
  const session = await loginUser(request.body);
  reply.setCookie(SESSION_COOKIE_NAME, session.sessionToken, getSessionCookieOptions());
  return reply.status(200).send({
    user: session.user,
    profileComplete: session.profileComplete,
    token: session.bearerToken,
  });
}

async function handleLogout(_request: FastifyRequest, reply: FastifyReply) {
  reply.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
  return reply.status(200).send({ success: true as const });
}

async function handleMe(request: FastifyRequest, reply: FastifyReply) {
  const auth = request.authUser!;
  const summary = await getAuthenticatedUserSummary(auth.userId);
  return reply.status(200).send({
    user: summary.user,
    profileComplete: summary.profileComplete,
    authMechanism: auth.authMechanism,
    tokenType: auth.tokenType,
  });
}

async function handleChangePassword(request: FastifyRequest, reply: FastifyReply) {
  const rotated = await changeUserPassword(request.authUser!.userId, request.body);
  reply.setCookie(SESSION_COOKIE_NAME, rotated.sessionToken, getSessionCookieOptions());
  return reply.status(200).send({
    success: true as const,
    token: rotated.bearerToken,
  });
}

async function handleIssueMcpToken(request: FastifyRequest, reply: FastifyReply) {
  const res = await issuePersonalMcpBearerToken(request.authUser!.userId);
  return reply.status(200).send(res);
}

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  // Primary competition routes (/api/auth/*) + versioned aliases (/api/v1/auth/*)
  for (const prefix of ["/api/auth", `${API_V1_PREFIX}/auth`]) {
    app.post(`${prefix}/signup`, { config: AUTH_RATE_LIMIT }, handleSignup);
    app.post(`${prefix}/login`, { config: AUTH_RATE_LIMIT }, handleLogin);
    app.post(`${prefix}/logout`, handleLogout);
    app.get(`${prefix}/me`, { preHandler: [requireAuth] }, handleMe);
    app.post(
      `${prefix}/change-password`,
      { preHandler: [requireAuth], config: SECURITY_RATE_LIMIT },
      handleChangePassword,
    );
    app.post(
      `${prefix}/mcp-token`,
      { preHandler: [requireAuth], config: SECURITY_RATE_LIMIT },
      handleIssueMcpToken,
    );
  }
}
