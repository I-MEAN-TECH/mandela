"use client";

import { Button } from "@mandela/ui";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export function TablePaginationBar({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  noun = "rows",
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  noun?: string;
}) {
  if (total === 0) return null;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(0, page), pageCount - 1);
  const start = safePage * pageSize + 1;
  const end = Math.min((safePage + 1) * pageSize, total);

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-3 text-[12px] text-muted">
      <div className="flex flex-wrap items-center gap-2">
        <span className="tabular-nums font-medium text-ink-950">
          {start.toLocaleString("en-KE")}–{end.toLocaleString("en-KE")}
        </span>
        <span>
          of {total.toLocaleString("en-KE")} {noun}
        </span>
        <label className="ml-1 inline-flex items-center gap-1.5">
          <span>Show</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(0);
            }}
            className="h-7 rounded-[8px] border border-border bg-surface px-2 text-[12px] font-semibold text-ink-950 focus:border-ink-950 focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {pageCount > 1 ? (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            disabled={safePage === 0}
            onClick={() => onPageChange(Math.max(0, safePage - 1))}
          >
            Previous
          </Button>
          <span className="px-1.5 tabular-nums text-[12px] font-medium text-ink-950">
            Page {safePage + 1} / {pageCount}
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={safePage >= pageCount - 1}
            onClick={() => onPageChange(Math.min(pageCount - 1, safePage + 1))}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
