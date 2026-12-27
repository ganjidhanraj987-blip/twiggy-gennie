"use client";

import React from "react";
import { Lock, ShieldAlert, ShieldCheck, Terminal } from "lucide-react";

const SECURITY_VECTORS = [
  {
    id: "01",
    name: "Missing Token",
    status: "401 UNAUTHORIZED",
    defense: "RFC 6750 WWW-Authenticate: Bearer before reply.hijack()",
  },
  {
    id: "02",
    name: "Invalid / Tampered / Cookie Token",
    status: "401 UNAUTHORIZED",
    defense: "HS256 verify + alg lock + rejects session cookies & wrong aud/iss",
  },
  {
    id: "03",
    name: "Expired Token",
    status: "401 TOKEN_EXPIRED",
    defense: "Strict JWT exp verification via jwt.TokenExpiredError",
  },
  {
    id: "04",
    name: "User A Accessing User B's Cart",
    status: "Isolated (0 leak)",
    defense: "Per-request McpServer bound solely to authUser.userId; spoofed userId ignored",
  },
  {
    id: "05",
    name: "User A Tracking / Cancelling User B's Order",
    status: "403 FORBIDDEN",
    defense: "Strict owner check in getOrderById() & cancelOrder()",
  },
  {
    id: "06",
    name: "Invalid / Forged Confirmation",
    status: "404 / 403",
    defense: "Backend PostgreSQL OrderConfirmation lookup + user ownership check",
  },
  {
    id: "07",
    name: "Reused Confirmation Replay",
    status: "409 ALREADY_USED",
    defense: "Atomic conditional updateMany + Order.confirmationId @unique lock",
  },
  {
    id: "08",
    name: "Expired / Stale Confirmation",
    status: "409 EXPIRED / MODIFIED",
    defense: "300s TTL check + cartVersion & timing-safe SHA-256 cartHash lock",
  },
  {
    id: "09",
    name: "Invalid Tool Inputs (All 8 Tools)",
    status: "400 VALIDATION_ERROR",
    defense: "Shared Zod schemas parse & reject before commerce execution",
  },
] as const;

export function McpSecurityTestMatrix() {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#14532D]">
            <Lock className="h-3.5 w-3.5 text-[#16A34A]" />
            Phase 07 · Step 7.5 Security Sign-Off
          </span>
          <h2 className="mt-1.5 text-base font-bold text-zinc-900">
            Remote MCP Adversarial Security Matrix (9 / 9 Vectors)
          </h2>
        </div>

        <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-[#FAF8F5] px-3 py-1.5 font-mono text-xs font-semibold text-[#14532D]">
          <Terminal className="h-3.5 w-3.5 text-[#16A34A]" />
          pnpm test:security
        </span>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {SECURITY_VECTORS.map((v) => (
          <div key={v.id} className="rounded-2xl border border-zinc-200 bg-[#FAF8F5] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                <span className="rounded-md bg-[#14532D] px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums">
                  {v.id}
                </span>
                {v.name}
              </span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-800">
              <ShieldAlert className="h-3 w-3 text-rose-600" />
              {v.status}
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-[11px] text-zinc-600">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              <span>{v.defense}</span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
