"use client";

import { Check } from "lucide-react";
import { ONBOARDING_STEPS } from "@twiggy/contracts";

interface OnboardingStepperProps {
  currentStep: number;
  onSelectStep: (step: number) => void;
}

export function OnboardingStepper({ currentStep, onSelectStep }: OnboardingStepperProps) {
  const progressPct = Math.round(((currentStep - 1) / (ONBOARDING_STEPS.length - 1)) * 100);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
        <span>
          Step {currentStep} of {ONBOARDING_STEPS.length}
        </span>
        <span className="tabular-nums font-semibold text-twiggy-forest">
          {progressPct}% complete
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
        <div
          className="h-full rounded-full bg-twiggy-forest transition-all duration-300"
          style={{ width: `${Math.max(8, progressPct)}%` }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {ONBOARDING_STEPS.map((step) => {
          const isCompleted = step.id < currentStep;
          const isActive = step.id === currentStep;
          const canJump = step.id <= currentStep;

          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!canJump}
                onClick={() => canJump && onSelectStep(step.id)}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  isActive
                    ? "border-twiggy-forest bg-twiggy-mint/50 text-twiggy-charcoal shadow-sm"
                    : isCompleted
                      ? "border-emerald-200 bg-white text-twiggy-forest hover:bg-emerald-50"
                      : "cursor-not-allowed border-slate-200/80 bg-slate-50/80 text-slate-400"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                    isCompleted
                      ? "bg-twiggy-fresh text-white"
                      : isActive
                        ? "bg-twiggy-forest text-white"
                        : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" /> : step.id}
                </span>
                <span className="truncate text-xs font-semibold">{step.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
