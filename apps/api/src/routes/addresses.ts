import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { requireAuth } from "../plugins/auth";
import {
  createUserAddress,
  deleteUserAddress,
  listUserAddresses,
  setDefaultUserAddress,
  updateUserAddress,
} from "../services/addressService";

interface AddressParams {
  id: string;
}

async function handleListAddresses(request: FastifyRequest, reply: FastifyReply) {
  const addresses = await listUserAddresses(request.authUser!.userId);
  return reply.status(200).send({ addresses });
}

async function handleCreateAddress(request: FastifyRequest, reply: FastifyReply) {
  const result = await createUserAddress(request.authUser!.userId, request.body);
  return reply.status(201).send(result);
}

async function handleUpdateAddress(
  request: FastifyRequest<{ Params: AddressParams }>,
  reply: FastifyReply,
) {
  const result = await updateUserAddress(request.authUser!.userId, request.params.id, request.body);
  return reply.status(200).send(result);
}

async function handleSetDefaultAddress(
  request: FastifyRequest<{ Params: AddressParams }>,
  reply: FastifyReply,
) {
  const result = await setDefaultUserAddress(request.authUser!.userId, request.params.id);
  return reply.status(200).send(result);
}

async function handleDeleteAddress(
  request: FastifyRequest<{ Params: AddressParams }>,
  reply: FastifyReply,
) {
  const result = await deleteUserAddress(request.authUser!.userId, request.params.id);
  return reply.status(200).send(result);
}

export async function registerAddressRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/addresses", `${API_V1_PREFIX}/addresses`]) {
    app.get(prefix, { preHandler: [requireAuth] }, handleListAddresses);
    app.post(prefix, { preHandler: [requireAuth] }, handleCreateAddress);
    app.patch<{ Params: AddressParams }>(
      `${prefix}/:id`,
      { preHandler: [requireAuth] },
      handleUpdateAddress,
    );
    app.post<{ Params: AddressParams }>(
      `${prefix}/:id/default`,
      { preHandler: [requireAuth] },
      handleSetDefaultAddress,
    );
    app.delete<{ Params: AddressParams }>(
      `${prefix}/:id`,
      { preHandler: [requireAuth] },
      handleDeleteAddress,
    );
  }
}
