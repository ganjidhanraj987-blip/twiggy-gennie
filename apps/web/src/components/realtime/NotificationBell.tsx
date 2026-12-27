'use client';

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Radio, Trash2 } from "lucide-react";
import { cn } from "../../lib/utils";
import { OrderStatusBadge } from "../orders/OrderStatusBadge";
import { useLiveOrderTracking } from "./LiveOrderTrackingProvider";

/**
 * Step 10.1 — Global Live Order Notification Interface mounted in Header.
 * Displays live SSE connection indicator, unread badge, chronological order status updates,
 * mark-all-read, clear, and 1-click links to `/orders/[id]`.
 */
export function NotificationBell() {
  const {
    connectionState,
    notifications,
    unreadCount,
    markAllRead,
    markRead,
    clearNotifications,
  } = useLiveOrderTracking();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onOutside);
    };
  }, [open]);

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Order notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-twiggy-sm border border-slate-200 bg-twiggy-cream text-twiggy-charcoal transition hover:border-twiggy-forest/40 hover:bg-twiggy-mint/50"
      >
        <Bell className="h-4 w-4 text-twiggy-forest" />
        {connectionState === "connected" && (
          <span
            title="Live SSE connected"
            className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-twiggy-fresh-bright ring-2 ring-white"
          />
        )}
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-twiggy-coral px-1 font-mono text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Live order notifications"
          className="absolute right-0 top-11 z-50 w-80 max-w-[90vw] rounded-twiggy-lg border border-slate-200 bg-white shadow-popover animate-twiggy-fade-in"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="text-xs font-bold text-twiggy-charcoal">Live Order Updates</h3>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                <Radio
                  className={cn(
                    "h-3 w-3",
                    connectionState === "connected" ? "text-twiggy-fresh" : "text-amber-500",
                  )}
                />
                {connectionState === "connected"
                  ? "SSE Stream Live"
                  : connectionState === "reconnecting"
                    ? "Reconnecting..."
                    : "Sign in for live alerts"}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  title="Mark all read"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-twiggy-cream hover:text-twiggy-forest"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearNotifications}
                  title="Clear notifications"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-twiggy-coral-surface hover:text-twiggy-coral"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {notifications.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-500">
                Real-time order updates will appear here as your kitchen prepares and delivers your
                order.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={`/orders/${n.orderId}`}
                      onClick={() => {
                        markRead(n.id);
                        setOpen(false);
                      }}
                      className={cn(
                        "block rounded-twiggy-sm border p-2.5 text-xs transition-colors",
                        n.read
                          ? "border-slate-100 bg-white hover:bg-twiggy-cream/60"
                          : "border-emerald-200 bg-twiggy-mint/35 hover:bg-twiggy-mint/55",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-twiggy-charcoal">{n.title}</span>
                        <OrderStatusBadge status={n.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">{n.message}</p>
                      <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                        {n.orderId} ·{" "}
                        {new Date(n.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
