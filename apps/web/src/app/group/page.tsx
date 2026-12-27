"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Plus, Users } from "lucide-react";
import type { GroupOrderView, RestaurantDiscoveryItem } from "@twiggy/contracts";
import {
  Alert,
  AppShell,
  Breadcrumb,
  EmptyState,
  GroupOrderRoom,
  Input,
  Select,
} from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { formatInr } from "../../design-system";
import { groupOrdersApi, restaurantsApi } from "../../lib/api";

export default function GroupOrderingHubPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<GroupOrderView[]>([]);
  const [activeGroup, setActiveGroup] = useState<GroupOrderView | null>(null);
  const [restaurants, setRestaurants] = useState<RestaurantDiscoveryItem[]>([]);
  const [restaurantId, setRestaurantId] = useState("");
  const [title, setTitle] = useState("");
  const [perPersonCap, setPerPersonCap] = useState("");
  const [inviteInput, setInviteInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    restaurantsApi
      .search({ openOnly: true, limit: 20 })
      .then((res) => {
        setRestaurants(res.restaurants);
        if (res.restaurants[0]) setRestaurantId(res.restaurants[0].id);
      })
      .catch(() => undefined);

    if (user) {
      groupOrdersApi
        .list()
        .then((res) => setGroups(res.groups))
        .catch(() => undefined);
    }
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantId) return;
    setBusy(true);
    setError(null);
    try {
      const created = await groupOrdersApi.create({
        restaurantId,
        maxParticipants: 12,
        expiresInMinutes: 120,
        title: title.trim() || undefined,
        perParticipantBudgetInr: perPersonCap ? Number(perPersonCap) : null,
      });
      setGroups((prev) => [created, ...prev]);
      setActiveGroup(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create group order.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const joined = await groupOrdersApi.join({ inviteCode: inviteInput.trim() });
      setActiveGroup(joined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join group order.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell activePath="/group" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Group Ordering" }]} />

        {activeGroup ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveGroup(null)}
              className="text-xs font-semibold text-twiggy-forest hover:underline"
            >
              ← Back to all group orders
            </button>
            <GroupOrderRoom initialGroup={activeGroup} />
          </div>
        ) : (
          <>
            <header className="rounded-twiggy-xl border border-emerald-200 bg-white p-6 shadow-card">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
                <Users className="h-3.5 w-3.5 text-twiggy-fresh" />
                PHASE 10 · STEP 10.5 · COLLABORATIVE GROUP ORDERING
              </span>
              <h1 className="mt-2.5 text-2xl font-bold text-twiggy-charcoal">
                Order Together With Shared Cart &amp; Individual Safety Profiles
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-slate-600">
                Create a group cart for your office or friends, share the invite link, let every
                participant add dishes validated against their own dietary &amp; allergen rules, and
                let the host review splits and confirm once.
              </p>
            </header>

            {error && (
              <Alert variant="danger" title="Group order notice">
                {error}
              </Alert>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleCreate}
                className="space-y-4 rounded-card border border-slate-200 bg-white p-6 shadow-card"
              >
                <h2 className="text-base font-bold text-twiggy-charcoal">
                  Create a New Group Order
                </h2>
                <Select
                  label="Choose Open Partner Restaurant"
                  value={restaurantId}
                  onChange={(e) => setRestaurantId(e.target.value)}
                  options={restaurants.map((r) => ({
                    value: r.id,
                    label: `${r.name} (${r.city} · ${r.cuisine})`,
                  }))}
                />
                <Input
                  label="Group Title (Optional)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Friday Team Lunch"
                />
                <Input
                  label="Per-Participant Budget Cap in ₹ (Optional)"
                  type="number"
                  min={50}
                  value={perPersonCap}
                  onChange={(e) => setPerPersonCap(e.target.value)}
                  placeholder="e.g. 350"
                />
                <button
                  type="submit"
                  disabled={busy || !restaurantId}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-twiggy-sm bg-twiggy-forest px-4 py-2.5 text-xs font-semibold text-white hover:bg-twiggy-forest-hover disabled:bg-slate-300"
                >
                  <Plus className="h-4 w-4" />
                  {busy ? "Creating..." : "Create Group & Generate Shareable Invite"}
                </button>
              </form>

              <form
                onSubmit={handleJoin}
                className="space-y-4 rounded-card border border-slate-200 bg-white p-6 shadow-card"
              >
                <h2 className="text-base font-bold text-twiggy-charcoal">
                  Join via Shareable Invite Code
                </h2>
                <Input
                  label="Invite Code"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="e.g. grp_inv_a1b2c3d4e5f6"
                />
                <button
                  type="submit"
                  disabled={busy || inviteInput.trim().length < 6}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-twiggy-sm bg-twiggy-charcoal px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:bg-slate-300"
                >
                  Join Group Cart
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>

            {groups.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-twiggy-charcoal">Your Group Sessions</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveGroup(g)}
                      className="rounded-card border border-slate-200 bg-white p-4 text-left text-xs shadow-card transition hover:border-twiggy-forest"
                    >
                      <p className="font-bold text-twiggy-charcoal">{g.title}</p>
                      <p className="mt-1 text-slate-600">
                        {g.restaurant.name} · {g.participants.length} participant(s)
                      </p>
                      <p className="mt-2 flex items-center justify-between font-semibold text-twiggy-forest tabular-nums">
                        <span>{g.status}</span>
                        <span>{formatInr(g.pricing.total)}</span>
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No group sessions yet"
                description="Start a new shared cart above or paste a teammate's invite code to join."
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
