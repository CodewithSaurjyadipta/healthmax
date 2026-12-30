"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DoctorAvatar } from "@/components/shared/DoctorAvatar";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  fetchPublishedDoctors,
  fetchPublishedSpecialities,
} from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatINR } from "@/lib/utils/format";

export function DoctorsExplorer() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [specialityId, setSpecialityId] = useState("");
  const enabled = isSupabaseConfigured();

  const specialitiesQuery = useQuery({
    queryKey: ["public", "specialities"],
    queryFn: () => fetchPublishedSpecialities(getSupabaseBrowserClient()),
    enabled,
  });

  const doctorsQuery = useQuery({
    queryKey: ["public", "doctors", { search, specialityId }],
    queryFn: () =>
      fetchPublishedDoctors(getSupabaseBrowserClient(), {
        search,
        specialityId: specialityId || undefined,
      }),
    enabled,
  });

  return (
    <div className="space-y-6">
      <div className="max-w-md space-y-1.5">
        <label
          htmlFor="doctors-search"
          className="block font-label text-[13px] font-medium text-on-surface"
        >
          Search by doctor name
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
          />
          <input
            id="doctors-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search consulting physician..."
            className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by speciality">
        <button
          type="button"
          onClick={() => setSpecialityId("")}
          className={cn(
            "rounded-[6px] border px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
            specialityId === ""
              ? "bg-primary text-on-primary border-primary"
              : "bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-low",
          )}
        >
          All Specialities
        </button>
        {(specialitiesQuery.data ?? []).map((spec) => (
          <button
            key={spec.id}
            type="button"
            onClick={() => setSpecialityId(spec.id)}
            className={cn(
              "rounded-[6px] border px-3.5 py-1.5 font-label text-[13px] font-medium transition-colors duration-120 cursor-pointer",
              specialityId === spec.id
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-low",
            )}
          >
            {spec.name}
          </button>
        ))}
      </div>

      {doctorsQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : doctorsQuery.isError ? (
        <ErrorState
          title="Could not load doctors"
          description="Please check your connection and try again."
        />
      ) : (doctorsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          title="No published doctors found"
          description={
            search || specialityId
              ? "Try clearing your search or speciality filter."
              : "Verified consulting physicians will appear here once published. No fabricated doctor profiles are displayed."
          }
        />
      ) : (
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:pb-0">
          {doctorsQuery.data!.map((doctor) => (
            <Card
              key={doctor.id}
              interactive
              padding="none"
              className="flex flex-col w-[44%] min-w-[168px] max-w-[230px] shrink-0 snap-start md:flex-row md:w-auto md:min-w-0 md:max-w-none gap-3 md:gap-5 p-3 md:p-5"
            >
              <DoctorAvatar
                name={doctor.full_name}
                photoPath={doctor.photo_path}
                size="md"
                className="aspect-square h-auto w-full md:h-28 md:w-28 md:shrink-0 text-[24px] md:text-[26px]"
              />
              <div className="flex flex-1 flex-col justify-between gap-2.5 md:gap-3 min-w-0">
                <div className="space-y-1 min-w-0">
                  {doctor.specialities?.name ? (
                    <p className="font-label text-[11px] md:text-[12px] font-medium text-secondary truncate">
                      {doctor.specialities.name}
                    </p>
                  ) : null}
                  <h2 className="font-display text-[14px] md:text-[20px] font-semibold text-primary-container leading-snug line-clamp-2">
                    {doctor.full_name}
                  </h2>
                  {doctor.qualifications ? (
                    <p className="text-[11px] md:text-[13px] text-on-surface-variant line-clamp-2">
                      {doctor.qualifications}
                      {doctor.experience_years !== null
                        ? ` · ${doctor.experience_years} yrs`
                        : ""}
                    </p>
                  ) : null}
                  {Number(doctor.consultation_fee_inr) > 0 ? (
                    <p className="font-mono text-[12px] md:text-[13px] text-primary-container tabular-nums">
                      Fee: {formatINR(Number(doctor.consultation_fee_inr))}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col md:flex-row md:flex-wrap items-stretch md:items-center gap-1.5 md:gap-3">
                  <ButtonLink
                    href={`/doctors/profile/?id=${doctor.id}`}
                    variant="outline"
                    size="sm"
                    className="text-[11.5px] md:text-[13px] px-2 md:px-3"
                  >
                    View Profile
                  </ButtonLink>
                  <ButtonLink
                    href={`/book/doctor/?doctorId=${doctor.id}`}
                    size="sm"
                    className="text-[11.5px] md:text-[13px] px-2 md:px-3"
                  >
                    Book
                  </ButtonLink>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
