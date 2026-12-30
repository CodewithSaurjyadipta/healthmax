"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DoctorAvatar } from "@/components/shared/DoctorAvatar";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  fetchPublishedDiagnosticTests,
  fetchPublishedDoctors,
} from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export function HomeDynamicSections() {
  const enabled = isSupabaseConfigured();

  const testsQuery = useQuery({
    queryKey: ["public", "home", "tests"],
    queryFn: () =>
      fetchPublishedDiagnosticTests(getSupabaseBrowserClient(), { limit: 6 }),
    enabled,
  });

  const doctorsQuery = useQuery({
    queryKey: ["public", "home", "doctors"],
    queryFn: () =>
      fetchPublishedDoctors(getSupabaseBrowserClient(), { limit: 12 }),
    enabled,
  });

  return (
    <div className="space-y-14 md:space-y-16">
      {/* Popular Diagnostic Tests — Hairline-Divided 2-col Grid matching Stitch */}
      <section className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-[24px] md:text-[30px] font-semibold tracking-[-0.02em] text-primary-container">
              Popular Diagnostic Tests
            </h2>
            <p className="text-[14px] text-on-surface-variant">
              Commonly requested pathology investigations with clear sample and
              preparation guidance.
            </p>
          </div>
          <Link
            href="/diagnostic-tests/"
            className="inline-flex items-center gap-1 font-label text-[13px] font-medium text-secondary hover:underline whitespace-nowrap"
          >
            View all diagnostic tests
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {testsQuery.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : testsQuery.isError ? (
          <ErrorState
            title="Unable to load diagnostic tests"
            description="Please verify your connection to the catalogue and try again."
          />
        ) : (testsQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            title="No published diagnostic tests yet"
            description="Published diagnostic tests configured by Health Max will appear here automatically."
            action={
              <ButtonLink href="/contact/" variant="outline" size="sm">
                Contact Helpdesk
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 rounded-[8px] border border-outline-variant bg-surface-lowest overflow-hidden">
            {testsQuery.data!.map((test, idx) => (
              <div
                key={test.id}
                className={[
                  "p-5 md:p-6 flex flex-col justify-between gap-2 border-outline-variant hover:bg-surface-low/40 transition-colors",
                  idx % 2 === 0 ? "md:border-r" : "",
                  idx >= 2 ? "border-t" : idx === 1 ? "border-t md:border-t-0" : "",
                ].join(" ")}
              >
                <div className="flex items-start justify-between gap-4">
                  <h3 className="font-display text-[16px] font-semibold text-primary-container">
                    {test.name}
                  </h3>
                  <Link
                    href={`/diagnostic-tests/detail/?id=${test.id}`}
                    className="font-label text-[13px] font-medium text-secondary hover:underline whitespace-nowrap shrink-0"
                  >
                    View Details
                  </Link>
                </div>
                {test.short_description ? (
                  <p className="text-[13px] leading-relaxed text-on-surface-variant">
                    {test.short_description}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Meet Our Doctors — 4-Column Portrait Cards matching Stitch */}
      <section className="space-y-6 border-t border-outline-variant pt-14">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-[24px] md:text-[30px] font-semibold tracking-[-0.02em] text-primary-container">
              Meet Our Doctors
            </h2>
            <p className="text-[14px] text-on-surface-variant">
              Consult experienced pathologists and specialist physicians at our
              centres.
            </p>
          </div>
          <Link
            href="/doctors/"
            className="inline-flex items-center gap-1 font-label text-[13px] font-medium text-secondary hover:underline whitespace-nowrap"
          >
            View all doctors
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {doctorsQuery.isLoading ? (
          <div className="flex gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-64 w-[44%] min-w-[168px] shrink-0 sm:h-80 lg:w-auto lg:min-w-0"
              />
            ))}
          </div>
        ) : doctorsQuery.isError ? (
          <ErrorState
            title="Unable to load doctors"
            description="Please try again shortly."
          />
        ) : (doctorsQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            title="No published doctor profiles yet"
            description="Verified specialist physicians will appear here once published."
          />
        ) : (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:pb-0">
            {doctorsQuery.data!.map((doctor) => (
              <div
                key={doctor.id}
                className="flex flex-col w-[44%] min-w-[168px] max-w-[230px] shrink-0 snap-start lg:w-auto lg:min-w-0 lg:max-w-none rounded-[8px] border border-outline-variant bg-surface-lowest p-3 sm:p-4 gap-2.5 sm:gap-3.5"
              >
                <DoctorAvatar
                  name={doctor.full_name}
                  photoPath={doctor.photo_path}
                  className="aspect-square h-auto w-full text-[24px] sm:text-[34px]"
                />
                <div className="space-y-1 flex-1 min-w-0">
                  <h3 className="font-display text-[14px] sm:text-[16px] font-semibold text-primary-container leading-snug line-clamp-2">
                    {doctor.full_name}
                  </h3>
                  {doctor.specialities?.name ? (
                    <p className="font-label text-[11px] sm:text-[12px] font-medium text-secondary truncate">
                      {doctor.specialities.name}
                    </p>
                  ) : null}
                  {doctor.qualifications ? (
                    <p className="text-[11px] sm:text-[12px] text-on-surface-variant leading-snug line-clamp-2">
                      {doctor.qualifications}
                      {doctor.experience_years
                        ? ` · ${doctor.experience_years} yrs`
                        : ""}
                    </p>
                  ) : null}
                </div>
                <ButtonLink
                  href={`/book/doctor/?doctorId=${doctor.id}`}
                  variant="outline"
                  size="sm"
                  fullWidth
                  className="text-[11.5px] sm:text-[13px] px-2 sm:px-3"
                >
                  Book
                </ButtonLink>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
