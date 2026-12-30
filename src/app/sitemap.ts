import type { MetadataRoute } from "next";
import { getCanonicalBaseUrl, getVerifiedBranches } from "@/lib/config/business";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getCanonicalBaseUrl();
  const routes: Array<{ path: string; priority: number }> = [
    { path: "/", priority: 1.0 },
    { path: "/about/", priority: 0.7 },
    { path: "/contact/", priority: 0.8 },
    { path: "/diagnostic-tests/", priority: 0.9 },
    { path: "/doctors/", priority: 0.9 },
    ...getVerifiedBranches().map((branch) => ({
      path: `/branches/?id=${branch.code}`,
      priority: 0.8,
    })),
  ];

  return routes.map((route) => ({
    url: `${base}${route.path}`,
    changeFrequency: "weekly",
    priority: route.priority,
  }));
}
