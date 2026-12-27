import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import {
  addCartItem,
  clearCart,
  pruneIncompatibleCartItems,
  removeCartItem,
  updateCartItemQuantity,
  validateCartForCheckout,
  viewCart,
} from "@twiggy/commerce";
import { requireAuth } from "../plugins/auth";

async function handleViewCart(request: FastifyRequest, reply: FastifyReply) {
  const cart = await viewCart(request.authUser!.userId);
  return reply.status(200).send(cart);
}

async function handleAddCartItem(request: FastifyRequest, reply: FastifyReply) {
  const cart = await addCartItem(request.authUser!.userId, request.body, request.id);
  return reply.status(201).send(cart);
}

async function handleUpdateCartItem(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const cart = await updateCartItemQuantity(request.authUser!.userId, id, request.body);
  return reply.status(200).send(cart);
}

async function handleRemoveCartItem(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const cart = await removeCartItem(request.authUser!.userId, id);
  return reply.status(200).send(cart);
}

async function handleClearCart(request: FastifyRequest, reply: FastifyReply) {
  const cart = await clearCart(request.authUser!.userId);
  return reply.status(200).send(cart);
}

async function handlePruneIncompatibleCart(request: FastifyRequest, reply: FastifyReply) {
  const result = await pruneIncompatibleCartItems(request.authUser!.userId);
  return reply.status(200).send(result);
}

async function handleValidateCart(request: FastifyRequest, reply: FastifyReply) {
  const cart = await validateCartForCheckout(request.authUser!.userId, request.body);
  return reply.status(200).send(cart);
}

/**
 * Registers Step 5.4 Cart endpoints under both /api/cart* and /api/v1/cart*.
 */
export async function registerCartRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/cart", `${API_V1_PREFIX}/cart`]) {
    app.get(prefix, { preHandler: [requireAuth] }, handleViewCart);
    app.delete(prefix, { preHandler: [requireAuth] }, handleClearCart);
    app.post(`${prefix}/items`, { preHandler: [requireAuth] }, handleAddCartItem);
    app.patch(`${prefix}/items/:id`, { preHandler: [requireAuth] }, handleUpdateCartItem);
    app.delete(`${prefix}/items/:id`, { preHandler: [requireAuth] }, handleRemoveCartItem);
    app.post(`${prefix}/validate`, { preHandler: [requireAuth] }, handleValidateCart);
    app.post(
      `${prefix}/prune-incompatible`,
      { preHandler: [requireAuth] },
      handlePruneIncompatibleCart,
    );
  }
}
