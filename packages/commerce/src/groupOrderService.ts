import crypto from "node:crypto";
import {
  AddGroupOrderItemRequestSchema,
  DEFAULT_CONFIRMATION_TTL_SECONDS,
  ConfirmGroupOrderRequestSchema,
  CreateGroupOrderRequestSchema,
  DEFAULT_GROUP_INVITE_TTL_MINUTES,
  DEFAULT_GROUP_MAX_PARTICIPANTS,
  ERROR_CODES,
  HIGH_VALUE_ORDER_THRESHOLD_INR,
  JoinGroupOrderRequestSchema,
  PreviewGroupOrderRequestSchema,
  UpdateGroupOrderItemRequestSchema,
  type DietType,
  type DishVegType,
  type GroupOrderItemView,
  type GroupOrderPreviewView,
  type GroupOrderStatus,
  type GroupOrderView,
  type GroupParticipantRole,
  type GroupParticipantView,
  type OrderView,
} from "@twiggy/contracts";
import { prisma } from "@twiggy/database";
import { assertDishAllowedForUser, validateRestaurantAvailability } from "@twiggy/policy-engine";
import { AppError, computeCartHash } from "@twiggy/shared";
import { calculateCartTotals } from "./cartService";
import { liveOrderEventBus } from "./liveOrderEventBus";

export interface GroupActorProfile {
  userId: string;
  name: string;
  city: string;
  diet: DietType;
  allergens: string[];
  defaultBudget: number;
  defaultDeliveryAddress?: string;
}

export interface GroupCatalogRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  isOpen: boolean;
  estimatedMinutes: number;
}

export interface GroupCatalogDish {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  vegType: DishVegType;
  jainFriendly: boolean;
  allergens: string[];
  allergenNotice: string;
  prepMinutes: number;
  available: boolean;
}

export interface GroupOrderDependencies {
  loadUserProfile: (userId: string) => Promise<GroupActorProfile>;
  loadRestaurant: (restaurantId: string) => Promise<GroupCatalogRestaurant | null>;
  loadDish: (dishId: string) => Promise<GroupCatalogDish | null>;
  createPlacedOrder?: (params: {
    group: GroupOrderView;
    preview: GroupOrderPreviewView;
    hostUserId: string;
  }) => Promise<OrderView>;
}

interface StoredGroupParticipant {
  userId: string;
  name: string;
  role: GroupParticipantRole;
  diet: DietType;
  allergens: string[];
  joinedAt: string;
}

interface StoredGroupItem {
  id: string;
  participantUserId: string;
  participantName: string;
  dishId: string;
  dishName: string;
  vegType: DishVegType;
  jainFriendly: boolean;
  allergens: string[];
  allergenNotice: string;
  unitPrice: number;
  quantity: number;
  note: string | null;
  addedAt: string;
}

interface StoredGroupConfirmation {
  confirmationId: string;
  groupId: string;
  hostUserId: string;
  groupVersion: number;
  cartHash: string;
  deliveryAddress: string;
  expiresAtMs: number;
  used: boolean;
  preview: GroupOrderPreviewView;
}

interface StoredGroupRecord {
  id: string;
  title: string;
  inviteCode: string;
  status: GroupOrderStatus;
  hostUserId: string;
  hostName: string;
  restaurant: GroupCatalogRestaurant;
  maxParticipants: number;
  perParticipantBudgetInr: number | null;
  version: number;
  participants: Map<string, StoredGroupParticipant>;
  items: StoredGroupItem[];
  activeConfirmation: StoredGroupConfirmation | null;
  placedOrderId: string | null;
  expiresAtMs: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Computes deterministic proportional per-participant shares of the shared group cart
 * (so sum of participant shares === server-calculated grand total).
 */
export function computeGroupParticipantSplits(params: {
  participants: readonly StoredGroupParticipant[];
  items: readonly StoredGroupItem[];
  grandTotalInr: number;
  subtotalInr: number;
}): Array<{
  userId: string;
  name: string;
  itemCount: number;
  subtotalInr: number;
  estimatedShareInr: number;
}> {
  const byUser = new Map<string, { itemCount: number; subtotalInr: number }>();
  for (const it of params.items) {
    const cur = byUser.get(it.participantUserId) ?? { itemCount: 0, subtotalInr: 0 };
    cur.itemCount += it.quantity;
    cur.subtotalInr += it.unitPrice * it.quantity;
    byUser.set(it.participantUserId, cur);
  }

  const extraFees = Math.max(0, params.grandTotalInr - params.subtotalInr);
  const splits = params.participants.map((p) => {
    const agg = byUser.get(p.userId) ?? { itemCount: 0, subtotalInr: 0 };
    const ratio = params.subtotalInr > 0 ? agg.subtotalInr / params.subtotalInr : 0;
    const share = agg.subtotalInr > 0 ? agg.subtotalInr + Math.floor(extraFees * ratio) : 0;
    return {
      userId: p.userId,
      name: p.name,
      itemCount: agg.itemCount,
      subtotalInr: agg.subtotalInr,
      estimatedShareInr: share,
    };
  });

  // Assign any rounding remainder (1–2 INR) to the highest-subtotal active contributor so totals reconcile exactly
  const assignedSum = splits.reduce((s, r) => s + r.estimatedShareInr, 0);
  const remainder = params.grandTotalInr - assignedSum;
  if (remainder > 0 && params.subtotalInr > 0) {
    const top = [...splits]
      .filter((s) => s.subtotalInr > 0)
      .sort((a, b) => b.subtotalInr - a.subtotalInr)[0];
    if (top) top.estimatedShareInr += remainder;
  }

  return splits;
}

function buildGroupCartHash(rec: StoredGroupRecord): string {
  const pricing = calculateCartTotals(
    rec.items.map((it) => ({ unitPrice: it.unitPrice, quantity: it.quantity })),
  );
  const sorted = [...rec.items]
    .sort((a, b) =>
      `${a.participantUserId}:${a.dishId}`.localeCompare(`${b.participantUserId}:${b.dishId}`),
    )
    .map((it) => ({
      dishId: `${it.participantUserId}:${it.dishId}`,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    }));
  return computeCartHash({
    userId: rec.hostUserId,
    restaurantId: rec.restaurant.id,
    cartVersion: rec.version,
    items: sorted,
    total: pricing.total,
  });
}

function toGroupOrderView(rec: StoredGroupRecord, nowMs = Date.now()): GroupOrderView {
  const pricing = calculateCartTotals(
    rec.items.map((it) => ({ unitPrice: it.unitPrice, quantity: it.quantity })),
  );
  const participantList = [...rec.participants.values()];
  const splits = computeGroupParticipantSplits({
    participants: participantList,
    items: rec.items,
    grandTotalInr: pricing.total,
    subtotalInr: pricing.subtotal,
  });
  const splitMap = new Map(splits.map((s) => [s.userId, s]));

  const participants: GroupParticipantView[] = participantList.map((p) => {
    const sp = splitMap.get(p.userId);
    return {
      userId: p.userId,
      name: p.name,
      role: p.role,
      diet: p.diet,
      allergens: [...p.allergens],
      joinedAt: p.joinedAt,
      itemCount: sp?.itemCount ?? 0,
      subtotalInr: sp?.subtotalInr ?? 0,
      estimatedShareInr: sp?.estimatedShareInr ?? 0,
    };
  });

  const items: GroupOrderItemView[] = rec.items.map((it) => ({
    id: it.id,
    participantUserId: it.participantUserId,
    participantName: it.participantName,
    dishId: it.dishId,
    dishName: it.dishName,
    vegType: it.vegType,
    jainFriendly: it.jainFriendly,
    allergens: [...it.allergens],
    allergenNotice: it.allergenNotice,
    unitPrice: it.unitPrice,
    quantity: it.quantity,
    lineTotal: it.unitPrice * it.quantity,
    note: it.note,
    addedAt: it.addedAt,
  }));

  const activeConf =
    rec.activeConfirmation &&
    !rec.activeConfirmation.used &&
    rec.activeConfirmation.expiresAtMs > nowMs &&
    rec.activeConfirmation.groupVersion === rec.version
      ? rec.activeConfirmation.preview
      : null;

  return {
    id: rec.id,
    title: rec.title,
    inviteCode: rec.inviteCode,
    invitePath: `/group/${rec.inviteCode}`,
    status: rec.status,
    hostUserId: rec.hostUserId,
    hostName: rec.hostName,
    restaurant: { ...rec.restaurant },
    maxParticipants: rec.maxParticipants,
    perParticipantBudgetInr: rec.perParticipantBudgetInr,
    version: rec.version,
    cartHash: buildGroupCartHash(rec),
    participants,
    items,
    totalUnits: rec.items.reduce((sum, it) => sum + it.quantity, 0),
    pricing,
    activePreview: activeConf,
    placedOrderId: rec.placedOrderId,
    expiresAt: new Date(rec.expiresAtMs).toISOString(),
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

const defaultPrismaGroupDeps: GroupOrderDependencies = {
  async loadUserProfile(userId: string): Promise<GroupActorProfile> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 1 },
      },
    });
    if (!user) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "User not found", 404);
    }
    const defAddr = user.addresses[0];
    return {
      userId: user.id,
      name: user.name,
      city: user.profile?.city ?? "Bengaluru",
      diet: (user.profile?.diet ?? "veg") as DietType,
      allergens: user.profile?.allergens ?? [],
      defaultBudget: user.profile?.defaultBudget ?? 500,
      defaultDeliveryAddress: defAddr
        ? `${defAddr.line1}${defAddr.line2 ? `, ${defAddr.line2}` : ""}, ${defAddr.city}`
        : `${user.profile?.city ?? "Bengaluru"} Center`,
    };
  },
  async loadRestaurant(restaurantId: string): Promise<GroupCatalogRestaurant | null> {
    const r = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      isOpen: r.isOpen,
      estimatedMinutes: 28,
    };
  },
  async loadDish(dishId: string): Promise<GroupCatalogDish | null> {
    const d = await prisma.dish.findUnique({ where: { id: dishId } });
    if (!d) return null;
    return {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      price: d.price,
      vegType: d.vegType as DishVegType,
      jainFriendly: d.jainFriendly,
      allergens: d.allergens,
      allergenNotice: d.allergenNotice,
      prepMinutes: d.prepMinutes,
      available: d.available,
    };
  },
  async createPlacedOrder({ group, preview, hostUserId }): Promise<OrderView> {
    const now = new Date();
    const orderId = `ord_grp_${crypto.randomBytes(6).toString("hex")}`;
    const orderView: OrderView = {
      id: orderId,
      userId: hostUserId,
      confirmationId: preview.confirmationId,
      status: "PLACED",
      isCancellable: true,
      restaurant: {
        id: group.restaurant.id,
        name: group.restaurant.name,
        city: group.restaurant.city,
      },
      subtotal: preview.pricing.subtotal,
      deliveryFee: preview.pricing.deliveryFee,
      taxAmount: preview.pricing.taxAmount,
      total: preview.pricing.total,
      estimatedMinutes: group.restaurant.estimatedMinutes,
      deliveryAddress: preview.deliveryAddress,
      placedAt: now.toISOString(),
      cancelledAt: null,
      cancelReason: null,
      items: group.items.map((it) => ({
        id: `oi_${it.id}`,
        dishId: it.dishId,
        dishName: `${it.dishName} (${it.participantName})`,
        vegType: it.vegType,
        allergensSnapshot: [...it.allergens],
        unitPrice: it.unitPrice,
        quantity: it.quantity,
        lineTotal: it.lineTotal,
      })),
      statusEvents: [
        {
          id: `ev_${orderId}_placed`,
          status: "PLACED",
          timestamp: now.toISOString(),
          source: "group_checkout",
          note: `Group order "${group.title}" (${group.participants.length} participants) confirmed by host ${group.hostName}.`,
        },
      ],
    };
    liveOrderEventBus.publishOrderUpdate({
      order: orderView,
      previousStatus: null,
      source: "group_checkout",
    });
    return orderView;
  },
};

/**
 * Step 10.5 — Group Ordering Service.
 * Enforces:
 *  - Shareable unguessable invite codes
 *  - Participant membership authorization (non-members blocked with 403)
 *  - Per-participant PolicyEngine dietary & allergen validation on every addition
 *  - Per-item ownership (participants edit/remove ONLY their own items; Host may moderate)
 *  - Host-ONLY final preview, confirmation & cancellation (403 for non-host participants)
 *  - Backend expiring single-use confirmationId + SHA-256 cartHash + >₹2,000 high-value lock
 */
export class GroupOrderService {
  private readonly byId = new Map<string, StoredGroupRecord>();
  private readonly byInviteCode = new Map<string, string>();
  private readonly deps: GroupOrderDependencies;

  constructor(deps: Partial<GroupOrderDependencies> = {}) {
    this.deps = { ...defaultPrismaGroupDeps, ...deps };
  }

  private getMutableRecordOrThrow(groupId: string, nowMs = Date.now()): StoredGroupRecord {
    const rec = this.byId.get(groupId);
    if (!rec) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Group order "${groupId}" was not found.`, 404);
    }
    if (rec.status === "OPEN" && rec.expiresAtMs <= nowMs) {
      rec.status = "EXPIRED";
    }
    return rec;
  }

  private assertMember(rec: StoredGroupRecord, userId: string): StoredGroupParticipant {
    const member = rec.participants.get(userId);
    if (!member) {
      throw new AppError(
        ERROR_CODES.FORBIDDEN,
        "You are not an authorized participant of this group order.",
        403,
      );
    }
    return member;
  }

  private assertHost(rec: StoredGroupRecord, userId: string): void {
    if (rec.hostUserId !== userId) {
      throw new AppError(
        ERROR_CODES.FORBIDDEN,
        "Only the group order host is authorized to preview, confirm, or cancel this group order.",
        403,
        { code: "GROUP_HOST_ONLY_ACTION" },
      );
    }
  }

  private assertOpenForEdits(rec: StoredGroupRecord): void {
    if (rec.status !== "OPEN" && rec.status !== "LOCKED_FOR_CONFIRMATION") {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        `Group order is "${rec.status}" and can no longer be modified.`,
        409,
      );
    }
  }

  public async createGroup(hostUserId: string, rawInput: unknown): Promise<GroupOrderView> {
    const input = CreateGroupOrderRequestSchema.parse(rawInput ?? {});
    const [host, restaurant] = await Promise.all([
      this.deps.loadUserProfile(hostUserId),
      this.deps.loadRestaurant(input.restaurantId),
    ]);

    if (!restaurant) {
      throw new AppError(
        ERROR_CODES.NOT_FOUND,
        `Restaurant "${input.restaurantId}" was not found.`,
        404,
      );
    }

    const avail = validateRestaurantAvailability(restaurant);
    if (!avail.allowed) {
      throw new AppError(
        ERROR_CODES.RESTAURANT_CLOSED,
        avail.reason ?? `${restaurant.name} is currently closed.`,
        422,
      );
    }

    const now = new Date();
    const id = `grp_${crypto.randomBytes(6).toString("hex")}`;
    const inviteCode = `grp_inv_${crypto.randomBytes(8).toString("hex")}`;
    const ttlMinutes = input.expiresInMinutes ?? DEFAULT_GROUP_INVITE_TTL_MINUTES;

    const participants = new Map<string, StoredGroupParticipant>();
    participants.set(host.userId, {
      userId: host.userId,
      name: host.name,
      role: "HOST",
      diet: host.diet,
      allergens: [...host.allergens],
      joinedAt: now.toISOString(),
    });

    const record: StoredGroupRecord = {
      id,
      title: input.title ?? `${host.name}'s ${restaurant.name} Group`,
      inviteCode,
      status: "OPEN",
      hostUserId: host.userId,
      hostName: host.name,
      restaurant,
      maxParticipants: input.maxParticipants ?? DEFAULT_GROUP_MAX_PARTICIPANTS,
      perParticipantBudgetInr: input.perParticipantBudgetInr ?? null,
      version: 1,
      participants,
      items: [],
      activeConfirmation: null,
      placedOrderId: null,
      expiresAtMs: now.getTime() + ttlMinutes * 60_000,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.byId.set(id, record);
    this.byInviteCode.set(inviteCode, id);
    return toGroupOrderView(record, now.getTime());
  }

  public async getInviteMetadata(inviteCode: string): Promise<{
    groupId: string;
    title: string;
    inviteCode: string;
    status: GroupOrderStatus;
    hostName: string;
    restaurant: GroupCatalogRestaurant;
    participantCount: number;
    maxParticipants: number;
    expiresAt: string;
  }> {
    const groupId = this.byInviteCode.get(inviteCode);
    if (!groupId) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Invalid or unknown group invite code.", 404);
    }
    const rec = this.getMutableRecordOrThrow(groupId);
    if (rec.status === "EXPIRED") {
      throw new AppError(ERROR_CODES.CONFLICT, "This group invite has expired.", 410);
    }
    return {
      groupId: rec.id,
      title: rec.title,
      inviteCode: rec.inviteCode,
      status: rec.status,
      hostName: rec.hostName,
      restaurant: { ...rec.restaurant },
      participantCount: rec.participants.size,
      maxParticipants: rec.maxParticipants,
      expiresAt: new Date(rec.expiresAtMs).toISOString(),
    };
  }

  public async joinGroup(userId: string, rawInput: unknown): Promise<GroupOrderView> {
    const input = JoinGroupOrderRequestSchema.parse(rawInput ?? {});
    const groupId = this.byInviteCode.get(input.inviteCode);
    if (!groupId) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Invalid or unknown group invite code.", 404);
    }

    const rec = this.getMutableRecordOrThrow(groupId);
    if (rec.status === "EXPIRED") {
      throw new AppError(ERROR_CODES.CONFLICT, "This group invite has expired.", 410);
    }
    if (rec.status !== "OPEN") {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        `Cannot join group order while status is "${rec.status}".`,
        409,
      );
    }

    // Idempotent join for already-enrolled members
    if (rec.participants.has(userId)) {
      return toGroupOrderView(rec);
    }

    if (rec.participants.size >= rec.maxParticipants) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        `Group order has reached its maximum of ${rec.maxParticipants} participants.`,
        409,
      );
    }

    const actor = await this.deps.loadUserProfile(userId);
    rec.participants.set(actor.userId, {
      userId: actor.userId,
      name: actor.name,
      role: "PARTICIPANT",
      diet: actor.diet,
      allergens: [...actor.allergens],
      joinedAt: new Date().toISOString(),
    });
    rec.updatedAt = new Date().toISOString();
    return toGroupOrderView(rec);
  }

  public async getGroup(userId: string, groupId: string): Promise<GroupOrderView> {
    const rec = this.getMutableRecordOrThrow(groupId);
    this.assertMember(rec, userId);
    return toGroupOrderView(rec);
  }

  public async listUserGroups(
    userId: string,
  ): Promise<{ groups: GroupOrderView[]; count: number }> {
    const groups: GroupOrderView[] = [];
    const nowMs = Date.now();
    for (const rec of this.byId.values()) {
      if (rec.status === "OPEN" && rec.expiresAtMs <= nowMs) {
        rec.status = "EXPIRED";
      }
      if (rec.participants.has(userId)) {
        groups.push(toGroupOrderView(rec, nowMs));
      }
    }
    groups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { groups, count: groups.length };
  }

  public async addItem(
    userId: string,
    groupId: string,
    rawInput: unknown,
  ): Promise<GroupOrderView> {
    const input = AddGroupOrderItemRequestSchema.parse(rawInput ?? {});
    const rec = this.getMutableRecordOrThrow(groupId);
    const member = this.assertMember(rec, userId);
    this.assertOpenForEdits(rec);

    const [freshActor, dish, freshRest] = await Promise.all([
      this.deps.loadUserProfile(userId),
      this.deps.loadDish(input.dishId),
      this.deps.loadRestaurant(rec.restaurant.id),
    ]);

    if (!dish) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Dish "${input.dishId}" was not found.`, 404);
    }
    if (dish.restaurantId !== rec.restaurant.id) {
      throw new AppError(
        ERROR_CODES.DIFFERENT_RESTAURANT_CONFLICT,
        `All group items must belong to ${rec.restaurant.name} (${rec.restaurant.id}).`,
        409,
      );
    }

    // Re-sync participant's live safety profile and run FULL backend PolicyEngine validation!
    member.diet = freshActor.diet;
    member.allergens = [...freshActor.allergens];

    assertDishAllowedForUser(
      {
        userId: freshActor.userId,
        diet: freshActor.diet,
        allergens: freshActor.allergens,
        defaultBudget: freshActor.defaultBudget,
      },
      freshRest ?? rec.restaurant,
      {
        id: dish.id,
        name: dish.name,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
        available: dish.available,
        price: dish.price,
      },
      { quantity: input.quantity },
    );

    // Optional per-participant budget cap check
    if (rec.perParticipantBudgetInr !== null) {
      const currentOwnSubtotal = rec.items
        .filter((it) => it.participantUserId === userId)
        .reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      const projectedOwnSubtotal = currentOwnSubtotal + dish.price * input.quantity;
      if (projectedOwnSubtotal > rec.perParticipantBudgetInr) {
        throw new AppError(
          ERROR_CODES.POLICY_BUDGET_EXCEEDED,
          `Adding ${dish.name} brings your personal group total to ₹${projectedOwnSubtotal}, exceeding the ₹${rec.perParticipantBudgetInr} per-participant cap.`,
          422,
        );
      }
    }

    const existing = rec.items.find(
      (it) => it.participantUserId === userId && it.dishId === dish.id,
    );
    if (existing) {
      existing.quantity += input.quantity;
      existing.unitPrice = dish.price;
      if (input.note) existing.note = input.note;
    } else {
      rec.items.push({
        id: `gi_${crypto.randomBytes(5).toString("hex")}`,
        participantUserId: userId,
        participantName: freshActor.name,
        dishId: dish.id,
        dishName: dish.name,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        allergens: [...dish.allergens],
        allergenNotice: dish.allergenNotice,
        unitPrice: dish.price,
        quantity: input.quantity,
        note: input.note ?? null,
        addedAt: new Date().toISOString(),
      });
    }

    // Any cart edit increments version & invalidates stale confirmation preview!
    rec.version += 1;
    rec.status = "OPEN";
    rec.activeConfirmation = null;
    rec.updatedAt = new Date().toISOString();
    return toGroupOrderView(rec);
  }

  public async updateItem(
    userId: string,
    groupId: string,
    itemId: string,
    rawInput: unknown,
  ): Promise<GroupOrderView> {
    const input = UpdateGroupOrderItemRequestSchema.parse(rawInput ?? {});
    const rec = this.getMutableRecordOrThrow(groupId);
    this.assertMember(rec, userId);
    this.assertOpenForEdits(rec);

    const idx = rec.items.findIndex((it) => it.id === itemId);
    if (idx === -1) {
      throw new AppError(ERROR_CODES.NOT_FOUND, `Group item "${itemId}" not found.`, 404);
    }

    const target = rec.items[idx]!;
    // Strict participant authorization: only the item's owner OR the host may edit/remove it!
    if (target.participantUserId !== userId && rec.hostUserId !== userId) {
      throw new AppError(
        ERROR_CODES.FORBIDDEN,
        "Participants can only modify their own items; only the host can moderate other items.",
        403,
      );
    }

    if (input.quantity === 0) {
      rec.items.splice(idx, 1);
    } else {
      target.quantity = input.quantity;
    }

    rec.version += 1;
    rec.status = "OPEN";
    rec.activeConfirmation = null;
    rec.updatedAt = new Date().toISOString();
    return toGroupOrderView(rec);
  }

  public async removeItem(
    userId: string,
    groupId: string,
    itemId: string,
  ): Promise<GroupOrderView> {
    return this.updateItem(userId, groupId, itemId, { quantity: 0 });
  }

  /**
   * Host-only preview generating an expiring, single-use backend `confirmationId`
   * locked to `(hostUserId, groupId, groupVersion, cartHash, grandTotal)`.
   */
  public async previewGroupOrder(
    userId: string,
    groupId: string,
    rawInput?: unknown,
    nowMs = Date.now(),
  ): Promise<GroupOrderPreviewView> {
    const input = PreviewGroupOrderRequestSchema.parse(rawInput ?? {});
    const rec = this.getMutableRecordOrThrow(groupId, nowMs);
    this.assertHost(rec, userId);
    this.assertOpenForEdits(rec);

    if (rec.items.length === 0) {
      throw new AppError(
        ERROR_CODES.EMPTY_CART,
        "Cannot preview an empty group cart. Ask participants to add dishes first.",
        422,
      );
    }

    const [hostProfile, freshRest] = await Promise.all([
      this.deps.loadUserProfile(userId),
      this.deps.loadRestaurant(rec.restaurant.id),
    ]);

    const liveRest = freshRest ?? rec.restaurant;
    rec.restaurant = liveRest;
    const avail = validateRestaurantAvailability(liveRest);
    if (!avail.allowed) {
      throw new AppError(
        ERROR_CODES.RESTAURANT_CLOSED,
        avail.reason ?? `${liveRest.name} is currently closed.`,
        422,
      );
    }

    // Re-validate every item's live availability & participant policy at preview time
    for (const item of rec.items) {
      const liveDish = await this.deps.loadDish(item.dishId);
      if (!liveDish || !liveDish.available) {
        throw new AppError(
          ERROR_CODES.DISH_UNAVAILABLE,
          `"${item.dishName}" added by ${item.participantName} is no longer available.`,
          422,
        );
      }
      const ownerProfile = await this.deps.loadUserProfile(item.participantUserId);
      assertDishAllowedForUser(
        {
          userId: ownerProfile.userId,
          diet: ownerProfile.diet,
          allergens: ownerProfile.allergens,
          defaultBudget: ownerProfile.defaultBudget,
        },
        liveRest,
        {
          id: liveDish.id,
          name: liveDish.name,
          vegType: liveDish.vegType,
          jainFriendly: liveDish.jainFriendly,
          allergens: liveDish.allergens,
          available: liveDish.available,
          price: liveDish.price,
        },
        { quantity: item.quantity },
      );
      item.unitPrice = liveDish.price;
    }

    const view = toGroupOrderView(rec, nowMs);
    const confirmationId = `conf_grp_${crypto.randomBytes(8).toString("hex")}`;
    const expiresAtMs = nowMs + DEFAULT_CONFIRMATION_TTL_SECONDS * 1000;
    const deliveryAddress =
      input.deliveryAddress ??
      hostProfile.defaultDeliveryAddress ??
      `${liveRest.city} Delivery Address`;

    const preview: GroupOrderPreviewView = {
      confirmationId,
      groupId: rec.id,
      hostUserId: rec.hostUserId,
      groupVersion: rec.version,
      cartHash: view.cartHash,
      expiresAt: new Date(expiresAtMs).toISOString(),
      expiresInSeconds: DEFAULT_CONFIRMATION_TTL_SECONDS,
      restaurant: {
        id: liveRest.id,
        name: liveRest.name,
        city: liveRest.city,
        isOpen: liveRest.isOpen,
        estimatedMinutes: liveRest.estimatedMinutes,
      },
      deliveryAddress,
      pricing: view.pricing,
      requiresHighValueConfirm: view.pricing.total > HIGH_VALUE_ORDER_THRESHOLD_INR,
      participantSplits: view.participants.map((p) => ({
        userId: p.userId,
        name: p.name,
        subtotalInr: p.subtotalInr,
        shareTotalInr: p.estimatedShareInr,
      })),
      items: view.items,
    };

    rec.status = "LOCKED_FOR_CONFIRMATION";
    rec.activeConfirmation = {
      confirmationId,
      groupId: rec.id,
      hostUserId: rec.hostUserId,
      groupVersion: rec.version,
      cartHash: view.cartHash,
      deliveryAddress,
      expiresAtMs,
      used: false,
      preview,
    };
    rec.updatedAt = new Date(nowMs).toISOString();

    return preview;
  }

  /**
   * Host-only final order confirmation enforcing:
   *  - Strict host authorization
   *  - Matching, unexpired, unused confirmationId
   *  - Exact groupVersion & SHA-256 cartHash lock
   *  - Renewed explicit `highValueConfirmed: true` for totals strictly > ₹2,000
   */
  public async confirmGroupOrder(
    userId: string,
    groupId: string,
    rawInput: unknown,
    nowMs = Date.now(),
  ): Promise<{ group: GroupOrderView; order: OrderView }> {
    const input = ConfirmGroupOrderRequestSchema.parse(rawInput ?? {});
    const rec = this.getMutableRecordOrThrow(groupId, nowMs);
    this.assertHost(rec, userId);

    const conf = rec.activeConfirmation;
    if (!conf || conf.confirmationId !== input.confirmationId) {
      throw new AppError(
        ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
        "Invalid or missing group order confirmation ID. Generate a fresh server preview first.",
        422,
      );
    }
    if (conf.used) {
      throw new AppError(
        ERROR_CODES.CONFIRMATION_ALREADY_USED,
        "This group confirmation ID has already been used.",
        409,
      );
    }
    if (conf.expiresAtMs <= nowMs) {
      throw new AppError(
        ERROR_CODES.CONFIRMATION_INVALID_OR_EXPIRED,
        "Group confirmation ID expired — please generate a fresh preview.",
        422,
      );
    }

    const liveHash = buildGroupCartHash(rec);
    if (conf.groupVersion !== rec.version || conf.cartHash !== liveHash) {
      throw new AppError(
        ERROR_CODES.CART_MODIFIED_AFTER_PREVIEW,
        "Shared group cart changed after preview — please refresh preview before confirming.",
        409,
      );
    }

    if (conf.preview.requiresHighValueConfirm && !input.highValueConfirmed) {
      throw new AppError(
        ERROR_CODES.HIGH_VALUE_CONFIRMATION_REQUIRED,
        `Group total ₹${conf.preview.pricing.total} exceeds ₹${HIGH_VALUE_ORDER_THRESHOLD_INR}. Renewed explicit high-value confirmation is required.`,
        422,
      );
    }

    conf.used = true;
    rec.status = "PLACED";
    const groupSnapshot = toGroupOrderView(rec, nowMs);
    const order = await this.deps.createPlacedOrder!({
      group: groupSnapshot,
      preview: conf.preview,
      hostUserId: rec.hostUserId,
    });
    rec.placedOrderId = order.id;
    rec.updatedAt = new Date(nowMs).toISOString();

    return {
      group: toGroupOrderView(rec, nowMs),
      order,
    };
  }

  public async cancelGroupOrder(userId: string, groupId: string): Promise<GroupOrderView> {
    const rec = this.getMutableRecordOrThrow(groupId);
    this.assertHost(rec, userId);
    if (rec.status === "PLACED") {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        "Cannot cancel group session after order placement; cancel the placed order directly if eligible.",
        409,
      );
    }
    rec.status = "CANCELLED";
    rec.activeConfirmation = null;
    rec.updatedAt = new Date().toISOString();
    return toGroupOrderView(rec);
  }

  public clearForTests(): void {
    this.byId.clear();
    this.byInviteCode.clear();
  }
}

export const defaultGroupOrderService = new GroupOrderService();
