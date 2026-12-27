import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import {
  discoverRestaurants,
  getContextualFoodSuggestions,
  getRestaurantById,
  getRestaurantMenu,
} from "@twiggy/commerce";
import { optionalAuth } from "../plugins/auth";

interface RestaurantDetailParams {
  id: string;
}

interface RestaurantDetailQuery {
  lat?: string;
  lng?: string;
}

async function handleContextualSuggestions(request: FastifyRequest, reply: FastifyReply) {
  const result = await getContextualFoodSuggestions(request.query, {
    userId: request.authUser?.userId,
  });
  return reply.status(200).send(result);
}

async function handleDiscoverRestaurants(request: FastifyRequest, reply: FastifyReply) {
  const result = await discoverRestaurants(request.query, {
    userId: request.authUser?.userId,
  });
  return reply.status(200).send(result);
}

async function handleGetRestaurantDetail(
  request: FastifyRequest<{ Params: RestaurantDetailParams; Querystring: RestaurantDetailQuery }>,
  reply: FastifyReply,
) {
  const lat = request.query.lat !== undefined ? Number(request.query.lat) : undefined;
  const lng = request.query.lng !== undefined ? Number(request.query.lng) : undefined;

  const detail = await getRestaurantById(request.params.id, {
    userId: request.authUser?.userId,
    ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}),
  });
  return reply.status(200).send(detail);
}

async function handleGetRestaurantMenu(
  request: FastifyRequest<{ Params: RestaurantDetailParams }>,
  reply: FastifyReply,
) {
  const menu = await getRestaurantMenu(request.params.id, request.query, {
    userId: request.authUser?.userId,
  });
  return reply.status(200).send(menu);
}

/**
 * Registers Step 5.1 & 5.2 Restaurant Discovery, Detail & Menu REST endpoints:
 *   GET /api/restaurants            (+ /api/v1/restaurants)
 *   GET /api/restaurants/:id        (+ /api/v1/restaurants/:id)
 *   GET /api/restaurants/:id/menu   (+ /api/v1/restaurants/:id/menu)
 */
export async function registerRestaurantRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/restaurants", `${API_V1_PREFIX}/restaurants`]) {
    app.get(prefix, { preHandler: [optionalAuth] }, handleDiscoverRestaurants);
    app.get(`${prefix}/contextual`, { preHandler: [optionalAuth] }, handleContextualSuggestions);
    app.get<{ Params: RestaurantDetailParams; Querystring: RestaurantDetailQuery }>(
      `${prefix}/:id`,
      { preHandler: [optionalAuth] },
      handleGetRestaurantDetail,
    );
    app.get<{ Params: RestaurantDetailParams }>(
      `${prefix}/:id/menu`,
      { preHandler: [optionalAuth] },
      handleGetRestaurantMenu,
    );
  }
}
