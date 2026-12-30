import { createClient } from "jsr:@supabase/supabase-js@2";

const MAX_BODY_BYTES = 16 * 1024;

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

function generateOtp6(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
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

async function dispatchOtpNotification(
  channel: string,
  target: string,
  bookingRef: string,
  otp: string,
): Promise<void> {
  // Provider-independent notification hook.
  // In local dev, Mailpit accepts HTTP API or SMTP at 127.0.0.1:54324 / :54325.
  const mailpitUrl = Deno.env.get("LOCAL_MAILPIT_HTTP_URL");
  if (channel === "email" && mailpitUrl) {
    await fetch(mailpitUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        From: { Email: "no-reply@healthmax.local", Name: "HEALTH MAX Reports" },
        To: [{ Email: target }],
        Subject: `HEALTH MAX Report Verification Code (${bookingRef})`,
        Text: `Your verification code to access released diagnostic reports for ${bookingRef} is ${otp}. This code expires in 10 minutes. Do not share it.`,
      }),
    }).catch(() => undefined);
    return;
  }

  // Optional webhook relay for production email/SMS provider
  const relayUrl = Deno.env.get("OTP_DELIVERY_WEBHOOK_URL");
  if (relayUrl) {
    await fetch(relayUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, target, bookingRef, otp }),
    }).catch(() => undefined);
  }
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
  const turnstileToken = String(payload.turnstileToken ?? "").trim();

  if (!contact || !turnstileToken) {
    return new Response(
      JSON.stringify({ error: "Registered phone or email and verification challenge are required." }),
      { status: 400, headers },
    );
  }

  const remoteIp = extractTrustedIp(req);
  const turnstileOk = await verifyTurnstile(turnstileToken, remoteIp);
  if (!turnstileOk) {
    return new Response(
      JSON.stringify({ error: "Security verification failed. Please retry the challenge." }),
      { status: 403, headers },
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

  // Strict IP + contact/booking rate limiting
  const salt = Deno.env.get("RATE_LIMIT_SALT") ?? "health-max-local-rate-limit-salt";
  const ipHash = await sha256Hex(`${salt}:rpt_ip:${remoteIp}`);
  const normContactKey = contact.includes("@")
    ? contact.toLowerCase()
    : contact.replace(/\D/g, "").slice(-10);
  const scopeHash = await sha256Hex(`${salt}:rpt_scope:${bookingReference || normContactKey}`);

  const [ipOk, refOk] = await Promise.all([
    adminClient.rpc("check_and_increment_booking_rate_limit", {
      p_bucket_key: `rpt_ip:${ipHash}`,
      p_limit: 15,
      p_window_seconds: 600,
    }),
    adminClient.rpc("check_and_increment_booking_rate_limit", {
      p_bucket_key: `rpt_ref:${scopeHash}`,
      p_limit: 5,
      p_window_seconds: 600,
    }),
  ]);

  if (ipOk.data === false || refOk.data === false) {
    return new Response(
      JSON.stringify({ error: "Too many verification attempts. Please wait a few minutes." }),
      { status: 429, headers },
    );
  }

  const pepper = Deno.env.get("REPORT_OTP_PEPPER") ?? "health-max-local-report-otp-pepper";
  const otp = generateOtp6();
  const otpHash = bookingReference
    ? await sha256Hex(`${pepper}:${bookingReference}:${otp}`)
    : await sha256Hex(`${pepper}:contact:${normContactKey}:${otp}`);

  const { data } = bookingReference
    ? await adminClient.rpc("create_report_access_challenge", {
        p_booking_ref: bookingReference,
        p_contact: contact,
        p_otp_hash: otpHash,
        p_ttl_minutes: 10,
      })
    : await adminClient.rpc("create_report_access_challenge_by_contact", {
        p_contact: contact,
        p_otp_hash: otpHash,
        p_ttl_minutes: 10,
      });

  const result = (data ?? {}) as {
    issued?: boolean;
    booking_ref?: string;
    contact_channel?: string;
    contact_target?: string;
  };

  if (result.issued && result.contact_channel && result.contact_target) {
    await dispatchOtpNotification(
      result.contact_channel,
      result.contact_target,
      bookingReference || result.booking_ref || "HEALTH MAX",
      otp,
    );
  }

  // Always return a generic, non-enumerating message (NEVER return raw OTP)
  return new Response(
    JSON.stringify({
      message:
        "If released diagnostic reports exist for that phone number or email, a 6-digit verification code has been sent.",
    }),
    { status: 200, headers },
  );
});
