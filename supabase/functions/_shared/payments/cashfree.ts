import type {
  CreateGatewayOrderInput,
  CreateGatewayOrderResult,
  InitiateRefundInput,
  InitiateRefundResult,
  ParsedWebhookEvent,
  PaymentProvider,
  VerifyCheckoutSignatureInput,
  VerifiedOrderPayment,
} from "./provider.ts";

const CASHFREE_API_VERSION = "2023-08-01";

/**
 * Cashfree Payments PG adapter (v2023-08-01).
 * Automatically uses Sandbox when CASHFREE_APP_ID starts with "TEST"
 * (or unless CASHFREE_ENV=production is explicitly configured).
 */
export class CashfreeProvider implements PaymentProvider {
  readonly name = "cashfree" as const;

  private getAppId(): string {
    const id = Deno.env.get("CASHFREE_APP_ID");
    if (!id) throw new Error("CASHFREE_APP_ID is not configured.");
    return id;
  }

  private getSecretKey(): string {
    const secret = Deno.env.get("CASHFREE_SECRET_KEY");
    if (!secret) throw new Error("CASHFREE_SECRET_KEY is not configured.");
    return secret;
  }

  private getMode(): "sandbox" | "production" {
    const envMode = (Deno.env.get("CASHFREE_ENV") ?? "").toLowerCase();
    if (envMode === "production") return "production";
    if (envMode === "sandbox") return "sandbox";
    return this.getAppId().startsWith("TEST") ? "sandbox" : "production";
  }

  private getBaseUrl(): string {
    return this.getMode() === "production"
      ? "https://api.cashfree.com/pg"
      : "https://sandbox.cashfree.com/pg";
  }

  private getHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      "x-api-version": CASHFREE_API_VERSION,
      "x-client-id": this.getAppId(),
      "x-client-secret": this.getSecretKey(),
    };
  }

  async createOrder(
    input: CreateGatewayOrderInput,
  ): Promise<CreateGatewayOrderResult> {
    const amountPaise = Math.round(input.amountInr * 100);
    if (amountPaise < 100) {
      throw new Error("Order amount must be at least INR 1.00.");
    }

    const rawDigits = (input.customer?.phone ?? "").replace(/\D/g, "");
    const customerPhone =
      rawDigits.length >= 10 ? rawDigits.slice(-10) : "9999999999";
    const safeOrderId = input.receipt.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 45);
    const customerId = (
      input.customer?.id ??
      input.notes?.booking_ref ??
      `hm_${safeOrderId}`
    )
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 45);

    const res = await fetch(`${this.getBaseUrl()}/orders`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        order_id: safeOrderId,
        order_amount: Number((amountPaise / 100).toFixed(2)),
        order_currency: input.currency,
        customer_details: {
          customer_id: customerId || "hm_guest",
          customer_name: (input.customer?.name || "HEALTH MAX Patient").slice(0, 80),
          customer_phone: customerPhone,
          ...(input.customer?.email ? { customer_email: input.customer.email } : {}),
        },
        order_meta: {
          notify_url: Deno.env.get("CASHFREE_WEBHOOK_URL") || undefined,
        },
        order_note: input.notes?.booking_ref
          ? `Booking ${input.notes.booking_ref}`
          : "HEALTH MAX Appointment",
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      const err = new Error(
        `Cashfree order creation failed (${res.status}): ${errText}`,
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      order_id: string;
      order_amount: number;
      order_currency: "INR";
      payment_session_id: string;
    };

    return {
      gatewayOrderId: data.order_id,
      amountPaise: Math.round(Number(data.order_amount) * 100),
      currency: data.order_currency,
      paymentSessionId: data.payment_session_id,
      mode: this.getMode(),
    };
  }

  async getExistingOrderSession(gatewayOrderId: string): Promise<{
    paymentSessionId: string | null;
    mode: "sandbox" | "production";
  }> {
    const res = await fetch(
      `${this.getBaseUrl()}/orders/${encodeURIComponent(gatewayOrderId)}`,
      {
        method: "GET",
        headers: this.getHeaders(),
      },
    );
    if (!res.ok) {
      return { paymentSessionId: null, mode: this.getMode() };
    }
    const data = (await res.json()) as { payment_session_id?: string | null };
    return {
      paymentSessionId: data.payment_session_id ?? null,
      mode: this.getMode(),
    };
  }

  async verifyOrderPayment(gatewayOrderId: string): Promise<VerifiedOrderPayment> {
    const res = await fetch(
      `${this.getBaseUrl()}/orders/${encodeURIComponent(gatewayOrderId)}/payments`,
      {
        method: "GET",
        headers: this.getHeaders(),
      },
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cashfree payment lookup failed (${res.status}): ${errText}`);
    }

    const payments = (await res.json()) as Array<{
      cf_payment_id?: number | string;
      payment_status?: string;
      payment_amount?: number;
      payment_group?: string;
      bank_reference?: string | null;
    }>;

    const successful = payments.find((p) => p.payment_status === "SUCCESS");
    if (!successful) {
      return {
        paid: false,
        gatewayPaymentId: null,
        amountInr: null,
        method: null,
        bankUtr: null,
      };
    }

    return {
      paid: true,
      gatewayPaymentId: successful.cf_payment_id
        ? String(successful.cf_payment_id)
        : null,
      amountInr: Number.isFinite(Number(successful.payment_amount))
        ? Number(successful.payment_amount)
        : null,
      method: successful.payment_group ?? null,
      bankUtr: successful.bank_reference
        ? String(successful.bank_reference)
        : null,
    };
  }

  async verifyCheckoutSignature(
    _input: VerifyCheckoutSignatureInput,
  ): Promise<boolean> {
    // Cashfree uses server-to-server order payment lookup via verifyOrderPayment().
    return false;
  }

  async verifyWebhookSignature(
    _rawBody: string,
    _signatureHeader: string,
  ): Promise<boolean> {
    return false;
  }

  parseWebhookEvent(
    rawPayload: Record<string, unknown>,
    headers: Headers,
  ): ParsedWebhookEvent {
    return {
      gatewayEventId: headers.get("x-webhook-id") ?? `cashfree:${Date.now()}`,
      eventType: "ignored",
      gatewayOrderId: null,
      gatewayPaymentId: null,
      amountInr: null,
      method: null,
      failureReason: null,
      rawPayload,
    };
  }

  async initiateRefund(input: InitiateRefundInput): Promise<InitiateRefundResult> {
    const refundId = `hm_ref_${Date.now()}`;
    const res = await fetch(
      `${this.getBaseUrl()}/orders/${encodeURIComponent(input.gatewayPaymentId)}/refunds`,
      {
        method: "POST",
        headers: this.getHeaders(),
        body: JSON.stringify({
          refund_id: refundId,
          refund_amount: Number(input.amountInr.toFixed(2)),
          refund_note: input.reason ?? "Admin initiated refund",
        }),
      },
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cashfree refund failed (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as {
      cf_refund_id?: string | number;
      refund_status?: string;
    };
    return {
      gatewayRefundId: String(data.cf_refund_id ?? refundId),
      status: data.refund_status ?? "PENDING",
    };
  }
}
