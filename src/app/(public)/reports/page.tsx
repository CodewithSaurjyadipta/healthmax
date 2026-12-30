import type { Metadata } from "next";
import { ReportRetrievalPortal } from "@/features/reports/ReportRetrievalPortal";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  ...NO_INDEX_METADATA,
  title: "Download Diagnostic Reports | HEALTH MAX",
};

export default function GuestReportsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-14">
      <ReportRetrievalPortal />
    </div>
  );
}
