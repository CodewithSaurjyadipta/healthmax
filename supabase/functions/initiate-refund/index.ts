import { createClient } from "jsr:@supabase/supabase-js@2";
import { getPaymentProvider } from "../_shared/payments/index.ts";

const MAX_BODY_BYTES = 16 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  const authHeader = req.headers.get("authorization") ?? "";
  const jwt = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!jwt) {
    return new Response(JSON.stringify({ error: "Authentication required." }), { status: 401, headers });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server configuration incomplete." }), { status: 500, headers });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Verify active administrator identity strictly server-side
  const { data: userData, error: userErr } = await adminClient.auth.getUser(jwt);
  if (userErr || !userData.user) {
    return new Response(JSON.stringify({ error: "Invalid or expired session." }), { status: 401, headers });
  }

  const [{ data: profile }, { data: roleRow }] = await Promise.all([
    adminClient.from("profiles").select("is_active").eq("id", userData.user.id).maybeSingle(),
    adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "admin")
      .maybeSingle(),
  ]);

  if (!profile?.is_active || !roleRow) {
    return new Response(JSON.stringify({ error: "Forbidden: active admin role required." }), {
      status: 403,
      headers,
    });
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

  const paymentOrderId = String(payload.payment_order_id ?? "").trim();
  const reason = payload.reason ? String(payload.reason).trim() : "Admin-initiated refund";
  if (!UUID_RE.test(paymentOrderId)) {
    return new Response(JSON.stringify({ error: "Valid payment_order_id is required." }), { status: 400, headers });
  }

  const { data: order, error: orderErr } = await adminClient
    .from("payment_orders")
    .select("id, provider, amount, status, payments(gateway_payment_id, status)")
    .eq("id", paymentOrderId)
    .maybeSingle();

  if (orderErr || !order) {
    return new Response(JSON.stringify({ error: "Payment order not found." }), { status: 404, headers });
  }
  if (order.status !== "paid" && order.status !== "partially_refunded") {
    return new Response(JSON.stringify({ error: "Only paid orders can be refunded." }), { status: 409, headers });
  }

  const refundAmount = payload.amount !== undefined ? Number(payload.amount) : Number(order.amount);
  if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > Number(order.amount)) {
    return new Response(JSON.stringify({ error: "Invalid refund amount." }), { status: 400, headers });
  }

  const paidPayment = (
    (order.payments as Array<{ gateway_payment_id: string; status: string }> | null) ?? []
  ).find((p) => p.status === "paid");

  let gatewayRefundId: string | null = null;
  if (paidPayment?.gateway_payment_id && (order.provider === "razorpay" || order.provider === "cashfree")) {
    try {
      const provider = getPaymentProvider(order.provider);
      const refundRes = await provider.initiateRefund({
        gatewayPaymentId: paidPayment.gateway_payment_id,
        amountInr: refundAmount,
        reason,
      });
      gatewayRefundId = refundRes.gatewayRefundId;
    } catch (err) {
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Gateway refund failed." }),
        { status: 502, headers },
      );
    }
  }

  const { data, error } = await adminClient.rpc("record_payment_refund", {
    p_payment_order_id: order.id,
    p_refund_amount: refundAmount,
    p_reason: reason,
    p_gateway_refund_id: gatewayRefundId,
  });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400, headers });
  }

  return new Response(JSON.stringify(data), { status: 200, headers });
});
