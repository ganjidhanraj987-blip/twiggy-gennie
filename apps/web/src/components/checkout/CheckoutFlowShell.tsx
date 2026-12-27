"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import type {
  CartView,
  OrderPreviewView,
  OrderView,
  UserAddressView,
  UserProfileView,
} from "@twiggy/contracts";
import { formatInr } from "../../design-system";
import { addressApi, cartApi, ordersApi, profileApi } from "../../lib/api";
import { useAuth } from "../auth/AuthProvider";
import { CartItem } from "../commerce/CartItem";
import { CheckoutPreview } from "../commerce/CheckoutPreview";
import { PriceSummary } from "../commerce/PriceSummary";
import { EmptyState } from "../data/EmptyState";
import { Alert } from "../feedback/Alert";
import { ToastViewport, type ToastMessage } from "../feedback/Toast";
import { AppShell } from "../layout/AppShell";
import { Breadcrumb } from "../navigation/Breadcrumb";
import { BudgetGuardrailMeter } from "../safety/BudgetGuardrailMeter";
import { ConfirmationTokenTimerCard } from "../safety/ConfirmationTokenTimerCard";
import { HighValueConfirmationModal } from "../safety/HighValueConfirmationModal";
import { CheckoutStepper } from "./CheckoutStepper";
import { DeliveryAddressSelector } from "./DeliveryAddressSelector";
import { OrderSuccessCard } from "./OrderSuccessCard";
import { resolveActiveCheckoutStage, verifyServerOrderPreview } from "./checkoutFlow";

/**
 * Phase 09 · Step 9.6 — Complete 7-Stage Server-Verified Cart & Checkout UX.
 *
 * Stages:
 *  1. Cart Review
 *  2. Live Backend Item Validation (+ 1-click Prune Incompatible)
 *  3. Delivery Details (Address Selection)
 *  4. Server Price Summary & Budget Guardrail Meter
 *  5. Server-Generated Confirmation Preview (confirmationId + SHA-256 cartHash + TTL)
 *  6. Explicit User Approval (+ Renewed >₹2,000 HighValueConfirmationModal)
 *  7. Order Success Receipt
 *
 * Strictly renders ONLY actual server-generated `OrderPreviewView` payloads.
 */
export function CheckoutFlowShell() {
  const { user } = useAuth();

  const [cart, setCart] = useState<CartView | null>(null);
  const [addresses, setAddresses] = useState<UserAddressView[]>([]);
  const [profile, setProfile] = useState<UserProfileView | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);

  const [preview, setPreview] = useState<OrderPreviewView | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderView | null>(null);
  const [highValueModalOpen, setHighValueModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((t: Omit<ToastMessage, "id">) => {
    const id = `t_${Date.now()}`;
    setToasts((prev) => [...prev, { id, ...t }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3500);
  }, []);

  const hydrateCheckout = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cartData, addrRes, profRes] = await Promise.all([
        cartApi.validate(),
        addressApi.list().catch(() => ({ addresses: [] as UserAddressView[] })),
        profileApi.get().catch(() => null),
      ]);
      setCart(cartData);
      setAddresses(addrRes.addresses);
      setProfile(profRes);
      const defAddr =
        addrRes.addresses.find((a: UserAddressView) => a.isDefault) ?? addrRes.addresses[0] ?? null;
      setSelectedAddressId((prev) => prev ?? defAddr?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load checkout details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrateCheckout();
  }, [hydrateCheckout]);

  const handleUpdateQty = async (cartItemId: string, quantity: number) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await cartApi.updateItem(cartItemId, { quantity });
      setCart(updated);
      setPreview(null); // Cart changed -> invalidate stale preview in UI
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update item quantity.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = async (cartItemId: string) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await cartApi.removeItem(cartItemId);
      setCart(updated);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const handlePruneIncompatible = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await cartApi.pruneIncompatible();
      setCart(res.cart);
      setPreview(null);
      pushToast({
        variant: "success",
        title: "Incompatible items removed",
        description: `Pruned ${res.removedCount} item(s) that conflicted with your safety profile.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prune incompatible items.");
    } finally {
      setBusy(false);
    }
  };

  const handleSelectAddress = (addressId: string) => {
    setSelectedAddressId(addressId);
    setPreview(null); // Address change affects Haversine ETA & delivery snapshot -> require fresh preview
  };

  const handleGenerateServerPreview = async () => {
    setBusy(true);
    setError(null);
    try {
      const serverPreview = await ordersApi.preview({
        addressId: selectedAddressId ?? undefined,
      });
      setPreview(serverPreview);
      pushToast({
        variant: "info",
        title: "Server confirmation minted",
        description: `ID ${serverPreview.confirmationId} locked to cart v${serverPreview.cartVersion} for 5 min.`,
      });
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Server order preview failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevokePreview = async () => {
    if (!preview) return;
    setRevoking(true);
    try {
      await ordersApi.revokeConfirmation(preview.confirmationId);
      setPreview(null);
      pushToast({
        variant: "info",
        title: "Confirmation token revoked",
        description: "You can edit your cart and generate a fresh server preview anytime.",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke confirmation.");
    } finally {
      setRevoking(false);
    }
  };

  const handleConfirmPlaceOrder = async (payload: {
    confirmationId: string;
    highValueConfirmed: boolean;
  }) => {
    if (!preview) return;
    const check = verifyServerOrderPreview({ preview, cart });
    if (!check.authentic) {
      setError(check.reasons.join(" "));
      return;
    }

    // If order > ₹2,000 and highValueConfirmed not yet attested via modal -> open dedicated modal
    if (check.requiresHighValueApproval && !payload.highValueConfirmed) {
      setHighValueModalOpen(true);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const order = await ordersApi.place({
        confirmationId: payload.confirmationId,
        highValueConfirmed: payload.highValueConfirmed,
        addressId: selectedAddressId ?? undefined,
      });
      setHighValueModalOpen(false);
      setPlacedOrder(order);
      setPreview(null);
      pushToast({
        variant: "success",
        title: "Order placed!",
        description: `Order ${order.id} accepted by Twiggy.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order placement rejected by backend.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeStage = resolveActiveCheckoutStage({
    cart,
    selectedAddressId,
    preview,
    placedOrder,
    awaitingApproval: Boolean(preview),
  });
  const blockingIssues = cart?.issues.filter((i) => i.severity === "BLOCKING") ?? [];
  const previewCheck = verifyServerOrderPreview({ preview, cart });

  return (
    <AppShell
      activePath="/cart"
      cartItemCount={placedOrder ? 0 : (cart?.totalUnits ?? 0)}
      userName={user?.name ?? null}
    >
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Cart", href: "/cart" },
            { label: placedOrder ? "Order Placed" : "Checkout & Approval" },
          ]}
        />

        <CheckoutStepper activeStage={activeStage} />

        {error && (
          <Alert
            variant="danger"
            title="Checkout verification notice"
            action={
              <button
                type="button"
                onClick={() => void hydrateCheckout()}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-twiggy-charcoal"
              >
                <RefreshCw className="h-3 w-3" />
                Re-sync
              </button>
            }
          >
            {error}
          </Alert>
        )}

        {/* Stage 7: Order Success */}
        {placedOrder ? (
          <OrderSuccessCard order={placedOrder} />
        ) : loading ? (
          <div className="h-80 animate-pulse rounded-twiggy-xl border border-slate-200 bg-white" />
        ) : !cart || cart.items.length === 0 ? (
          <EmptyState
            title="Your cart is empty"
            description="Add verified dishes via Genie AI or Browse Restaurants before checking out."
            action={
              <div className="flex gap-2.5">
                <Link
                  href="/genie"
                  className="inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-forest px-4 py-2 text-xs font-semibold text-white"
                >
                  <Sparkles className="h-3.5 w-3.5 text-twiggy-mint" />
                  Order with Genie
                </Link>
                <Link
                  href="/restaurants"
                  className="rounded-twiggy-sm border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-twiggy-charcoal"
                >
                  Browse Restaurants
                </Link>
              </div>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 7 Cols: Cart Review + Item Validation + Delivery Details */}
            <div className="space-y-5 lg:col-span-7">
              {/* Stage 2: Live Item Validation Banner */}
              {blockingIssues.length > 0 ? (
                <Alert
                  variant="danger"
                  title={`Item Validation Blocked (${blockingIssues.length} issue${blockingIssues.length > 1 ? "s" : ""})`}
                  action={
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePruneIncompatible()}
                      className="inline-flex items-center gap-1 rounded-lg bg-twiggy-coral px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Prune incompatible
                    </button>
                  }
                >
                  <ul className="list-disc pl-4">
                    {blockingIssues.map((iss, idx) => (
                      <li key={`${iss.code}-${idx}`}>{iss.message}</li>
                    ))}
                  </ul>
                </Alert>
              ) : (
                <Alert variant="success" title="Backend Policy Validation Passed">
                  All {cart.totalUnits} item(s) from <strong>{cart.restaurant?.name}</strong> comply
                  with your saved diet, allergen, and availability rules.
                </Alert>
              )}

              {/* Stage 1: Cart Review */}
              <section className="space-y-3 rounded-card border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-twiggy-charcoal">
                    1. Cart Review ({cart.totalUnits} item{cart.totalUnits > 1 ? "s" : ""})
                  </h2>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    Cart v{cart.version}
                  </span>
                </div>
                {cart.items.map((item) => (
                  <CartItem
                    key={item.id}
                    item={item}
                    disabled={busy || submitting}
                    onUpdateQuantity={(id, qty) => void handleUpdateQty(id, qty)}
                    onRemove={(id) => void handleRemoveItem(id)}
                  />
                ))}
              </section>

              {/* Stage 3: Delivery Details */}
              <DeliveryAddressSelector
                addresses={addresses}
                selectedAddressId={selectedAddressId}
                restaurantCity={cart.restaurant?.city}
                onSelect={handleSelectAddress}
                disabled={busy || submitting}
              />
            </div>

            {/* Right 5 Cols: Price Summary -> Server Confirmation Preview -> Explicit Approval */}
            <div className="space-y-4 lg:col-span-5">
              {/* Stage 4: Server Price Summary + Budget Guardrail Meter */}
              <PriceSummary pricing={cart.pricing} />

              {profile && (
                <BudgetGuardrailMeter
                  totalInr={cart.pricing.total}
                  defaultBudgetInr={profile.defaultBudget}
                  requestedBudgetInr={null}
                />
              )}

              {/* Stage 5 & 6: Actual Server-Generated Confirmation Preview & User Approval */}
              {preview ? (
                <div className="space-y-4">
                  {!previewCheck.authentic && (
                    <Alert variant="warning" title="Preview Needs Refresh">
                      {previewCheck.reasons.join(" ")}
                    </Alert>
                  )}

                  <ConfirmationTokenTimerCard
                    confirmationId={preview.confirmationId}
                    expiresAt={preview.expiresAt}
                    cartVersion={preview.cartVersion}
                    cartHash={preview.cartHash}
                    totalInr={preview.pricing.total}
                    requiresHighValueConfirm={preview.requiresHighValueConfirm}
                    onRefreshPreview={() => void handleGenerateServerPreview()}
                    onRevoke={() => void handleRevokePreview()}
                    revoking={revoking}
                  />

                  <CheckoutPreview
                    preview={preview}
                    submitting={submitting}
                    onConfirm={(p) => void handleConfirmPlaceOrder(p)}
                    onBack={() => void handleRevokePreview()}
                  />
                </div>
              ) : (
                <section className="rounded-card border border-emerald-200 bg-white p-5 shadow-card">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-twiggy-fresh" />
                    <div>
                      <h2 className="text-sm font-bold text-twiggy-charcoal">
                        Generate Server Confirmation Preview
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Before you can place this order, Twiggy&apos;s backend re-validates live
                        prices, restaurant status, diet &amp; allergens and mints a single-use,
                        5-minute <code className="font-mono">confirmationId</code> locked to your
                        cart&apos;s SHA-256 hash.
                      </p>
                    </div>
                  </div>

                  {cart.pricing.requiresHighValueConfirm && (
                    <div className="mt-3 flex items-start gap-2 rounded-twiggy-sm border border-rose-200 bg-twiggy-coral-surface p-3 text-[11px] text-rose-900">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-twiggy-coral" />
                      <span>
                        Total <strong>{formatInr(cart.pricing.total)}</strong> exceeds ₹2,000 —
                        renewed explicit high-value confirmation will be required after preview.
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busy || blockingIssues.length > 0}
                    onClick={() => void handleGenerateServerPreview()}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-twiggy-sm bg-twiggy-forest px-5 py-3 text-xs font-semibold text-white shadow-surface transition hover:bg-twiggy-forest-hover disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {busy
                      ? "Generating Server Preview..."
                      : "Generate Server Preview & Confirmation ID"}
                  </button>
                </section>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated >₹2,000 High-Value Renewed Confirmation Modal */}
      {highValueModalOpen && preview && (
        <HighValueConfirmationModal
          preview={preview}
          submitting={submitting}
          onConfirm={(cid) =>
            void handleConfirmPlaceOrder({ confirmationId: cid, highValueConfirmed: true })
          }
          onCancel={() => setHighValueModalOpen(false)}
        />
      )}

      <ToastViewport
        toasts={toasts}
        onDismiss={(tid) => setToasts((prev) => prev.filter((x) => x.id !== tid))}
      />
    </AppShell>
  );
}
