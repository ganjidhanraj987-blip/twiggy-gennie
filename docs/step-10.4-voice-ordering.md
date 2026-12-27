# Twiggy Genie — Phase 10 · Step 10.4: Voice Ordering (STT & TTS)

## Overview

Adds accessible **Speech-to-Text (STT)** and **Text-to-Speech (TTS)** voice ordering to the Twiggy Genie Workspace (`apps/web/src/components/voice/` + `packages/agent/src/orchestrator/voiceOrdering.ts` + `POST /api/genie/voice/turn`), strictly enforcing the core safety invariant: **voice uses the exact same server-verified approval workflow as text**.

## Key Engineering Capabilities

1. **Browser Web Speech API Wrapper (`webSpeech.ts`):**
   - STT (`SpeechRecognition` / `webkitSpeechRecognition`) supporting Indian English (`en-IN`), Hindi (`hi-IN`), and US English (`en-US`) with live interim transcripts and confidence reporting.
   - TTS (`window.speechSynthesis`) with automatic cancellation, rate tuning, mute/stop controls, and graceful unsupported-browser fallback (`UNSUPPORTED` state).
2. **Transcript Sanitizer & Low-Confidence Guard (`voiceOrdering.ts`):**
   - `sanitizeVoiceTranscript()` trims hesitation fillers (_"uh"_, _"um"_, _"hmm"_) without altering dietary, allergen, currency, or confirmation terms.
   - Noisy transcripts with `confidence < 0.35` return `lowConfidenceRepeatRequested: true` and `orchestration: null` (**0 commerce tool calls**) instead of risking misheard orders.
3. **Identical Approval Workflow (`approvalWorkflowEnforced: true`):**
   - Every valid voice transcript flows straight through `runGenieTurn()` → `PolicyEngine` → `preview_order` → `OrderApprovalCard` (and renewed `>₹2,000` confirmation).
   - `formatSpeechFriendlyReply()` reads out items, unit prices, subtotal, final total, ETA, and the explicit approval prompt aloud in natural spoken English/Hindi.

## Voice Ordering Pipeline & Approval Parity Diagram

![Step 10.4 Voice Ordering](assets/step_10_4_voice_ordering.png)
