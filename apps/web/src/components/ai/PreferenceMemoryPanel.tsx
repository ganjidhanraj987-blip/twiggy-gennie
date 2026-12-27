'use client';

import React from "react";
import {
  Check,
  Flame,
  Heart,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type {
  PreferenceMemorySummary,
  PreferenceProposal,
} from "@twiggy/contracts";

/**
 * Step 8.7 — User-Approved Preference Memory Panel.
 * Displays confirmed cuisines, frequent dishes, previous restaurants & spice levels,
 * plus explicit opt-in consent cards for proposed taste preferences (zero silent saves).
 */
export function PreferenceMemoryPanel({
  memory,
  pendingProposals = [],
  onApproveProposal,
  onDismissProposal,
  onDeletePreference,
}: {
  memory: PreferenceMemorySummary;
  pendingProposals?: readonly PreferenceProposal[];
  onApproveProposal?: (proposal: PreferenceProposal) => void;
  onDismissProposal?: (proposal: PreferenceProposal) => void;
  onDeletePreference?: (preferenceId: string) => void;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3.5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
            <Heart className="h-3.5 w-3.5 text-[#16A34A]" />
            Step 8.7 · Preference Memory
          </span>
          <h3 className="mt-1.5 text-sm font-bold text-zinc-900">
            Your Confirmed Taste Profile
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#14532D]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
          Opt-In Only
        </span>
      </div>

      {/* Explicit Consent Proposals (Never Silently Auto-Saved) */}
      {pendingProposals.length > 0 && (
        <div className="mt-3.5 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            Save to Your Taste Memory?
          </p>
          {pendingProposals.map((prop, idx) => (
            <div
              key={`${prop.category}-${prop.value}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs"
            >
              <div>
                <p className="font-semibold text-zinc-900">{prop.reason}</p>
                <p className="mt-0.5 font-mono text-[10px] text-zinc-600">
                  {prop.category}: {prop.value}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onApproveProposal?.(prop)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#166534]"
                >
                  <Check className="h-3 w-3" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => onDismissProposal?.(prop)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  <X className="h-3 w-3" />
                  Skip
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4 Taste Memory Dimensions */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
            <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" />
            Preferred Cuisines
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {memory.preferredCuisines.length > 0 ? (
              memory.preferredCuisines.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-emerald-200 bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]"
                >
                  {c}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-zinc-500">No saved cuisines yet</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
            <Flame className="h-3.5 w-3.5 text-orange-600" />
            Preferred Spice Levels
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {memory.preferredSpiceLevels.length > 0 ? (
              memory.preferredSpiceLevels.map((s) => (
                <span
                  key={s}
                  className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-900"
                >
                  {s}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-zinc-500">No saved spice preference yet</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
            <UtensilsCrossed className="h-3.5 w-3.5 text-[#14532D]" />
            Frequently Ordered Dishes
          </div>
          <ul className="mt-2 space-y-1 text-[11px] text-zinc-700">
            {memory.frequentlyOrderedDishes.length > 0 ? (
              memory.frequentlyOrderedDishes.slice(0, 4).map((d) => (
                <li key={d.dishId} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{d.dishName}</span>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-500 tabular-nums">
                    {d.orderCount}×
                  </span>
                </li>
              ))
            ) : (
              <li className="text-zinc-500">Appears after confirmed orders</li>
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-[#FAF8F5] p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
            <Store className="h-3.5 w-3.5 text-[#14532D]" />
            Previous Restaurants
          </div>
          <ul className="mt-2 space-y-1 text-[11px] text-zinc-700">
            {memory.previousRestaurants.length > 0 ? (
              memory.previousRestaurants.slice(0, 4).map((r) => (
                <li key={r.restaurantId} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{r.restaurantName}</span>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-500 tabular-nums">
                    {r.orderCount}×
                  </span>
                </li>
              ))
            ) : (
              <li className="text-zinc-500">Appears after confirmed orders</li>
            )}
          </ul>
        </div>
      </div>

      {/* Explicit Saved Rows with Delete Control */}
      {memory.confirmedExplicitPreferences.length > 0 && onDeletePreference && (
        <div className="mt-3.5 border-t border-zinc-100 pt-3">
          <p className="text-[11px] font-semibold text-zinc-700">Saved Explicit Preferences</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {memory.confirmedExplicitPreferences.map((pref) => (
              <span
                key={pref.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] text-zinc-800"
              >
                <span className="font-mono text-[10px] text-zinc-500">{pref.category}:</span>
                <span className="font-medium">{pref.value}</span>
                <button
                  type="button"
                  onClick={() => onDeletePreference(pref.id)}
                  className="text-zinc-400 hover:text-rose-600"
                  aria-label={`Remove ${pref.value}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Privacy Guarantee Notice */}
      <p className="mt-3.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
        <strong>Privacy boundary:</strong> Genie learns only from confirmed orders and preferences
        you explicitly approve. Health conditions, allergies, and dietary rules are never silently
        inferred from casual chat — update them anytime in Profile Safety Settings.
      </p>
    </section>
  );
}
