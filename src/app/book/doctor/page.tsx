"use client";

import { Suspense } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { DoctorBookingWizard } from "@/features/doctor-booking/DoctorBookingWizard";

export default function BookDoctorPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guest Registration"
        title="Book a Doctor Appointment"
        description="Select a doctor and consultation session. Session start times mark when the doctor begins consultations; your queue serial number is assigned at the clinic reception after arrival and payment."
      />
      <Suspense
        fallback={
          <Card>
            <p className="text-[14px] text-on-surface-variant">
              Loading consultation sessions…
            </p>
          </Card>
        }
      >
        <DoctorBookingWizard />
      </Suspense>
    </div>
  );
}
