import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { defaultGroupOrderService } from "@twiggy/commerce";
import { requireAuth } from "../plugins/auth";

async function handleCreateGroupOrder(request: FastifyRequest, reply: FastifyReply) {
  const group = await defaultGroupOrderService.createGroup(request.authUser!.userId, request.body);
  return reply.status(201).send(group);
}

async function handleListGroupOrders(request: FastifyRequest, reply: FastifyReply) {
  const res = await defaultGroupOrderService.listUserGroups(request.authUser!.userId);
  return reply.status(200).send(res);
}

async function handleGetInvitePreview(request: FastifyRequest, reply: FastifyReply) {
  const { inviteCode } = request.params as { inviteCode: string };
  const meta = await defaultGroupOrderService.getInviteMetadata(inviteCode);
  return reply.status(200).send(meta);
}

async function handleJoinGroupOrder(request: FastifyRequest, reply: FastifyReply) {
  const group = await defaultGroupOrderService.joinGroup(request.authUser!.userId, request.body);
  return reply.status(200).send(group);
}

async function handleGetGroupOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const group = await defaultGroupOrderService.getGroup(request.authUser!.userId, id);
  return reply.status(200).send(group);
}

async function handleAddGroupOrderItem(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const group = await defaultGroupOrderService.addItem(request.authUser!.userId, id, request.body);
  return reply.status(200).send(group);
}

async function handleUpdateGroupOrderItem(request: FastifyRequest, reply: FastifyReply) {
  const { id, itemId } = request.params as { id: string; itemId: string };
  const group = await defaultGroupOrderService.updateItem(
    request.authUser!.userId,
    id,
    itemId,
    request.body,
  );
  return reply.status(200).send(group);
}

async function handleRemoveGroupOrderItem(request: FastifyRequest, reply: FastifyReply) {
  const { id, itemId } = request.params as { id: string; itemId: string };
  const group = await defaultGroupOrderService.removeItem(request.authUser!.userId, id, itemId);
  return reply.status(200).send(group);
}

async function handlePreviewGroupOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const preview = await defaultGroupOrderService.previewGroupOrder(
    request.authUser!.userId,
    id,
    request.body,
  );
  return reply.status(201).send(preview);
}

async function handleConfirmGroupOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const result = await defaultGroupOrderService.confirmGroupOrder(
    request.authUser!.userId,
    id,
    request.body,
  );
  return reply.status(201).send(result);
}

async function handleCancelGroupOrder(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const group = await defaultGroupOrderService.cancelGroupOrder(request.authUser!.userId, id);
  return reply.status(200).send(group);
}

/**
 * Registers Phase 10 · Step 10.5 Group Ordering routes across /api/group-orders & /api/v1/group-orders.
 * Static subpaths (/invite/:inviteCode, /join) are mounted BEFORE /:id.
 */
export async function registerGroupOrderRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/group-orders", `${API_V1_PREFIX}/group-orders`]) {
    app.post(prefix, { preHandler: [requireAuth] }, handleCreateGroupOrder);
    app.get(prefix, { preHandler: [requireAuth] }, handleListGroupOrders);
    app.get(
      `${prefix}/invite/:inviteCode`,
      { preHandler: [requireAuth] },
      handleGetInvitePreview,
    );
    app.post(`${prefix}/join`, { preHandler: [requireAuth] }, handleJoinGroupOrder);
    app.get(`${prefix}/:id`, { preHandler: [requireAuth] }, handleGetGroupOrder);
    app.post(`${prefix}/:id/items`, { preHandler: [requireAuth] }, handleAddGroupOrderItem);
    app.patch(
      `${prefix}/:id/items/:itemId`,
      { preHandler: [requireAuth] },
      handleUpdateGroupOrderItem,
    );
    app.delete(
      `${prefix}/:id/items/:itemId`,
      { preHandler: [requireAuth] },
      handleRemoveGroupOrderItem,
    );
    app.post(`${prefix}/:id/preview`, { preHandler: [requireAuth] }, handlePreviewGroupOrder);
    app.post(`${prefix}/:id/confirm`, { preHandler: [requireAuth] }, handleConfirmGroupOrder);
    app.post(`${prefix}/:id/cancel`, { preHandler: [requireAuth] }, handleCancelGroupOrder);
  }
}
