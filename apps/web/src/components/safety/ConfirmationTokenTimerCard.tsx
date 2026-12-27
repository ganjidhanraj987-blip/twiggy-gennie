'use client';

import React, { useEffect, useState } from "react";
import { Clock, KeyRound, RefreshCw, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";

/**
 * Step 6.6 — Live Backend Confirmation Token Status & Countdown Card.
 * Displays the server-owned confirmationId, SHA-256 cartHash fingerprint, cartVersion lock,
 * live TTL countdown, and explicit revoke / refresh actions when expired.
 */
export function ConfirmationTokenTimerCard({
  confirmationId,
  cartVersion,
  cartHash,
  expiresAt,
  totalInr,
  requiresHighValueConfirm,
  onRefreshPreview,
  onRevoke,
  revoking = false,
}: {
  confirmationId: string;
  cartVersion: number;
  cartHash: string;
  expiresAt: string;
  totalInr: number;
  requiresHighValueConfirm: boolean;
  onRefreshPreview?: () => void;
  onRevoke?: () => void;
  revoking?: boolean;
}) {
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    const tick = () => {
      setRemainingSec(
        Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
      );
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const expired = remainingSec <= 0;
  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, "0");

  return (
    <div
      className={
        expired
          ? "rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs"
          : "rounded-2xl border border-emerald-200 bg-[#FAF8F5] p-4 text-xs"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-[#14532D]">
          {expired ? (
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
          )}
          <span>{expired ? "Confirmation Expired" : "Backend Confirmation Active"}</span>
        </div>

        <span
          className={
            expired
              ? "inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800 tabular-nums"
              : "inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-bold text-[#14532D] tabular-nums"
          }
        >
          <Clock className="h-3.5 w-3.5" />
          {expired ? "0:00" : `${mins}:${secs}`}
        </span>
      </div>

      <div className="mt-2.5 grid gap-2 sm:grid-cols-3 tabular-nums">
        <div className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5">
          <div className="text-[10px] uppercase text-zinc-500">Confirmation ID</div>
          <div className="mt-0.5 truncate font-mono text-[11px] font-semibold text-zinc-900">
            {confirmationId}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5">
          <div className="text-[10px] uppercase text-zinc-500">Cart Lock</div>
          <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-zinc-900">
            <KeyRound className="h-3 w-3 text-[#16A34A]" />
            v{cartVersion} · {cartHash.slice(0, 10)}…
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5">
          <div className="text-[10px] uppercase text-zinc-500">Authorized Total</div>
          <div className="mt-0.5 text-[11px] font-bold text-zinc-900">
            ₹{totalInr.toLocaleString("en-IN")}
            {requiresHighValueConfirm ? " (2nd Confirm)" : " (Single-Use)"}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-600">
          Single-use, user-bound token. Any cart or menu price change automatically invalidates it.
        </span>
        <div className="flex items-center gap-2">
          {expired && onRefreshPreview && (
            <button
              type="button"
              onClick={onRefreshPreview}
              className="inline-flex items-center gap-1 rounded-xl bg-[#14532D] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534]"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh Preview
            </button>
          )}
          {!expired && onRevoke && (
            <button
              type="button"
              disabled={revoking}
              onClick={onRevoke}
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              <XCircle className="h-3 w-3 text-rose-600" />
              {revoking ? "Revoking..." : "Revoke"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
