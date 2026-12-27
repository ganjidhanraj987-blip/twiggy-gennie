'use client';

import React, { useState } from "react";
import { Send, Square } from "lucide-react";
import { cn } from "../../lib/utils";

export interface ChatInputProps {
  onSend: (message: string) => void;
  onStop?: () => void;
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  quickPrompts?: readonly string[];
  className?: string;
}

export function ChatInput({
  onSend,
  onStop,
  loading = false,
  disabled = false,
  placeholder = "Ask Genie... e.g. 'Order something spicy under ₹300 in 30 mins, no peanuts'",
  quickPrompts,
  className,
}: ChatInputProps) {
  const [value, setValue] = useState("");

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed || loading || disabled) return;
    onSend(trimmed);
    setValue("");
  };

  return (
    <div className={cn("space-y-2.5", className)}>
      {quickPrompts && quickPrompts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading || disabled}
              onClick={() => onSend(prompt)}
              className="rounded-full border border-emerald-200 bg-twiggy-cream px-3 py-1 text-[11px] font-semibold text-twiggy-forest transition hover:bg-twiggy-mint disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2 rounded-card border border-slate-300 bg-white p-2 shadow-surface focus-within:border-twiggy-forest focus-within:ring-2 focus-within:ring-twiggy-forest/15">
        <textarea
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          aria-label="Message Genie"
          className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-twiggy-charcoal placeholder:text-slate-400 focus:outline-none"
        />

        {loading && onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-twiggy-sm bg-twiggy-coral text-white transition hover:opacity-90"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            disabled={loading || disabled || value.trim().length === 0}
            onClick={submit}
            aria-label="Send message to Genie"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-twiggy-sm bg-twiggy-forest text-white transition hover:bg-twiggy-forest-hover disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
