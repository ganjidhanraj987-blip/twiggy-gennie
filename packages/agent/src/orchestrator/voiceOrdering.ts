import {
  VOICE_MIN_TRANSCRIPT_CONFIDENCE,
  type GenieVoiceTurnResponse,
  type OrderApprovalPacket,
  type VoiceLocale,
} from "@twiggy/contracts";
import { normalizeMultilingualFoodQuery } from "./multilingualNormalizer";
import { runGenieTurn } from "./orchestrator";
import type { GenieTurnInput } from "./types";

const FILLER_WORDS_RE = /^(?:uh+|um+|hmm+|err+|actually|like)\s+/i;

/**
 * Cleans Speech-to-Text transcripts (removing hesitation fillers & collapsing whitespace)
 * without altering dietary, allergen, currency, or confirmation terms.
 */
export function sanitizeVoiceTranscript(rawTranscript: string): string {
  let cleaned = rawTranscript.trim().replace(/\s+/g, " ");
  while (FILLER_WORDS_RE.test(cleaned)) {
    cleaned = cleaned.replace(FILLER_WORDS_RE, "").trim();
  }
  return cleaned;
}

/**
 * Formats an assistant reply or 10-point `OrderApprovalPacket` into crisp, natural
 * Text-to-Speech (TTS) audio copy (replacing ₹ with "rupees", stripping raw markdown/hashes,
 * and clearly asking for explicit voice/button approval before placement).
 */
export function formatSpeechFriendlyReply(
  assistantMessage: string,
  approvalPacket?: OrderApprovalPacket | null,
): string {
  if (approvalPacket) {
    const itemsSpoken = approvalPacket.items
      .map((it) => `${it.quantity} ${it.dishName} at ${it.unitPriceInr} rupees each`)
      .join(", ");
    const hvPrompt = approvalPacket.requiresHighValueConfirm
      ? `This order exceeds ${approvalPacket.highValueThresholdInr} rupees. Please explicitly say "Yes, I confirm this high-value order" or tap Approve to place it.`
      : `Please say "Yes, confirm order" or tap Approve to place it, or say "Cancel" to edit your cart.`;

    return (
      `Order preview from ${approvalPacket.restaurant.name}. ` +
      `Items: ${itemsSpoken}. ` +
      `Subtotal ${approvalPacket.pricing.subtotal} rupees, final total ${approvalPacket.pricing.total} rupees, ` +
      `estimated delivery in ${approvalPacket.restaurant.estimatedMinutes} minutes. ` +
      `${hvPrompt}`
    );
  }

  return assistantMessage
    .replace(/₹\s*(\d[\d,]*)/g, "$1 rupees")
    .replace(/\u2605/g, " stars")
    .replace(/×/g, " times ")
    .replace(/•|·|\|/g, ", ")
    .replace(/\*\*/g, "")
    .replace(/\[BLOCKED\]/g, "Blocked:")
    .replace(/\[UNAVAILABLE\]/g, "Unavailable:")
    .replace(/\n+/g, ". ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}

/**
 * Step 10.4 — Voice Ordering Turn Executor.
 *
 * Security Invariant:
 *  - Voice MUST use the exact same PolicyEngine, multi-turn context, Clarification Engine,
 *    and server-verified Order Approval Workflow as text (`approvalWorkflowEnforced: true`).
 *  - Low-confidence STT transcripts (< 0.35) are NEVER forwarded to mutating or placement
 *    tools; Genie politely asks the user to repeat clearly.
 */
export async function runVoiceOrderTurn(
  params: Omit<GenieTurnInput, "message"> & {
    transcript: string;
    locale?: VoiceLocale;
    confidence?: number;
  },
): Promise<GenieVoiceTurnResponse> {
  const locale: VoiceLocale = params.locale ?? "en-IN";
  const confidence = params.confidence ?? 0.95;
  const sanitizedTranscript = sanitizeVoiceTranscript(params.transcript);

  // Guard 1: Reject empty or low-confidence noisy audio transcripts before touching any tool
  if (sanitizedTranscript.length === 0 || confidence < VOICE_MIN_TRANSCRIPT_CONFIDENCE) {
    const repeatMsg =
      locale === "hi-IN"
        ? "Maaf kijiye, main aapki awaaz clearly nahi sun paya. Kripya dobara boliye ya type kijiye."
        : "Sorry, I didn't catch that clearly. Could you please repeat your order or type it in?";

    return {
      channel: "voice",
      locale,
      originalTranscript: params.transcript,
      sanitizedTranscript,
      lowConfidenceRepeatRequested: true,
      approvalWorkflowEnforced: true,
      speechReplyText: repeatMsg,
      orchestration: null,
      evaluatedAt: new Date().toISOString(),
    };
  }

  // Guard 2: Normalize multilingual EN / Hindi / Hinglish speech & run identical runGenieTurn() pipeline
  const multilingual = normalizeMultilingualFoodQuery(sanitizedTranscript);
  const orchestration = await runGenieTurn({
    userId: params.userId,
    message: multilingual.originalText,
    profile: params.profile,
    conversationId: params.conversationId,
    history: params.history,
    conversationState: params.conversationState,
    preferenceMemory: params.preferenceMemory,
    usualOrderLookup: params.usualOrderLookup,
    pendingConfirmationId: params.pendingConfirmationId,
    pendingRequiresHighValueConfirm: params.pendingRequiresHighValueConfirm,
    activeOrderId: params.activeOrderId,
    lastRecommendedDishId: params.lastRecommendedDishId,
    autoAddTopRecommendation: params.autoAddTopRecommendation,
    correlationId: params.correlationId,
    deps: params.deps,
  });

  const approvalPacket = (orchestration.approvalPacket ?? null) as OrderApprovalPacket | null;
  const speechReplyText = formatSpeechFriendlyReply(
    orchestration.assistantMessage,
    approvalPacket,
  );

  return {
    channel: "voice",
    locale,
    originalTranscript: params.transcript,
    sanitizedTranscript,
    lowConfidenceRepeatRequested: false,
    approvalWorkflowEnforced: true,
    speechReplyText,
    orchestration,
    evaluatedAt: new Date().toISOString(),
  };
}
