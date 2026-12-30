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

  const gatewayOrderId = String(payload.gateway_order_id ?? "").trim();
  let gatewayPaymentId = String(payload.gateway_payment_id ?? "").trim();
  const signature = String(payload.signature ?? "").trim();

  if (!gatewayOrderId) {
    return new Response(
      JSON.stringify({ error: "Order ID is required." }),
      { status: 400, headers },
    );
  }

  const provider = getPaymentProvider();
  let paymentDetails: {
    method: string | null;
    bankUtr: string | null;
    vpa: string | null;
    cardLast4: string | null;
  } = { method: null, bankUtr: null, vpa: null, cardLast4: null };

  if (typeof provider.verifyOrderPayment === "function") {
    // Server-to-server verification (Cashfree)
    try {
      const check = await provider.verifyOrderPayment(gatewayOrderId);
      if (!check.paid || !check.gatewayPaymentId) {
        return new Response(
          JSON.stringify({ error: "Payment was not completed. Please try again." }),
          { status: 400, headers },
        );
      }
      gatewayPaymentId = check.gatewayPaymentId;
      paymentDetails = {
        method: check.method,
        bankUtr: check.bankUtr,
        vpa: null,
        cardLast4: null,
      };
    } catch (err) {
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Payment verification failed." }),
        { status: 500, headers },
      );
    }
  } else {
    // HMAC checkout signature verification (Razorpay)
    if (!gatewayPaymentId || !signature) {
      return new Response(
        JSON.stringify({ error: "Order ID, payment ID, and signature are required." }),
        { status: 400, headers },
      );
    }

    let valid = false;
    try {
      valid = await provider.verifyCheckoutSignature({
        gatewayOrderId,
        gatewayPaymentId,
        signature,
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Verification unavailable." }),
        { status: 500, headers },
      );
    }

    if (!valid) {
      return new Response(
        JSON.stringify({ error: "Payment signature verification failed." }),
        { status: 400, headers },
      );
    }

    if (typeof provider.fetchPaymentDetails === "function") {
      try {
        paymentDetails = await provider.fetchPaymentDetails(gatewayPaymentId);
      } catch {
        // Non-fatal: payment signature is already verified; UTR can still reconcile via webhook.
      }
    }
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server configuration incomplete." }), { status: 500, headers });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Authoritative amount enforced inside PostgreSQL (p_amount NULL uses order.amount)
  const { data, error } = await adminClient.rpc("record_verified_payment", {
    p_provider: provider.name,
    p_gateway_order_id: gatewayOrderId,
    p_gateway_payment_id: gatewayPaymentId,
    p_amount: null,
    p_method: paymentDetails.method ?? "online",
    p_raw_reference: {
      source: "checkout_verify",
      verified: true,
      gateway_order_id: gatewayOrderId,
      bank_utr: paymentDetails.bankUtr,
      vpa: paymentDetails.vpa,
      card_last4: paymentDetails.cardLast4,
    },
  });

  if (error) {
    const status = error.code === "P0002" ? 404 : 400;
    return new Response(JSON.stringify({ error: error.message }), { status, headers });
  }

  const responseBody =
    data && typeof data === "object"
      ? {
          ...(data as Record<string, unknown>),
          gateway_order_id: gatewayOrderId,
          gateway_payment_id: gatewayPaymentId,
          payment_method: paymentDetails.method,
          bank_utr: paymentDetails.bankUtr,
        }
      : {
          gateway_order_id: gatewayOrderId,
          gateway_payment_id: gatewayPaymentId,
          payment_method: paymentDetails.method,
          bank_utr: paymentDetails.bankUtr,
        };

  return new Response(JSON.stringify(responseBody), { status: 200, headers });
});
