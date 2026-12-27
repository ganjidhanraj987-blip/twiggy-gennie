import type { GenieChatMessageInput, GenieSseEventType, LlmTokenUsage } from "@twiggy/contracts";
import { API_BASE_URL } from "../../lib/api";

export interface ParsedSseFrame {
  event: GenieSseEventType;
  data: Record<string, unknown>;
}

/**
 * Pure, chunk-safe SSE parser for `POST /api/genie/chat/stream`.
 * Handles arbitrarily split TCP/ReadableStream chunks and returns both complete
 * frames and the unparsed trailing buffer remainder.
 */
export function parseSseBuffer(buffer: string): { frames: ParsedSseFrame[]; remainder: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const frames: ParsedSseFrame[] = [];

  for (const rawBlock of blocks) {
    const trimmed = rawBlock.trim();
    if (!trimmed) continue;

    let eventName: GenieSseEventType = "text-delta";
    const dataLines: string[] = [];

    for (const line of trimmed.split("\n")) {
      if (line.startsWith("event:")) {
        eventName = line.slice("event:".length).trim() as GenieSseEventType;
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trim());
      }
    }

    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join("\n");
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      frames.push({ event: eventName, data: parsed });
    } catch {
      frames.push({ event: eventName, data: { raw: rawJson } });
    }
  }

  return { frames, remainder };
}

export interface StreamGenieTurnCallbacks {
  onMeta?: (meta: Record<string, unknown>) => void;
  onTextDelta?: (delta: string) => void;
  onToolCall?: (payload: {
    toolCallId: string;
    toolName: string;
    args: Record<string, unknown>;
  }) => void;
  onToolResult?: (payload: { toolCallId: string; toolName: string; result: unknown }) => void;
  onUsage?: (usage: LlmTokenUsage) => void;
  onDone?: (payload: Record<string, unknown>) => void;
  onError?: (payload: { code?: string; message: string }) => void;
}

/**
 * Consumes `POST /api/genie/chat/stream` over Fetch streaming with HTTP-only session cookie
 * credentials and AbortController cancellation support.
 */
export async function streamGenieChatTurn(
  params: {
    conversationId?: string;
    messages: GenieChatMessageInput[];
    signal?: AbortSignal;
  },
  callbacks: StreamGenieTurnCallbacks,
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/genie/chat/stream`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      conversationId: params.conversationId,
      messages: params.messages,
    }),
    signal: params.signal,
  });

  if (!res.ok) {
    let message = `Genie streaming failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body?.error?.message) message = body.error.message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }

  if (!res.body) {
    throw new Error("Streaming response body is unavailable in this browser.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let carry = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      carry += decoder.decode(value, { stream: true });
      const { frames, remainder } = parseSseBuffer(carry);
      carry = remainder;

      for (const frame of frames) {
        switch (frame.event) {
          case "meta":
            callbacks.onMeta?.(frame.data);
            break;
          case "text-delta":
            if (typeof frame.data.delta === "string") {
              callbacks.onTextDelta?.(frame.data.delta);
            }
            break;
          case "tool-call":
            callbacks.onToolCall?.({
              toolCallId: String(frame.data.toolCallId ?? `tc_${Date.now()}`),
              toolName: String(frame.data.toolName ?? "search_restaurants"),
              args: (frame.data.args ?? {}) as Record<string, unknown>,
            });
            break;
          case "tool-result":
            callbacks.onToolResult?.({
              toolCallId: String(frame.data.toolCallId ?? ""),
              toolName: String(frame.data.toolName ?? ""),
              result: frame.data.result,
            });
            break;
          case "usage":
            callbacks.onUsage?.(frame.data as unknown as LlmTokenUsage);
            break;
          case "done":
            callbacks.onDone?.(frame.data);
            break;
          case "error":
            callbacks.onError?.({
              code: typeof frame.data.code === "string" ? frame.data.code : undefined,
              message: String(frame.data.message ?? "Streaming error occurred."),
            });
            break;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
