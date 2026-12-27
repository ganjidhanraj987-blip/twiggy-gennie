'use client';

import React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, MapPin, Plus } from "lucide-react";
import type { UserAddressView } from "@twiggy/contracts";
import { cn } from "../../lib/utils";

export interface DeliveryAddressSelectorProps {
  addresses: readonly UserAddressView[];
  selectedAddressId: string | null;
  restaurantCity?: string | null;
  onSelect: (addressId: string) => void;
  disabled?: boolean;
}

/**
 * Step 9.6 — Stage 3 Delivery Details Selector.
 * Lets the customer select a saved delivery address, warns if address city differs
 * from the active restaurant's city, and links cleanly to Profile address management.
 */
export function DeliveryAddressSelector({
  addresses,
  selectedAddressId,
  restaurantCity,
  onSelect,
  disabled = false,
}: DeliveryAddressSelectorProps) {
  return (
    <section className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-twiggy-charcoal">
          <MapPin className="h-4 w-4 text-twiggy-forest" />
          Delivery Address
        </h2>
        <Link
          href="/profile?tab=addresses"
          className="inline-flex items-center gap-1 text-xs font-semibold text-twiggy-forest hover:underline"
        >
          <Plus className="h-3.5 w-3.5" />
          Manage addresses
        </Link>
      </div>

      {addresses.length === 0 ? (
        <div className="mt-3 rounded-twiggy-md border border-dashed border-amber-300 bg-twiggy-citrus-surface p-3.5 text-xs text-amber-950">
          No saved delivery addresses found. Add an address in Profile settings or Twiggy will use
          your saved profile city centroid.
        </div>
      ) : (
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {addresses.map((addr) => {
            const selected = addr.id === selectedAddressId;
            const cityMismatch =
              Boolean(restaurantCity) &&
              addr.city.toLowerCase() !== restaurantCity!.toLowerCase();

            return (
              <button
                key={addr.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(addr.id)}
                className={cn(
                  "flex flex-col rounded-twiggy-md border p-3.5 text-left text-xs transition-colors disabled:opacity-60",
                  selected
                    ? "border-twiggy-forest bg-twiggy-mint/45"
                    : "border-slate-200 bg-twiggy-cream/50 hover:border-twiggy-forest/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-twiggy-charcoal">
                    {addr.label}
                    {addr.isDefault && (
                      <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-twiggy-forest">
                        Default
                      </span>
                    )}
                  </span>
                  {selected && <CheckCircle2 className="h-4 w-4 text-twiggy-fresh" />}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ""}
                </p>
                <p className="mt-0.5 font-medium text-slate-700">
                  {addr.city}
                  {addr.postalCode ? ` · ${addr.postalCode}` : ""}
                </p>

                {cityMismatch && (
                  <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    Restaurant is in {restaurantCity} (ETA adjusts dynamically)
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
