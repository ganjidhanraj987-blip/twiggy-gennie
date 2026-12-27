import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { requireAuth } from "../plugins/auth";
import {
  deleteUserPreference,
  listUserPreferences,
  saveExplicitUserPreference,
} from "../services/preferenceService";

interface PreferenceParams {
  id: string;
}

async function handleListPreferences(request: FastifyRequest, reply: FastifyReply) {
  const preferences = await listUserPreferences(request.authUser!.userId);
  return reply.status(200).send({ preferences });
}

async function handleSavePreference(request: FastifyRequest, reply: FastifyReply) {
  const preference = await saveExplicitUserPreference(request.authUser!.userId, request.body);
  return reply.status(201).send({ preference });
}

async function handleDeletePreference(
  request: FastifyRequest<{ Params: PreferenceParams }>,
  reply: FastifyReply,
) {
  const result = await deleteUserPreference(request.authUser!.userId, request.params.id);
  return reply.status(200).send(result);
}

export async function registerPreferenceRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/preferences", `${API_V1_PREFIX}/preferences`]) {
    app.get(prefix, { preHandler: [requireAuth] }, handleListPreferences);
    app.post(prefix, { preHandler: [requireAuth] }, handleSavePreference);
    app.delete<{ Params: PreferenceParams }>(
      `${prefix}/:id`,
      { preHandler: [requireAuth] },
      handleDeletePreference,
    );
  }
}
