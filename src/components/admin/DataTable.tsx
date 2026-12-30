"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search records...",
  ariaLabel = "Search",
  className,
}: SearchInputProps) {
  return (
    <div className={cn("relative w-full sm:max-w-xs", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
      />
      <input
        type="search"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3 text-[13px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
      />
    </div>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between rounded-t-[8px] border border-b-0 border-outline-variant bg-surface-lowest px-4 py-3">
      {children}
    </div>
  );
}

export interface ColumnDef<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  page?: number;
  pageSize?: number;
  onPageChange?: (nextPage: number) => void;
  toolbar?: ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading = false,
  isError = false,
  errorMessage = "Could not load records from Supabase.",
  emptyTitle = "No records found",
  emptyDescription = "Create a record to get started or adjust your active filters.",
  emptyAction,
  page = 1,
  pageSize = 20,
  onPageChange,
  toolbar,
}: DataTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const visibleRows = onPageChange ? rows.slice(start, start + pageSize) : rows;

  return (
    <div className="w-full">
      {toolbar}
      {isLoading ? (
        <div className="rounded-[8px] border border-outline-variant bg-surface-lowest p-4 space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState title="Unable to load data" description={errorMessage} />
      ) : rows.length === 0 ? (
        <div className={cn(toolbar && "rounded-b-[8px] border-t-0")}>
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
          />
        </div>
      ) : (
        <div
          className={cn(
            "overflow-x-auto border border-outline-variant bg-surface-lowest",
            toolbar ? "rounded-b-[8px]" : "rounded-[8px]",
          )}
        >
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="border-b border-outline-variant bg-surface-low">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      "px-4 py-2.5 font-label text-[12px] font-semibold uppercase tracking-[0.03em] text-on-surface-variant whitespace-nowrap",
                      col.className,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/70">
              {visibleRows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className="hover:bg-surface-low/60 transition-colors duration-100"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-4 py-3 align-middle text-on-surface",
                        col.className,
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {onPageChange && totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-outline-variant bg-surface-low/50 px-4 py-2 text-[12px] text-on-surface-variant">
              <span className="font-mono tabular-nums">
                Page {safePage} of {totalPages} ({rows.length} total)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
