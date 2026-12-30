import type { Metadata } from "next";
import { ExternalLink, MapPin, Microscope } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = createPageMetadata({
  title: "About HealthMax Diagnostic Centre, Agartala",
  description:
    "Learn about HealthMax Diagnostic at Math Chowmuhani, Dhaleswar, Agartala, Tripura — open daily 7:30 AM to 10:00 PM for pathology, radiology, cardiology, and specialist doctor consultations.",
  keywords: [
    "about HealthMax Diagnostic",
    "diagnostic centre Dhaleswar Agartala",
    "pathology lab Tripura",
    "HealthMax Diagnostic Agartala address",
  ],
  path: "/about/",
});

export default function AboutPage() {
  const branch = BUSINESS_CONFIG.primaryBranch;

  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12 space-y-12">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "About Us", path: "/about/" },
        ]}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-outline-variant pb-10">
        <div className="lg:col-span-6">
          <h1 className="font-display text-[32px] md:text-[42px] font-semibold leading-[1.14] tracking-[-0.02em] text-primary-container">
            About {BUSINESS_CONFIG.displayName}
          </h1>
        </div>
        <div className="lg:col-span-6 space-y-3 text-[15px] leading-relaxed text-on-surface-variant">
          <p>
            {BUSINESS_CONFIG.displayName} is a clinical pathology and outpatient
            consultation centre built around calm, transparent, and dependable
            patient care.
          </p>
          <p>
            Our mission is to make routine diagnostic testing and specialist
            consultations straightforward for patients of all ages—combining
            standardised laboratory processes with clear communication at every
            step.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <figure className="space-y-2.5">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-[8px] border border-outline-variant bg-surface-low">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/healthmax-centre.jpg"
              alt="HEALTH MAX Diagnostic reception desk in Agartala"
              width={1728}
              height={1296}
              className="h-full w-full object-cover"
            />
          </div>
          <figcaption className="text-[13px] text-on-surface-variant">
            HEALTH MAX Diagnostic reception desk and patient lounge, Math
            Chowmuhani, Agartala.
          </figcaption>
        </figure>

        <figure className="space-y-2.5">
          <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-[8px] border border-outline-variant bg-surface-low px-6 text-center">
            <Microscope className="h-8 w-8 text-secondary" aria-hidden="true" />
            <p className="text-[13px] font-medium text-primary-container">
              Approved Laboratory Photo Placeholder
            </p>
            <p className="text-[12px] text-on-surface-variant">
              Replaces third-party branded placeholder from initial export.
            </p>
          </div>
          <figcaption className="text-[13px] text-on-surface-variant">
            Clinical pathology processing overseen by qualified laboratory
            specialists.
          </figcaption>
        </figure>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[24px] font-semibold text-primary-container">
          Clinical Leadership
        </h2>
        <Card>
          <p className="text-[14px] text-on-surface-variant">
            Verified clinical leadership profiles and qualifications will appear
            here once approved business information is supplied. No fabricated
            credentials, certifications, or business history are displayed.
          </p>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[24px] font-semibold text-primary-container">
          Visit Our Centre
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="space-y-1">
                <h3 className="font-display text-[19px] font-semibold text-primary-container">
                  {branch.name}
                </h3>
                <p className="text-[14px] text-on-surface-variant leading-relaxed">
                  {branch.addressLine}
                </p>
              </div>
              <dl className="space-y-2.5 border-t border-outline-variant pt-4 text-[13px]">
                <div>
                  <dt className="text-on-surface-variant">Phone</dt>
                  <dd className="font-mono text-primary-container tabular-nums">
                    {branch.phone}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Email</dt>
                  <dd className="font-mono text-primary-container">
                    {branch.email}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Opening Hours</dt>
                  <dd className="text-on-surface">{branch.hoursSummary}</dd>
                </div>
              </dl>
            </div>
            {branch.directionsUrl ? (
              <a
                href={branch.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[6px] border border-outline-variant bg-surface-lowest font-label text-[14px] font-medium text-primary-container hover:bg-surface-low"
              >
                <MapPin className="h-4 w-4 text-secondary" aria-hidden="true" />
                Get Directions
              </a>
            ) : null}
          </Card>

          <Card padding="none" className="lg:col-span-7 overflow-hidden border border-outline-variant flex flex-col">
            <div className="relative h-[280px] lg:h-full lg:min-h-[300px] w-full bg-surface-low">
              <iframe
                title="HEALTH MAX Exact Location — Agartala"
                src={`https://www.google.com/maps?q=${branch.latitude},${branch.longitude}&z=17&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-outline-variant bg-surface-lowest px-4 py-3">
              <div className="min-w-0">
                <p className="font-display text-[14px] font-semibold text-primary-container truncate">
                  HealthMax Diagnostic, Agartala
                </p>
                <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {branch.latitude?.toFixed(6)}, {branch.longitude?.toFixed(6)}
                </p>
              </div>
              {branch.directionsUrl ? (
                <a
                  href={branch.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border border-outline-variant bg-surface-low px-3 py-1.5 font-label text-[12px] font-medium text-primary-container hover:bg-surface-high/60 whitespace-nowrap"
                >
                  Open Map
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
