import { createClient } from "jsr:@supabase/supabase-js@2";
import { RazorpayProvider } from "../_shared/payments/razorpay.ts";

const MAX_BODY_BYTES = 256 * 1024;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: "Payload too large." }), {
      status: 413,
      headers: { "Content-Type": "application/json" },
    });
  }

  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const provider = new RazorpayProvider();
  const valid = await provider.verifyWebhookSignature(rawBody, signature);
  if (!valid) {
    return new Response(JSON.stringify({ error: "Invalid webhook signature." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const event = provider.parseWebhookEvent(parsedBody, req.headers);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Server configuration incomplete." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await adminClient.rpc("process_payment_webhook_event", {
    p_provider: "razorpay",
    p_gateway_event_id: event.gatewayEventId,
    p_event_type: event.eventType,
    p_gateway_order_id: event.gatewayOrderId,
    p_gateway_payment_id: event.gatewayPaymentId,
    p_amount: event.amountInr,
    p_method: event.method,
    p_failure_reason: event.failureReason,
    p_payload: event.rawPayload,
  });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
