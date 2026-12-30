import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { DoctorsExplorer } from "@/features/doctors/DoctorsExplorer";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Find Doctors & Medical Specialists",
  description:
    "Search medical specialists and physicians at Health Max Diagnostic Centre and book in-clinic doctor appointments.",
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
