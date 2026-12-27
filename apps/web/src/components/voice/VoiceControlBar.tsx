'use client';

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, ShieldCheck, Volume2, VolumeX } from "lucide-react";
import type { VoiceLocale, VoiceTurnState } from "@twiggy/contracts";
import { cn } from "../../lib/utils";
import {
  detectBrowserSpeechCapabilities,
  startVoiceRecognition,
  stopGenieSpeech,
} from "./webSpeech";

export interface VoiceControlBarProps {
  disabled?: boolean;
  locale: VoiceLocale;
  onLocaleChange: (locale: VoiceLocale) => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  speaking?: boolean;
  onStopSpeaking?: () => void;
  onTranscriptReady: (payload: {
    transcript: string;
    confidence: number;
    locale: VoiceLocale;
  }) => void;
}

/**
 * Step 10.4 — Accessible Voice Ordering Control Bar (STT + TTS).
 * Supports Indian English (`en-IN`) and Hindi (`hi-IN`) speech recognition, live interim
 * transcript preview, TTS readout toggle, and explicitly surfaces that voice orders follow
 * the identical server-verified approval workflow as text.
 */
export function VoiceControlBar({
  disabled = false,
  locale,
  onLocaleChange,
  autoSpeak,
  onToggleAutoSpeak,
  speaking = false,
  onStopSpeaking,
  onTranscriptReady,
}: VoiceControlBarProps) {
  const [state, setState] = useState<VoiceTurnState>("IDLE");
  const [interimText, setInterimText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [caps, setCaps] = useState({ sttSupported: true, ttsSupported: true });
  const handleRef = useRef<{ stop: () => void; abort: () => void } | null>(null);

  useEffect(() => {
    const detected = detectBrowserSpeechCapabilities();
    setCaps(detected);
    if (!detected.sttSupported) {
      setState("UNSUPPORTED");
    }
    return () => {
      handleRef.current?.abort();
      stopGenieSpeech();
    };
  }, []);

  const toggleListening = () => {
    if (disabled) return;
    if (state === "LISTENING") {
      handleRef.current?.stop();
      setState("IDLE");
      return;
    }

    setErrorMsg(null);
    setInterimText("");
    stopGenieSpeech();

    const handle = startVoiceRecognition(locale, {
      onStart: () => setState("LISTENING"),
      onInterim: (txt) => setInterimText(txt),
      onFinal: ({ transcript, confidence }) => {
        setInterimText("");
        setState("IDLE");
        onTranscriptReady({ transcript, confidence, locale });
      },
      onError: (code) => {
        setState(code === "not-supported" ? "UNSUPPORTED" : "ERROR");
        setErrorMsg(
          code === "not-allowed"
            ? "Microphone permission denied. Allow mic access or type below."
            : code === "not-supported"
              ? "Voice input not supported in this browser — text ordering works identically."
              : `Voice capture error (${code}). Please try again.`,
        );
      },
      onEnd: () => {
        setState((prev) => (prev === "LISTENING" ? "IDLE" : prev));
      },
    });
    handleRef.current = handle;
  };

  return (
    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-twiggy-md border border-slate-200 bg-twiggy-cream/75 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || !caps.sttSupported}
          onClick={toggleListening}
          aria-pressed={state === "LISTENING"}
          aria-label={state === "LISTENING" ? "Stop voice listening" : "Start voice ordering"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-twiggy-sm px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            state === "LISTENING"
              ? "bg-twiggy-coral text-white animate-twiggy-pulse-subtle"
              : "bg-twiggy-forest text-white hover:bg-twiggy-forest-hover",
          )}
        >
          {state === "LISTENING" ? (
            <>
              <MicOff className="h-3.5 w-3.5" />
              Listening... Tap to stop
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 text-twiggy-mint" />
              Voice Order
            </>
          )}
        </button>

        {/* Locale Selector: en-IN / hi-IN */}
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
          {(["en-IN", "hi-IN"] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => onLocaleChange(loc)}
              className={cn(
                "rounded-md px-2 py-0.5 transition-colors",
                locale === loc ? "bg-twiggy-mint text-twiggy-forest" : "text-slate-600",
              )}
            >
              {loc === "en-IN" ? "EN-IN" : "हिन्दी"}
            </button>
          ))}
        </div>

        {/* TTS Readout Toggle */}
        <button
          type="button"
          disabled={!caps.ttsSupported}
          onClick={speaking ? onStopSpeaking : onToggleAutoSpeak}
          aria-pressed={autoSpeak}
          className={cn(
            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-45",
            autoSpeak
              ? "border-emerald-200 bg-twiggy-mint text-twiggy-forest"
              : "border-slate-200 bg-white text-slate-600",
          )}
        >
          {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span>{speaking ? "Stop Audio" : autoSpeak ? "TTS On" : "TTS Off"}</span>
        </button>
      </div>

      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-twiggy-forest">
        <ShieldCheck className="h-3.5 w-3.5 text-twiggy-fresh" />
        Same approval &amp; confirmation workflow as text
      </span>

      {interimText && (
        <p className="w-full truncate font-mono text-[11px] text-twiggy-forest">
          Heard: &ldquo;{interimText}&rdquo;
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="w-full text-[11px] font-medium text-twiggy-coral">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
