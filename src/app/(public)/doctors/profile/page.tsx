"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { DoctorAvatar } from "@/components/shared/DoctorAvatar";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchPublishedDoctorById } from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { formatINR } from "@/lib/utils/format";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function DoctorProfileContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const enabled = isSupabaseConfigured() && Boolean(id);

  const doctorQuery = useQuery({
    queryKey: ["public", "doctor", id],
    queryFn: () => fetchPublishedDoctorById(getSupabaseBrowserClient(), id),
    enabled,
  });

  if (!id) {
    return (
      <EmptyState
        title="No doctor selected"
        description="Please choose a doctor from our directory to view their full profile."
        action={
          <ButtonLink href="/doctors/" variant="outline">
            Browse Doctors
          </ButtonLink>
        }
      />
    );
  }

  if (doctorQuery.isLoading) {
    return <Skeleton className="h-72 w-full" />;
  }

  if (doctorQuery.isError) {
    return (
      <ErrorState
        title="Could not load doctor profile"
        description="Please try again shortly."
      />
    );
  }

  const doctor = doctorQuery.data;
  if (!doctor) {
    return (
      <EmptyState
        title="Doctor profile not found"
        description="This doctor profile is not currently published."
        action={
          <ButtonLink href="/doctors/" variant="outline">
            Browse Doctors
          </ButtonLink>
        }
      />
    );
  }

  const activeBranches = (doctor.doctor_branch_assignments ?? []).filter(
    (a) => a.is_active && a.branches,
  );
  const activeSessions = (doctor.doctor_session_templates ?? [])
    .filter((s) => s.is_active)
    .sort((a, b) => a.day_of_week - b.day_of_week);

  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Doctors", path: "/doctors/" },
          { name: doctor.full_name, path: `/doctors/profile/?id=${doctor.id}` },
        ]}
        emitJsonLd={false}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div className="flex flex-col sm:flex-row gap-6 items-start border-b border-outline-variant pb-6">
            <DoctorAvatar
              name={doctor.full_name}
              photoPath={doctor.photo_path}
              size="lg"
            />
            <div className="space-y-1.5">
              {doctor.specialities?.name ? (
                <p className="font-label text-[13px] font-medium text-secondary">
                  {doctor.specialities.name}
                </p>
              ) : null}
              <h1 className="font-display text-[30px] md:text-[36px] font-semibold text-primary-container">
                {doctor.full_name}
              </h1>
              {doctor.qualifications ? (
                <p className="text-[15px] text-on-surface-variant">
                  {doctor.qualifications}
                </p>
              ) : null}
              {doctor.experience_years !== null ? (
                <p className="text-[13px] text-on-surface-variant">
                  {doctor.experience_years} years of clinical experience
                </p>
              ) : null}
              {doctor.registration_number ? (
                <p className="font-mono text-[12px] text-on-surface-variant">
                  Reg. No.: {doctor.registration_number}
                </p>
              ) : null}
            </div>
          </div>

          {doctor.biography ? (
            <section className="space-y-2">
              <h2 className="font-display text-[22px] font-semibold text-primary-container">
                Professional Introduction
              </h2>
              <p className="text-[15px] leading-relaxed text-on-surface-variant">
                {doctor.biography}
              </p>
            </section>
          ) : null}

          {activeBranches.length > 0 ? (
            <section className="space-y-3 border-t border-outline-variant pt-6">
              <h2 className="font-display text-[20px] font-semibold text-primary-container">
                Associated Branches
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeBranches.map((assignment) =>
                  assignment.branches ? (
                    <Card key={assignment.branches.id} padding="sm" className="space-y-1">
                      <p className="font-display text-[15px] font-semibold text-primary-container">
                        {assignment.branches.name}
                      </p>
                      {assignment.branches.address_line ? (
                        <p className="text-[13px] text-on-surface-variant">
                          {assignment.branches.address_line}
                        </p>
                      ) : null}
                      {assignment.consultation_fee_override_inr !== null ? (
                        <p className="font-mono text-[12px] text-primary-container tabular-nums">
                          Branch fee: {formatINR(Number(assignment.consultation_fee_override_inr))}
                        </p>
                      ) : null}
                    </Card>
                  ) : null,
                )}
              </div>
            </section>
          ) : null}

          {activeSessions.length > 0 ? (
            <section className="space-y-3 border-t border-outline-variant pt-6">
              <div className="space-y-1">
                <h2 className="font-display text-[20px] font-semibold text-primary-container">
                  Consultation Sessions
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  Listed times indicate when each consultation session starts.
                  Queue serial numbers are issued at the clinic reception after
                  arrival and payment.
                </p>
              </div>
              <ul className="divide-y divide-outline-variant rounded-[8px] border border-outline-variant bg-surface-lowest">
                {activeSessions.map((session, idx) => (
                  <li
                    key={`${session.day_of_week}-${session.start_time}-${idx}`}
                    className="flex items-center justify-between gap-4 px-4 py-2.5 text-[14px]"
                  >
                    <span className="font-medium text-primary-container">
                      {WEEKDAY_NAMES[session.day_of_week] ?? `Day ${session.day_of_week}`}
                    </span>
                    <span className="font-mono text-[13px] text-on-surface-variant tabular-nums">
                      Starts {session.start_time.slice(0, 5)} IST · Max {session.max_bookings}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="lg:col-span-4">
          <Card padding="lg" className="space-y-4 sticky top-24">
            <h2 className="font-display text-[19px] font-semibold text-primary-container">
              Book Consultation
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Session-based registration. Serial number assigned at reception
              after arrival and payment.
            </p>
            {Number(doctor.consultation_fee_inr) > 0 ? (
              <p className="font-mono text-[22px] font-semibold text-primary-container tabular-nums">
                {formatINR(Number(doctor.consultation_fee_inr))}
              </p>
            ) : null}
            <ButtonLink
              href={`/book/doctor/?doctorId=${doctor.id}`}
              fullWidth
              size="lg"
            >
              Book Appointment
            </ButtonLink>
          </Card>
        </aside>
      </div>
    </>
  );
}

export default function DoctorProfilePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12">
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <DoctorProfileContent />
      </Suspense>
    </div>
  );
}
