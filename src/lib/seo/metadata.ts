import type { Metadata } from "next";
import { BUSINESS_CONFIG, getCanonicalBaseUrl } from "@/lib/config/business";

export interface PageSeoInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  ogImagePath?: string;
  noIndex?: boolean;
}

/**
 * Generates consistent, unique Next.js Metadata for public pages:
 * title, description, keywords, canonical URL, Open Graph, Twitter/X card, and robots.
 */
export function createPageMetadata({
  title,
  description,
  path,
  keywords,
  ogImagePath = BUSINESS_CONFIG.defaultOgImagePath,
  noIndex = false,
}: PageSeoInput): Metadata {
  const baseUrl = getCanonicalBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonicalPath = normalizedPath.endsWith("/")
    ? normalizedPath
    : `${normalizedPath}/`;
  const canonicalUrl = `${baseUrl}${canonicalPath}`;

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: BUSINESS_CONFIG.displayName,
      title,
      description,
      url: canonicalUrl,
      images: [{ url: `${baseUrl}${ogImagePath}`, alt: BUSINESS_CONFIG.displayName }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${baseUrl}${ogImagePath}`],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

/**
 * Shared noindex metadata for auth, booking workflows, and private portals.
 * Never rely on robots.txt alone to prevent indexing or enforce access control.
 */
export const NO_INDEX_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};
