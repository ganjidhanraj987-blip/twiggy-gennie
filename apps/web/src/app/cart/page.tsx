"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, PlusCircle, ShieldCheck, Trash2 } from "lucide-react";
import type { CartView, UserProfileView } from "@twiggy/contracts";
import {
  Alert,
  AppShell,
  Breadcrumb,
  CartItem,
  CheckoutStepper,
  PriceSummary,
  TwiggyImage,
} from "../../components";
import { useAuth } from "../../components/auth/AuthProvider";
import { BudgetGuardrailMeter } from "../../components/safety/BudgetGuardrailMeter";
import { resolveIllustration } from "../../design-system";
import { cartApi, profileApi } from "../../lib/api";

export default function CartPage() {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartView | null>(null);
  const [profile, setProfile] = useState<UserProfileView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emptyCartIllustration = resolveIllustration("empty-cart");

  const loadCart = useCallback(async () => {
    try {
      const [data, prof] = await Promise.all([
        cartApi.validate(),
        profileApi.get().catch(() => null),
      ]);
      setCart(data);
      setProfile(prof);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your cart.");
    }
  }, []);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  const handleUpdateQty = async (itemId: string, quantity: number) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await cartApi.updateItem(itemId, { quantity });
      setCart(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update quantity.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (itemId: string) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await cartApi.removeItem(itemId);
      setCart(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove item.");
    } finally {
      setBusy(false);
    }
  };

  const handlePruneIncompatible = async () => {
    setBusy(true);
    setError(null);
    try {
      await cartApi.pruneIncompatible();
      await loadCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prune incompatible items.");
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    setError(null);
    try {
      const cleared = await cartApi.clear();
      setCart(cleared);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear cart.");
    } finally {
      setBusy(false);
    }
  };

  const hasIssues = (cart?.issues.length ?? 0) > 0;
  const activeStage = hasIssues ? "item_validation" : "cart_review";

  return (
    <AppShell activePath="/cart" userName={user?.name ?? null}>
      <div className="space-y-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Shopping Cart" }]} />

        {/* YumBites Clean Editorial Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-twiggy-xl border border-slate-200 bg-white p-5 shadow-card">
          <div>
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-twiggy-orange"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Continue Shopping
            </Link>
            <h1 className="mt-1 text-2xl font-extrabold text-twiggy-charcoal">
              Your Shopping Cart
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              {cart?.restaurant
                ? `Ordering from ${cart.restaurant.name} (${cart.restaurant.city}) · ${cart.totalUnits} item${cart.totalUnits === 1 ? "" : "s"}`
                : "Server-validated cart with real-time dietary, allergen, and budget protection."}
            </p>
          </div>
          {cart && cart.items.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1.5 rounded-twiggy-sm border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-twiggy-coral transition hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear cart
            </button>
          )}
        </header>

        <CheckoutStepper activeStage={activeStage} />

        {error && (
          <Alert variant="danger" title="Cart Notice">
            {error}
          </Alert>
        )}

        {!cart || cart.items.length === 0 ? (
          <section className="flex flex-col items-center rounded-twiggy-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-card">
            <TwiggyImage visual={emptyCartIllustration} className="h-40 w-60 rounded-twiggy-lg" />
            <h2 className="mt-4 text-lg font-bold text-twiggy-charcoal">Your cart is empty</h2>
            <p className="mt-1 max-w-md text-xs text-slate-600">
              Ask Genie AI to curate a safe meal within your budget and ETA, or browse 120 verified
              partner kitchens.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                href="/genie"
                className="rounded-twiggy-sm bg-twiggy-forest px-5 py-2.5 text-xs font-bold text-white hover:bg-twiggy-forest-hover"
              >
                Order with Genie AI
              </Link>
              <Link
                href="/restaurants"
                className="rounded-twiggy-sm bg-twiggy-orange px-5 py-2.5 text-xs font-bold text-white hover:bg-twiggy-orange-hover"
              >
                Browse Restaurants
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: YumBites Circular-Photo Cart Items + Add More Items */}
            <div className="space-y-3 lg:col-span-7">
              {hasIssues && (
                <Alert variant="warning" title="Cart Policy / Availability Issues Detected">
                  <ul className="list-disc pl-4">
                    {cart.issues.map((issue, idx) => (
                      <li key={idx}>{issue.message}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePruneIncompatible()}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-coral px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Remove Incompatible Items
                  </button>
                </Alert>
              )}

              {cart.items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  disabled={busy}
                  onUpdateQuantity={(id, qty) => void handleUpdateQty(id, qty)}
                  onRemove={(id) => void handleRemove(id)}
                />
              ))}

              <Link
                href={cart.restaurant ? `/restaurants/${cart.restaurant.id}` : "/restaurants"}
                className="flex items-center justify-center gap-2 rounded-full border-2 border-dashed border-orange-300 bg-twiggy-orange-surface/40 px-5 py-3 text-xs font-bold text-twiggy-orange transition hover:bg-twiggy-orange-surface"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Add More Items from {cart.restaurant?.name ?? "Partner Kitchens"}
              </Link>
            </div>

            {/* Right Column: Sticky YumBites Summary & Server Preview Gate */}
            <aside className="space-y-4 lg:col-span-5">
              {profile && (
                <BudgetGuardrailMeter
                  totalInr={cart.pricing.total}
                  defaultBudgetInr={profile.defaultBudget}
                  requestedBudgetInr={null}
                />
              )}

              <div className="rounded-twiggy-xl border border-slate-200 bg-white p-5 shadow-card">
                <PriceSummary pricing={cart.pricing} />

                <div className="mt-4 flex items-center gap-2 rounded-twiggy-sm bg-twiggy-mint/55 px-3 py-2 text-[11px] font-medium text-twiggy-forest">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-twiggy-fresh" aria-hidden="true" />
                  <span>
                    Totals and dietary/allergen safety are revalidated on the server before issuing
                    your 5-minute confirmation ID.
                  </span>
                </div>

                <Link
                  href="/checkout"
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-twiggy-md bg-twiggy-orange px-5 py-3 text-sm font-bold text-white shadow-card transition hover:bg-twiggy-orange-hover"
                >
                  Continue to Server Preview
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  );
}
