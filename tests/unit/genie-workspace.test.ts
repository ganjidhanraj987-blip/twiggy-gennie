import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSseBuffer } from "../../apps/web/src/components/genie/sseClient";
import { GENIE_STARTER_PROMPTS } from "../../apps/web/src/components/genie/types";

describe("Phase 09 · Step 9.4 — Signature 3-Panel Genie Workspace & SSE Client", () => {
  it("parses all 7 typed Genie SSE events accurately across fragmented TCP chunks", () => {
    const fullStream = [
      'event: meta\ndata: {"provider":"google","modelId":"gemini-2.5-flash"}\n\n',
      'event: tool-call\ndata: {"toolCallId":"tc_1","toolName":"search_restaurants","args":{"city":"Hyderabad"}}\n\n',
      'event: tool-result\ndata: {"toolCallId":"tc_1","toolName":"search_restaurants","result":{"ok":true}}\n\n',
      'event: text-delta\ndata: {"delta":"I found 3 spicy "}\n\n',
      'event: text-delta\ndata: {"delta":"veg options under ₹300."}\n\n',
      'event: usage\ndata: {"provider":"google","modelId":"gemini-2.5-flash","promptTokens":400,"completionTokens":120,"totalTokens":520,"estimatedCostUsd":0.000132}\n\n',
      'event: done\ndata: {"finishReason":"stop","toolCallCount":1,"latencyMs":420}\n\n',
    ].join("");

    // Split mid-frame across 3 arbitrary chunks to verify remainder buffering!
    const chunk1 = fullStream.slice(0, 95);
    const chunk2 = fullStream.slice(95, 290);
    const chunk3 = fullStream.slice(290);

    const r1 = parseSseBuffer(chunk1);
    const r2 = parseSseBuffer(r1.remainder + chunk2);
    const r3 = parseSseBuffer(r2.remainder + chunk3);

    const allFrames = [...r1.frames, ...r2.frames, ...r3.frames];
    expect(r3.remainder).toBe("");
    expect(allFrames.map((f) => f.event)).toEqual([
      "meta",
      "tool-call",
      "tool-result",
      "text-delta",
      "text-delta",
      "usage",
      "done",
    ]);

    const combinedText = allFrames
      .filter((f) => f.event === "text-delta")
      .map((f) => String(f.data.delta))
      .join("");
    expect(combinedText).toBe("I found 3 spicy veg options under ₹300.");
  });

  it("handles SSE error frames and malformed JSON gracefully without throwing", () => {
    const badChunk =
      'event: error\ndata: {"code":"LLM_RATE_LIMITED","message":"Retry shortly"}\n\n' +
      "event: text-delta\ndata: not-valid-json\n\n";
    const parsed = parseSseBuffer(badChunk);
    expect(parsed.frames).toHaveLength(2);
    expect(parsed.frames[0]?.event).toBe("error");
    expect(parsed.frames[0]?.data.code).toBe("LLM_RATE_LIMITED");
    expect(parsed.frames[1]?.data.raw).toBe("not-valid-json");
  });

  it("verifies all 3 desktop panels, mobile drawers, starter prompts & /genie route wiring", () => {
    expect(GENIE_STARTER_PROMPTS.length).toBeGreaterThanOrEqual(4);

    const wsSrc = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/genie/GenieWorkspace.tsx"),
      "utf-8",
    );
    for (const token of [
      "GenieLeftPanel",
      "GenieRightPanel",
      "GenieDrawer",
      "GenieRecommendationStrip",
      "ClarificationPromptCard",
      "OrderApprovalCard",
      "ModelStatusBar",
      "MultiTurnContextBar",
      "ExtractedConstraintsBar",
      "streamGenieChatTurn",
    ]) {
      expect(wsSrc, `GenieWorkspace.tsx missing ${token}`).toContain(token);
    }

    const geniePageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/app/genie/page.tsx"),
      "utf-8",
    );
    expect(geniePageSrc).toContain("<GenieWorkspace />");
  });
});
