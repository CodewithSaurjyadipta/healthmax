import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { PageHeader } from "@/components/shared/PageHeader";
import { BlogsExplorer } from "@/features/blogs/BlogsExplorer";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: `Health Blogs & Patient Guides — ${BUSINESS_CONFIG.brandName} Diagnostic Agartala`,
  description:
    "Read patient-friendly articles on ECG, 2D ECHO, CT Scan, Ultrasound, blood tests, FibroScan, lung function tests, and home sample collection by HEALTH MAX Main Centre, Agartala.",
  keywords: [
    "HealthMax Diagnostic blog",
    "diagnostic test guide Agartala",
    "CT scan preparation guide",
    "ECG vs 2D ECHO vs Holter",
    "blood test report guide",
    "home sample collection Agartala",
    "HEALTH MAX Main Centre",
  ],
  path: "/blogs/",
});

export default function BlogsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-8 md:py-12 space-y-8">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Blogs", path: "/blogs/" },
        ]}
      />
      <PageHeader
        eyebrow="HEALTH GUIDES & ARTICLES"
        title="HealthMax Blogs"
        description="Clear, practical guides on diagnostic tests, scan preparation, and everyday preventive health — authored by HEALTH MAX Main Centre, Agartala."
      />
      <BlogsExplorer />
    </div>
  );
}
