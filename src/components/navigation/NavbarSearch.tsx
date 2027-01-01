"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  FileText,
  FlaskConical,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { BLOG_POSTS } from "@/lib/data/blogs";
import {
  fetchPublishedDiagnosticTests,
  fetchPublishedDoctors,
} from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { formatINR } from "@/lib/utils/format";

export function NavbarSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const enabled = isSupabaseConfigured() && open;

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
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(id);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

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
      .slice(0, 5);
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
      .slice(0, 5);
  }, [tests, needle]);

  const matchingBlogs = useMemo(() => {
    if (!needle) return [];
    return BLOG_POSTS.filter(
      (p) =>
        p.title.toLowerCase().includes(needle) ||
        p.category.toLowerCase().includes(needle) ||
        p.excerpt.toLowerCase().includes(needle) ||
        p.tags.some((t) => t.toLowerCase().includes(needle)),
    ).slice(0, 4);
  }, [needle]);

  const hasResults =
    matchingDoctors.length > 0 ||
    matchingTests.length > 0 ||
    matchingBlogs.length > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search doctors, diagnostic tests, and blogs"
        title="Search (⌘K)"
        className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-outline-variant bg-surface-lowest text-primary-container hover:bg-surface-low hover:border-secondary transition-colors cursor-pointer shrink-0"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Site search"
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#041226]/55 backdrop-blur-xs px-4 pt-16 sm:pt-24 pb-8"
          onClick={close}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-[12px] border border-outline-variant bg-surface-lowest shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search input row */}
            <div className="flex items-center gap-3 border-b border-outline-variant px-4 py-3">
              <Search
                className="h-5 w-5 text-secondary shrink-0"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search doctors, CT scan, CBC, ECG, blogs..."
                className="w-full bg-transparent text-[15px] text-primary-container placeholder:text-outline focus:outline-none"
              />
              <button
                type="button"
                onClick={close}
                aria-label="Close search"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-on-surface-variant hover:bg-surface-low hover:text-primary-container cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Results / Quick links */}
            <div className="max-h-[65vh] overflow-y-auto p-3 sm:p-4 space-y-4">
              {!needle ? (
                <div className="space-y-2">
                  <p className="px-2 font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-variant">
                    Quick Links
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Link
                      href="/doctors/"
                      onClick={close}
                      className="flex items-center gap-3 rounded-[8px] border border-outline-variant px-3.5 py-2.5 text-[13.5px] font-medium text-primary-container hover:border-secondary hover:bg-surface-low transition-colors"
                    >
                      <Stethoscope className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                      <span>Find a Doctor</span>
                    </Link>
                    <Link
                      href="/diagnostic-tests/"
                      onClick={close}
                      className="flex items-center gap-3 rounded-[8px] border border-outline-variant px-3.5 py-2.5 text-[13.5px] font-medium text-primary-container hover:border-secondary hover:bg-surface-low transition-colors"
                    >
                      <FlaskConical className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                      <span>Browse Diagnostic Tests</span>
                    </Link>
                    <Link
                      href="/reports/"
                      onClick={close}
                      className="flex items-center gap-3 rounded-[8px] border border-outline-variant px-3.5 py-2.5 text-[13.5px] font-medium text-primary-container hover:border-secondary hover:bg-surface-low transition-colors"
                    >
                      <FileText className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                      <span>Download Lab Reports</span>
                    </Link>
                    <Link
                      href="/blogs/"
                      onClick={close}
                      className="flex items-center gap-3 rounded-[8px] border border-outline-variant px-3.5 py-2.5 text-[13.5px] font-medium text-primary-container hover:border-secondary hover:bg-surface-low transition-colors"
                    >
                      <BookOpen className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                      <span>Health Guides &amp; Blogs</span>
                    </Link>
                  </div>
                </div>
              ) : !hasResults ? (
                <div className="py-10 text-center space-y-1">
                  <p className="font-display text-[16px] font-semibold text-primary-container">
                    No results for &ldquo;{query.trim()}&rdquo;
                  </p>
                  <p className="text-[13px] text-on-surface-variant">
                    Try searching for a doctor name, speciality, test (ECG, CT Scan, CBC), or health topic.
                  </p>
                </div>
              ) : (
                <>
                  {matchingDoctors.length > 0 ? (
                    <section className="space-y-1.5">
                      <p className="px-2 font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-secondary">
                        Doctors
                      </p>
                      <ul className="divide-y divide-outline-variant/60 rounded-[8px] border border-outline-variant overflow-hidden">
                        {matchingDoctors.map((doc) => (
                          <li key={doc.id}>
                            <Link
                              href={`/doctors/profile/?id=${doc.id}`}
                              onClick={close}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-surface-low transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold text-primary-container truncate">
                                  {doc.full_name}
                                </p>
                                <p className="text-[12px] text-on-surface-variant truncate">
                                  {doc.specialities?.name ?? "Consultant"}
                                  {doc.qualifications ? ` · ${doc.qualifications}` : ""}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {Number(doc.consultation_fee_inr) > 0 ? (
                                  <span className="font-mono text-[12px] font-semibold text-secondary tabular-nums">
                                    {formatINR(Number(doc.consultation_fee_inr))}
                                  </span>
                                ) : null}
                                <ArrowRight className="h-3.5 w-3.5 text-outline" aria-hidden="true" />
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}

                  {matchingTests.length > 0 ? (
                    <section className="space-y-1.5">
                      <p className="px-2 font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-secondary">
                        Diagnostic Tests
                      </p>
                      <ul className="divide-y divide-outline-variant/60 rounded-[8px] border border-outline-variant overflow-hidden">
                        {matchingTests.map((t) => (
                          <li key={t.id}>
                            <Link
                              href={`/diagnostic-tests/detail/?id=${t.id}`}
                              onClick={close}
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
                              <ArrowRight className="h-3.5 w-3.5 text-outline shrink-0" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}

                  {matchingBlogs.length > 0 ? (
                    <section className="space-y-1.5">
                      <p className="px-2 font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-secondary">
                        Health Guides &amp; Blogs
                      </p>
                      <ul className="divide-y divide-outline-variant/60 rounded-[8px] border border-outline-variant overflow-hidden">
                        {matchingBlogs.map((post) => (
                          <li key={post.slug}>
                            <Link
                              href={`/blogs/post/?id=${encodeURIComponent(post.slug)}`}
                              onClick={close}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-surface-low transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold text-primary-container truncate">
                                  {post.title}
                                </p>
                                <p className="text-[12px] text-on-surface-variant truncate">
                                  {post.category} · {post.author}
                                </p>
                              </div>
                              <ArrowRight className="h-3.5 w-3.5 text-outline shrink-0" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                </>
              )}
            </div>

            <div className="hidden sm:flex items-center justify-between border-t border-outline-variant bg-surface-low/60 px-4 py-2 text-[11.5px] text-on-surface-variant">
              <span>Search across doctors, tests, and health blogs</span>
              <span className="font-mono">ESC to close</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
