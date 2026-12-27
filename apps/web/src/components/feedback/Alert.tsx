'use client';

import React from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { cn } from "../../lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "danger";

const ALERT_STYLES: Record<AlertVariant, { box: string; icon: React.ReactNode }> = {
  info: {
    box: "border-sky-200 bg-sky-50 text-sky-950",
    icon: <Info className="h-4 w-4 shrink-0 text-sky-600" />,
  },
  success: {
    box: "border-emerald-200 bg-twiggy-mint text-twiggy-forest",
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-twiggy-fresh" />,
  },
  warning: {
    box: "border-amber-200 bg-twiggy-citrus-surface text-amber-950",
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-twiggy-citrus" />,
  },
  danger: {
    box: "border-rose-200 bg-twiggy-coral-surface text-rose-950",
    icon: <ShieldAlert className="h-4 w-4 shrink-0 text-twiggy-coral" />,
  },
};

export function Alert({
  variant = "info",
  title,
  children,
  action,
  className,
}: {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const s = ALERT_STYLES[variant];
  return (
    <div
      role={variant === "danger" || variant === "warning" ? "alert" : "status"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-twiggy-md border p-3.5 text-xs",
        s.box,
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5">{s.icon}</span>
        <div>
          {title && <p className="font-bold">{title}</p>}
          <div className={title ? "mt-0.5 leading-relaxed" : "leading-relaxed"}>{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
