'use client';

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";

export interface GenieDrawerProps {
  open: boolean;
  onClose: () => void;
  side: "left" | "right";
  title: string;
  children: React.ReactNode;
}

/**
 * Step 9.4 — Accessible mobile drawer collapsing the Left Sidebar or Right Live Cart
 * cleanly on narrow viewports (< lg / < xl) with Escape-key dismissal and focus safety.
 */
export function GenieDrawer({ open, onClose, side, title, children }: GenieDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex"
    >
      <div
        className="fixed inset-0 bg-twiggy-charcoal/45 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={cn(
          "relative z-10 flex h-full w-80 max-w-[90vw] flex-col bg-white shadow-popover",
          side === "right" ? "ml-auto" : "mr-auto",
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-twiggy-charcoal">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-twiggy-cream hover:text-twiggy-charcoal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
