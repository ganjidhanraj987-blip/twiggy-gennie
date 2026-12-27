import { describe, expect, it } from "vitest";
import {
  GroupOrderService,
  type GroupActorProfile,
  type GroupCatalogDish,
  type GroupCatalogRestaurant,
} from "@twiggy/commerce";
import { GroupOrderPreviewViewSchema, GroupOrderViewSchema } from "@twiggy/contracts";

describe("Phase 10 · Step 10.5 — Collaborative Group Ordering & Authorization", () => {
  const users: Record<string, GroupActorProfile> = {
    host_ananya: {
      userId: "host_ananya",
      name: "Ananya (Host)",
      city: "Hyderabad",
      diet: "veg",
      allergens: [],
      defaultBudget: 1500,
      defaultDeliveryAddress: "Jubilee Hills, Hyderabad",
    },
    guest_rohan: {
      userId: "guest_rohan",
      name: "Rohan (Jain + Peanut Allergy)",
      city: "Hyderabad",
      diet: "jain",
      allergens: ["peanut"],
      defaultBudget: 600,
    },
    guest_kabir: {
      userId: "guest_kabir",
      name: "Kabir (Non-Veg)",
      city: "Hyderabad",
      diet: "nonveg",
      allergens: [],
      defaultBudget: 1000,
    },
    outsider_eve: {
      userId: "outsider_eve",
      name: "Eve (Not Invited)",
      city: "Hyderabad",
      diet: "nonveg",
      allergens: [],
      defaultBudget: 500,
    },
  };

  const restaurants: Record<string, GroupCatalogRestaurant> = {
    R001: {
      id: "R001",
      name: "Spice House",
      city: "Hyderabad",
      cuisine: "North Indian",
      isOpen: true,
      estimatedMinutes: 26,
    },
    R_CLOSED: {
      id: "R_CLOSED",
      name: "Closed Kitchen",
      city: "Hyderabad",
      cuisine: "Biryani",
      isOpen: false,
      estimatedMinutes: 30,
    },
  };

  const dishes: Record<string, GroupCatalogDish> = {
    D_JAIN_DAL: {
      id: "D_JAIN_DAL",
      restaurantId: "R001",
      name: "Jain Dal Tadka",
      price: 220,
      vegType: "veg",
      jainFriendly: true,
      allergens: [],
      allergenNotice: "No listed allergens in dataset",
      prepMinutes: 12,
      available: true,
    },
    D_PEANUT_CHAT: {
      id: "D_PEANUT_CHAT",
      restaurantId: "R001",
      name: "Peanut Masala Chaat",
      price: 150,
      vegType: "veg",
      jainFriendly: true,
      allergens: ["peanut"],
      allergenNotice: "Contains: peanut",
      prepMinutes: 8,
      available: true,
    },
    D_CHICKEN_BIR: {
      id: "D_CHICKEN_BIR",
      restaurantId: "R001",
      name: "Hyderabadi Chicken Biryani",
      price: 340,
      vegType: "nonveg",
      jainFriendly: false,
      allergens: [],
      allergenNotice: "No listed allergens in dataset",
      prepMinutes: 16,
      available: true,
    },
    D_PANEER_PLATTER: {
      id: "D_PANEER_PLATTER",
      restaurantId: "R001",
      name: "Royal Office Veg Platter",
      price: 1200,
      vegType: "veg",
      jainFriendly: false,
      allergens: ["dairy"],
      allergenNotice: "Contains: dairy",
      prepMinutes: 20,
      available: true,
    },
    D_OTHER_REST: {
      id: "D_OTHER_REST",
      restaurantId: "R_CLOSED",
      name: "Other Kitchen Dish",
      price: 200,
      vegType: "veg",
      jainFriendly: true,
      allergens: [],
      allergenNotice: "No listed allergens in dataset",
      prepMinutes: 10,
      available: true,
    },
  };

  const makeService = () =>
    new GroupOrderService({
      loadUserProfile: async (uid) => users[uid]!,
      loadRestaurant: async (rid) => restaurants[rid] ?? null,
      loadDish: async (did) => dishes[did] ?? null,
    });

  it("supports group creation, shareable invite, per-participant safety validation, reconciled splits & host confirmation", async () => {
    const svc = makeService();

    // 1. Host creates group bound to open restaurant R001
    const created = GroupOrderViewSchema.parse(
      await svc.createGroup("host_ananya", {
        restaurantId: "R001",
        title: "Friday Engineering Lunch",
        perParticipantBudgetInr: 400,
      }),
    );
    expect(created.inviteCode).toMatch(/^grp_inv_[a-f0-9]{16}$/);
    expect(created.invitePath).toBe(`/group/${created.inviteCode}`);
    expect(created.participants).toHaveLength(1);

    // 2. Invite metadata resolves & Rohan + Kabir join via invite code
    const inviteMeta = await svc.getInviteMetadata(created.inviteCode);
    expect(inviteMeta.groupId).toBe(created.id);
    await svc.joinGroup("guest_rohan", { inviteCode: created.inviteCode });
    await svc.joinGroup("guest_kabir", { inviteCode: created.inviteCode });
    // Re-joining is idempotent
    const afterJoin = await svc.joinGroup("guest_kabir", { inviteCode: created.inviteCode });
    expect(afterJoin.participants).toHaveLength(3);

    // 3. Per-participant PolicyEngine validation:
    //    - Rohan (Jain + peanut allergy) is BLOCKED from Peanut Chaat & Chicken Biryani
    await expect(
      svc.addItem("guest_rohan", created.id, { dishId: "D_PEANUT_CHAT", quantity: 1 }),
    ).rejects.toThrow(/peanut|allergen/i);
    await expect(
      svc.addItem("guest_rohan", created.id, { dishId: "D_CHICKEN_BIR", quantity: 1 }),
    ).rejects.toThrow(/jain/i);

    //    - Rohan adds safe Jain Dal (₹220), Kabir (non-veg) adds Chicken Biryani (₹340)
    await svc.addItem("guest_rohan", created.id, { dishId: "D_JAIN_DAL", quantity: 1 });
    const sharedCart = GroupOrderViewSchema.parse(
      await svc.addItem("guest_kabir", created.id, { dishId: "D_CHICKEN_BIR", quantity: 1 }),
    );
    expect(sharedCart.items).toHaveLength(2);
    expect(sharedCart.pricing.subtotal).toBe(560); // >= ₹499 => free delivery!
    expect(sharedCart.pricing.deliveryFee).toBe(0);
    expect(sharedCart.pricing.total).toBe(588); // 560 + 5% GST (28)

    //    - Per-participant splits reconcile EXACTLY to server grand total
    const splitSum = sharedCart.participants.reduce((s, p) => s + p.estimatedShareInr, 0);
    expect(splitSum).toBe(sharedCart.pricing.total);

    // 4. Host previews & confirms the shared group order
    const preview = GroupOrderPreviewViewSchema.parse(
      await svc.previewGroupOrder("host_ananya", created.id),
    );
    expect(preview.confirmationId).toMatch(/^conf_grp_/);
    expect(preview.requiresHighValueConfirm).toBe(false);

    const confirmed = await svc.confirmGroupOrder("host_ananya", created.id, {
      confirmationId: preview.confirmationId,
    });
    expect(confirmed.group.status).toBe("PLACED");
    expect(confirmed.group.placedOrderId).toBe(confirmed.order.id);
    expect(confirmed.order.total).toBe(588);

    // Reusing the same confirmation ID fails
    await expect(
      svc.confirmGroupOrder("host_ananya", created.id, {
        confirmationId: preview.confirmationId,
      }),
    ).rejects.toThrow(/already been used/i);
  });

  it("enforces strict ownership, participant authorization, cart-drift lock & >₹2,000 high-value confirmation", async () => {
    const svc = makeService();
    const group = await svc.createGroup("host_ananya", { restaurantId: "R001" });
    await svc.joinGroup("guest_rohan", { inviteCode: group.inviteCode });
    await svc.joinGroup("guest_kabir", { inviteCode: group.inviteCode });

    // Non-member Eve blocked from viewing or adding (403)
    await expect(svc.getGroup("outsider_eve", group.id)).rejects.toThrow(
      /not an authorized participant/i,
    );
    await expect(
      svc.addItem("outsider_eve", group.id, { dishId: "D_JAIN_DAL", quantity: 1 }),
    ).rejects.toThrow(/not an authorized participant/i);

    // Single-restaurant mismatch rejected
    await expect(
      svc.addItem("guest_rohan", group.id, { dishId: "D_OTHER_REST", quantity: 1 }),
    ).rejects.toThrow(/must belong to Spice House/i);

    // Rohan adds an item -> Kabir CANNOT delete Rohan's item (403), but Host CAN moderate
    const withRohan = await svc.addItem("guest_rohan", group.id, {
      dishId: "D_JAIN_DAL",
      quantity: 1,
    });
    const rohanItemId = withRohan.items[0]!.id;
    await expect(svc.removeItem("guest_kabir", group.id, rohanItemId)).rejects.toThrow(
      /only modify their own items/i,
    );

    // Non-host participant CANNOT preview, confirm, or cancel group order (403)
    await expect(svc.previewGroupOrder("guest_rohan", group.id)).rejects.toThrow(
      /Only the group order host/i,
    );
    await expect(svc.cancelGroupOrder("guest_kabir", group.id)).rejects.toThrow(
      /Only the group order host/i,
    );

    // High-value group order > ₹2,000 (2 × ₹1,200 platter = ₹2,400 + GST = ₹2,520)
    await svc.addItem("host_ananya", group.id, { dishId: "D_PANEER_PLATTER", quantity: 2 });
    const hvPreview = await svc.previewGroupOrder("host_ananya", group.id);
    expect(hvPreview.requiresHighValueConfirm).toBe(true);

    // Confirming WITHOUT highValueConfirmed: true is rejected!
    await expect(
      svc.confirmGroupOrder("host_ananya", group.id, {
        confirmationId: hvPreview.confirmationId,
        highValueConfirmed: false,
      }),
    ).rejects.toThrow(/exceeds ₹2000/i);

    // Cart mutation AFTER preview invalidates old confirmation ID!
    await svc.removeItem("host_ananya", group.id, rohanItemId);
    await expect(
      svc.confirmGroupOrder("host_ananya", group.id, {
        confirmationId: hvPreview.confirmationId,
        highValueConfirmed: true,
      }),
    ).rejects.toThrow(/Invalid or missing group order confirmation ID/i);

    // Fresh preview + explicit highValueConfirmed: true succeeds!
    const freshPreview = await svc.previewGroupOrder("host_ananya", group.id);
    const placed = await svc.confirmGroupOrder("host_ananya", group.id, {
      confirmationId: freshPreview.confirmationId,
      highValueConfirmed: true,
    });
    expect(placed.order.status).toBe("PLACED");
    expect(placed.order.total).toBeGreaterThan(2000);
  });
});
