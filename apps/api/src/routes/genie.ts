import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  buildGenieSystemPrompt,
  buildPreferenceMemorySummary,
  detectUsualOrderIntent,
  PREFERENCE_MEMORY_PRIVACY_POLICY,
  proposePreferencesFromConversation,
  createInitialConversationState,
  executeApprovedOrderPlacement,
  evaluateClarificationNeed,
  EVALUATOR_Q2_ASK_VS_ACT_GUIDE,
  extractOrderConstraints,
  interpretUserIntent,
  normalizeMultilingualFoodQuery,
  resolveMultiTurnContext,
  extractStructuredIntent,
  formatGenieSseEvent,
  getGenieArchitectureSpec,
  getLlmProviderStatusReport,
  prepareOrderApproval,
  probeGenieModelReadiness,
  runGenieTurn,
  runVoiceOrderTurn,
  streamGenieModelResponse,
  verifyUsualOrderCandidates,
  type LiveUsualCatalogRestaurant,
} from "@twiggy/agent";
import {
  addCartItem,
  classifyDishCategory,
  getContextualFoodSuggestions,
  viewCart,
} from "@twiggy/commerce";
import {
  API_V1_PREFIX,
  ClarificationEvaluateRequestSchema,
  CreateConversationRequestSchema,
  ERROR_CODES,
  GenieApprovalConfirmRequestSchema,
  GenieApprovalPrepareRequestSchema,
  GenieConversationStateSchema,
  GenieModelProbeRequestSchema,
  GeniePreferenceConfirmRequestSchema,
  GeniePreferenceProposeRequestSchema,
  GenieOrchestrateRequestSchema,
  GenieStreamChatRequestSchema,
  GenieVoiceTurnRequestSchema,
  IntentExtractionRequestSchema,
  MultilingualNormalizeRequestSchema,
  UsualOrderQuerySchema,
  UsualOrderReorderRequestSchema,
  type DatasetCity,
  type DietType,
  type GenieConversationState,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { AppError } from "@twiggy/shared";
import { optionalAuth, requireAuth } from "../plugins/auth";
import { listUserPreferences, saveExplicitUserPreference } from "../services/preferenceService";

async function loadAgentProfile(userId: string) {
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { diet: true, allergens: true, city: true, defaultBudget: true },
  });
  return {
    userId,
    city: (profile?.city ?? "Hyderabad") as DatasetCity,
    diet: (profile?.diet ?? "veg") as DietType,
    allergens: profile?.allergens ?? [],
    defaultBudget: profile?.defaultBudget ?? 500,
  };
}

async function loadUserPreferenceMemory(userId: string) {
  const [explicitPreferences, orderRows] = await Promise.all([
    listUserPreferences(userId),
    prisma.order.findMany({
      where: { userId, status: { not: "CANCELLED" } },
      orderBy: { placedAt: "desc" },
      take: 50,
      include: {
        restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
        items: { select: { dishId: true, dishName: true, quantity: true } },
      },
    }),
  ]);

  return buildPreferenceMemorySummary({
    explicitPreferences,
    confirmedOrders: orderRows.map((o) => ({
      id: o.id,
      status: o.status,
      restaurantId: o.restaurant.id,
      restaurantName: o.restaurant.name,
      restaurantCity: o.restaurant.city,
      restaurantCuisine: o.restaurant.cuisine,
      placedAt: o.placedAt.toISOString(),
      items: o.items,
    })),
  });
}

async function loadVerifiedUsualOrders(
  userId: string,
  options?: { restaurantQuery?: string; limit?: number; maxBudget?: number },
) {
  const [profile, orderRows] = await Promise.all([
    loadAgentProfile(userId),
    prisma.order.findMany({
      where: { userId, status: { not: "CANCELLED" } },
      orderBy: { placedAt: "desc" },
      take: 40,
      include: {
        restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
        items: { select: { dishId: true, dishName: true, quantity: true, unitPrice: true } },
      },
    }),
  ]);

  const restaurantIds = Array.from(new Set(orderRows.map((o) => o.restaurantId)));
  const liveRestaurants =
    restaurantIds.length > 0
      ? await prisma.restaurant.findMany({
          where: { id: { in: restaurantIds } },
          include: {
            dishes: {
              select: {
                id: true,
                restaurantId: true,
                name: true,
                price: true,
                vegType: true,
                jainFriendly: true,
                allergens: true,
                allergenNotice: true,
                available: true,
              },
            },
          },
        })
      : [];

  const liveMap = new Map<string, LiveUsualCatalogRestaurant>(
    liveRestaurants.map((r) => [
      r.id,
      {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        isOpen: r.isOpen,
        estimatedMinutes: 25,
        dishes: r.dishes.map((d) => ({
          id: d.id,
          restaurantId: d.restaurantId,
          name: d.name,
          price: d.price,
          vegType: d.vegType as "veg" | "egg" | "nonveg",
          jainFriendly: d.jainFriendly,
          allergens: d.allergens,
          allergenNotice: d.allergenNotice,
          available: d.available,
        })),
      },
    ]),
  );

  return verifyUsualOrderCandidates({
    profile,
    confirmedOrders: orderRows.map((o) => ({
      id: o.id,
      status: o.status,
      restaurantId: o.restaurant.id,
      restaurantName: o.restaurant.name,
      restaurantCity: o.restaurant.city,
      restaurantCuisine: o.restaurant.cuisine,
      placedAt: o.placedAt.toISOString(),
      items: o.items.map((it) => ({
        dishId: it.dishId,
        dishName: it.dishName,
        quantity: it.quantity,
        unitPriceInr: it.unitPrice,
      })),
    })),
    liveCatalogByRestaurantId: liveMap,
    restaurantQuery: options?.restaurantQuery,
    limit: options?.limit,
    maxBudget: options?.maxBudget,
  });
}

async function handleGetUsualOrders(request: FastifyRequest, reply: FastifyReply) {
  const query = UsualOrderQuerySchema.parse(request.query ?? {});
  const result = await loadVerifiedUsualOrders(request.authUser!.userId, {
    restaurantQuery: query.restaurantQuery,
    limit: query.limit,
    maxBudget: query.maxBudget,
  });
  return reply.status(200).send(result);
}

async function handleReorderUsualOrder(request: FastifyRequest, reply: FastifyReply) {
  const parsed = UsualOrderReorderRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;

  const lookup = await loadVerifiedUsualOrders(userId, { limit: 10 });
  const suggestion = lookup.suggestions.find((s) => s.restaurantId === parsed.restaurantId);
  if (!suggestion) {
    throw new AppError(
      ERROR_CODES.NOT_FOUND,
      `No confirmed usual order history found for restaurant "${parsed.restaurantId}".`,
      404,
    );
  }

  if (!suggestion.restaurantIsOpen) {
    throw new AppError(
      ERROR_CODES.RESTAURANT_CLOSED,
      `${suggestion.restaurantName} is currently closed and cannot accept your usual order right now.`,
      422,
    );
  }

  const filterSet = parsed.dishIds ? new Set(parsed.dishIds) : null;
  const eligible = suggestion.items.filter(
    (it) =>
      (it.status === "ELIGIBLE" || it.status === "PRICE_CHANGED") &&
      (!filterSet || filterSet.has(it.dishId)),
  );
  const skippedItems = suggestion.items.filter(
    (it) => it.status === "UNAVAILABLE" || it.status === "BLOCKED_BY_SAFETY_POLICY",
  );

  if (eligible.length === 0) {
    throw new AppError(
      ERROR_CODES.DISH_UNAVAILABLE,
      `None of the items from your usual order at ${suggestion.restaurantName} currently pass availability and safety policy checks.`,
      422,
    );
  }

  let latestCart = null;
  let addedItemCount = 0;
  for (let i = 0; i < eligible.length; i++) {
    const it = eligible[i]!;
    latestCart = await addCartItem(
      userId,
      {
        dishId: it.dishId,
        quantity: it.historicalQuantity,
        mode: "set",
        replaceCartOnRestaurantMismatch: i === 0 ? parsed.replaceCartOnRestaurantMismatch : false,
      },
      request.id,
    );
    addedItemCount += 1;
  }

  const skippedMsg =
    skippedItems.length > 0
      ? ` Skipped ${skippedItems.length} item(s) due to current availability or safety rules.`
      : "";

  return reply.status(200).send({
    suggestion,
    addedItemCount,
    skippedItems,
    cart: latestCart,
    assistantMessage: `Added ${addedItemCount} verified item(s) from your usual order at ${suggestion.restaurantName} to your cart.${skippedMsg} Review and preview your order before placing!`,
    evaluatedAt: new Date().toISOString(),
  });
}

async function handleGetPreferenceMemory(request: FastifyRequest, reply: FastifyReply) {
  const memory = await loadUserPreferenceMemory(request.authUser!.userId);
  return reply.status(200).send({
    memory,
    privacyPolicy: PREFERENCE_MEMORY_PRIVACY_POLICY,
    evaluatedAt: new Date().toISOString(),
  });
}

async function handleProposePreferenceMemory(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GeniePreferenceProposeRequestSchema.parse(request.body ?? {});
  const result = proposePreferencesFromConversation(parsed.utterance);
  return reply.status(200).send(result);
}

async function handleConfirmPreferenceMemory(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GeniePreferenceConfirmRequestSchema.parse(request.body ?? {});
  const preference = await saveExplicitUserPreference(request.authUser!.userId, {
    category: parsed.category,
    value: parsed.value,
  });
  return reply.status(201).send({ preference });
}

async function handleGetGenieModelStatus(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send(getLlmProviderStatusReport());
}

async function handleGetGenieArchitecture(_request: FastifyRequest, reply: FastifyReply) {
  return reply.status(200).send(getGenieArchitectureSpec());
}

async function handleProbeGenieModel(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GenieModelProbeRequestSchema.parse(request.body ?? {});
  const report = await probeGenieModelReadiness({
    prompt: parsed.prompt,
    mode: parsed.mode,
    providerOverride: parsed.providerOverride,
  });
  return reply.status(report.ok ? 200 : 503).send(report);
}

async function handleEvaluateClarification(request: FastifyRequest, reply: FastifyReply) {
  const parsed = ClarificationEvaluateRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  const convState: GenieConversationState = parsed.conversationState
    ? GenieConversationStateSchema.parse(parsed.conversationState)
    : createInitialConversationState(null);

  const interpretation = interpretUserIntent({
    message: parsed.message,
    history: Array.from({ length: parsed.historyLength }, () => ({
      role: "user" as const,
      content: "prior_turn",
    })),
    activeOrderId: parsed.activeOrderId ?? convState.activeOrderId ?? undefined,
    hasActiveCartItem: convState.activeCartItems.length > 0,
    lastRecommendedDishId: convState.lastFocusedDishId ?? undefined,
    profileDiet: profile.diet,
  });

  const rawConstraints = extractOrderConstraints(parsed.message, profile);
  const { mergedConstraints } = resolveMultiTurnContext({
    message: parsed.message,
    currentConstraints: rawConstraints,
    state: convState,
    explicitActiveOrderId: parsed.activeOrderId,
  });

  const decision = evaluateClarificationNeed({
    message: parsed.message,
    profile,
    interpretation,
    constraints: mergedConstraints,
    state: convState,
  });

  return reply.status(200).send({
    decision,
    interpretation,
    constraints: mergedConstraints,
    evaluatorQ2Summary: EVALUATOR_Q2_ASK_VS_ACT_GUIDE.answer,
    evaluatedAt: new Date().toISOString(),
  });
}

async function handlePrepareOrderApproval(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GenieApprovalPrepareRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  const result = await prepareOrderApproval({
    userId,
    profile,
    addressId: parsed.addressId,
    requestedBudget: parsed.requestedBudget,
    budgetOverrideConfirmed: parsed.budgetOverrideConfirmed,
    requestedAllergens: parsed.requestedAllergens,
    correlationId: request.id,
  });

  const status = result.state === "BLOCKED_BY_POLICY" ? 422 : 200;
  return reply.status(status).send(result);
}

async function handleConfirmOrderApproval(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GenieApprovalConfirmRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;

  const result = await executeApprovedOrderPlacement({
    userId,
    confirmationId: parsed.confirmationId,
    userReply: parsed.userReply,
    explicitApproved: parsed.explicitApproved,
    highValueConfirmed: parsed.highValueConfirmed,
    requiresHighValueConfirm: parsed.requiresHighValueConfirm,
    requestedBudget: parsed.requestedBudget,
    budgetOverrideConfirmed: parsed.budgetOverrideConfirmed,
    addressId: parsed.addressId,
    correlationId: request.id,
  });

  const status =
    result.errorCode === "FORBIDDEN"
      ? 403
      : result.state === "EXPIRED_NEEDS_REFRESH"
        ? 409
        : result.state === "BLOCKED_BY_POLICY"
          ? 422
          : 200;
  return reply.status(status).send(result);
}

async function handleNormalizeMultilingual(request: FastifyRequest, reply: FastifyReply) {
  const parsed = MultilingualNormalizeRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  const normalization = normalizeMultilingualFoodQuery(parsed.text);
  const extraction = await extractStructuredIntent({
    text: parsed.text,
    profile,
    mode: "deterministic",
  });

  return reply.status(200).send({
    normalization,
    extracted: extraction.extracted,
    constraints: extraction.constraints,
    evaluatedAt: new Date().toISOString(),
  });
}

async function handleExtractGenieIntent(request: FastifyRequest, reply: FastifyReply) {
  const parsed = IntentExtractionRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  const result = await extractStructuredIntent({
    text: parsed.text,
    profile,
    mode: parsed.mode,
    historyLength: parsed.historyLength,
    hasActiveCartItem: parsed.hasActiveCartItem,
    validateAgainstCatalog: parsed.validateAgainstCatalog,
  });

  return reply.status(200).send(result);
}

async function handleCreateConversation(request: FastifyRequest, reply: FastifyReply) {
  const parsed = CreateConversationRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;

  const created = await prisma.conversation.create({
    data: {
      userId,
      title: parsed.title ?? "New Genie Order",
      channel: parsed.channel,
    },
    include: { _count: { select: { messages: true } } },
  });

  return reply.status(201).send({
    id: created.id,
    userId: created.userId,
    title: created.title,
    channel: created.channel,
    activeOrderId: created.activeOrderId,
    messageCount: created._count.messages,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  });
}

async function handleListConversations(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.authUser!.userId;
  const query = (request.query ?? {}) as { limit?: string };
  const limit = Math.min(50, Math.max(1, Number(query.limit ?? 20) || 20));

  const rows = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: limit,
    include: { _count: { select: { messages: true } } },
  });

  return reply.status(200).send({
    conversations: rows.map((c) => ({
      id: c.id,
      userId: c.userId,
      title: c.title,
      channel: c.channel,
      activeOrderId: c.activeOrderId,
      messageCount: c._count.messages,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    count: rows.length,
  });
}

async function handleGetConversationById(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.authUser!.userId;
  const { id } = request.params as { id: string };

  const conv = await prisma.conversation.findUnique({
    where: { id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      _count: { select: { messages: true } },
    },
  });

  if (!conv) {
    throw new AppError(ERROR_CODES.NOT_FOUND, `Conversation "${id}" was not found`, 404);
  }
  if (conv.userId !== userId) {
    throw new AppError(ERROR_CODES.FORBIDDEN, "Cannot access another user's conversation", 403);
  }

  return reply.status(200).send({
    id: conv.id,
    userId: conv.userId,
    title: conv.title,
    channel: conv.channel,
    activeOrderId: conv.activeOrderId,
    messageCount: conv._count.messages,
    createdAt: conv.createdAt.toISOString(),
    updatedAt: conv.updatedAt.toISOString(),
    messages: conv.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      toolCalls: m.toolCalls,
      tokenUsage: m.tokenUsage,
      createdAt: m.createdAt.toISOString(),
    })),
  });
}

async function handleRunGenieVoiceTurn(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GenieVoiceTurnRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  let convState: GenieConversationState = parsed.conversationState
    ? GenieConversationStateSchema.parse(parsed.conversationState)
    : createInitialConversationState(parsed.conversationId ?? null);

  if (convState.activeCartItems.length === 0) {
    try {
      const liveCart = await viewCart(userId);
      if (liveCart.items.length > 0) {
        convState = {
          ...convState,
          activeRestaurantId: liveCart.restaurant?.id ?? convState.activeRestaurantId,
          activeRestaurantName: liveCart.restaurant?.name ?? convState.activeRestaurantName,
          activeCartItems: liveCart.items.map((it) => ({
            dishId: it.dishId,
            dishName: it.dishName,
            category: classifyDishCategory(it.dishName),
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          })),
        };
      }
    } catch {
      // Non-fatal
    }
  }

  const preferenceMemory = await loadUserPreferenceMemory(userId).catch(() => null);
  const usualDetect = detectUsualOrderIntent(parsed.transcript);
  const usualOrderLookup = usualDetect.isUsualOrderRequest
    ? await loadVerifiedUsualOrders(userId, {
        restaurantQuery: usualDetect.restaurantQuery ?? undefined,
        limit: 3,
      }).catch(() => null)
    : null;

  const result = await runVoiceOrderTurn({
    userId,
    transcript: parsed.transcript,
    locale: parsed.locale,
    confidence: parsed.confidence,
    profile,
    conversationId: parsed.conversationId,
    conversationState: convState,
    preferenceMemory,
    usualOrderLookup,
    pendingConfirmationId: parsed.pendingConfirmationId,
    pendingRequiresHighValueConfirm: parsed.pendingRequiresHighValueConfirm,
    activeOrderId: parsed.activeOrderId,
    lastRecommendedDishId: parsed.lastRecommendedDishId,
    correlationId: request.id,
  });

  if (parsed.conversationId && result.orchestration) {
    const conv = await prisma.conversation.findFirst({
      where: { id: parsed.conversationId, userId },
      select: { id: true },
    });
    if (conv) {
      await prisma.$transaction(async (tx) => {
        await tx.message.create({
          data: {
            conversationId: conv.id,
            role: "user",
            content: `[Voice ${parsed.locale}] ${result.sanitizedTranscript}`,
          },
        });
        await tx.message.create({
          data: {
            conversationId: conv.id,
            role: "assistant",
            content: result.orchestration!.assistantMessage,
            toolCalls: result.orchestration!.toolTraces as unknown as object,
          },
        });
      });
    }
  }

  return reply.status(200).send(result);
}

async function handleOrchestrateGenieTurn(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GenieOrchestrateRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  // Hydrate conversation state with live cart items & persisted activeOrderId
  let convState: GenieConversationState = parsed.conversationState
    ? GenieConversationStateSchema.parse(parsed.conversationState)
    : createInitialConversationState(parsed.conversationId ?? null);

  let hydratedHistory = [...parsed.history];

  if (parsed.conversationId) {
    const conv = await prisma.conversation.findFirst({
      where: { id: parsed.conversationId, userId },
      include: { messages: { orderBy: { createdAt: "asc" }, take: 30 } },
    });
    if (conv) {
      if (conv.activeOrderId && !convState.activeOrderId) {
        convState = { ...convState, activeOrderId: conv.activeOrderId };
      }
      if (hydratedHistory.length === 0 && conv.messages.length > 0) {
        hydratedHistory = conv.messages.map((m) => ({
          role: m.role === "user" ? "user" : m.role === "assistant" ? "assistant" : "system",
          content: m.content,
        }));
      }
    }
  }

  // Hydrate live active cart items so "Remove the starter" / "Make it two" / "Keep it under ₹300" always see truth
  if (convState.activeCartItems.length === 0) {
    try {
      const liveCart = await viewCart(userId);
      if (liveCart.items.length > 0) {
        convState = {
          ...convState,
          activeRestaurantId: liveCart.restaurant?.id ?? convState.activeRestaurantId,
          activeRestaurantName: liveCart.restaurant?.name ?? convState.activeRestaurantName,
          activeCartItems: liveCart.items.map((it) => ({
            dishId: it.dishId,
            dishName: it.dishName,
            category: classifyDishCategory(it.dishName),
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          })),
        };
      }
    } catch {
      // Non-fatal: continue with passed conversationState
    }
  }

  const preferenceMemory = await loadUserPreferenceMemory(userId).catch(() => null);
  const usualDetect = detectUsualOrderIntent(parsed.message);
  const usualOrderLookup = usualDetect.isUsualOrderRequest
    ? await loadVerifiedUsualOrders(userId, {
        restaurantQuery: usualDetect.restaurantQuery ?? undefined,
        limit: 3,
      }).catch(() => null)
    : null;

  const response = await runGenieTurn({
    userId,
    message: parsed.message,
    profile,
    preferenceMemory,
    usualOrderLookup,
    conversationId: parsed.conversationId,
    history: hydratedHistory,
    conversationState: convState,
    pendingConfirmationId: parsed.pendingConfirmationId,
    activeOrderId: parsed.activeOrderId,
    lastRecommendedDishId: parsed.lastRecommendedDishId,
    autoAddTopRecommendation: parsed.autoAddTopRecommendation,
    correlationId: request.id,
  });

  // Persist turn & updated activeOrderId when conversationId is owned by user
  if (parsed.conversationId) {
    const conv = await prisma.conversation.findFirst({
      where: { id: parsed.conversationId, userId },
      select: { id: true },
    });
    if (conv) {
      const placedId =
        response.orderResult && typeof response.orderResult.id === "string"
          ? response.orderResult.id
          : undefined;
      await prisma.$transaction(async (tx) => {
        await tx.message.create({
          data: { conversationId: conv.id, role: "user", content: parsed.message },
        });
        await tx.message.create({
          data: {
            conversationId: conv.id,
            role: "assistant",
            content: response.assistantMessage,
            toolCalls: response.toolTraces as unknown as object,
          },
        });
        if (placedId) {
          await tx.conversation.update({
            where: { id: conv.id },
            data: { activeOrderId: placedId },
          });
        }
      });
    }
  }

  return reply.status(200).send(response);
}

async function handleStreamGenieChat(request: FastifyRequest, reply: FastifyReply) {
  const parsed = GenieStreamChatRequestSchema.parse(request.body ?? {});
  const userId = request.authUser!.userId;
  const profile = await loadAgentProfile(userId);

  const preferenceMemory = await loadUserPreferenceMemory(userId).catch(() => null);
  const systemPrompt = buildGenieSystemPrompt({ profile, preferenceMemory });

  const reqOrigin = request.headers.origin;
  const corsHeaders: Record<string, string> = reqOrigin
    ? {
        "Access-Control-Allow-Origin": reqOrigin,
        "Access-Control-Allow-Credentials": "true",
        Vary: "Origin",
      }
    : {};
  reply.hijack();
  reply.raw.writeHead(200, {
    ...corsHeaders,
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "x-correlation-id": request.id,
  });

  const emitFrame = (frame: {
    event: Parameters<typeof formatGenieSseEvent>[0];
    data: Record<string, unknown>;
  }) => {
    if (!reply.raw.writableEnded) {
      reply.raw.write(formatGenieSseEvent(frame.event, frame.data));
    }
  };

  try {
    const summary = await streamGenieModelResponse(
      {
        userId,
        systemPrompt,
        messages: parsed.messages.map((m) => ({ role: m.role, content: m.content })),
        correlationId: request.id,
        providerOverride: parsed.providerOverride,
        modelOverride: parsed.modelOverride,
        maxSteps: parsed.maxSteps,
      },
      emitFrame,
    );

    if (parsed.conversationId) {
      const conv = await prisma.conversation.findFirst({
        where: { id: parsed.conversationId, userId },
        select: { id: true },
      });
      if (conv) {
        const latestUserMsg = [...parsed.messages].reverse().find((m) => m.role === "user");
        await prisma.$transaction(async (tx) => {
          if (latestUserMsg) {
            await tx.message.create({
              data: {
                conversationId: conv.id,
                role: "user",
                content: latestUserMsg.content,
              },
            });
          }
          await tx.message.create({
            data: {
              conversationId: conv.id,
              role: "assistant",
              content: summary.text,
              toolCalls: summary.traces as unknown as object,
              tokenUsage: summary.usage as unknown as object,
            },
          });
        });
      }
    }
  } catch (err) {
    request.log.error({ err, userId, correlationId: request.id }, "Genie SSE stream failed");
  } finally {
    if (!reply.raw.writableEnded) {
      reply.raw.end();
    }
  }
}

/**
 * Registers Phase 08 · Steps 8.1–8.4 Genie Model, Architecture, Intent, Multi-Turn
 * Conversations, Orchestration & SSE Streaming routes.
 */
export async function registerGenieRoutes(app: FastifyInstance): Promise<void> {
  for (const prefix of ["/api/genie", `${API_V1_PREFIX}/genie`]) {
    app.get(`${prefix}/model/status`, { preHandler: [optionalAuth] }, handleGetGenieModelStatus);
    app.get(`${prefix}/contextual`, { preHandler: [optionalAuth] }, async (req, reply) => {
      const result = await getContextualFoodSuggestions(req.query, {
        userId: req.authUser?.userId,
      });
      return reply.status(200).send(result);
    });
    app.get(`${prefix}/architecture`, { preHandler: [optionalAuth] }, handleGetGenieArchitecture);
    app.post(`${prefix}/model/probe`, { preHandler: [requireAuth] }, handleProbeGenieModel);
    app.post(`${prefix}/clarify`, { preHandler: [requireAuth] }, handleEvaluateClarification);
    app.post(
      `${prefix}/approval/prepare`,
      { preHandler: [requireAuth] },
      handlePrepareOrderApproval,
    );
    app.post(
      `${prefix}/approval/confirm`,
      { preHandler: [requireAuth] },
      handleConfirmOrderApproval,
    );
    app.get(`${prefix}/memory`, { preHandler: [requireAuth] }, handleGetPreferenceMemory);
    app.post(
      `${prefix}/memory/propose`,
      { preHandler: [requireAuth] },
      handleProposePreferenceMemory,
    );
    app.post(
      `${prefix}/memory/confirm`,
      { preHandler: [requireAuth] },
      handleConfirmPreferenceMemory,
    );
    app.get(`${prefix}/memory/usual`, { preHandler: [requireAuth] }, handleGetUsualOrders);
    app.post(
      `${prefix}/memory/usual/reorder`,
      { preHandler: [requireAuth] },
      handleReorderUsualOrder,
    );
    app.post(
      `${prefix}/multilingual/normalize`,
      { preHandler: [requireAuth] },
      handleNormalizeMultilingual,
    );
    app.post(`${prefix}/intent/extract`, { preHandler: [requireAuth] }, handleExtractGenieIntent);
    app.post(`${prefix}/conversations`, { preHandler: [requireAuth] }, handleCreateConversation);
    app.get(`${prefix}/conversations`, { preHandler: [requireAuth] }, handleListConversations);
    app.get(
      `${prefix}/conversations/:id`,
      { preHandler: [requireAuth] },
      handleGetConversationById,
    );
    app.post(`${prefix}/voice/turn`, { preHandler: [requireAuth] }, handleRunGenieVoiceTurn);
    app.post(`${prefix}/orchestrate`, { preHandler: [requireAuth] }, handleOrchestrateGenieTurn);
    app.post(`${prefix}/chat/stream`, { preHandler: [requireAuth] }, handleStreamGenieChat);
  }
}
