import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { BUSINESS_CONFIG } from "@/lib/config/business";

export const metadata: Metadata = {
  title: "Book a Diagnostic Test on WhatsApp",
  robots: { index: false, follow: false, nocache: true },
};

export default function BookDiagnosticPage() {
  return (
    <div className="mx-auto max-w-[760px] px-4 py-12">
      <Card padding="lg" className="space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="font-display text-[26px] md:text-[32px] font-semibold text-primary-container">
            Book Diagnostic Tests via WhatsApp
          </h1>
          <p className="text-[15px] text-on-surface-variant max-w-lg mx-auto">
            For pathology, radiology, cardiology, pulmonary, and urology tests,
            chat directly with our team on WhatsApp to confirm pricing,
            preparation instructions, and your visit timing.
          </p>
        </div>

        <div className="rounded-[8px] border border-outline-variant bg-surface-low p-4 text-[13px] text-left max-w-md mx-auto space-y-1.5">
          <p className="font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-primary-container">
            Home Sample Collection Charges (up to {BUSINESS_CONFIG.homeCollectionCharges.maxDistanceKm} km)
          </p>
          <p className="text-[12px] text-on-surface-variant">
            Available for blood &amp; pathology samples only. Imaging and procedure tests are performed at the centre.
          </p>
          <div className="flex items-center justify-between text-on-surface">
            <span>Single Visit</span>
            <span className="font-mono font-semibold text-primary-container tabular-nums">
              ₹{BUSINESS_CONFIG.homeCollectionCharges.singleVisitInr}/-
            </span>
          </div>
          <div className="flex items-center justify-between text-on-surface">
            <span>Double Visit</span>
            <span className="font-mono font-semibold text-primary-container tabular-nums">
              ₹{BUSINESS_CONFIG.homeCollectionCharges.doubleVisitInr}/-
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <WhatsAppBookingButton
            message="Hello HEALTH MAX, I would like to book a diagnostic test. Please share pricing and available timing."
            label="Chat & Book on WhatsApp"
            size="lg"
          />
          <ButtonLink href="/diagnostic-tests/" variant="outline" size="lg">
            Browse All Tests
          </ButtonLink>
        </div>

        <div className="border-t border-outline-variant pt-5 text-[13px] text-on-surface-variant space-y-2">
          <p>
            <strong className="text-primary-container">Address:</strong>{" "}
            {BUSINESS_CONFIG.primaryBranch.addressLine}
          </p>
          <p className="font-mono text-[12px]">
            {BUSINESS_CONFIG.hoursPlaceholder}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <Stethoscope className="h-4 w-4 text-secondary" aria-hidden="true" />
            <span>
              Looking to consult a specialist?{" "}
              <ButtonLink href="/doctors/" variant="outline" size="sm">
                Book Doctor Appointment Online
              </ButtonLink>
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
