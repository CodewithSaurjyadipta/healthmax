"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  fetchPublishedCategories,
  fetchPublishedDiagnosticTests,
} from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";

type SortKey = "popular" | "name";

export function DiagnosticTestsExplorer() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState<SortKey>("popular");

  const enabled = isSupabaseConfigured();

  const categoriesQuery = useQuery({
    queryKey: ["public", "diagnostic_categories"],
    queryFn: () => fetchPublishedCategories(getSupabaseBrowserClient()),
    enabled,
  });

  const testsQuery = useQuery({
    queryKey: ["public", "diagnostic_tests", { search, categoryId, sort }],
    queryFn: () =>
      fetchPublishedDiagnosticTests(getSupabaseBrowserClient(), {
        search,
        categoryId: categoryId || undefined,
        sort,
      }),
    enabled,
  });

  return (
    <div className="space-y-6">
      {/* Search + Sort Bar */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-8 space-y-1.5">
          <label
            htmlFor="tests-search"
            className="block font-label text-[13px] font-medium text-on-surface"
          >
            Search by test name
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
            />
            <input
              id="tests-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search CBC, Thyroid, Lipid, Liver, Glucose..."
              className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
            />
          </div>
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <label
            htmlFor="tests-sort"
            className="block font-label text-[13px] font-medium text-on-surface"
          >
            Sort tests
          </label>
          <select
            id="tests-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest px-3 text-[14px] text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
          >
            <option value="popular">Most Commonly Requested</option>
            <option value="name">Alphabetical (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        <button
          type="button"
          onClick={() => setCategoryId("")}
          className={cn(
            "rounded-[6px] border px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
            categoryId === ""
              ? "bg-primary text-on-primary border-primary"
              : "bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-low",
          )}
        >
          All Tests
        </button>
        {(categoriesQuery.data ?? []).map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryId(cat.id)}
            className={cn(
              "rounded-[6px] border px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
              categoryId === cat.id
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-low",
            )}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Results */}
      {testsQuery.isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : testsQuery.isError ? (
        <ErrorState
          title="Could not load diagnostic tests"
          description="Please check your connection and try again."
        />
      ) : (testsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          title="No published diagnostic tests found"
          description={
            search || categoryId
              ? "Try clearing your search term or category filter."
              : "No active diagnostic tests have been published in the database yet."
          }
          action={
            <ButtonLink href="/contact/" variant="outline" size="sm">
              Contact Patient Helpdesk
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-4">
          {testsQuery.data!.map((test) => (
            <Card
              key={test.id}
              interactive
              className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[19px] font-semibold text-primary-container">
                    {test.name}
                  </h2>
                  {test.diagnostic_categories?.name ? (
                    <span className="font-label text-[12px] text-secondary font-medium">
                      {test.diagnostic_categories.name}
                    </span>
                  ) : null}
                </div>
                {test.short_description ? (
                  <p className="text-[14px] text-on-surface-variant max-w-2xl">
                    {test.short_description}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                  <span className="text-on-surface-variant">
                    Sample: <strong className="font-medium text-on-surface">{test.sample_type}</strong>
                  </span>
                  <span
                    className={cn(
                      "font-medium",
                      test.fasting_required ? "text-warning" : "text-secondary",
                    )}
                  >
                    {test.fasting_required ? "Fasting required" : "No fasting required"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <ButtonLink
                  href={`/diagnostic-tests/detail/?id=${test.id}`}
                  variant="outline"
                  size="sm"
                >
                  View Details
                </ButtonLink>
                <WhatsAppBookingButton
                  message={`Hello HEALTH MAX, I would like to book the diagnostic test: ${test.name}. Please share pricing and available timing.`}
                  size="sm"
                />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
