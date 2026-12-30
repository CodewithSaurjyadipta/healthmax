import { CashfreeProvider } from "./cashfree.ts";
import type { PaymentProvider, PaymentProviderName } from "./provider.ts";
import { RazorpayProvider } from "./razorpay.ts";

export function getPaymentProvider(
  override?: PaymentProviderName,
): PaymentProvider {
  const configured = (
    override ??
    Deno.env.get("PAYMENT_PROVIDER") ??
    "razorpay"
  ).toLowerCase();

  if (configured === "razorpay") {
    return new RazorpayProvider();
  }
  if (configured === "cashfree") {
    return new CashfreeProvider();
  }
  throw new Error(`Unsupported payment provider: ${configured}`);
}
