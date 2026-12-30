"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Returns whether public Supabase environment variables are configured.
 * Useful during Phase 1 static builds before local Supabase is started.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

function resolveSupabaseUrl(rawUrl: string): string {
  if (typeof window === "undefined") return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    const isLocalTarget =
      parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    const browserHost = window.location.hostname;
    if (
      isLocalTarget &&
      browserHost &&
      browserHost !== "127.0.0.1" &&
      browserHost !== "localhost"
    ) {
      parsed.hostname = browserHost;
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    return rawUrl;
  }
  return rawUrl;
}

/**
 * Singleton Supabase browser client using the public anon/publishable key only.
 * Never pass a service_role key to this client.
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (browserClient) {
    return browserClient;
  }

  const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!rawSupabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local and configure your Supabase project.",
    );
  }

  const supabaseUrl = resolveSupabaseUrl(rawSupabaseUrl);

  browserClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return browserClient;
}
