"use client";

import { CheckCircle2, Circle } from "lucide-react";

interface PasswordStrengthMeterProps {
  password: string;
}

export function evaluatePasswordRules(password: string) {
  return [
    { id: "len", label: "At least 8 characters", met: password.length >= 8 },
    { id: "alpha", label: "Contains a letter (A–Z)", met: /[A-Za-z]/.test(password) },
    { id: "num", label: "Contains a number (0–9)", met: /\d/.test(password) },
    {
      id: "strong",
      label: "Bonus: symbol or uppercase",
      met: /[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password),
    },
  ];
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  if (!password) return null;

  const rules = evaluatePasswordRules(password);
  const score = rules.filter((r) => r.met).length;
  const barColor =
    score <= 1 ? "bg-twiggy-coral" : score === 2 ? "bg-twiggy-citrus" : "bg-twiggy-fresh";

  return (
    <div
      className="mt-2.5 space-y-2 rounded-xl border border-slate-200 bg-twiggy-cream/80 p-3"
      aria-live="polite"
    >
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              step <= score ? barColor : "bg-slate-200"
            }`}
          />
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-1.5 text-xs ${
              rule.met ? "font-medium text-twiggy-forest" : "text-slate-500"
            }`}
          >
            {rule.met ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-twiggy-fresh" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
