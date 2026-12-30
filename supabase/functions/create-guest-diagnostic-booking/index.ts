import { createClient } from "jsr:@supabase/supabase-js@2";

const MAX_BODY_BYTES = 16 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PHONE_RE = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

function parseAllowedOrigins(): string[] {
  const raw = Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:3000,http://127.0.0.1:3000";
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = parseAllowedOrigins();
  const allowOrigin =
    origin && allowed.includes(origin) ? origin : allowed[0] ?? "http://localhost:3000";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function extractTrustedIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return "unknown";
}

interface TurnstileVerifyResponse {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
}

async function verifyTurnstile(
  token: string,
  remoteIp: string,
): Promise<{ ok: boolean; error?: string }> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) {
    return { ok: false, error: "Turnstile verification is not configured on the server." };
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteIp && remoteIp !== "unknown") {
    body.set("remoteip", remoteIp);
  }

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    return { ok: false, error: "Verification service unavailable. Please try again." };
  }

  const result = (await res.json()) as TurnstileVerifyResponse;
  if (!result.success) {
    return { ok: false, error: "Security verification failed. Please retry the challenge." };
  }

  const expectedHostname = Deno.env.get("TURNSTILE_EXPECTED_HOSTNAME");
  if (expectedHostname && result.hostname && result.hostname !== expectedHostname) {
    return { ok: false, error: "Security verification hostname mismatch." };
  }

  return { ok: true };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = buildCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), {
      status: 405,
      headers,
    });
  }

  const allowedOrigins = parseAllowedOrigins();
  if (origin && !allowedOrigins.includes(origin)) {
    return new Response(JSON.stringify({ error: "Origin not permitted." }), {
      status: 403,
      headers,
    });
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: "Request payload too large." }), {
      status: 413,
      headers,
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers,
    });
  }

  const idempotencyKey = String(payload.idempotency_key ?? "");
  const turnstileToken = String(payload.turnstile_token ?? "").trim();
  const branchId = String(payload.branch_id ?? "");
  const slotId = String(payload.collection_slot_id ?? "");
  const collectionMode = String(payload.collection_mode ?? "");
  const fullName = String(payload.full_name ?? "").trim();
  const phone = String(payload.phone ?? "").trim();
  const email = payload.email ? String(payload.email).trim() : null;
  const dateOfBirth = payload.date_of_birth ? String(payload.date_of_birth).trim() : null;
  const gender = payload.gender ? String(payload.gender).trim() : null;
  const homeAddress = payload.home_address ? String(payload.home_address).trim() : null;
  const notes = payload.notes ? String(payload.notes).trim() : null;
  const testIds = Array.isArray(payload.test_ids) ? payload.test_ids.map(String) : [];
  const packageIds = Array.isArray(payload.package_ids) ? payload.package_ids.map(String) : [];

  if (!UUID_RE.test(idempotencyKey)) {
    return new Response(JSON.stringify({ error: "Valid idempotency key is required." }), {
      status: 400,
      headers,
    });
  }
  if (!UUID_RE.test(branchId) || !UUID_RE.test(slotId)) {
    return new Response(JSON.stringify({ error: "Invalid branch or slot identifier." }), {
      status: 400,
      headers,
    });
  }
  if (collectionMode !== "centre_visit" && collectionMode !== "home_collection") {
    return new Response(JSON.stringify({ error: "Invalid collection mode." }), {
      status: 400,
      headers,
    });
  }
  if (fullName.length < 2 || fullName.length > 120 || !PHONE_RE.test(phone)) {
    return new Response(JSON.stringify({ error: "Invalid patient name or phone number." }), {
      status: 400,
      headers,
    });
  }
  if (!turnstileToken) {
    return new Response(
      JSON.stringify({ error: "Please complete the security verification challenge." }),
      { status: 400, headers },
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server configuration incomplete." }), {
      status: 500,
      headers,
    });
  }

  // Verify Cloudflare Turnstile server-side before touching booking capacity
  const remoteIp = extractTrustedIp(req);
  const turnstileCheck = await verifyTurnstile(turnstileToken, remoteIp);
  if (!turnstileCheck.ok) {
    return new Response(JSON.stringify({ error: turnstileCheck.error }), {
      status: 403,
      headers,
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Persistent privacy-preserving rate limiting (keyed SHA-256 hashes only)
  const salt = Deno.env.get("RATE_LIMIT_SALT") ?? "health-max-local-rate-limit-salt";
  const normalizedPhone = phone.replace(/[\s-]/g, "");
  const ipHash = await sha256Hex(`${salt}:ip:${remoteIp}`);
  const phoneHash = await sha256Hex(`${salt}:phone:${normalizedPhone}`);
  const ipLimit = Number(Deno.env.get("BOOKING_RATE_LIMIT_IP") ?? "20");
  const phoneLimit = Number(Deno.env.get("BOOKING_RATE_LIMIT_PHONE") ?? "5");
  const windowSecs = Number(Deno.env.get("BOOKING_RATE_LIMIT_WINDOW_SECS") ?? "600");

  const [ipAllowedRes, phoneAllowedRes] = await Promise.all([
    adminClient.rpc("check_and_increment_booking_rate_limit", {
      p_bucket_key: `ip:${ipHash}`,
      p_limit: ipLimit,
      p_window_seconds: windowSecs,
    }),
    adminClient.rpc("check_and_increment_booking_rate_limit", {
      p_bucket_key: `phone:${phoneHash}`,
      p_limit: phoneLimit,
      p_window_seconds: windowSecs,
    }),
  ]);

  if (ipAllowedRes.error || phoneAllowedRes.error) {
    return new Response(JSON.stringify({ error: "Unable to process booking request." }), {
      status: 500,
      headers,
    });
  }

  if (ipAllowedRes.data === false || phoneAllowedRes.data === false) {
    return new Response(
      JSON.stringify({
        error: "Too many booking requests. Please wait a few minutes and try again.",
      }),
      { status: 429, headers },
    );
  }

  // Invoke privileged atomic idempotent booking RPC v2 (service_role only)
  const { data, error } = await adminClient.rpc("create_guest_diagnostic_booking_v2", {
    p_idempotency_key: idempotencyKey,
    p_branch_id: branchId,
    p_collection_slot_id: slotId,
    p_collection_mode: collectionMode,
    p_full_name: fullName,
    p_phone: phone,
    p_email: email,
    p_date_of_birth: dateOfBirth,
    p_gender: gender,
    p_home_address: homeAddress,
    p_notes: notes,
    p_test_ids: testIds,
    p_package_ids: packageIds,
  });

  if (error) {
    const status =
      error.code === "23P01" ? 409 : error.code === "P0002" ? 404 : 400;
    return new Response(JSON.stringify({ error: error.message }), {
      status,
      headers,
    });
  }

  return new Response(JSON.stringify(data), { status: 200, headers });
});
