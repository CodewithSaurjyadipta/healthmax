import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * Stateless public Supabase client for build-time static generation
 * (e.g. generateStaticParams for published doctors and diagnostic tests).
 *
 * Uses ONLY the public anon/publishable key and public-read RLS policies.
 * Returns null if env vars are not yet configured (e.g. Phase 1 scaffolding).
 */
export function createPublicBuildClient(): SupabaseClient<Database> | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
