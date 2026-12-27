"use client";

import React, { useId } from "react";
import { cn } from "../../lib/utils";

export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  description?: string;
}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { label, description, className, id, checked, ...props },
  ref,
) {
  const autoId = useId();
  const radioId = id ?? autoId;

  return (
    <label
      htmlFor={radioId}
      className={cn(
        "flex cursor-pointer items-start gap-2.5 rounded-twiggy-sm border p-3 transition-colors",
        checked
          ? "border-twiggy-forest bg-twiggy-mint/45"
          : "border-slate-200 bg-white hover:bg-twiggy-cream",
        props.disabled && "cursor-not-allowed opacity-55",
        className,
      )}
    >
      <input
        ref={ref}
        id={radioId}
        type="radio"
        checked={checked}
        className="mt-0.5 h-4 w-4 border-slate-300 accent-[#14532D] focus:ring-2 focus:ring-twiggy-forest/30"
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

export interface RadioGroupOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function RadioGroup({
  name,
  legend,
  value,
  options,
  onChange,
  className,
}: {
  name: string;
  legend?: string;
  value: string;
  options: readonly RadioGroupOption[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <fieldset className={cn("space-y-2", className)}>
      {legend && <legend className="text-xs font-semibold text-twiggy-charcoal">{legend}</legend>}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((opt) => (
          <Radio
            key={opt.value}
            name={name}
            value={opt.value}
            label={opt.label}
            description={opt.description}
            disabled={opt.disabled}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
