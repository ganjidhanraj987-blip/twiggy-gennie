'use client';

import React, { useId } from "react";
import { cn } from "../../lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string | null;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, leftIcon, rightSlot, className, id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-twiggy-charcoal">
          {label}
          {props.required && <span className="ml-0.5 text-twiggy-coral">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 text-slate-400">{leftIcon}</span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errId : hint ? hintId : undefined}
          className={cn(
            "w-full rounded-twiggy-sm border bg-white px-3.5 py-2.5 text-sm text-twiggy-charcoal placeholder:text-slate-400 transition-colors focus:border-twiggy-forest focus:outline-none focus:ring-2 focus:ring-twiggy-forest/20 disabled:cursor-not-allowed disabled:bg-slate-50",
            leftIcon && "pl-10",
            rightSlot && "pr-10",
            error ? "border-twiggy-coral" : "border-slate-300",
            className,
          )}
          {...props}
        />
        {rightSlot && <div className="absolute right-2.5 flex items-center">{rightSlot}</div>}
      </div>

      {error ? (
        <p id={errId} role="alert" className="text-xs font-medium text-twiggy-coral">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
