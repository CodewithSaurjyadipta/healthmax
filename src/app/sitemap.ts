import type { MetadataRoute } from "next";
import { getCanonicalBaseUrl } from "@/lib/config/business";
import { BLOG_POSTS } from "@/lib/data/blogs";

export const dynamic = "force-static";

interface PublicRow {
  id: string;
  updated_at?: string;
}

async function fetchPublishedIds(table: "doctors" | "diagnostic_tests"): Promise<PublicRow[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return [];

  try {
    const endpoint = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/${table}?select=id,updated_at&is_active=eq.true&is_published=eq.true`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as PublicRow[]) : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getCanonicalBaseUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${base}/doctors/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${base}/diagnostic-tests/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${base}/contact/`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/about/`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${base}/blogs/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];

  const blogEntries: MetadataRoute.Sitemap = BLOG_POSTS.map((post) => ({
    url: `${base}/blogs/post/?id=${encodeURIComponent(post.slug)}`,
    lastModified: new Date(`${post.publishedAt}T00:00:00Z`),
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  const [doctors, tests] = await Promise.all([
    fetchPublishedIds("doctors"),
    fetchPublishedIds("diagnostic_tests"),
  ]);

  const doctorEntries: MetadataRoute.Sitemap = doctors.map((doc) => ({
    url: `${base}/doctors/profile/?id=${encodeURIComponent(doc.id)}`,
    lastModified: doc.updated_at ? new Date(doc.updated_at) : now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const testEntries: MetadataRoute.Sitemap = tests.map((test) => ({
    url: `${base}/diagnostic-tests/detail/?id=${encodeURIComponent(test.id)}`,
    lastModified: test.updated_at ? new Date(test.updated_at) : now,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  return [...staticEntries, ...blogEntries, ...doctorEntries, ...testEntries];
}
