#!/usr/bin/env python3
"""Twiggy Genie — Phase 10 · Step 10.4 Voice Ordering (STT / TTS) Validator"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "packages/agent/src/orchestrator/voiceOrdering.ts",
    "apps/api/src/routes/genie.ts",
    "apps/web/src/components/voice/webSpeech.ts",
    "apps/web/src/components/voice/VoiceControlBar.tsx",
    "apps/web/src/components/voice/index.ts",
    "apps/web/src/components/genie/GenieWorkspace.tsx",
    "contracts/voice-ordering.contract.json",
    "docs/step-10.4-voice-ordering.md",
    "docs/assets/step_10_4_voice_ordering.png",
    "tests/unit/voice-ordering.test.ts",
]

def main() -> int:
    for rel in REQUIRED_FILES:
        p = ROOT / rel
        assert p.exists(), f"Missing Step 10.4 deliverable: {rel}"
        if rel.endswith(".ts") or rel.endswith(".tsx"):
            assert chr(8) not in p.read_text(encoding="utf-8"), f"Control character \x08 in {rel}"

    vo_ts = (ROOT / "packages/agent/src/orchestrator/voiceOrdering.ts").read_text(encoding="utf-8")
    route_ts = (ROOT / "apps/api/src/routes/genie.ts").read_text(encoding="utf-8")
    ws_tsx = (ROOT / "apps/web/src/components/genie/GenieWorkspace.tsx").read_text(encoding="utf-8")
    web_speech = (ROOT / "apps/web/src/components/voice/webSpeech.ts").read_text(encoding="utf-8")
    schemas_ts = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")

    # 1. Verify core voice ordering exports & identical approval invariant
    for sym in [
        "sanitizeVoiceTranscript",
        "formatSpeechFriendlyReply",
        "runVoiceOrderTurn",
        "VOICE_MIN_TRANSCRIPT_CONFIDENCE",
        "approvalWorkflowEnforced: true",
        "runGenieTurn(",
    ]:
        assert sym in vo_ts, f"voiceOrdering.ts missing {sym}"

    # 2. Verify STT + TTS wrapper & GenieWorkspace integration
    for sym in ["detectBrowserSpeechCapabilities", "startVoiceRecognition", "speakGenieText", "stopGenieSpeech", "speechSynthesis"]:
        assert sym in web_speech, f"webSpeech.ts missing {sym}"

    assert "`${prefix}/voice/turn`" in route_ts
    assert "VoiceControlBar" in ws_tsx and "speakGenieText" in ws_tsx and "genieApi.voiceTurn" in ws_tsx

    # 3. Verify OpenAPI parity & zero duplicate exported types
    openapi = json.loads((ROOT / "docs/openapi.json").read_text(encoding="utf-8"))
    assert openapi["paths"]["/api/genie/voice/turn"]["post"]["operationId"] == "runGenieVoiceTurn"

    exported = re.findall(r"^export type (\w+)\b", schemas_ts, flags=re.M)
    assert len(exported) == len(set(exported)), f"Duplicate exported types in schemas.ts: {exported}"

    contract = json.loads((ROOT / "contracts/voice-ordering.contract.json").read_text(encoding="utf-8"))
    assert contract["approval_workflow_invariants"]["uses_identical_approval_workflow_as_text"] is True

    print("[PASS] Twiggy Genie Step 10.4 voice ordering (STT/TTS) validation succeeded")
    return 0

if __name__ == "__main__":
    sys.exit(main())
