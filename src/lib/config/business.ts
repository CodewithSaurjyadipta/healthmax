/**
 * HEALTH MAX — Centralized Configurable Business & Local SEO Configuration
 *
 * IMPORTANT:
 * Replace every placeholder value below with verified business details before launch,
 * and set `isVerified: true` on each branch ONLY after confirming exact NAP
 * (Name, Address, Phone), coordinates, and operating hours match Google Business Profile.
 * Do not display or emit unverified accreditations, legal numbers, addresses, or statistics.
 */

export interface OpeningHoursEntry {
  readonly days: readonly string[];
  readonly opens: string; // 24h HH:mm
  readonly closes: string; // 24h HH:mm
}

export interface BranchConfig {
  readonly slug: string;
  readonly code: string;
  readonly name: string;
  readonly streetAddress: string;
  readonly city: string;
  readonly state: string;
  readonly pinCode: string;
  readonly countryCode: "IN";
  readonly addressLine: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly phone: string;
  readonly phoneHref: string;
  readonly email: string;
  readonly directionsUrl: string | null;
  readonly hoursSummary: string;
  readonly openingHours: readonly OpeningHoursEntry[];
  readonly holidayHoursNote: string | null;
  readonly services: readonly string[];
  readonly appointmentUrl: string;
  readonly isPlaceholder: boolean;
  readonly isVerified: boolean;
}

export const BUSINESS_CONFIG = {
  brandName: "HEALTH MAX",
  displayName: "Health Max Diagnostic Centre",
  shortName: "Health Max",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "https://healthmaxdiagnostic.com",
  canonicalProductionOrigin: "https://healthmaxdiagnostic.com",
  supportPhone: "+91 60335 15581",
  supportPhoneHref: "tel:+916033515581",
  /** Owner's WhatsApp number in international digits only. */
  whatsappNumber: "916033515581",
  supportEmail: "info@healthmaxdiagnostic.com",
  justdialUrl:
    "https://www.justdial.com/Agartala/Healthmax-Diagnostic-Opposite-Sbi-Bank-Agartala-Bazar/9999PX381-X381-251117213314-K2S6_BZDET",
  hoursPlaceholder: "Open Daily: 7:30 AM – 10:00 PM",
  homeCollectionCharges: {
    singleVisitInr: 100,
    doubleVisitInr: 150,
    maxDistanceKm: 5,
    summary:
      "Home sample collection: ₹100 (single visit) · ₹150 (double visit) — up to 5 km",
  },
  defaultOgImagePath: "/images/healthmax-centre.jpg",
  primaryBranch: {
    slug: "main-centre",
    code: "MAIN",
    name: "HEALTH MAX Main Centre",
    streetAddress:
      "Math Chowmuhani, Traffic Point, opposite of SBI Bank, Dhaleswar",
    city: "Agartala",
    state: "Tripura",
    pinCode: "799004",
    countryCode: "IN",
    addressLine:
      "Math Chowmuhani, Traffic Point, opposite of SBI Bank, Dhaleswar, Agartala, Tripura 799004",
    latitude: 23.831232,
    longitude: 91.2913592,
    phone: "+91 60335 15581",
    phoneHref: "tel:+916033515581",
    email: "info@healthmaxdiagnostic.com",
    directionsUrl: "https://maps.app.goo.gl/WfEUnXT656bPfdjE8",
    hoursSummary: "Open Daily: 7:30 AM – 10:00 PM",
    openingHours: [
      {
        days: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: "07:30",
        closes: "22:00",
      },
    ],
    holidayHoursNote: null,
    services: [
      "Pathology & Blood Testing",
      "Doctor Consultations",
      "Radiology",
      "Ultrasound",
      "CT Scan",
      "X-Ray",
      "Endoscopy",
      "Colonoscopy",
      "FibroScan",
      "Cardiology",
      "12-Channel ECG",
      "2D ECHO",
      "24 Hours Holter",
      "48 Hours Holter",
      "Pulmonary",
      "PFT Test / Spirometry Test",
      "Urology",
      "Uroflowmetry",
    ],
    appointmentUrl: "/doctors/",
    isPlaceholder: false,
    isVerified: true,
  } satisfies BranchConfig,
  legal: {
    entityName: "[Registered Legal Entity Name Placeholder]",
    gstin: null as string | null,
    cin: null as string | null,
  },
  isPlaceholderNoticeEnabled: true,
} as const;

/**
 * Only returns branches that have been verified for public local SEO pages/schema.
 * Never generate artificial location pages for places where Health Max does not operate.
 */
export function getVerifiedBranches(): BranchConfig[] {
  return BUSINESS_CONFIG.primaryBranch.isVerified
    ? [BUSINESS_CONFIG.primaryBranch]
    : [];
}

/**
 * Returns a canonical HTTPS production URL when building sitemaps/canonicals.
 * Avoids emitting localhost URLs in production sitemap output.
 */
export function getCanonicalBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (configured && configured.startsWith("https://")) {
    return configured;
  }
  return BUSINESS_CONFIG.canonicalProductionOrigin.replace(/\/$/, "");
}

export function buildWhatsAppUrl(message: string): string {
  const configured = BUSINESS_CONFIG.whatsappNumber.replace(/\D/g, "");
  const fallbackRaw = BUSINESS_CONFIG.supportPhone.includes("Placeholder")
    ? ""
    : BUSINESS_CONFIG.supportPhone.replace(/\D/g, "");
  const rawDigits = configured || fallbackRaw;
  const normalized =
    rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export const PUBLIC_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about/" },
  { label: "Diagnostic Tests", href: "/diagnostic-tests/" },
  { label: "Doctors", href: "/doctors/" },
  { label: "Blogs", href: "/blogs/" },
] as const;
