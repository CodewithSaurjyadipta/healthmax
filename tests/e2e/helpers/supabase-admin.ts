import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../src/types/database.types";

const LOCAL_SUPABASE_URL = "http://127.0.0.1:54331";

let cachedServiceRoleKey: string | null = null;

function getLocalServiceRoleKey(): string {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY;
  }
  if (cachedServiceRoleKey) return cachedServiceRoleKey;

  const output = execSync("npx supabase status -o env", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  for (const line of output.split("\n")) {
    const match = line.match(/^SERVICE_ROLE_KEY="?([^"]+)"?$/);
    if (match?.[1]) {
      cachedServiceRoleKey = match[1];
      return cachedServiceRoleKey;
    }
  }
  throw new Error("Could not resolve local Supabase SERVICE_ROLE_KEY from `supabase status -o env`.");
}

export function createE2EAdminClient(): SupabaseClient<Database> {
  return createClient<Database>(LOCAL_SUPABASE_URL, getLocalServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function todayIST(offsetDays = 0): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + offsetDays);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export interface EphemeralAdmin {
  id: string;
  email: string;
  password: string;
}

export async function createEphemeralAdmin(
  admin: SupabaseClient<Database>,
  label: string,
  active = true,
): Promise<EphemeralAdmin> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `e2e-${label}-${suffix}@healthmax.test`;
  const password = `HmE2E!${suffix}`;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `E2E Admin (${label})` },
  });
  if (error || !data.user) {
    throw new Error(`Failed to create ephemeral admin: ${error?.message}`);
  }

  const userId = data.user.id;
  await admin.from("profiles").upsert({
    id: userId,
    full_name: `E2E Admin (${label})`,
    email,
    is_active: active,
  });
  await admin.from("user_roles").upsert(
    { user_id: userId, role: "admin" },
    { onConflict: "user_id,role" },
  );

  return { id: userId, email, password };
}

export async function deleteEphemeralAdmin(
  admin: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  await admin.from("audit_logs").delete().eq("actor_user_id", userId);
  await admin.from("user_roles").delete().eq("user_id", userId);
  await admin.from("profiles").delete().eq("id", userId);
  await admin.auth.admin.deleteUser(userId);
}
