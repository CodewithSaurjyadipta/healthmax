import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

type Client = SupabaseClient<Database>;

export interface DashboardCounts {
  totalDoctors: number;
  activeDoctors: number;
  publishedTests: number;
  activeBranches: number;
  pendingInquiries: number;
}

export async function fetchAdminDashboardCounts(
  client: Client,
): Promise<DashboardCounts> {
  const [
    totalDocs,
    activeDocs,
    pubTests,
    activeBranches,
    pendingInquiries,
  ] = await Promise.all([
    client.from("doctors").select("id", { count: "exact", head: true }),
    client
      .from("doctors")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    client
      .from("diagnostic_tests")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    client
      .from("branches")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    client
      .from("contact_inquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
  ]);

  return {
    totalDoctors: totalDocs.count ?? 0,
    activeDoctors: activeDocs.count ?? 0,
    publishedTests: pubTests.count ?? 0,
    activeBranches: activeBranches.count ?? 0,
    pendingInquiries: pendingInquiries.count ?? 0,
  };
}

export async function fetchRecentAuditLogs(client: Client, limit = 10) {
  const { data, error } = await client
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
