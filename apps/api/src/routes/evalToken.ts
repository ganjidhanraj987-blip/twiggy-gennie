import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { issueEvaluationToken } from "../services/evalTokenService";

const EVAL_TOKEN_RATE_LIMIT = {
  rateLimit: {
    max: 120,
    timeWindow: "1 minute",
  },
};

async function handleIssueEvalToken(request: FastifyRequest, reply: FastifyReply) {
  const payload = await issueEvaluationToken(request.body);
  return reply.status(200).send(payload);
}

/**
 * Registers the exact mandatory competition endpoint:
 *   POST /api/eval/token  (+ /api/v1/eval/token alias)
 * Returns strictly { "token": "..." } accepted by the remote /mcp server.
 */
export async function registerEvalTokenRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/eval/token", { config: EVAL_TOKEN_RATE_LIMIT }, handleIssueEvalToken);
  app.post(`${API_V1_PREFIX}/eval/token`, { config: EVAL_TOKEN_RATE_LIMIT }, handleIssueEvalToken);
}
