'use client';

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p = start; p <= end; p++) pages.push(p);

  const rangeStart = totalItems && pageSize ? (page - 1) * pageSize + 1 : null;
  const rangeEnd = totalItems && pageSize ? Math.min(totalItems, page * pageSize) : null;

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex flex-wrap items-center justify-between gap-3 text-xs", className)}
    >
      <p className="text-slate-500 tabular-nums">
        {rangeStart !== null && rangeEnd !== null && totalItems !== undefined
          ? `Showing ${rangeStart}–${rangeEnd} of ${totalItems}`
          : `Page ${page} of ${totalPages}`}
      </p>

      <div className="flex items-center gap-1.5 tabular-nums">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 rounded-twiggy-sm border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-twiggy-cream disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(
              "h-8 min-w-[32px] rounded-twiggy-sm px-2 font-mono font-bold transition",
              p === page
                ? "bg-twiggy-forest text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-twiggy-cream",
            )}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
          className="inline-flex items-center gap-1 rounded-twiggy-sm border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-twiggy-cream disabled:opacity-45"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </nav>
  );
}
