import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { API_V1_PREFIX } from "@twiggy/contracts";
import { requireAuth } from "../plugins/auth";
import {
  completeUserOnboarding,
  getUserProfile,
  updateUserProfile,
} from "../services/profileService";

async function handleGetProfile(request: FastifyRequest, reply: FastifyReply) {
  const profile = await getUserProfile(request.authUser!.userId);
  return reply.status(200).send(profile);
}

async function handlePatchProfile(request: FastifyRequest, reply: FastifyReply) {
  const result = await updateUserProfile(request.authUser!.userId, request.body);
  return reply.status(200).send(result);
}

async function handleCompleteOnboarding(request: FastifyRequest, reply: FastifyReply) {
  const result = await completeUserOnboarding(request.authUser!.userId, request.body);
  return reply.status(200).send(result);
}

export async function registerProfileRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/profile", `${API_V1_PREFIX}/profile`]) {
    app.get(prefix, { preHandler: [requireAuth] }, handleGetProfile);
    app.patch(prefix, { preHandler: [requireAuth] }, handlePatchProfile);
    app.post(`${prefix}/onboarding`, { preHandler: [requireAuth] }, handleCompleteOnboarding);
  }
}
