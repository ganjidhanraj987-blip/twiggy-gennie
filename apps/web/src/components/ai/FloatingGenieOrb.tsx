'use client';

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bot, Mic, MicOff, ShieldCheck, Sparkles, X } from "lucide-react";
import { detectBrowserSpeechCapabilities, startVoiceRecognition } from "../voice";

const QUICK_MOODS = [
  { label: "Rainy Comfort", prompt: "Hot comforting spicy meal under Rs 300 in 30 mins" },
  { label: "High-Protein Focus", prompt: "Healthy high protein bowl or salad under Rs 350" },
  { label: "Pure Jain Sattvic", prompt: "Certified Jain friendly meal without onion or garlic" },
  { label: "Street Cravings", prompt: "Evening street food chaat or pav bhaji under Rs 200" },
] as const;

export function FloatingGenieOrb() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);

  if (pathname?.startsWith("/genie")) {
    return null;
  }

  const sendToGenie = (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) return;
    setOpen(false);
    setInput("");
    router.push(`/genie?prompt=${encodeURIComponent(clean)}`);
  };

  const handleVoiceCapture = () => {
    if (listening) return;
    const caps = detectBrowserSpeechCapabilities();
    if (!caps.sttSupported) return;
    setListening(true);
    startVoiceRecognition("en-IN", {
      onInterim: (t) => setInput(t),
      onFinal: ({ transcript }) => {
        setListening(false);
        setInput(transcript);
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-[330px] overflow-hidden rounded-twiggy-xl twiggy-glass-dark text-white sm:w-[360px]"
          >
            <div className="flex items-center justify-between border-b border-slate-700/80 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-orange-500 text-white shadow-md">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-white">Genie Ambient Copilot</p>
                  <p className="text-[10px] text-emerald-300">Voice | Hinglish | Policy Guarded</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Genie quick copilot"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <p className="text-xs leading-relaxed text-slate-300">
                Tell me your craving, mood, budget, or dietary needs - I will open Genie with live
                verified dishes ready to review.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_MOODS.map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => sendToGenie(m.prompt)}
                    className="rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-orange-400/60 hover:bg-orange-500/20 hover:text-orange-200"
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendToGenie(input);
                }}
                className="flex items-center gap-1.5 rounded-twiggy-md border border-slate-700 bg-slate-900/90 p-1.5"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? "Listening..." : "Ask Genie or tap mic..."}
                  className="w-full bg-transparent px-2 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleVoiceCapture}
                  aria-label="Voice input for Genie"
                  className={
                    listening
                      ? "rounded-lg bg-rose-600 p-2 text-white animate-pulse"
                      : "rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
                  }
                >
                  {listening ? (
                    <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="submit"
                  aria-label="Send to Genie"
                  className="rounded-lg bg-twiggy-orange p-2 text-white transition hover:bg-twiggy-orange-hover"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>

              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Never places order without confirmation
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new Event("twiggy:open-command-palette"));
                  }}
                  className="font-mono text-orange-300 hover:underline"
                >
                  Ctrl+K
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle Twiggy Genie Ambient AI Copilot"
        className="group relative flex h-14 items-center gap-2.5 rounded-full border border-emerald-400/40 bg-slate-950 pl-3.5 pr-4 text-white shadow-popover animate-twiggy-orb"
      >
        <span className="absolute -inset-0.5 -z-10 rounded-full opacity-55 blur-md twiggy-neural-beam transition group-hover:opacity-90" />
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-orange-500">
          <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
        </span>
        <span className="text-xs font-extrabold tracking-tight">Ask Genie</span>
      </motion.button>
    </div>
  );
}
