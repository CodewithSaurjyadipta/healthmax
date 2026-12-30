import {
  BUSINESS_CONFIG,
  getCanonicalBaseUrl,
  type BranchConfig,
} from "@/lib/config/business";

export function buildOrganizationJsonLd(): Record<string, unknown> {
  const baseUrl = getCanonicalBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "MedicalOrganization",
    name: BUSINESS_CONFIG.brandName,
    alternateName: BUSINESS_CONFIG.displayName,
    url: `${baseUrl}/`,
    ...(BUSINESS_CONFIG.primaryBranch.isVerified
      ? {
          telephone: BUSINESS_CONFIG.primaryBranch.phone,
          email: BUSINESS_CONFIG.primaryBranch.email,
        }
      : {}),
  };
}

export function buildLocalBusinessJsonLd(
  branch: BranchConfig = BUSINESS_CONFIG.primaryBranch,
): Record<string, unknown> | null {
  if (!branch.isVerified) {
    return null;
  }

  const baseUrl = getCanonicalBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "DiagnosticLab",
    name: `${BUSINESS_CONFIG.brandName} — ${branch.name}`,
    image: `${baseUrl}${BUSINESS_CONFIG.defaultOgImagePath}`,
    url: `${baseUrl}/`,
    telephone: branch.phone,
    email: branch.email,
    priceRange: "₹₹",
    ...(branch.directionsUrl ? { hasMap: branch.directionsUrl } : {}),
    areaServed: {
      "@type": "City",
      name: `${branch.city}, ${branch.state}`,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: branch.streetAddress,
      addressLocality: branch.city,
      addressRegion: branch.state,
      postalCode: branch.pinCode,
      addressCountry: branch.countryCode,
    },
    ...(branch.latitude !== null && branch.longitude !== null
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: branch.latitude,
            longitude: branch.longitude,
          },
        }
      : {}),
    ...(branch.openingHours.length > 0
      ? {
          openingHoursSpecification: branch.openingHours.map((entry) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: entry.days,
            opens: entry.opens,
            closes: entry.closes,
          })),
        }
      : {}),
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(
  items: BreadcrumbItem[],
): Record<string, unknown> {
  const baseUrl = getCanonicalBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
    })),
  };
}

export interface VerifiedPhysicianInput {
  name: string;
  id: string;
  medicalSpecialty: string;
  description?: string;
  isVerified: boolean;
}

export function buildPhysicianJsonLd(
  doctor: VerifiedPhysicianInput,
): Record<string, unknown> | null {
  if (!doctor.isVerified) {
    return null;
  }

  const baseUrl = getCanonicalBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Physician",
    name: doctor.name,
    url: `${baseUrl}/doctors/profile/?id=${doctor.id}`,
    medicalSpecialty: doctor.medicalSpecialty,
    ...(doctor.description ? { description: doctor.description } : {}),
  };
}

export interface DiagnosticTestSeoInput {
  name: string;
  id: string;
  description: string;
  sampleType?: string;
}

export function buildDiagnosticTestJsonLd(
  test: DiagnosticTestSeoInput,
): Record<string, unknown> {
  const baseUrl = getCanonicalBaseUrl();
  return {
    "@context": "https://schema.org",
    "@type": "MedicalTest",
    name: test.name,
    url: `${baseUrl}/diagnostic-tests/detail/?id=${test.id}`,
    description: test.description,
    ...(test.sampleType ? { usedToDiagnose: test.sampleType } : {}),
  };
}
