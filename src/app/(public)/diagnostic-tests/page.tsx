import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { DiagnosticTestsExplorer } from "@/features/diagnostics/DiagnosticTestsExplorer";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "Diagnostic Tests, Blood Tests & Imaging in Agartala",
  description:
    "Book CBC, Thyroid, Lipid, LFT, KFT, HbA1c, Ultrasound, CT Scan, X-Ray, 12-Channel ECG, 2D ECHO, Holter, Endoscopy, Colonoscopy, FibroScan, PFT Spirometry, and Uroflowmetry in Agartala.",
  keywords: [
    "blood test in Agartala",
    "CBC test Agartala",
    "thyroid test Agartala",
    "lipid profile Agartala",
    "LFT KFT test Agartala",
    "ultrasound CT scan X-ray Agartala",
    "2D ECHO 12 channel ECG Holter Agartala",
    "FibroScan endoscopy colonoscopy Agartala",
    "PFT spirometry test Agartala",
    "uroflowmetry test Agartala",
  ],
  path: "/diagnostic-tests/",
});

export default function DiagnosticTestsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Diagnostic Tests", path: "/diagnostic-tests/" },
        ]}
      />
      <PageHeader
        eyebrow="Diagnostics"
        title="Diagnostic Tests"
        description="Browse laboratory investigations by category, review sample requirements and fasting instructions, and book a centre visit or home collection."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <DiagnosticTestsExplorer />
      </Suspense>
    </div>
  );
}
