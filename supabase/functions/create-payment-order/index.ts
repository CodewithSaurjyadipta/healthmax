import { createClient } from "jsr:@supabase/supabase-js@2";
import { getPaymentProvider } from "../_shared/payments/index.ts";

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

  const bookingType = String(payload.booking_type ?? "");
  const bookingRef = String(payload.booking_ref ?? "").trim();
  const idempotencyKey = String(payload.idempotency_key ?? "").trim();

  if (bookingType !== "diagnostic" && bookingType !== "doctor") {
    return new Response(JSON.stringify({ error: "Invalid booking type." }), { status: 400, headers });
  }
  if (!bookingRef || !idempotencyKey || idempotencyKey.length < 8) {
    return new Response(JSON.stringify({ error: "Booking reference and idempotency key are required." }), { status: 400, headers });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server configuration incomplete." }), { status: 500, headers });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Persistent rate limit per IP
  const salt = Deno.env.get("RATE_LIMIT_SALT") ?? "health-max-local-rate-limit-salt";
  const ipHash = await sha256Hex(`${salt}:pay_ip:${extractTrustedIp(req)}`);
  const allowed = await adminClient.rpc("check_and_increment_booking_rate_limit", {
    p_bucket_key: `pay_ip:${ipHash}`,
    p_limit: 20,
    p_window_seconds: 600,
  });
  if (allowed.data === false) {
    return new Response(JSON.stringify({ error: "Too many payment attempts. Please wait a moment." }), {
      status: 429,
      headers,
    });
  }

  let provider;
  try {
    provider = getPaymentProvider();
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Provider unavailable." }), {
      status: 500,
      headers,
    });
  }

  // Authoritative DB order lookup/creation (never accepts browser amount)
  const prep = await adminClient.rpc("prepare_payment_order_for_booking", {
    p_booking_type: bookingType,
    p_booking_ref: bookingRef,
    p_provider: provider.name,
    p_idempotency_key: idempotencyKey,
  });

  if (prep.error) {
    const status = prep.error.code === "23P01" ? 409 : prep.error.code === "P0002" ? 404 : 400;
    return new Response(JSON.stringify({ error: prep.error.message }), { status, headers });
  }

  const orderInfo = prep.data as {
    payment_order_id: string;
    order_ref: string;
    gateway_order_id: string | null;
    amount: number;
    currency: "INR";
    status: string;
    provider: string;
  };

  let gatewayOrderId = orderInfo.gateway_order_id;
  const amountPaise = Math.round(Number(orderInfo.amount) * 100);
  let publicKeyId: string | undefined = Deno.env.get("RAZORPAY_KEY_ID");
  let paymentSessionId: string | null = null;
  let mode: "sandbox" | "production" = "sandbox";

  const customerName =
    typeof payload.customer_name === "string" ? payload.customer_name.trim() : undefined;
  const customerPhone =
    typeof payload.customer_phone === "string" ? payload.customer_phone.trim() : undefined;
  const customerEmail =
    typeof payload.customer_email === "string" ? payload.customer_email.trim() : undefined;

  if (!gatewayOrderId) {
    try {
      const created = await provider.createOrder({
        amountInr: Number(orderInfo.amount),
        currency: "INR",
        receipt: orderInfo.order_ref,
        notes: { booking_type: bookingType, booking_ref: bookingRef },
        customer: {
          name: customerName,
          phone: customerPhone,
          email: customerEmail,
        },
      });
      gatewayOrderId = created.gatewayOrderId;
      publicKeyId = created.publicKeyId ?? publicKeyId;
      paymentSessionId = created.paymentSessionId ?? null;
      mode = created.mode ?? mode;

      const attached = await adminClient.rpc("attach_gateway_order_id", {
        p_payment_order_id: orderInfo.payment_order_id,
        p_gateway_order_id: gatewayOrderId,
      });
      if (attached.error) {
        return new Response(JSON.stringify({ error: attached.error.message }), { status: 500, headers });
      }
    } catch (err) {
      const gatewayStatus = (err as { status?: number } | null)?.status;
      const responseStatus = gatewayStatus === 401 ? 401 : 500;
      return new Response(
        JSON.stringify({
          error: err instanceof Error ? err.message : "Could not create payment order with gateway.",
        }),
        { status: responseStatus, headers },
      );
    }
  } else if (typeof provider.getExistingOrderSession === "function") {
    const existing = await provider.getExistingOrderSession(gatewayOrderId);
    paymentSessionId = existing.paymentSessionId;
    mode = existing.mode;
  }

  return new Response(
    JSON.stringify({
      provider: provider.name,
      order_ref: orderInfo.order_ref,
      gateway_order_id: gatewayOrderId,
      amount_inr: Number(orderInfo.amount),
      amount_paise: amountPaise,
      currency: "INR",
      key_id: publicKeyId ?? null,
      payment_session_id: paymentSessionId,
      mode,
    }),
    { status: 200, headers },
  );
});
