import { createClient } from "jsr:@supabase/supabase-js@2";

const MAX_BODY_BYTES = 16 * 1024;
const PHONE_RE = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

function parseAllowedOrigins(): string[] {
  const raw = Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:3000,http://127.0.0.1:3000";
  return raw.split(",").map((o) => o.trim()).filter(Boolean);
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
  return (
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

async function verifyTurnstile(token: string, remoteIp: string): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret || !token) return false;
  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteIp && remoteIp !== "unknown") body.set("remoteip", remoteIp);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) return false;
  const json = (await res.json()) as { success?: boolean };
  return json.success === true;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = buildCorsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), { status: 405, headers });
  }

  const allowedOrigins = parseAllowedOrigins();
  if (origin && !allowedOrigins.includes(origin)) {
    return new Response(JSON.stringify({ error: "Origin not permitted." }), { status: 403, headers });
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: "Payload too large." }), { status: 413, headers });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), { status: 400, headers });
  }

  const fullName = String(payload.full_name ?? "").trim();
  const phone = String(payload.phone ?? "").trim();
  const email = payload.email ? String(payload.email).trim() : null;
  const message = String(payload.message ?? "").trim();
  const turnstileToken = String(payload.turnstile_token ?? "").trim();

  if (fullName.length < 2 || fullName.length > 120) {
    return new Response(JSON.stringify({ error: "Please enter a valid full name." }), { status: 400, headers });
  }
  if (!PHONE_RE.test(phone)) {
    return new Response(JSON.stringify({ error: "Please enter a valid 10-digit Indian mobile number." }), { status: 400, headers });
  }
  if (message.length < 5 || message.length > 2000) {
    return new Response(JSON.stringify({ error: "Message must be between 5 and 2000 characters." }), { status: 400, headers });
  }
  if (!turnstileToken) {
    return new Response(JSON.stringify({ error: "Please complete the security verification challenge." }), { status: 400, headers });
  }

  const remoteIp = extractTrustedIp(req);
  const turnstileOk = await verifyTurnstile(turnstileToken, remoteIp);
  if (!turnstileOk) {
    return new Response(JSON.stringify({ error: "Security verification failed. Please retry." }), { status: 403, headers });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server configuration incomplete." }), { status: 500, headers });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const salt = Deno.env.get("RATE_LIMIT_SALT") ?? "health-max-local-rate-limit-salt";
  const ipHash = await sha256Hex(`${salt}:contact_ip:${remoteIp}`);
  const allowed = await adminClient.rpc("check_and_increment_booking_rate_limit", {
    p_bucket_key: `contact_ip:${ipHash}`,
    p_limit: 10,
    p_window_seconds: 600,
  });
  if (allowed.data === false) {
    return new Response(
      JSON.stringify({ error: "Too many inquiry submissions. Please wait a few minutes." }),
      { status: 429, headers },
    );
  }

  const { error } = await adminClient.from("contact_inquiries").insert({
    full_name: fullName,
    phone,
    email,
    message,
    status: "new",
  });

  if (error) {
    return new Response(JSON.stringify({ error: "Could not save inquiry right now." }), { status: 500, headers });
  }

  return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
});
