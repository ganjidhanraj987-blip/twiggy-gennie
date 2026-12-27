#!/usr/bin/env python3
"""Twiggy Genie — Phase 09 · Step 9.4 Signature 3-Panel Genie Workspace Validator"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "apps/web/src/components/genie/types.ts",
    "apps/web/src/components/genie/sseClient.ts",
    "apps/web/src/components/genie/GenieDrawer.tsx",
    "apps/web/src/components/genie/GenieLeftPanel.tsx",
    "apps/web/src/components/genie/GenieRecommendationStrip.tsx",
    "apps/web/src/components/genie/GenieRightPanel.tsx",
    "apps/web/src/components/genie/GenieWorkspace.tsx",
    "apps/web/src/components/genie/index.ts",
    "apps/web/src/app/genie/page.tsx",
    "contracts/genie-workspace.contract.json",
    "docs/step-9.4-genie-workspace.md",
    "docs/assets/step_9_4_genie_workspace.png",
    "tests/unit/genie-workspace.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 9.4 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    ws = (ROOT / "apps/web/src/components/genie/GenieWorkspace.tsx").read_text(encoding="utf-8")
    left = (ROOT / "apps/web/src/components/genie/GenieLeftPanel.tsx").read_text(encoding="utf-8")
    right = (ROOT / "apps/web/src/components/genie/GenieRightPanel.tsx").read_text(encoding="utf-8")
    drawer = (ROOT / "apps/web/src/components/genie/GenieDrawer.tsx").read_text(encoding="utf-8")
    sse = (ROOT / "apps/web/src/components/genie/sseClient.ts").read_text(encoding="utf-8")
    page = (ROOT / "apps/web/src/app/genie/page.tsx").read_text(encoding="utf-8")

    # 1. Verify Left Panel features
    for tok in ["New Conversation", "Recent Conversations", "Saved Orders", "Profile"]:
        assert tok in left, f"GenieLeftPanel missing {tok}"

    # 2. Verify Right Panel features (LiveCartPanel + CheckoutPreview + ConfirmationTokenTimerCard)
    for tok in ["LiveCartPanel", "CheckoutPreview", "ConfirmationTokenTimerCard"]:
        assert tok in right, f"GenieRightPanel missing {tok}"

    # 3. Verify Middle Panel & 3-panel + mobile drawer composition
    for tok in [
        "GenieLeftPanel",
        "GenieRightPanel",
        "GenieDrawer",
        "GenieRecommendationStrip",
        "ClarificationPromptCard",
        "OrderApprovalCard",
        "ChatMessage",
        "ChatInput",
        "ModelStatusBar",
        "MultiTurnContextBar",
        "streamGenieChatTurn",
    ]:
        assert tok in ws, f"GenieWorkspace missing {tok}"

    # 4. Verify Mobile Drawer accessibility & SSE client
    assert 'role="dialog"' in drawer and 'aria-modal="true"' in drawer and "Escape" in drawer
    assert "parseSseBuffer" in sse and "/api/genie/chat/stream" in sse and 'credentials: "include"' in sse
    assert "<GenieWorkspace" in page

    contract = json.loads((ROOT / "contracts/genie-workspace.contract.json").read_text(encoding="utf-8"))
    assert contract["route"] == "/genie"
    assert len(contract["sse_events_parsed"]) == 7

    print("[PASS] Twiggy Genie Step 9.4 signature 3-panel Genie workspace validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
