import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

type Client = SupabaseClient<Database>;

export type PublicBranch = Database["public"]["Tables"]["branches"]["Row"];
export type PublicSpeciality = Database["public"]["Tables"]["specialities"]["Row"];
export type PublicCategory =
  Database["public"]["Tables"]["diagnostic_categories"]["Row"];
export type PublicDoctor = Database["public"]["Tables"]["doctors"]["Row"];
export type PublicDiagnosticTest =
  Database["public"]["Tables"]["diagnostic_tests"]["Row"];
export type PublicHealthPackage =
  Database["public"]["Tables"]["health_packages"]["Row"];

export interface DoctorWithSpeciality extends PublicDoctor {
  specialities: Pick<PublicSpeciality, "id" | "name"> | null;
}

export interface DoctorProfileDetail extends DoctorWithSpeciality {
  doctor_branch_assignments: Array<{
    consultation_fee_override_inr: number | null;
    is_active: boolean;
    branches: Pick<PublicBranch, "id" | "name" | "city" | "address_line"> | null;
  }>;
  doctor_session_templates: Array<{
    day_of_week: number;
    start_time: string;
    max_bookings: number;
    is_active: boolean;
  }>;
}

export interface DiagnosticTestWithCategory extends PublicDiagnosticTest {
  diagnostic_categories: Pick<PublicCategory, "id" | "name"> | null;
}

export interface HealthPackageWithItems extends PublicHealthPackage {
  package_items: Array<{
    display_order: number;
    diagnostic_tests: Pick<
      PublicDiagnosticTest,
      "id" | "name" | "sample_type" | "fasting_required"
    > | null;
  }>;
}

export async function fetchPublishedBranches(
  client: Client,
): Promise<PublicBranch[]> {
  const { data, error } = await client
    .from("branches")
    .select("*")
    .eq("is_active", true)
    .eq("is_published", true)
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchPublishedSpecialities(
  client: Client,
): Promise<PublicSpeciality[]> {
  const { data, error } = await client
    .from("specialities")
    .select("*")
    .eq("is_active", true)
    .eq("is_published", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchPublishedCategories(
  client: Client,
): Promise<PublicCategory[]> {
  const { data, error } = await client
    .from("diagnostic_categories")
    .select("*")
    .eq("is_active", true)
    .eq("is_published", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchPublishedDoctors(
  client: Client,
  options?: { specialityId?: string; search?: string; limit?: number },
): Promise<DoctorWithSpeciality[]> {
  let query = client
    .from("doctors")
    .select("*, specialities(id, name)")
    .eq("is_active", true)
    .eq("is_published", true)
    .order("full_name", { ascending: true });

  if (options?.specialityId) {
    query = query.eq("speciality_id", options.specialityId);
  }
  if (options?.search?.trim()) {
    query = query.ilike("full_name", `%${options.search.trim()}%`);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as DoctorWithSpeciality[];
}

export async function fetchPublishedDoctorById(
  client: Client,
  id: string,
): Promise<DoctorProfileDetail | null> {
  const { data, error } = await client
    .from("doctors")
    .select(
      "*, specialities(id, name), doctor_branch_assignments(consultation_fee_override_inr, is_active, branches(id, name, city, address_line)), doctor_session_templates(day_of_week, start_time, max_bookings, is_active)",
    )
    .eq("id", id)
    .eq("is_active", true)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as DoctorProfileDetail | null) ?? null;
}

export async function fetchPublishedDiagnosticTests(
  client: Client,
  options?: {
    categoryId?: string;
    search?: string;
    sort?: "name" | "price_asc" | "price_desc" | "popular";
    popularOnly?: boolean;
    limit?: number;
  },
): Promise<DiagnosticTestWithCategory[]> {
  let query = client
    .from("diagnostic_tests")
    .select("*, diagnostic_categories(id, name)")
    .eq("is_active", true)
    .eq("is_published", true);

  if (options?.categoryId) {
    query = query.eq("category_id", options.categoryId);
  }
  if (options?.popularOnly) {
    query = query.eq("is_popular", true);
  }
  if (options?.search?.trim()) {
    query = query.ilike("name", `%${options.search.trim()}%`);
  }

  switch (options?.sort) {
    case "price_asc":
      query = query.order("price_inr", { ascending: true });
      break;
    case "price_desc":
      query = query.order("price_inr", { ascending: false });
      break;
    case "name":
      query = query.order("name", { ascending: true });
      break;
    default:
      query = query
        .order("is_popular", { ascending: false })
        .order("name", { ascending: true });
      break;
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as DiagnosticTestWithCategory[];
}

export async function fetchPublishedDiagnosticTestById(
  client: Client,
  id: string,
): Promise<DiagnosticTestWithCategory | null> {
  const { data, error } = await client
    .from("diagnostic_tests")
    .select("*, diagnostic_categories(id, name)")
    .eq("id", id)
    .eq("is_active", true)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as DiagnosticTestWithCategory | null) ?? null;
}

export async function fetchPublishedHealthPackages(
  client: Client,
  options?: { featuredOnly?: boolean; limit?: number },
): Promise<HealthPackageWithItems[]> {
  let query = client
    .from("health_packages")
    .select(
      "*, package_items(display_order, diagnostic_tests(id, name, sample_type, fasting_required))",
    )
    .eq("is_active", true)
    .eq("is_published", true)
    .order("is_featured", { ascending: false })
    .order("name", { ascending: true });

  if (options?.featuredOnly) {
    query = query.eq("is_featured", true);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as HealthPackageWithItems[];
}

export async function fetchPublishedHealthPackageById(
  client: Client,
  id: string,
): Promise<HealthPackageWithItems | null> {
  const { data, error } = await client
    .from("health_packages")
    .select(
      "*, package_items(display_order, diagnostic_tests(id, name, sample_type, fasting_required))",
    )
    .eq("id", id)
    .eq("is_active", true)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as HealthPackageWithItems | null) ?? null;
}
