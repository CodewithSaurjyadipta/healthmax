import type { MetadataRoute } from "next";
import { getCanonicalBaseUrl } from "@/lib/config/business";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const base = getCanonicalBaseUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/patient/",
        "/admin/",
        "/reception/",
        "/doctor/",
        "/lab/",
        "/book/",
        "/login/",
        "/register/",
        "/forgot-password/",
        "/reset-password/",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
