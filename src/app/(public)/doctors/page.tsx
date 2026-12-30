import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { DoctorsExplorer } from "@/features/doctors/DoctorsExplorer";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Doctors in Agartala — Book Specialist Appointments",
  description:
    "Consult experienced doctors at HealthMax Diagnostic, Agartala in General Medicine, Obstetrics & Gynaecology, Respiratory Medicine, Pediatrics, and General Surgery. Book online today.",
  keywords: [
    "doctors in Agartala",
    "general physician Agartala",
    "gynaecologist in Agartala",
    "pediatrician in Agartala",
    "general surgeon Agartala",
    "respiratory medicine doctor Agartala",
    "doctor booking Agartala",
    "HealthMax Diagnostic doctors",
  ],
  path: "/doctors/",
});

export default function DoctorsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Doctors", path: "/doctors/" },
        ]}
      />
      <PageHeader
        eyebrow="Consultations"
        title="Our Specialists & Physicians"
        description="Find a consulting physician or pathologist by name or speciality and schedule an in-clinic appointment."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <DoctorsExplorer />
      </Suspense>
    </div>
  );
}
