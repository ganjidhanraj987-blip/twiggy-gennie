'use client';

import React from "react";
import { cn } from "../../lib/utils";

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  tabular?: boolean;
  render: (row: T, index: number) => React.ReactNode;
}

export interface TableProps<T> {
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
  caption?: string;
  emptyFallback?: React.ReactNode;
  className?: string;
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  caption,
  emptyFallback,
  className,
}: TableProps<T>) {
  if (rows.length === 0 && emptyFallback) {
    return <>{emptyFallback}</>;
  }

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-card border border-slate-200 bg-white shadow-surface",
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-xs">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-slate-200 bg-twiggy-cream/80 text-[11px] uppercase tracking-wide text-slate-600">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  "px-4 py-3 font-bold",
                  col.align === "right" && "text-right",
                  col.align === "center" && "text-center",
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, idx) => (
            <tr key={rowKey(row, idx)} className="transition-colors hover:bg-twiggy-cream/40">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-twiggy-charcoal",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.tabular && "tabular-nums",
                  )}
                >
                  {col.render(row, idx)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
