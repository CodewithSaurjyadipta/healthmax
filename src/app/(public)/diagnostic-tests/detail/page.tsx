"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchPublishedDiagnosticTestById } from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { BUSINESS_CONFIG } from "@/lib/config/business";

const CENTRE_VISIT_CATEGORIES = new Set([
  "radiology & imaging",
  "cardiology",
  "pulmonary",
  "urology",
]);

const CENTRE_VISIT_KEYWORDS = [
  "centre visit",
  "center visit",
  "ct scan",
  "x-ray",
  "xray",
  "ultrasound",
  "usg",
  "mri",
  "echo",
  "ecg",
  "holter",
  "endoscopy",
  "colonoscopy",
  "fibroscan",
  "spirometry",
  "pft",
  "uroflowmetry",
];

function isCentreVisitOnlyTest(
  name: string,
  sampleType: string,
  categoryName?: string | null,
): boolean {
  if (categoryName && CENTRE_VISIT_CATEGORIES.has(categoryName.trim().toLowerCase())) {
    return true;
  }
  const combined = `${name} ${sampleType}`.toLowerCase();
  return CENTRE_VISIT_KEYWORDS.some((kw) => combined.includes(kw));
}

function DiagnosticTestDetailContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const enabled = isSupabaseConfigured() && Boolean(id);

  const testQuery = useQuery({
    queryKey: ["public", "diagnostic_test", id],
    queryFn: () => fetchPublishedDiagnosticTestById(getSupabaseBrowserClient(), id),
    enabled,
  });

  if (!id) {
    return (
      <EmptyState
        title="No diagnostic test selected"
        description="Please choose a test from the diagnostic catalogue."
        action={
          <ButtonLink href="/diagnostic-tests/" variant="outline">
            Browse Tests
          </ButtonLink>
        }
      />
    );
  }

  if (testQuery.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (testQuery.isError) {
    return (
      <ErrorState
        title="Could not load test details"
        description="Please try again shortly."
      />
    );
  }

  const test = testQuery.data;
  if (!test) {
    return (
      <EmptyState
        title="Diagnostic test not found"
        description="This diagnostic test is not currently published."
        action={
          <ButtonLink href="/diagnostic-tests/" variant="outline">
            Browse Tests
          </ButtonLink>
        }
      />
    );
  }

  const isCentreVisitOnly = isCentreVisitOnlyTest(
    test.name,
    test.sample_type,
    test.diagnostic_categories?.name,
  );

  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Diagnostic Tests", path: "/diagnostic-tests/" },
          { name: test.name, path: `/diagnostic-tests/detail/?id=${test.id}` },
        ]}
        emitJsonLd={false}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2 border-b border-outline-variant pb-6">
            {test.diagnostic_categories?.name ? (
              <p className="font-label text-[13px] font-medium text-secondary">
                {test.diagnostic_categories.name}
              </p>
            ) : null}
            <h1 className="font-display text-[30px] md:text-[36px] font-semibold text-primary-container">
              {test.name}
            </h1>
            {test.short_description ? (
              <p className="text-[16px] text-on-surface-variant leading-relaxed">
                {test.short_description}
              </p>
            ) : null}
          </div>

          {test.full_description ? (
            <section className="space-y-2">
              <h2 className="font-display text-[20px] font-semibold text-primary-container">
                About This Test
              </h2>
              <p className="text-[15px] leading-relaxed text-on-surface-variant">
                {test.full_description}
              </p>
            </section>
          ) : null}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-[8px] border border-outline-variant bg-surface-lowest p-5 text-[14px]">
            <div>
              <dt className="text-[12px] text-on-surface-variant">Sample Type</dt>
              <dd className="font-medium text-primary-container">{test.sample_type}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-on-surface-variant">Fasting Required</dt>
              <dd className="font-medium text-primary-container">
                {test.fasting_required ? "Yes" : "No"}
              </dd>
            </div>
            {test.preparation_instructions ? (
              <div className="sm:col-span-2">
                <dt className="text-[12px] text-on-surface-variant">
                  Preparation Instructions
                </dt>
                <dd className="text-on-surface">{test.preparation_instructions}</dd>
              </div>
            ) : null}
            {test.report_turnaround_note ? (
              <div className="sm:col-span-2">
                <dt className="text-[12px] text-on-surface-variant">
                  Report Availability
                </dt>
                <dd className="text-on-surface">{test.report_turnaround_note}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <aside className="lg:col-span-4">
          <Card padding="lg" className="space-y-4 sticky top-24">
            <h2 className="font-display text-[19px] font-semibold text-primary-container">
              Book This Test
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Chat directly with our centre on WhatsApp to confirm pricing,
              preparation, and your preferred visit time.
            </p>
            {isCentreVisitOnly ? (
              <div className="rounded-[6px] border border-outline-variant bg-surface-low px-3 py-2.5 text-[12px] space-y-1">
                <p className="font-semibold text-primary-container">
                  Centre Visit Only
                </p>
                <p className="text-on-surface-variant">
                  Performed at {BUSINESS_CONFIG.primaryBranch.name}, Math Chowmuhani, Agartala.
                </p>
              </div>
            ) : (
              <div className="rounded-[6px] border border-outline-variant bg-surface-low px-3 py-2.5 text-[12px] space-y-1">
                <p className="font-semibold text-primary-container">
                  Home Collection (up to {BUSINESS_CONFIG.homeCollectionCharges.maxDistanceKm} km)
                </p>
                <p className="text-on-surface-variant font-mono tabular-nums">
                  Single visit: ₹{BUSINESS_CONFIG.homeCollectionCharges.singleVisitInr}/- · Double visit: ₹{BUSINESS_CONFIG.homeCollectionCharges.doubleVisitInr}/-
                </p>
              </div>
            )}
            <WhatsAppBookingButton
              message={`Hello HEALTH MAX, I would like to book the diagnostic test: ${test.name}. Please share pricing and available timing.`}
              fullWidth
              size="lg"
            />
          </Card>
        </aside>
      </div>
    </>
  );
}

export default function DiagnosticTestDetailPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12">
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <DiagnosticTestDetailContent />
      </Suspense>
    </div>
  );
}
