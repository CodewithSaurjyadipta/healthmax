export type PaymentProviderName = "razorpay" | "cashfree";

export interface CreateGatewayOrderInput {
  amountInr: number;
  currency: "INR";
  receipt: string;
  notes?: Record<string, string>;
  customer?: {
    id?: string;
    name?: string;
    phone?: string;
    email?: string;
  };
}

export interface CreateGatewayOrderResult {
  gatewayOrderId: string;
  amountPaise: number;
  currency: "INR";
  publicKeyId?: string;
  paymentSessionId?: string;
  mode?: "sandbox" | "production";
}

export interface VerifyCheckoutSignatureInput {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  signature: string;
}

export interface ParsedWebhookEvent {
  gatewayEventId: string;
  eventType: "payment.captured" | "order.paid" | "payment.failed" | "ignored";
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  amountInr: number | null;
  method: string | null;
  failureReason: string | null;
  rawPayload: Record<string, unknown>;
}

export interface InitiateRefundInput {
  gatewayPaymentId: string;
  amountInr: number;
  reason?: string;
}

export interface InitiateRefundResult {
  gatewayRefundId: string;
  status: string;
}

export interface GatewayPaymentDetails {
  method: string | null;
  bankUtr: string | null;
  vpa: string | null;
  cardLast4: string | null;
}

export interface VerifiedOrderPayment {
  paid: boolean;
  gatewayPaymentId: string | null;
  amountInr: number | null;
  method: string | null;
  bankUtr: string | null;
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  createOrder(input: CreateGatewayOrderInput): Promise<CreateGatewayOrderResult>;
  verifyCheckoutSignature(input: VerifyCheckoutSignatureInput): Promise<boolean>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string): Promise<boolean>;
  parseWebhookEvent(
    rawPayload: Record<string, unknown>,
    headers: Headers,
  ): ParsedWebhookEvent;
  fetchPaymentDetails?(gatewayPaymentId: string): Promise<GatewayPaymentDetails>;
  verifyOrderPayment?(gatewayOrderId: string): Promise<VerifiedOrderPayment>;
  getExistingOrderSession?(gatewayOrderId: string): Promise<{
    paymentSessionId: string | null;
    mode: "sandbox" | "production";
  }>;
  initiateRefund(input: InitiateRefundInput): Promise<InitiateRefundResult>;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x.length !== y.length || x.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) {
    diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  }
  return diff === 0;
}
