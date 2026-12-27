'use client';

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Menu, Search, ShoppingBag, Sparkles, User } from "lucide-react";
import { cn } from "../../lib/utils";
import { formatInr } from "../../design-system";
import { useCart } from "../commerce/CartProvider";
import { NotificationBell } from "../realtime/NotificationBell";

export interface HeaderNavItem {
  label: string;
  href: string;
  active?: boolean;
}

export const DEFAULT_HEADER_NAV: readonly HeaderNavItem[] = [
  { label: "Genie AI", href: "/genie" },
  { label: "Restaurants", href: "/restaurants" },
  { label: "All Dishes", href: "/dishes" },
  { label: "Orders", href: "/orders" },
  { label: "Developer MCP", href: "/developer" },
  { label: "Evaluation", href: "/evaluation" },
  { label: "Admin", href: "/admin" },
];

export interface HeaderProps {
  navItems?: readonly HeaderNavItem[];
  activePath?: string;
  cartItemCount?: number;
  userName?: string | null;
  onOpenMobileNav?: () => void;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function Header({
  navItems = DEFAULT_HEADER_NAV,
  activePath,
  cartItemCount,
  userName,
  onOpenMobileNav,
  rightSlot,
  className,
}: HeaderProps) {
  const liveCart = useCart();
  const resolvedCartCount = cartItemCount ?? liveCart.totalUnits;
  const resolvedSubtotal = cartItemCount === undefined ? liveCart.subtotal : 0;
  const hasCartItems = resolvedCartCount > 0;
  const isCartActive = activePath === "/cart";

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 shadow-surface backdrop-blur-xl",
        className,
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {onOpenMobileNav && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-twiggy-sm border border-slate-200 bg-twiggy-cream text-twiggy-charcoal hover:bg-twiggy-mint/60 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-twiggy-sm bg-twiggy-forest text-white shadow-surface">
              <Sparkles className="h-4 w-4 text-twiggy-mint" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-twiggy-charcoal">
                Twiggy Genie
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-twiggy-fresh">
                Intelligent Food Commerce
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const isActive = item.active ?? (activePath ? activePath === item.href : false);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative rounded-twiggy-sm px-3.5 py-2 text-xs font-semibold transition-colors",
                  isActive
                    ? "text-twiggy-forest"
                    : "text-slate-600 hover:text-twiggy-charcoal",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="twiggy-active-nav-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-twiggy-sm border border-emerald-200 bg-twiggy-mint shadow-sm"
                  />
                )}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("twiggy:open-command-palette"))}
            aria-label="Open AI Command Palette"
            className="hidden items-center gap-2 rounded-twiggy-sm border border-slate-200 bg-twiggy-cream/90 px-2.5 py-1.5 text-xs font-semibold text-slate-600 shadow-surface transition hover:border-twiggy-orange/45 hover:bg-white hover:text-twiggy-charcoal md:inline-flex"
          >
            <Search className="h-3.5 w-3.5 text-twiggy-orange" aria-hidden="true" />
            <span>Ask AI</span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
              Ctrl+K
            </kbd>
          </button>
          {rightSlot}
          <NotificationBell />
          <Link
            href="/cart"
            aria-label={`Shopping cart with ${resolvedCartCount} ${resolvedCartCount === 1 ? "item" : "items"}`}
            className={cn(
              "group relative inline-flex h-10 items-center gap-2 rounded-twiggy-sm border px-3 text-xs font-bold transition-all duration-200",
              hasCartItems
                ? "border-twiggy-orange/40 bg-twiggy-orange-surface text-twiggy-charcoal shadow-surface hover:border-twiggy-orange hover:bg-twiggy-orange/15"
                : isCartActive
                  ? "border-twiggy-forest/40 bg-twiggy-mint/60 text-twiggy-forest"
                  : "border-slate-200 bg-twiggy-cream text-twiggy-charcoal hover:border-twiggy-forest/40 hover:bg-twiggy-mint/50",
              liveCart.justUpdated && "scale-105 ring-4 ring-twiggy-orange/25",
            )}
          >
            <span className="relative inline-flex items-center justify-center">
              <ShoppingBag
                className={cn(
                  "h-4 w-4 transition-transform duration-200 group-hover:scale-110",
                  hasCartItems ? "text-twiggy-orange" : "text-twiggy-forest",
                )}
              />
              {hasCartItems && (
                <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-twiggy-orange ring-2 ring-white" />
              )}
            </span>

            <span className="hidden sm:inline">
              {hasCartItems && resolvedSubtotal > 0 ? formatInr(resolvedSubtotal) : "Cart"}
            </span>

            <span
              className={cn(
                "inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums transition-transform duration-200",
                hasCartItems
                  ? "bg-twiggy-orange text-white shadow-sm"
                  : "bg-slate-200/80 text-slate-600",
                liveCart.justUpdated && "scale-125",
              )}
            >
              {resolvedCartCount > 99 ? "99+" : resolvedCartCount}
            </span>
          </Link>

          <Link
            href={userName ? "/profile" : "/login"}
            className="inline-flex items-center gap-1.5 rounded-twiggy-sm bg-twiggy-forest px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-twiggy-forest-hover"
          >
            <User className="h-3.5 w-3.5" />
            <span className="max-w-[110px] truncate">{userName ?? "Sign in"}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
