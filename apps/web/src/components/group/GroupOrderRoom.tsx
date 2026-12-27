"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Crown,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import type {
  GroupOrderPreviewView,
  GroupOrderView,
  MenuDishItem,
  OrderView,
} from "@twiggy/contracts";
import { formatInr } from "../../design-system";
import { groupOrdersApi, restaurantsApi } from "../../lib/api";
import { useAuth } from "../auth/AuthProvider";
import { PriceSummary } from "../commerce/PriceSummary";
import { Alert } from "../feedback/Alert";
import { FoodBadge } from "../food/FoodBadge";

/**
 * Phase 10 · Step 10.5 — Interactive Shared Group Ordering Room.
 * Supports shareable invite copying, participant roster with diet/split breakdown,
 * participant-specific PolicyEngine-validated additions, item ownership moderation,
 * and Host-Only server preview + final confirmation (+ >₹2,000 high-value attestation).
 */
export function GroupOrderRoom({ initialGroup }: { initialGroup: GroupOrderView }) {
  const { user } = useAuth();
  const [group, setGroup] = useState<GroupOrderView>(initialGroup);
  const [menuDishes, setMenuDishes] = useState<MenuDishItem[]>([]);
  const [preview, setPreview] = useState<GroupOrderPreviewView | null>(initialGroup.activePreview);
  const [placedOrder, setPlacedOrder] = useState<OrderView | null>(null);
  const [highValueAttested, setHighValueAttested] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHost = user?.id === group.hostUserId;

  const refreshGroup = useCallback(async () => {
    try {
      const latest = await groupOrdersApi.get(group.id);
      setGroup(latest);
      setPreview(latest.activePreview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh group cart.");
    }
  }, [group.id]);

  useEffect(() => {
    restaurantsApi
      .getMenu(group.restaurant.id, { availableOnly: true })
      .then((res) => setMenuDishes(res.dishes.slice(0, 12)))
      .catch(() => undefined);
  }, [group.restaurant.id]);

  const copyInviteLink = async () => {
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${group.invitePath}`
        : group.invitePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleAddDish = async (dishId: string) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await groupOrdersApi.addItem(group.id, { dishId, quantity: 1 });
      setGroup(updated);
      setPreview(null);
      setHighValueAttested(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add dish to group cart.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await groupOrdersApi.removeItem(group.id, itemId);
      setGroup(updated);
      setPreview(null);
      setHighValueAttested(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Not authorized to remove this item.");
    } finally {
      setBusy(false);
    }
  };

  const handleHostPreview = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await groupOrdersApi.preview(group.id);
      setPreview(p);
      setHighValueAttested(false);
      await refreshGroup();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate group preview.");
    } finally {
      setBusy(false);
    }
  };

  const handleHostConfirm = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const res = await groupOrdersApi.confirm(group.id, {
        confirmationId: preview.confirmationId,
        highValueConfirmed: highValueAttested,
      });
      setGroup(res.group);
      setPlacedOrder(res.order);
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Group confirmation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Group Header & Shareable Invite Banner */}
      <header className="rounded-twiggy-xl border border-emerald-200 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-twiggy-mint px-3 py-1 text-xs font-semibold text-twiggy-forest">
              <Users className="h-3.5 w-3.5 text-twiggy-fresh" />
              SHARED GROUP ORDER · {group.status}
            </span>
            <h1 className="mt-2.5 text-2xl font-bold text-twiggy-charcoal">{group.title}</h1>
            <p className="mt-1 text-xs text-slate-600">
              Restaurant: <strong>{group.restaurant.name}</strong> ({group.restaurant.city}) · Host:{" "}
              <strong>{group.hostName}</strong> · Cart v{group.version}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyInviteLink()}
              className="inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white hover:bg-twiggy-forest-hover"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Invite Link Copied!" : `Copy Invite (${group.inviteCode})`}
            </button>
            <button
              type="button"
              onClick={() => void refreshGroup()}
              className="inline-flex items-center gap-1 rounded-twiggy-sm border border-slate-200 bg-twiggy-cream px-3 py-2 text-xs font-semibold text-twiggy-charcoal"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </button>
          </div>
        </div>
      </header>

      {error && (
        <Alert variant="danger" title="Group order notice">
          {error}
        </Alert>
      )}

      {placedOrder && (
        <Alert variant="success" title={`Group Order ${placedOrder.id} Placed!`}>
          Confirmed by host <strong>{group.hostName}</strong> · Total{" "}
          <strong>{formatInr(placedOrder.total)}</strong> ·{" "}
          <Link href={`/orders/${placedOrder.id}`} className="font-bold underline">
            Track live →
          </Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Participants + Add Dishes from Restaurant */}
        <div className="space-y-5 lg:col-span-7">
          {/* Participants & Per-Person Split */}
          <section className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="text-sm font-bold text-twiggy-charcoal">
              Participants ({group.participants.length} / {group.maxParticipants}) &amp; Split
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {group.participants.map((p) => (
                <div
                  key={p.userId}
                  className="rounded-twiggy-md border border-slate-200 bg-twiggy-cream/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-twiggy-charcoal">
                      {p.role === "HOST" && <Crown className="h-3.5 w-3.5 text-twiggy-citrus" />}
                      {p.name}
                    </span>
                    <span className="font-mono font-bold text-twiggy-forest tabular-nums">
                      {formatInr(p.estimatedShareInr)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                    Diet: <strong>{p.diet}</strong> · {p.itemCount} item(s) · Subtotal{" "}
                    {formatInr(p.subtotalInr)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Add Participant-Specific Dishes */}
          {group.status !== "PLACED" && group.status !== "CANCELLED" && (
            <section className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-twiggy-charcoal">
                  Add Your Dishes From {group.restaurant.name}
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-twiggy-forest">
                  <ShieldCheck className="h-3.5 w-3.5 text-twiggy-fresh" />
                  Validated against YOUR diet &amp; allergens
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {menuDishes.map((dish) => (
                  <div
                    key={dish.id}
                    className="flex flex-col justify-between rounded-twiggy-md border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap gap-1">
                        <FoodBadge kind={dish.vegType} />
                        {dish.jainFriendly && <FoodBadge kind="jain" />}
                      </div>
                      <p className="mt-1.5 font-bold text-twiggy-charcoal">{dish.name}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">{dish.allergenNotice}</p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                      <span className="font-bold tabular-nums">{formatInr(dish.price)}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAddDish(dish.id)}
                        className="inline-flex items-center gap-1 rounded-twiggy-sm bg-twiggy-forest px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-twiggy-forest-hover disabled:bg-slate-300"
                      >
                        <Plus className="h-3 w-3" />
                        Add mine
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right 5 Cols: Shared Cart & Host-Only Final Confirmation */}
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="text-sm font-bold text-twiggy-charcoal">
              Shared Group Cart ({group.totalUnits} unit{group.totalUnits === 1 ? "" : "s"})
            </h2>
            {group.items.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No items yet — participants can add dishes using the menu on the left.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 text-xs">
                {group.items.map((it) => {
                  const canRemove = isHost || user?.id === it.participantUserId;
                  return (
                    <li key={it.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-bold text-twiggy-charcoal">
                          {it.quantity}× {it.dishName}
                        </p>
                        <p className="text-[11px] text-twiggy-forest">
                          Added by {it.participantName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="font-bold">{formatInr(it.lineTotal)}</span>
                        {canRemove && group.status !== "PLACED" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemoveItem(it.id)}
                            aria-label={`Remove ${it.dishName}`}
                            className="rounded p-1 text-slate-400 hover:bg-twiggy-coral-surface hover:text-twiggy-coral"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <PriceSummary pricing={group.pricing} />

          {/* Host-Only Final Confirmation Gate */}
          <section className="rounded-card border border-emerald-200 bg-white p-5 text-xs shadow-card">
            <div className="flex items-center gap-2 font-bold text-twiggy-charcoal">
              <Lock className="h-4 w-4 text-twiggy-forest" />
              Final Group Confirmation
            </div>

            {!isHost ? (
              <p className="mt-2 text-slate-600">
                Only the host (<strong>{group.hostName}</strong>) can lock the shared cart and place
                the final order. You can edit or remove your own items until they confirm.
              </p>
            ) : preview ? (
              <div className="mt-3 space-y-3">
                <p className="font-mono text-[11px] text-twiggy-forest">
                  Server Confirmation ID: {preview.confirmationId} · Cart v{preview.groupVersion}
                </p>

                {preview.requiresHighValueConfirm && (
                  <label className="flex items-start gap-2 rounded-twiggy-sm border border-rose-200 bg-twiggy-coral-surface p-3 text-[11px] text-rose-900">
                    <input
                      type="checkbox"
                      checked={highValueAttested}
                      onChange={(e) => setHighValueAttested(e.target.checked)}
                      className="mt-0.5 accent-[#DC2626]"
                    />
                    <span>
                      <ShieldAlert className="mr-1 inline h-3.5 w-3.5 text-twiggy-coral" />
                      Group total <strong>{formatInr(preview.pricing.total)}</strong> exceeds
                      ₹2,000. I explicitly confirm placing this high-value group order.
                    </span>
                  </label>
                )}

                <button
                  type="button"
                  disabled={busy || (preview.requiresHighValueConfirm && !highValueAttested)}
                  onClick={() => void handleHostConfirm()}
                  className="w-full rounded-twiggy-sm bg-twiggy-forest px-4 py-2.5 font-semibold text-white hover:bg-twiggy-forest-hover disabled:bg-slate-300"
                >
                  {busy
                    ? "Placing Group Order..."
                    : `Confirm & Place Group Order (${formatInr(preview.pricing.total)})`}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy || group.items.length === 0 || group.status === "PLACED"}
                onClick={() => void handleHostPreview()}
                className="mt-3 w-full rounded-twiggy-sm bg-twiggy-forest px-4 py-2.5 font-semibold text-white hover:bg-twiggy-forest-hover disabled:bg-slate-300"
              >
                {busy ? "Generating Preview..." : "Host: Lock & Generate Server Preview"}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
