import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { estimateDeliveryForRestaurant } from "@twiggy/commerce";
import { optionalAuth } from "../plugins/auth";

async function handleEstimateDelivery(request: FastifyRequest, reply: FastifyReply) {
  const estimate = await estimateDeliveryForRestaurant(request.query, {
    userId: request.authUser?.userId,
  });
  return reply.status(200).send(estimate);
}

/**
 * Registers Step 5.3 Deterministic Delivery Estimation endpoints:
 *   GET /api/delivery/estimate (+ /api/v1/delivery/estimate)
 */
export async function registerDeliveryRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/delivery", `${API_V1_PREFIX}/delivery`]) {
    app.get(`${prefix}/estimate`, { preHandler: [optionalAuth] }, handleEstimateDelivery);
  }
}
