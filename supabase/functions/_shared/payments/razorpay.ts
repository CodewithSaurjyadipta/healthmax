import {
  hmacSha256Hex,
  timingSafeEqualHex,
  type CreateGatewayOrderInput,
  type CreateGatewayOrderResult,
  type GatewayPaymentDetails,
  type InitiateRefundInput,
  type InitiateRefundResult,
  type ParsedWebhookEvent,
  type PaymentProvider,
  type VerifyCheckoutSignatureInput,
} from "./provider.ts";

export class RazorpayProvider implements PaymentProvider {
  readonly name = "razorpay" as const;

  private getKeyId(): string {
    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    if (!keyId) throw new Error("RAZORPAY_KEY_ID is not configured.");
    return keyId;
  }

  private getKeySecret(): string {
    const secret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!secret) throw new Error("RAZORPAY_KEY_SECRET is not configured.");
    return secret;
  }

  private getAuthHeader(): string {
    const token = btoa(`${this.getKeyId()}:${this.getKeySecret()}`);
    return `Basic ${token}`;
  }

  async createOrder(
    input: CreateGatewayOrderInput,
  ): Promise<CreateGatewayOrderResult> {
    const amountPaise = Math.round(input.amountInr * 100);
    if (amountPaise < 100) {
      throw new Error("Order amount must be at least 100 paise (INR 1.00).");
    }

    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: this.getAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: input.currency,
        receipt: input.receipt.slice(0, 40),
        notes: input.notes ?? {},
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      const err = new Error(`Razorpay order creation failed (${res.status}): ${errText}`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      id: string;
      amount: number;
      currency: "INR";
    };

    return {
      gatewayOrderId: data.id,
      amountPaise: data.amount,
      currency: data.currency,
      publicKeyId: this.getKeyId(),
    };
  }

  async verifyCheckoutSignature(
    input: VerifyCheckoutSignatureInput,
  ): Promise<boolean> {
    const expected = await hmacSha256Hex(
      this.getKeySecret(),
      `${input.gatewayOrderId}|${input.gatewayPaymentId}`,
    );
    return timingSafeEqualHex(expected, input.signature);
  }

  async verifyWebhookSignature(
    rawBody: string,
    signatureHeader: string,
  ): Promise<boolean> {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
    if (!webhookSecret || !signatureHeader) return false;
    const expected = await hmacSha256Hex(webhookSecret, rawBody);
    return timingSafeEqualHex(expected, signatureHeader);
  }

  parseWebhookEvent(
    rawPayload: Record<string, unknown>,
    headers: Headers,
  ): ParsedWebhookEvent {
    const eventName = String(rawPayload.event ?? "");
    const payloadObj = (rawPayload.payload ?? {}) as Record<string, unknown>;
    const paymentEntity = (
      (payloadObj.payment as Record<string, unknown> | undefined)?.entity ?? {}
    ) as Record<string, unknown>;
    const orderEntity = (
      (payloadObj.order as Record<string, unknown> | undefined)?.entity ?? {}
    ) as Record<string, unknown>;

    const gatewayEventId =
      headers.get("x-razorpay-event-id") ??
      `${eventName}:${String(paymentEntity.id ?? orderEntity.id ?? rawPayload.created_at ?? "")}`;

    const amountPaise = Number(paymentEntity.amount ?? orderEntity.amount ?? NaN);
    const amountInr = Number.isFinite(amountPaise) ? amountPaise / 100 : null;

    let eventType: ParsedWebhookEvent["eventType"] = "ignored";
    if (eventName === "payment.captured") eventType = "payment.captured";
    else if (eventName === "order.paid") eventType = "order.paid";
    else if (eventName === "payment.failed") eventType = "payment.failed";

    return {
      gatewayEventId,
      eventType,
      gatewayOrderId:
        (paymentEntity.order_id as string | undefined) ??
        (orderEntity.id as string | undefined) ??
        null,
      gatewayPaymentId: (paymentEntity.id as string | undefined) ?? null,
      amountInr,
      method: (paymentEntity.method as string | undefined) ?? null,
      failureReason: (paymentEntity.error_description as string | undefined) ?? null,
      rawPayload,
    };
  }

  async fetchPaymentDetails(
    gatewayPaymentId: string,
  ): Promise<GatewayPaymentDetails> {
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(gatewayPaymentId)}`,
      {
        method: "GET",
        headers: {
          Authorization: this.getAuthHeader(),
        },
      },
    );

    if (!res.ok) {
      throw new Error(`Razorpay payment fetch failed (${res.status}).`);
    }

    const data = (await res.json()) as {
      method?: string | null;
      vpa?: string | null;
      card?: { last4?: string | null } | null;
      acquirer_data?: {
        rrn?: string | null;
        upi_transaction_id?: string | null;
        bank_transaction_id?: string | null;
        auth_code?: string | null;
      } | null;
    };

    const acq = data.acquirer_data ?? {};
    const bankUtr =
      acq.rrn || acq.upi_transaction_id || acq.bank_transaction_id || acq.auth_code || null;

    return {
      method: data.method ?? null,
      bankUtr: bankUtr ? String(bankUtr) : null,
      vpa: data.vpa ?? null,
      cardLast4: data.card?.last4 ?? null,
    };
  }

  async initiateRefund(input: InitiateRefundInput): Promise<InitiateRefundResult> {
    const amountPaise = Math.round(input.amountInr * 100);
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(input.gatewayPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: this.getAuthHeader(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          notes: input.reason ? { reason: input.reason } : {},
        }),
      },
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Razorpay refund failed (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as { id: string; status: string };
    return { gatewayRefundId: data.id, status: data.status };
  }
}
