import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { getDishById, listAllDishes, type DishCatalogQueryInput } from "@twiggy/commerce";
import { optionalAuth } from "../plugins/auth";

interface DishParams {
  id: string;
}

interface DishQuery {
  lat?: string;
  lng?: string;
}

async function handleGetDishDetail(
  request: FastifyRequest<{ Params: DishParams; Querystring: DishQuery }>,
  reply: FastifyReply,
) {
  const lat = request.query.lat !== undefined ? Number(request.query.lat) : undefined;
  const lng = request.query.lng !== undefined ? Number(request.query.lng) : undefined;

  const detail = await getDishById(request.params.id, {
    userId: request.authUser?.userId,
    ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}),
  });
  return reply.status(200).send(detail);
}

async function handleListAllDishes(request: FastifyRequest, reply: FastifyReply) {
  const result = await listAllDishes((request.query ?? {}) as DishCatalogQueryInput, {
    userId: request.authUser?.userId,
  });
  return reply.status(200).send(result);
}

export async function registerDishRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/dishes", `${API_V1_PREFIX}/dishes`]) {
    app.get(prefix, { preHandler: [optionalAuth] }, handleListAllDishes);
    app.get<{ Params: DishParams; Querystring: DishQuery }>(
      `${prefix}/:id`,
      { preHandler: [optionalAuth] },
      handleGetDishDetail,
    );
  }
}
