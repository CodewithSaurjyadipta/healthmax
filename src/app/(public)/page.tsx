import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, Mail, Phone } from "lucide-react";
import { JsonLd } from "@/components/shared/JsonLd";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { HomeDynamicSections } from "@/features/home/HomeDynamicSections";
import { HomeLatestBlogs } from "@/features/home/HomeLatestBlogs";
import { QuickBookingBar } from "@/features/home/QuickBookingBar";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { createPageMetadata } from "@/lib/seo/metadata";
import {
  buildLocalBusinessJsonLd,
  buildOrganizationJsonLd,
} from "@/lib/seo/structured-data";

export const metadata: Metadata = createPageMetadata({
  title: `${BUSINESS_CONFIG.brandName} Diagnostic Agartala — Pathology, Radiology & Doctor Appointments`,
  description:
    "HealthMax Diagnostic at Math Chowmuhani, Agartala offers blood tests, Ultrasound, CT Scan, X-Ray, ECG, 2D ECHO, Holter, FibroScan, Endoscopy, PFT, Uroflowmetry, home sample collection, and specialist doctor appointments.",
  keywords: [
    "HealthMax Diagnostic",
    "Health Max Diagnostic Agartala",
    "diagnostic centre in Agartala",
    "pathology lab Agartala",
    "blood test Agartala",
    "home sample collection Agartala",
    "ultrasound in Agartala",
    "CT scan Agartala",
    "X-Ray Agartala",
    "2D ECHO Agartala",
    "ECG Agartala",
    "FibroScan Agartala",
    "Endoscopy Colonoscopy Agartala",
    "doctor appointment Agartala",
    "Math Chowmuhani diagnostic centre",
    "Dhaleswar diagnostic lab Tripura",
  ],
  path: "/",
});

const CLINICAL_STANDARDS = [
  {
    title: "Diagnostic Accuracy",
    description:
      "Standardised sample handling, barcoded tracking, and pathologist-reviewed reports.",
  },
  {
    title: "Qualified Professionals",
    description:
      "Experienced phlebotomists, laboratory specialists, and consulting physicians.",
  },
  {
    title: "Convenient Booking",
    description:
      "Schedule centre visits or home sample collection in clear, guided steps.",
  },
  {
    title: "Patient Support",
    description:
      "Clear pre-test fasting guidance and dedicated phone assistance for families.",
  },
] as const;

export default function HomePage() {
  return (
    <div>
      <JsonLd data={buildOrganizationJsonLd()} />
      <JsonLd data={buildLocalBusinessJsonLd()} />

      {/* Full-width White Hero Section matching Stitch */}
      <section className="bg-surface-lowest border-b border-outline-variant">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 pt-8 md:pt-12 pb-0 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
          <div className="lg:col-span-7 space-y-5 pb-8 md:pb-12">
            <h1 className="font-display text-[32px] md:text-[46px] font-semibold leading-[1.12] tracking-[-0.025em] text-primary-container max-w-xl">
              Clinical diagnostics and specialist consultations you can trust.
            </h1>
            <p className="text-[16px] md:text-[17px] leading-relaxed text-on-surface-variant max-w-lg">
              Schedule pathology tests, in-clinic physician visits with clear preparation guidance and timely
              reporting.
            </p>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 pt-1">
              <WhatsAppBookingButton
                message="Hello HEALTH MAX, I would like to book a diagnostic test. Please share pricing and available timing."
                label="Book Test on WhatsApp"
                size="md"
                className="h-11 px-5"
              />
              <ButtonLink href="/doctors/" variant="outline" size="md" className="h-11 px-5 whitespace-nowrap">
                Find a Doctor
              </ButtonLink>
              <ButtonLink href="/reports/" variant="secondary" size="md" className="h-11 px-5 whitespace-nowrap">
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                Download Lab Reports
              </ButtonLink>
            </div>
            <div className="border-t border-outline-variant/80 pt-4 max-w-xl space-y-1">
              <p className="text-[13px] text-on-surface-variant">
                Walk-in centre visits and trained home sample collection
                available Monday through Sunday.
              </p>
              <p className="text-[12.5px] font-medium text-primary-container">
                {BUSINESS_CONFIG.homeCollectionCharges.summary}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-end justify-center lg:justify-end">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-doctors.jpg"
              alt="Medical specialists and physicians at Health Max Diagnostic Centre"
              className="block w-full max-w-[500px] h-auto object-contain mix-blend-multiply"
            />
          </div>
        </div>
      </section>

      {/* Full-width Deep Navy Contact & Helpline Strip matching Stitch */}
      <section className="bg-primary-container text-on-primary">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between text-[13px]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
            <a
              href={BUSINESS_CONFIG.supportPhoneHref}
              className="inline-flex items-center gap-1.5 font-mono text-on-primary hover:underline tabular-nums"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Patient Helpline: {BUSINESS_CONFIG.supportPhone}</span>
            </a>
            <a
              href={`mailto:${BUSINESS_CONFIG.supportEmail}`}
              className="inline-flex items-center gap-1.5 font-mono text-on-primary/90 hover:underline"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{BUSINESS_CONFIG.supportEmail}</span>
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-mono text-[12px] text-on-primary/85 tabular-nums">
              {BUSINESS_CONFIG.hoursPlaceholder}
            </span>
            <Link
              href="/contact/"
              className="inline-flex items-center gap-1 font-label font-medium text-on-primary hover:underline whitespace-nowrap"
            >
              Contact Us
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Sections on #FAF9FB */}
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-14 space-y-14 md:space-y-16">
        <QuickBookingBar />
        <HomeDynamicSections />
        <HomeLatestBlogs />

        <section className="space-y-6 border-t border-outline-variant pt-14">
          <h2 className="font-display text-[24px] md:text-[30px] font-semibold tracking-[-0.02em] text-primary-container">
            Clinical Standards at Every Step
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CLINICAL_STANDARDS.map((item) => (
              <div
                key={item.title}
                className="space-y-1.5 border-t border-outline-variant pt-4"
              >
                <h3 className="font-display text-[16px] font-semibold text-primary-container">
                  {item.title}
                </h3>
                <p className="text-[13px] leading-relaxed text-on-surface-variant">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Full-width Deep Navy Bottom CTA Banner matching Stitch */}
      <section className="bg-primary-container text-on-primary">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-[22px] md:text-[28px] font-semibold text-on-primary">
              Ready to schedule your test or consultation?
            </h2>
            <p className="text-[14px] text-on-primary-container">
              Select a diagnostic panel, choose a preferred date, or reach our
              patient helpdesk for assistance.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <ButtonLink
              href="/doctors/"
              variant="outline"
              size="lg"
              className="bg-surface-lowest text-primary-container border-surface-lowest hover:bg-surface-low"
            >
              Book an Appointment
            </ButtonLink>
            <a
              href={BUSINESS_CONFIG.supportPhoneHref}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[6px] border border-on-primary-container/40 px-5 font-mono text-[13px] text-on-primary hover:bg-white/10 tabular-nums whitespace-nowrap"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              Call {BUSINESS_CONFIG.supportPhone}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
