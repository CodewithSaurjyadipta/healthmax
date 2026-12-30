import type { Metadata } from "next";
import { ExternalLink, MapPin } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { JsonLd } from "@/components/shared/JsonLd";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { ContactInquiryForm } from "@/features/contact/ContactInquiryForm";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { createPageMetadata } from "@/lib/seo/metadata";
import { buildLocalBusinessJsonLd } from "@/lib/seo/structured-data";

export const metadata: Metadata = createPageMetadata({
  title: "Contact HealthMax Diagnostic Agartala — Address, Phone & Directions",
  description:
    "Visit HealthMax Diagnostic at Math Chowmuhani, Traffic Point, opposite SBI Bank, Dhaleswar, Agartala, Tripura 799004. Call +91 60335 15581. Open daily 7:30 AM – 10:00 PM.",
  keywords: [
    "HealthMax Diagnostic contact number",
    "HealthMax Diagnostic Agartala phone",
    "Math Chowmuhani diagnostic lab location",
    "diagnostic centre near SBI Bank Dhaleswar",
  ],
  path: "/contact/",
});

export default function ContactPage() {
  const branch = BUSINESS_CONFIG.primaryBranch;

  return (
    <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 md:py-12">
      <JsonLd data={buildLocalBusinessJsonLd()} />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact/" },
        ]}
      />
      <PageHeader
        eyebrow="Contact"
        title="Contact & Centres"
        description="Reach our patient helpdesk for test preparation queries, home sample collection, or branch directions."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <Card padding="lg" className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-[20px] font-semibold text-primary-container">
                {branch.name}
              </h2>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">
                {branch.addressLine}
              </p>
            </div>

            <dl className="space-y-3 border-t border-outline-variant pt-4 text-[13px]">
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
            ) : (
              <div className="rounded-[6px] border border-outline-variant bg-surface-low px-3.5 py-2.5 text-[12px] text-on-surface-variant">
                Directions link will activate once the verified Google Maps URL
                is configured in <code className="font-mono">business.ts</code>.
              </div>
            )}
          </Card>

          <Card padding="none" className="overflow-hidden border border-outline-variant">
            <div className="relative h-[260px] w-full bg-surface-low">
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

        <div className="lg:col-span-7">
          <ContactInquiryForm />
        </div>
      </div>
    </div>
  );
}
