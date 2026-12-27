"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ShoppingBag, Sparkles, X } from "lucide-react";
import { useCart } from "../commerce/CartProvider";
import { cn } from "../../lib/utils";
import type { HeaderNavItem } from "../layout/Header";

export interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  items: readonly HeaderNavItem[];
  activePath?: string;
}

export function MobileNav({ open, onClose, items, activePath }: MobileNavProps) {
  const { totalUnits } = useCart();
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <div className="fixed inset-0 bg-twiggy-charcoal/45 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-popover">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-twiggy-sm bg-twiggy-forest text-white">
              <Sparkles className="h-4 w-4 text-twiggy-mint" />
            </span>
            <span className="text-sm font-bold text-twiggy-charcoal">Twiggy Genie</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-twiggy-cream hover:text-twiggy-charcoal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {items.map((item) => {
            const isActive = item.active ?? (activePath ? activePath === item.href : false);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "block rounded-twiggy-sm px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  isActive
                    ? "bg-twiggy-mint text-twiggy-forest"
                    : "text-slate-700 hover:bg-twiggy-cream",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/cart"
            onClick={onClose}
            className="mt-2 flex items-center justify-between rounded-twiggy-sm border border-twiggy-orange/30 bg-twiggy-orange-surface px-3.5 py-2.5 text-sm font-bold text-twiggy-charcoal"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-twiggy-orange" />
              Cart
            </span>
            <span className="rounded-full bg-twiggy-orange px-2 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
              {totalUnits}
            </span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
