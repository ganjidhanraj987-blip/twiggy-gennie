'use client';

import React from "react";
import Link from "next/link";
import {
  History,
  LogOut,
  MessageSquarePlus,
  Package,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { ConversationSummaryView, OrderView, UserProfileView } from "@twiggy/contracts";
import { formatInr } from "../../design-system";
import { cn } from "../../lib/utils";
import { OrderStatusBadge } from "../orders/OrderStatusBadge";

export interface GenieLeftPanelProps {
  conversations: readonly ConversationSummaryView[];
  activeConversationId: string | null;
  recentOrders: readonly OrderView[];
  userName?: string | null;
  userEmail?: string | null;
  profile?: UserProfileView | null;
  profileComplete?: boolean;
  onNewConversation: () => void;
  onSelectConversation: (conversationId: string) => void;
  onTrackOrderInChat: (orderId: string) => void;
  onLogout?: () => void;
}

/**
 * Step 9.4 — Left Panel of the Signature 3-Panel Genie Workspace.
 * Includes: New conversation · Recent conversations · Saved/recent orders · Profile shortcut.
 */
export function GenieLeftPanel({
  conversations,
  activeConversationId,
  recentOrders,
  userName,
  userEmail,
  profile,
  profileComplete = false,
  onNewConversation,
  onSelectConversation,
  onTrackOrderInChat,
  onLogout,
}: GenieLeftPanelProps) {
  return (
    <aside
      aria-label="Genie conversations and shortcuts"
      className="flex h-full flex-col bg-white"
    >
      {/* New Conversation CTA */}
      <div className="border-b border-slate-100 p-3.5">
        <button
          type="button"
          onClick={onNewConversation}
          className="flex w-full items-center justify-center gap-2 rounded-twiggy-sm bg-twiggy-forest px-3.5 py-2.5 text-xs font-semibold text-white shadow-surface transition hover:bg-twiggy-forest-hover"
        >
          <MessageSquarePlus className="h-4 w-4 text-twiggy-mint" />
          New Conversation
        </button>
      </div>

      {/* Scrollable Recent Conversations + Saved Orders */}
      <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
        {/* Recent Conversations */}
        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <History className="h-3.5 w-3.5 text-twiggy-fresh" />
              Recent Conversations
            </h2>
            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
              {conversations.length}
            </span>
          </div>

          {conversations.length === 0 ? (
            <p className="rounded-twiggy-sm border border-dashed border-slate-200 bg-twiggy-cream/60 px-3 py-2.5 text-[11px] text-slate-500">
              Start chatting with Genie to save multi-turn conversations here.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <li key={conv.id}>
                    <button
                      type="button"
                      onClick={() => onSelectConversation(conv.id)}
                      className={cn(
                        "flex w-full flex-col rounded-twiggy-sm px-3 py-2 text-left transition-colors",
                        isActive
                          ? "bg-twiggy-mint text-twiggy-forest"
                          : "text-slate-700 hover:bg-twiggy-cream",
                      )}
                    >
                      <span className="truncate text-xs font-semibold">
                        {conv.title || "Genie Conversation"}
                      </span>
                      <span className="mt-0.5 flex items-center justify-between text-[10px] opacity-75 tabular-nums">
                        <span>{conv.messageCount} msgs</span>
                        {conv.activeOrderId && (
                          <span className="font-mono">{conv.activeOrderId.slice(0, 10)}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Saved & Recent Orders */}
        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Package className="h-3.5 w-3.5 text-twiggy-fresh" />
              Saved Orders
            </h2>
            <Link
              href="/orders"
              className="text-[11px] font-semibold text-twiggy-forest hover:underline"
            >
              All →
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="rounded-twiggy-sm border border-dashed border-slate-200 bg-twiggy-cream/60 px-3 py-2.5 text-[11px] text-slate-500">
              Confirmed orders will appear here for 1-click tracking & reordering.
            </p>
          ) : (
            <ul className="space-y-2">
              {recentOrders.slice(0, 4).map((ord) => (
                <li
                  key={ord.id}
                  className="rounded-twiggy-sm border border-slate-200 bg-twiggy-cream/60 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate font-semibold text-twiggy-charcoal">
                      {ord.restaurant.name}
                    </span>
                    <span className="shrink-0 font-bold text-twiggy-charcoal tabular-nums">
                      {formatInr(ord.total)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <OrderStatusBadge status={ord.status} />
                    <button
                      type="button"
                      onClick={() => onTrackOrderInChat(ord.id)}
                      className="text-[11px] font-semibold text-twiggy-forest hover:underline"
                    >
                      Track in chat
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Profile & Safety Shortcut Footer */}
      <div className="border-t border-slate-100 bg-twiggy-cream/70 p-3.5">
        <div className="rounded-twiggy-md border border-emerald-200 bg-white p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-twiggy-forest">
              <ShieldCheck className="h-3.5 w-3.5 text-twiggy-fresh" />
              {profile?.diet ? `${profile.diet.toUpperCase()} Guard` : "Safety Profile"}
            </span>
            {profile?.city && (
              <span className="rounded-full bg-twiggy-mint px-2 py-0.5 text-[10px] font-semibold text-twiggy-forest">
                {profile.city}
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-600">
            {profile
              ? `Avoid: ${profile.allergens.length > 0 ? profile.allergens.join(", ") : "none"} · Cap ${formatInr(profile.defaultBudget)}`
              : profileComplete
                ? "Dietary & allergen profile active"
                : "Complete onboarding to lock safety rules"}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <Link
              href={profileComplete ? "/profile" : "/onboarding"}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-twiggy-forest hover:underline"
            >
              <UserCheck className="h-3.5 w-3.5" />
              {profileComplete ? "Profile settings" : "Complete setup"}
            </Link>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-twiggy-coral"
              >
                <LogOut className="h-3 w-3" />
                Sign out
              </button>
            )}
          </div>
          {userName && (
            <p className="mt-1 truncate text-[10px] text-slate-400">
              {userName} {userEmail ? `· ${userEmail}` : ""}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
