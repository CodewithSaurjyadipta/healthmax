"use client";

import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/utils/format";

interface CashfreeCheckoutResult {
  error?: { message?: string };
  paymentDetails?: { paymentMessage?: string };
  redirect?: boolean;
}

interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget?: "_modal" | "_self" | "_blank";
  }) => Promise<CashfreeCheckoutResult>;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => CashfreeInstance;
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (
        event: "payment.failed",
        handler: (response: {
          error?: { description?: string; reason?: string };
        }) => void,
      ) => void;
    };
  }
}

export interface RazorpayPaidMeta {
  orderId: string;
  method?: string | null;
  bankUtr?: string | null;
}

export interface RazorpayCheckoutButtonProps {
  bookingType: "diagnostic" | "doctor";
  bookingRef: string;
  amountInr: number;
  patientName: string;
  patientPhone?: string;
  patientEmail?: string;
  autoStart?: boolean;
  onCheckoutActiveChange?: (active: boolean) => void;
  onPaid: (paymentRef: string, meta?: RazorpayPaidMeta) => void;
}

function loadScript(src: string, isReady: () => boolean): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (isReady()) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function RazorpayCheckoutButton({
  bookingType,
  bookingRef,
  amountInr,
  patientName,
  patientPhone,
  patientEmail,
  autoStart = false,
  onCheckoutActiveChange,
  onPaid,
}: RazorpayCheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [overlayActive, setOverlayActive] = useState(false);
  const [activeProvider, setActiveProvider] = useState<"cashfree" | "razorpay">("cashfree");
  const [error, setError] = useState<string | null>(null);
  const autoStartedRef = useRef(false);
  const publicKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

  const setActive = useCallback(
    (active: boolean) => {
      setOverlayActive(active);
      onCheckoutActiveChange?.(active);
    },
    [onCheckoutActiveChange],
  );

  const startCheckout = useCallback(async () => {
    if (loading || amountInr <= 0) return;
    setError(null);
    setLoading(true);
    setActive(true);

    let modalOpened = false;
    let isCashfree = true;
    try {
      const idempotencyKey = `hm-pay-${bookingType}-${bookingRef}`;
      const supabase = getSupabaseBrowserClient();

      const { data, error: orderErr } = await supabase.functions.invoke(
        "create-payment-order",
        {
          body: {
            booking_type: bookingType,
            booking_ref: bookingRef,
            idempotency_key: idempotencyKey,
            customer_name: patientName,
            customer_phone: patientPhone,
            customer_email: patientEmail,
          },
        },
      );

      if (orderErr || !data || typeof data !== "object" || "error" in data) {
        const msg =
          orderErr?.message ||
          String((data as { error?: unknown } | null)?.error ?? "") ||
          "Online payment is temporarily unavailable. You can pay at the clinic reception.";
        setError(msg);
        return;
      }

      const order = data as {
        provider?: "cashfree" | "razorpay";
        gateway_order_id: string;
        amount_paise: number;
        currency: string;
        key_id: string | null;
        payment_session_id?: string | null;
        mode?: "sandbox" | "production";
      };

      const provider = order.provider === "razorpay" ? "razorpay" : "cashfree";
      isCashfree = provider === "cashfree";
      setActiveProvider(provider);

      if (provider === "cashfree") {
        if (!order.payment_session_id) {
          setError("Could not initialize Cashfree payment session. Please retry.");
          return;
        }
        const loaded = await loadScript(
          "https://sdk.cashfree.com/js/v3/cashfree.js",
          () => Boolean(window.Cashfree),
        );
        if (!loaded || !window.Cashfree) {
          setError(
            "Could not load the Cashfree checkout window. Please check your connection or pay at the clinic.",
          );
          return;
        }

        const cashfree = window.Cashfree({
          mode: order.mode === "production" ? "production" : "sandbox",
        });

        modalOpened = true;
        const result = await cashfree.checkout({
          paymentSessionId: order.payment_session_id,
          redirectTarget: "_modal",
        });

        if (result.error) {
          setError(
            result.error.message ||
              "Payment was cancelled or failed. You can retry or pay at the clinic reception.",
          );
          return;
        }

        // Server-to-server verification against Cashfree API (never trust client alone)
        const verifyRes = await supabase.functions.invoke("verify-payment", {
          body: {
            gateway_order_id: order.gateway_order_id,
          },
        });

        if (verifyRes.error || (verifyRes.data && "error" in verifyRes.data)) {
          const vMsg =
            (verifyRes.data as { error?: string } | null)?.error ||
            "Payment was not completed. Please retry or pay at the clinic reception.";
          setError(vMsg);
          return;
        }

        const verified = (verifyRes.data ?? {}) as {
          gateway_order_id?: string;
          gateway_payment_id?: string;
          payment_method?: string | null;
          bank_utr?: string | null;
        };

        onPaid(verified.gateway_payment_id ?? order.gateway_order_id, {
          orderId: verified.gateway_order_id ?? order.gateway_order_id,
          method: verified.payment_method ?? null,
          bankUtr: verified.bank_utr ?? null,
        });
        return;
      }

      // Razorpay fallback
      const sdkLoaded = await loadScript(
        "https://checkout.razorpay.com/v1/checkout.js",
        () => Boolean(window.Razorpay),
      );
      if (!sdkLoaded || !window.Razorpay) {
        setError(
          "Could not load the payment checkout window. Please check your connection or pay at the clinic.",
        );
        return;
      }

      const razorpayKey = order.key_id || publicKeyId;
      if (!razorpayKey) {
        setError("Payment gateway key is not configured. Please pay at the clinic.");
        return;
      }

      const digitsOnly = patientPhone?.replace(/\D/g, "") ?? "";
      const normalizedContact =
        digitsOnly.length === 10
          ? `+91${digitsOnly}`
          : digitsOnly.length === 12 && digitsOnly.startsWith("91")
            ? `+${digitsOnly}`
            : digitsOnly
              ? `+${digitsOnly}`
              : undefined;

      const rzp = new window.Razorpay({
        key: razorpayKey,
        amount: order.amount_paise,
        currency: order.currency,
        name: "HEALTH MAX",
        description: `Booking ${bookingRef}`,
        order_id: order.gateway_order_id,
        prefill: {
          name: patientName,
          ...(normalizedContact ? { contact: normalizedContact } : {}),
          ...(patientEmail ? { email: patientEmail } : {}),
        },
        readonly: {
          ...(normalizedContact ? { contact: true } : {}),
        },
        remember_customer: false,
        theme: { color: "#00152A" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          setLoading(true);
          setActive(true);
          try {
            const verifyRes = await supabase.functions.invoke("verify-payment", {
              body: {
                gateway_order_id: response.razorpay_order_id,
                gateway_payment_id: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              },
            });
            if (verifyRes.error || (verifyRes.data && "error" in verifyRes.data)) {
              setError(
                "Payment could not be verified automatically. If deducted, it will reconcile via webhook shortly.",
              );
              return;
            }
            const verified = (verifyRes.data ?? {}) as {
              gateway_order_id?: string;
              payment_method?: string | null;
              bank_utr?: string | null;
            };
            onPaid(response.razorpay_payment_id, {
              orderId: verified.gateway_order_id ?? response.razorpay_order_id,
              method: verified.payment_method ?? null,
              bankUtr: verified.bank_utr ?? null,
            });
          } finally {
            setLoading(false);
            setActive(false);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setActive(false);
          },
        },
      });

      rzp.on("payment.failed", (response) => {
        setLoading(false);
        setActive(false);
        const description =
          response.error?.description ||
          response.error?.reason ||
          "Payment failed. Please try again or pay at the clinic reception.";
        setError(description);
      });

      modalOpened = true;
      rzp.open();
    } catch {
      setError("Could not start online payment. You may pay at the clinic reception.");
    } finally {
      if (!modalOpened || isCashfree) {
        setLoading(false);
        setActive(false);
      }
    }
  }, [
    amountInr,
    bookingRef,
    bookingType,
    loading,
    onPaid,
    patientEmail,
    patientName,
    patientPhone,
    publicKeyId,
    setActive,
  ]);

  useEffect(() => {
    if (autoStart && !autoStartedRef.current && amountInr > 0) {
      autoStartedRef.current = true;
      void startCheckout();
    }
  }, [amountInr, autoStart, startCheckout]);

  return (
    <div className="space-y-2">
      {overlayActive ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-surface-lowest/95 backdrop-blur-sm px-6 text-center print:hidden"
        >
          <Loader2
            className="h-10 w-10 animate-spin text-primary"
            aria-hidden="true"
          />
          <h2 className="mt-4 font-display text-[20px] font-semibold text-primary-container">
            Processing Secure Payment…
          </h2>
          <p className="mt-1.5 max-w-md text-[14px] text-on-surface-variant">
            Complete your payment in the{" "}
            {activeProvider === "cashfree" ? "Cashfree" : "Razorpay"} window. Do
            not refresh or close this page while we verify your transaction.
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void startCheckout()} disabled={loading}>
          <CreditCard className="h-4 w-4" aria-hidden="true" />
          {loading ? "Opening Checkout…" : `Pay Online ${formatINR(amountInr)}`}
        </Button>
        <span className="inline-flex items-center gap-1 text-[12px] text-on-surface-variant">
          <ShieldCheck className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
          Secured by Cashfree (server-verified)
        </span>
      </div>
      {error ? (
        <div
          role="alert"
          className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-3 py-2 text-[12px] text-[#93000a]"
        >
          {error}
        </div>
      ) : null}
    </div>
  );
}
