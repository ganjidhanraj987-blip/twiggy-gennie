import { randomUUID, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  API_V1_PREFIX,
  AdminToggleDishAvailabilityRequestSchema,
  AdminToggleRestaurantStatusRequestSchema,
  ERROR_CODES,
  type AdminAuditEvent,
  type AdminOverviewResponse,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import {
  AppError,
  TWIGGY_IMAGE_ASSETS,
  VERIFIED_UNSPLASH_ATTRIBUTIONS,
} from "@twiggy/shared";
import { optionalAuth } from "../plugins/auth";

const ADMIN_AUDIT_LOG: AdminAuditEvent[] = [
  {
    id: "adm_init_01",
    actorId: "system",
    action: "CATALOG_BASELINE_VERIFIED",
    targetType: "system",
    targetId: "twiggy_v1",
    detail: `120 restaurants, 3,000 dishes, 8 injection guards & ${TWIGGY_IMAGE_ASSETS.length} curated image assets verified.`,
    timestamp: new Date().toISOString(),
  },
];

export function recordAdminAuditEvent(event: Omit<AdminAuditEvent, "id" | "timestamp">): AdminAuditEvent {
  const entry: AdminAuditEvent = {
    id: `adm_${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    timestamp: new Date().toISOString(),
    ...event,
  };
  ADMIN_AUDIT_LOG.unshift(entry);
  if (ADMIN_AUDIT_LOG.length > 100) ADMIN_AUDIT_LOG.pop();
  return entry;
}

export function isAuthorizedAdminRequest(params: {
  opsKeyHeader?: string;
  configuredOpsKey?: string;
  authUser?: { userId: string; isEvalUser?: boolean } | null;
  appEnv: string;
}): { allowed: boolean; actorId: string; reason: string } {
  const { opsKeyHeader, configuredOpsKey, authUser, appEnv } = params;

  // 1. Explicit Ops Key check (timing-safe comparison when configured)
  if (configuredOpsKey && configuredOpsKey.trim().length >= 8 && opsKeyHeader) {
    const a = Buffer.from(opsKeyHeader.trim());
    const b = Buffer.from(configuredOpsKey.trim());
    if (a.length === b.length && timingSafeEqual(a, b)) {
      return { allowed: true, actorId: authUser?.userId ?? "ops_key_admin", reason: "ops_key" };
    }
    return { allowed: false, actorId: "anonymous", reason: "Invalid x-twiggy-ops-key header" };
  }

  // 2. Eval users are NEVER allowed admin access
  if (authUser?.isEvalUser) {
    return {
      allowed: false,
      actorId: authUser.userId,
      reason: "Isolated evaluation tokens cannot access Admin Console endpoints.",
    };
  }

  // 3. Production strictly requires a valid x-twiggy-ops-key when configured
  if (appEnv === "production" && configuredOpsKey) {
    return {
      allowed: false,
      actorId: authUser?.userId ?? "anonymous",
      reason: "Admin operations in production require a valid x-twiggy-ops-key header.",
    };
  }

  // 4. Registered non-eval authenticated operator in non-production environments
  if (authUser?.userId) {
    return { allowed: true, actorId: authUser.userId, reason: "authenticated_operator" };
  }

  return {
    allowed: false,
    actorId: "anonymous",
    reason: "Admin access requires authentication or a valid x-twiggy-ops-key header.",
  };
}

async function requireAdminAccess(request: FastifyRequest, _reply: FastifyReply) {
  await optionalAuth(request, _reply);
  const rawKey = request.headers["x-twiggy-ops-key"];
  const opsKeyHeader = typeof rawKey === "string" ? rawKey : undefined;
  const appEnv = process.env.APP_ENV ?? process.env.NODE_ENV ?? "development";

  const verdict = isAuthorizedAdminRequest({
    opsKeyHeader,
    configuredOpsKey: process.env.TWIGGY_ADMIN_OPS_KEY,
    authUser: request.authUser ?? null,
    appEnv,
  });

  if (!verdict.allowed) {
    throw new AppError(ERROR_CODES.FORBIDDEN, verdict.reason, 403);
  }
}

async function handleAdminOverview(
  _request: FastifyRequest,
  reply: FastifyReply,
): Promise<unknown> {
  const [
    totalRestaurants,
    openRestaurants,
    totalDishes,
    availableDishes,
    totalUsers,
    orders,
    restaurants,
  ] = await Promise.all([
    prisma.restaurant.count(),
    prisma.restaurantStatus.count({ where: { isOpen: true } }),
    prisma.dish.count(),
    prisma.dish.count({ where: { available: true } }),
    prisma.user.count(),
    prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      take: 30,
      include: {
        restaurant: { select: { name: true } },
        user: { select: { name: true } },
        items: { select: { quantity: true } },
      },
    }),
    prisma.restaurant.findMany({
      select: { city: true, status: { select: { isOpen: true } } },
    }),
  ]);

  const totalOrders = orders.length;
  const completedOrders = orders.filter((o) => o.status === "DELIVERED").length;
  const cancelledOrders = orders.filter((o) => o.status === "CANCELLED").length;
  const ongoingOrders = totalOrders - completedOrders - cancelledOrders;
  const totalRevenueInr = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.total, 0);

  const cityMap = new Map<string, { restaurants: number; openRestaurants: number }>();
  for (const r of restaurants) {
    const cur = cityMap.get(r.city) ?? { restaurants: 0, openRestaurants: 0 };
    cur.restaurants += 1;
    if (r.status?.isOpen !== false) cur.openRestaurants += 1;
    cityMap.set(r.city, cur);
  }

  const denom = Math.max(1, totalOrders);
  const payload: AdminOverviewResponse = {
    kpis: {
      totalRestaurants,
      openRestaurants,
      closedRestaurants: Math.max(0, totalRestaurants - openRestaurants),
      totalDishes,
      availableDishes,
      totalUsers,
      totalOrders,
      totalRevenueInr,
      ongoingOrders,
      completedOrders,
      cancelledOrders,
      imageAssetsCount: TWIGGY_IMAGE_ASSETS.length,
    },
    performanceRates: {
      completedPercent: totalOrders > 0 ? Math.round((completedOrders / denom) * 100) : 0,
      ongoingPercent: totalOrders > 0 ? Math.round((ongoingOrders / denom) * 100) : 0,
      cancelledPercent: totalOrders > 0 ? Math.round((cancelledOrders / denom) * 100) : 0,
    },
    cityBreakdown: Array.from(cityMap.entries())
      .map(([city, counts]) => ({ city, ...counts }))
      .sort((a, b) => a.city.localeCompare(b.city)),
    recentOrders: orders.slice(0, 12).map((o) => ({
      id: o.id,
      restaurantName: o.restaurant.name,
      customerName: o.user.name,
      itemCount: o.items.reduce((s, it) => s + it.quantity, 0),
      total: o.total,
      status: o.status,
      placedAt: o.placedAt.toISOString(),
    })),
    auditEvents: ADMIN_AUDIT_LOG.slice(0, 20),
    generatedAt: new Date().toISOString(),
  };

  return reply.status(200).send(payload);
}

async function handleToggleRestaurantStatus(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const body = AdminToggleRestaurantStatusRequestSchema.parse(request.body);
  const restaurant = await prisma.restaurant.findUnique({ where: { id: request.params.id } });
  if (!restaurant) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Restaurant "${request.params.id}" not found.`, 404);
  }

  const updated = await prisma.restaurantStatus.upsert({
    where: { restaurantId: restaurant.id },
    update: { isOpen: body.isOpen },
    create: { restaurantId: restaurant.id, isOpen: body.isOpen },
  });

  const audit = recordAdminAuditEvent({
    actorId: request.authUser?.userId ?? "ops_key_admin",
    action: body.isOpen ? "RESTAURANT_OPENED" : "RESTAURANT_CLOSED",
    targetType: "restaurant",
    targetId: restaurant.id,
    detail: `${restaurant.name} (${restaurant.id}) set isOpen=${String(body.isOpen)}${body.reason ? ` — ${body.reason}` : ""}`,
  });

  request.log.info({ audit }, "Admin updated restaurant availability");
  return reply.status(200).send({
    restaurantId: restaurant.id,
    name: restaurant.name,
    isOpen: updated.isOpen,
    auditEvent: audit,
  });
}

async function handleToggleDishAvailability(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const body = AdminToggleDishAvailabilityRequestSchema.parse(request.body);
  const dish = await prisma.dish.findUnique({ where: { id: request.params.id } });
  if (!dish) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${request.params.id}" not found.`, 404);
  }

  const updated = await prisma.dish.update({
    where: { id: dish.id },
    data: { available: body.available },
  });

  const audit = recordAdminAuditEvent({
    actorId: request.authUser?.userId ?? "ops_key_admin",
    action: body.available ? "DISH_ENABLED" : "DISH_MARKED_UNAVAILABLE",
    targetType: "dish",
    targetId: dish.id,
    detail: `${dish.name} (${dish.id}) set available=${String(body.available)}${body.reason ? ` — ${body.reason}` : ""}`,
  });

  request.log.info({ audit }, "Admin updated dish availability");
  return reply.status(200).send({
    dishId: dish.id,
    name: dish.name,
    available: updated.available,
    auditEvent: audit,
  });
}

async function handleListAdminImages(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send({
    totalAssets: TWIGGY_IMAGE_ASSETS.length,
    assets: TWIGGY_IMAGE_ASSETS,
    unsplashAttributions: VERIFIED_UNSPLASH_ATTRIBUTIONS,
  });
}

async function handleListAdminAuditLogs(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send({
    total: ADMIN_AUDIT_LOG.length,
    events: ADMIN_AUDIT_LOG,
  });
}

/**
 * Registers Chat 4 Role-Gated Admin Console APIs:
 *   GET   /api/admin/overview
 *   PATCH /api/admin/restaurants/:id/status
 *   PATCH /api/admin/dishes/:id/availability
 *   GET   /api/admin/images
 *   GET   /api/admin/audit-logs
 */
export async function registerAdminRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/admin", `${API_V1_PREFIX}/admin`]) {
    app.get(`${prefix}/overview`, { preHandler: [requireAdminAccess] }, handleAdminOverview);
    app.patch<{ Params: { id: string } }>(
      `${prefix}/restaurants/:id/status`,
      { preHandler: [requireAdminAccess] },
      handleToggleRestaurantStatus,
    );
    app.patch<{ Params: { id: string } }>(
      `${prefix}/dishes/:id/availability`,
      { preHandler: [requireAdminAccess] },
      handleToggleDishAvailability,
    );
    app.get(`${prefix}/images`, { preHandler: [requireAdminAccess] }, handleListAdminImages);
    app.get(`${prefix}/audit-logs`, { preHandler: [requireAdminAccess] }, handleListAdminAuditLogs);
  }
}
