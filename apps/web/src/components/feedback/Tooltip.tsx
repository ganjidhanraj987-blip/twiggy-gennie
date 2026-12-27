'use client';

import React, { useId, useState } from "react";
import { cn } from "../../lib/utils";

export function Tooltip({
  content,
  children,
  placement = "top",
  className,
}: {
  content: string;
  children: React.ReactNode;
  placement?: "top" | "bottom";
  className?: string;
}) {
  const [visible, setVisible] = useState(false);
  const tipId = useId();

  return (
    <span
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      aria-describedby={visible ? tipId : undefined}
    >
      {children}
      {visible && (
        <span
          id={tipId}
          role="tooltip"
          className={cn(
            "pointer-events-none absolute left-1/2 z-[70] w-max max-w-xs -translate-x-1/2 rounded-lg bg-twiggy-charcoal px-2.5 py-1.5 text-[11px] font-medium text-white shadow-popover",
            placement === "top" ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
