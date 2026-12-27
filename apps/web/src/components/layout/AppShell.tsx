'use client';

import React, { useState } from "react";
import { cn } from "../../lib/utils";
import { MobileNav } from "../navigation/MobileNav";
import { Footer } from "./Footer";
import { DEFAULT_HEADER_NAV, Header, type HeaderNavItem } from "./Header";
import { Sidebar, type SidebarSection } from "./Sidebar";

export interface AppShellProps {
  children: React.ReactNode;
  activePath?: string;
  navItems?: readonly HeaderNavItem[];
  sidebarSections?: readonly SidebarSection[];
  sidebarHeader?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  safetySummary?: string;
  cartItemCount?: number;
  userName?: string | null;
  hideFooter?: boolean;
  fullBleed?: boolean;
  className?: string;
}

/**
 * Step 9.2 — Unified Application Shell combining sticky Header, collapsible desktop Sidebar,
 * accessible MobileNav drawer, responsive content canvas, and Footer.
 */
export function AppShell({
  children,
  activePath,
  navItems = DEFAULT_HEADER_NAV,
  sidebarSections,
  sidebarHeader,
  sidebarFooter,
  safetySummary,
  cartItemCount,
  userName,
  hideFooter = false,
  fullBleed = false,
  className,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-twiggy-cream text-twiggy-charcoal">
      <Header
        navItems={navItems}
        activePath={activePath}
        cartItemCount={cartItemCount}
        userName={userName}
        onOpenMobileNav={() => setMobileOpen(true)}
      />

      <MobileNav
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        items={navItems}
        activePath={activePath}
      />

      <div className="flex flex-1">
        {sidebarSections && sidebarSections.length > 0 && (
          <div className="hidden lg:block">
            <Sidebar
              sections={sidebarSections}
              headerSlot={sidebarHeader}
              footerSlot={sidebarFooter}
              safetySummary={safetySummary}
            />
          </div>
        )}

        <main
          className={cn(
            "min-w-0 flex-1",
            !fullBleed && "mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6",
            className,
          )}
        >
          {children}
        </main>
      </div>

      {!hideFooter && <Footer />}
    </div>
  );
}
