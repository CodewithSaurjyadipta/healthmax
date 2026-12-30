import { createClient } from "jsr:@supabase/supabase-js@2";

const MAX_BODY_BYTES = 16 * 1024;
const SIGNED_URL_TTL_SECONDS = 300;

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

  const bookingReference = String(payload.bookingReference ?? "").trim().toUpperCase();
  const contact = String(payload.contact ?? "").trim();
  const otp = String(payload.otp ?? "").trim();

  if ((!bookingReference && !contact) || !/^\d{6}$/.test(otp)) {
    return new Response(
      JSON.stringify({ error: "Enter a valid phone number/email and 6-digit verification code." }),
      { status: 400, headers },
    );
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
  const ipHash = await sha256Hex(`${salt}:rpt_vfy_ip:${extractTrustedIp(req)}`);
  const allowed = await adminClient.rpc("check_and_increment_booking_rate_limit", {
    p_bucket_key: `rpt_vfy_ip:${ipHash}`,
    p_limit: 20,
    p_window_seconds: 600,
  });
  if (allowed.data === false) {
    return new Response(
      JSON.stringify({ error: "Too many verification attempts. Please wait a few minutes." }),
      { status: 429, headers },
    );
  }

  const pepper = Deno.env.get("REPORT_OTP_PEPPER") ?? "health-max-local-report-otp-pepper";
  const normContactKey = contact.includes("@")
    ? contact.toLowerCase()
    : contact.replace(/\D/g, "").slice(-10);
  const otpHash = bookingReference
    ? await sha256Hex(`${pepper}:${bookingReference}:${otp}`)
    : await sha256Hex(`${pepper}:contact:${normContactKey}:${otp}`);

  const { data, error } = bookingReference
    ? await adminClient.rpc("verify_report_access_challenge", {
        p_booking_ref: bookingReference,
        p_otp_hash: otpHash,
      })
    : await adminClient.rpc("verify_report_access_challenge_by_contact", {
        p_contact: contact,
        p_otp_hash: otpHash,
      });

  if (error) {
    return new Response(JSON.stringify({ error: "Unable to verify code right now." }), {
      status: 500,
      headers,
    });
  }

  const verifyResult = (data ?? {}) as {
    ok?: boolean;
    reason?: string;
    reports?: Array<{
      report_id: string;
      report_ref: string;
      title: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      released_at: string;
      bucket_id: string;
      storage_path: string;
    }>;
  };

  if (!verifyResult.ok) {
    const message =
      verifyResult.reason === "expired"
        ? "Verification code has expired. Request a new code."
        : verifyResult.reason === "locked"
          ? "Too many invalid attempts. Request a new verification code."
          : "Invalid verification code. Please check and try again.";
    return new Response(JSON.stringify({ error: message }), { status: 400, headers });
  }

  const signedReports = [];
  for (const r of verifyResult.reports ?? []) {
    const signed = await adminClient.storage
      .from(r.bucket_id || "diagnostic-reports")
      .createSignedUrl(r.storage_path, SIGNED_URL_TTL_SECONDS);

    if (!signed.error && signed.data?.signedUrl) {
      signedReports.push({
        id: r.report_id,
        reportRef: r.report_ref,
        title: r.title,
        fileName: r.file_name,
        mimeType: r.mime_type,
        sizeBytes: r.size_bytes,
        releasedAt: r.released_at,
        signedUrl: signed.data.signedUrl,
        expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      });
    }
  }

  return new Response(JSON.stringify({ reports: signedReports }), {
    status: 200,
    headers,
  });
});
