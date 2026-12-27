'use client';

import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";

export interface PolicyAuditRow {
  id: string;
  userId: string;
  operation: string;
  allowed: boolean;
  violationCodes: string[];
  warningCodes: string[];
  evaluatedAt: string;
}

export function PolicyAuditInspector({ logs }: { logs: PolicyAuditRow[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <header className="border-b border-zinc-100 px-5 py-4">
        <h2 className="text-sm font-bold text-zinc-900">Central Policy Engine Audit Log</h2>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F5] text-zinc-600">
            <tr>
              <th className="px-4 py-2.5">Verdict</th>
              <th className="px-4 py-2.5">Operation</th>
              <th className="px-4 py-2.5">Violations</th>
              <th className="px-4 py-2.5 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {logs.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-3">
                  {row.allowed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 font-semibold text-[#14532D]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      ALLOW
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      BLOCK
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-[11px]">{row.operation}</td>
                <td className="px-4 py-3 font-mono text-[10px] text-rose-700">
                  {row.violationCodes.join(", ") || "—"}
                </td>
                <td className="px-4 py-3 text-right text-zinc-500 tabular-nums">
                  {new Date(row.evaluatedAt).toLocaleTimeString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
