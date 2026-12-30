"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import {
  fetchPublishedBranches,
  fetchPublishedDiagnosticTests,
  fetchPublishedDoctors,
} from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatINR } from "@/lib/utils/format";

type SearchMode = "diagnostic" | "doctor";

export function QuickBookingBar() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<SearchMode>("diagnostic");
  const [query, setQuery] = useState("");
  const [branchId, setBranchId] = useState("");
  const [open, setOpen] = useState(false);
  const enabled = isSupabaseConfigured();

  const { data: branches = [] } = useQuery({
    queryKey: ["public", "branches"],
    queryFn: () => fetchPublishedBranches(getSupabaseBrowserClient()),
    enabled,
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ["public", "quick_doctors"],
    queryFn: () => fetchPublishedDoctors(getSupabaseBrowserClient()),
    enabled,
  });

  const { data: tests = [] } = useQuery({
    queryKey: ["public", "quick_tests"],
    queryFn: () => fetchPublishedDiagnosticTests(getSupabaseBrowserClient()),
    enabled,
  });

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const needle = query.trim().toLowerCase();

  const matchingDoctors = useMemo(() => {
    if (!needle) return [];
    return doctors
      .filter((d) => {
        const name = d.full_name.toLowerCase();
        const spec = d.specialities?.name?.toLowerCase() ?? "";
        const quals = d.qualifications?.toLowerCase() ?? "";
        return (
          name.includes(needle) ||
          spec.includes(needle) ||
          quals.includes(needle)
        );
      })
      .slice(0, 6);
  }, [doctors, needle]);

  const matchingTests = useMemo(() => {
    if (!needle) return [];
    return tests
      .filter((t) => {
        const name = t.name.toLowerCase();
        const cat = t.diagnostic_categories?.name?.toLowerCase() ?? "";
        const desc = t.short_description?.toLowerCase() ?? "";
        return (
          name.includes(needle) ||
          cat.includes(needle) ||
          desc.includes(needle)
        );
      })
      .slice(0, 6);
  }, [tests, needle]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOpen(false);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (branchId) params.set("branch", branchId);
    const qs = params.toString();
    const base = mode === "diagnostic" ? "/diagnostic-tests/" : "/doctors/";
    router.push(qs ? `${base}?${qs}` : base);
  }

  const showDropdown = open && needle.length > 0;

  return (
    <div
      ref={containerRef}
      className="rounded-[8px] border border-outline-variant bg-surface-lowest p-5 md:p-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-5">
        <div>
          <h2 className="font-display text-[19px] font-semibold text-primary-container">
            Quick Appointment &amp; Test Search
          </h2>
          <p className="text-[13px] text-on-surface-variant">
            Choose whether you need a laboratory test or a doctor consultation.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Search type"
          className="inline-flex rounded-[6px] border border-outline-variant bg-surface-low p-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "diagnostic"}
            onClick={() => {
              setMode("diagnostic");
              setOpen(Boolean(query.trim()));
            }}
            className={cn(
              "rounded-[4px] px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
              mode === "diagnostic"
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:text-primary-container",
            )}
          >
            Diagnostic Tests
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "doctor"}
            onClick={() => {
              setMode("doctor");
              setOpen(Boolean(query.trim()));
            }}
            className={cn(
              "rounded-[4px] px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
              mode === "doctor"
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:text-primary-container",
            )}
          >
            Find a Doctor
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
      >
        <div className="md:col-span-6 space-y-1.5 relative">
          <label
            htmlFor="quick-search-input"
            className="block font-label text-[12px] font-medium text-on-surface"
          >
            {mode === "diagnostic"
              ? "Search diagnostic test or profile"
              : "Search doctor name or speciality"}
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
            />
            <input
              id="quick-search-input"
              type="search"
              autoComplete="off"
              value={query}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              placeholder={
                mode === "diagnostic"
                  ? "e.g. ECG, ECHO, Ultrasound, CBC, Thyroid"
                  : "e.g. Anupam, Debajyoti, Pediatrics, General Medicine"
              }
              className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
            />
          </div>

          {showDropdown ? (
            <div
              role="listbox"
              aria-label="Search suggestions"
              className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-[8px] border border-outline-variant bg-surface-lowest shadow-lg"
            >
              {mode === "doctor" ? (
                matchingDoctors.length > 0 ? (
                  <ul className="divide-y divide-outline-variant">
                    {matchingDoctors.map((doc) => (
                      <li key={doc.id}>
                        <Link
                          href={`/doctors/profile/?id=${doc.id}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-surface-low transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-primary-container truncate">
                              {doc.full_name}
                            </p>
                            <p className="text-[12px] text-on-surface-variant truncate">
                              {doc.specialities?.name ?? "Consultant"}
                              {doc.qualifications
                                ? ` · ${doc.qualifications}`
                                : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {Number(doc.consultation_fee_inr) > 0 ? (
                              <span className="font-mono text-[12px] font-semibold text-secondary tabular-nums">
                                {formatINR(Number(doc.consultation_fee_inr))}
                              </span>
                            ) : null}
                            <ArrowRight
                              className="h-3.5 w-3.5 text-outline"
                              aria-hidden="true"
                            />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-3.5 py-3 text-[13px] text-on-surface-variant">
                    No doctors matching &ldquo;{query.trim()}&rdquo;.
                  </p>
                )
              ) : matchingTests.length > 0 ? (
                <ul className="divide-y divide-outline-variant">
                  {matchingTests.map((t) => (
                    <li key={t.id}>
                      <Link
                        href={`/diagnostic-tests/detail/?id=${t.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-surface-low transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-primary-container truncate">
                            {t.name}
                          </p>
                          <p className="text-[12px] text-on-surface-variant truncate">
                            {t.diagnostic_categories?.name ?? "Diagnostic Test"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-medium text-secondary">
                            WhatsApp
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 text-outline"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3.5 py-3 text-[13px] text-on-surface-variant">
                  No diagnostic tests matching &ldquo;{query.trim()}&rdquo;.
                </p>
              )}
            </div>
          ) : null}
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <label
            htmlFor="quick-branch-select"
            className="block font-label text-[12px] font-medium text-on-surface"
          >
            Location or branch
          </label>
          <select
            id="quick-branch-select"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest px-3 text-[14px] text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
          >
            <option value="">All available branches</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <Button type="submit" variant="secondary" fullWidth className="h-11">
            {mode === "diagnostic" ? "Search Tests" : "Find a Doctor"}
          </Button>
        </div>
      </form>
    </div>
  );
}
