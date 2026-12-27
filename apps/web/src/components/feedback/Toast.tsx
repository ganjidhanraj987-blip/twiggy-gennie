"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from "lucide-react";
import { cn } from "../../lib/utils";

export type ToastVariant = "info" | "success" | "warning" | "error";

export interface ToastMessage {
  id: string;
  variant?: ToastVariant;
  title: string;
  description?: string;
}

const TOAST_STYLES: Record<ToastVariant, { border: string; icon: React.ReactNode }> = {
  info: { border: "border-sky-200", icon: <Info className="h-4 w-4 text-sky-600" /> },
  success: {
    border: "border-emerald-300",
    icon: <CheckCircle2 className="h-4 w-4 text-twiggy-fresh" />,
  },
  warning: {
    border: "border-amber-300",
    icon: <AlertTriangle className="h-4 w-4 text-twiggy-citrus" />,
  },
  error: { border: "border-rose-300", icon: <ShieldAlert className="h-4 w-4 text-twiggy-coral" /> },
};

export function Toast({
  toast,
  onDismiss,
  className,
}: {
  toast: ToastMessage;
  onDismiss?: (id: string) => void;
  className?: string;
}) {
  const variant = toast.variant ?? "info";
  const s = TOAST_STYLES[variant];
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex w-full max-w-sm items-start gap-2.5 rounded-card border bg-white p-3.5 text-xs shadow-elevated animate-twiggy-fade-in",
        s.border,
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">{s.icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-twiggy-charcoal">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-slate-600">{toast.description}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 text-slate-400 hover:bg-twiggy-cream hover:text-twiggy-charcoal"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: readonly ToastMessage[];
  onDismiss?: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <Toast toast={t} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  );
}
