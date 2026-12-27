"use client";

import React from "react";
import type { GenieToolTraceEntry } from "@twiggy/contracts";
import { resolveAvatar } from "../../design-system";
import { cn } from "../../lib/utils";
import { TwiggyImage } from "../media/TwiggyImage";
import { ToolTrace } from "./ToolTrace";

export interface ChatMessageProps {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp?: string;
  streaming?: boolean;
  traces?: readonly GenieToolTraceEntry[];
  attachmentSlot?: React.ReactNode;
  className?: string;
}

export function ChatMessage({
  role,
  content,
  timestamp,
  streaming = false,
  traces,
  attachmentSlot,
  className,
}: ChatMessageProps) {
  const isUser = role === "user";
  const avatarVisual = resolveAvatar(isUser ? "customer" : "genie");

  return (
    <div
      className={cn(
        "flex gap-3 animate-twiggy-fade-in",
        isUser ? "flex-row-reverse" : "flex-row",
        className,
      )}
    >
      <TwiggyImage
        visual={avatarVisual}
        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 shadow-surface"
      />

      <div className={cn("min-w-0 max-w-[85%] space-y-2", isUser && "items-end text-right")}>
        <div
          className={cn(
            "inline-block rounded-card px-4 py-3 text-left text-[15px] leading-relaxed shadow-surface",
            isUser
              ? "bg-twiggy-navy text-white"
              : "border border-slate-200 bg-white text-twiggy-charcoal",
          )}
        >
          <p className="whitespace-pre-line">{content}</p>
          {streaming && (
            <span className="mt-1 inline-block h-2 w-2 rounded-full bg-twiggy-orange animate-twiggy-pulse-subtle" />
          )}
        </div>

        {!isUser && traces && traces.length > 0 && <ToolTrace traces={traces} />}
        {attachmentSlot}

        {timestamp && (
          <p suppressHydrationWarning className="font-mono text-[10px] text-slate-400 tabular-nums">
            {timestamp}
          </p>
        )}
      </div>
    </div>
  );
}
