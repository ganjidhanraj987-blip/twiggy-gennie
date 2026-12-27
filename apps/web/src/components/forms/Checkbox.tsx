"use client";

import React, { useId } from "react";
import { cn } from "../../lib/utils";

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  description?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, className, id, ...props },
  ref,
) {
  const autoId = useId();
  const boxId = id ?? autoId;

  return (
    <label
      htmlFor={boxId}
      className={cn(
        "flex cursor-pointer items-start gap-2.5 rounded-twiggy-sm border border-transparent p-1.5 transition hover:bg-twiggy-cream/70",
        props.disabled && "cursor-not-allowed opacity-55",
        className,
      )}
    >
      <input
        ref={ref}
        id={boxId}
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#14532D] focus:ring-2 focus:ring-twiggy-forest/30"
        {...props}
      />
      <span className="leading-snug">
        <span className="block text-xs font-semibold text-twiggy-charcoal">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[11px] text-slate-500">{description}</span>
        )}
      </span>
    </label>
  );
});
