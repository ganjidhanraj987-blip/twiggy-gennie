import type { VoiceLocale } from "@twiggy/contracts";

export interface BrowserSpeechCapabilities {
  sttSupported: boolean;
  ttsSupported: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike | undefined;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Detects browser Web Speech API support for STT (SpeechRecognition) & TTS (speechSynthesis).
 */
export function detectBrowserSpeechCapabilities(): BrowserSpeechCapabilities {
  const sttSupported = getSpeechRecognitionCtor() !== null;
  const ttsSupported =
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined";
  return { sttSupported, ttsSupported };
}

export interface VoiceRecognitionCallbacks {
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal?: (result: { transcript: string; confidence: number }) => void;
  onError?: (errorCode: string) => void;
  onEnd?: () => void;
}

/**
 * Starts a single-utterance Web Speech STT session in `en-IN`, `hi-IN`, or `en-US`.
 * Returns a stop/abort handle cleanly.
 */
export function startVoiceRecognition(
  locale: VoiceLocale,
  callbacks: VoiceRecognitionCallbacks,
): { stop: () => void; abort: () => void } | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError?.("not-supported");
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = locale;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => callbacks.onStart?.();
  recognition.onerror = (ev) => callbacks.onError?.(ev.error || "speech-error");
  recognition.onend = () => callbacks.onEnd?.();
  recognition.onresult = (ev) => {
    let interim = "";
    let finalText = "";
    let bestConfidence = 0.9;

    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const res = ev.results[i];
      const alt = res?.[0];
      if (!res || !alt) continue;
      if (res.isFinal) {
        finalText += alt.transcript;
        if (typeof alt.confidence === "number" && alt.confidence > 0) {
          bestConfidence = alt.confidence;
        }
      } else {
        interim += alt.transcript;
      }
    }

    if (interim.trim()) callbacks.onInterim?.(interim.trim());
    if (finalText.trim()) {
      callbacks.onFinal?.({
        transcript: finalText.trim(),
        confidence: Math.max(0, Math.min(1, bestConfidence)),
      });
    }
  };

  recognition.start();
  return {
    stop: () => recognition.stop(),
    abort: () => recognition.abort(),
  };
}

/**
 * Speaks Genie's TTS-formatted reply aloud using browser `window.speechSynthesis`.
 */
export function speakGenieText(
  text: string,
  options?: {
    locale?: VoiceLocale;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
  },
): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.speechSynthesis === "undefined" ||
    typeof window.SpeechSynthesisUtterance === "undefined"
  ) {
    return false;
  }

  const trimmed = text.trim();
  if (!trimmed) return false;

  window.speechSynthesis.cancel();
  const utterance = new window.SpeechSynthesisUtterance(trimmed);
  utterance.lang = options?.locale ?? "en-IN";
  utterance.rate = options?.rate ?? 1.02;
  utterance.onstart = () => options?.onStart?.();
  utterance.onend = () => options?.onEnd?.();
  utterance.onerror = () => options?.onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopGenieSpeech(): void {
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    window.speechSynthesis.cancel();
  }
}
