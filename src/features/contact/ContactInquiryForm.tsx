"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { TurnstileWidget } from "@/components/shared/TurnstileWidget";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/FormFields";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  contactInquirySchema,
  type ContactInquiryInput,
  type ContactInquiryPayload,
} from "@/lib/validations/contact";

export function ContactInquiryForm() {
  const [submitState, setSubmitState] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);

  const handleTurnstileToken = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactInquiryInput, unknown, ContactInquiryPayload>({
    resolver: zodResolver(contactInquirySchema),
    defaultValues: {
      full_name: "",
      phone: "",
      email: "",
      message: "",
    },
  });

  async function onSubmit(values: ContactInquiryPayload) {
    if (!isSupabaseConfigured()) {
      setSubmitState("error");
      setErrorMessage("Contact service is not configured in this environment.");
      return;
    }

    if (!turnstileToken) {
      setSubmitState("error");
      setErrorMessage("Please complete the security verification challenge.");
      return;
    }

    setSubmitState("submitting");
    setErrorMessage(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.functions.invoke(
        "submit-contact-inquiry",
        {
          body: {
            full_name: values.full_name,
            phone: values.phone,
            email: values.email,
            message: values.message,
            turnstile_token: turnstileToken,
          },
        },
      );

      if (error || (data && typeof data === "object" && "error" in data)) {
        setSubmitState("error");
        setErrorMessage(
          error?.message ||
            String((data as { error?: unknown } | null)?.error ?? "") ||
            "Could not send your message right now. Please try again shortly.",
        );
        setTurnstileResetSignal((prev) => prev + 1);
        return;
      }

      setSubmitState("success");
      setTurnstileResetSignal((prev) => prev + 1);
      reset();
    } catch {
      setSubmitState("error");
      setErrorMessage(
        "Could not send your message right now. Please try again shortly.",
      );
      setTurnstileResetSignal((prev) => prev + 1);
    }
  }

  return (
    <Card padding="lg" className="space-y-5">
      <div className="space-y-1">
        <h2 className="font-display text-[22px] font-semibold text-primary-container">
          Send an Inquiry
        </h2>
        <p className="text-[14px] text-on-surface-variant">
          Our patient coordination desk will review your message and respond.
        </p>
      </div>

      {submitState === "success" ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-[6px] border border-[#a8d8c4] bg-success-container p-4 text-[14px] text-success"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-medium">Inquiry received</p>
            <p className="text-[13px] text-on-surface">
              Thank you for contacting Health Max. Your inquiry has been saved
              securely.
            </p>
          </div>
        </div>
      ) : null}

      {submitState === "error" && errorMessage ? (
        <p
          role="alert"
          className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
        >
          {errorMessage}
        </p>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            placeholder="Your name"
            required
            error={errors.full_name?.message}
            {...register("full_name")}
          />
          <Input
            label="Phone number"
            type="tel"
            placeholder="+91 98765 43210"
            required
            error={errors.phone?.message}
            {...register("phone")}
          />
        </div>

        <Input
          label="Email (optional)"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />

        <Textarea
          label="Message"
          placeholder="How can our team assist you?"
          required
          error={errors.message?.message}
          {...register("message")}
        />

        <div className="space-y-1.5 pt-1">
          <p className="font-label text-[12px] font-medium text-primary-container">
            Security Verification
          </p>
          <TurnstileWidget
            action="submit_contact_inquiry"
            resetSignal={turnstileResetSignal}
            onToken={handleTurnstileToken}
          />
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={submitState === "submitting" || !turnstileToken}
        >
          {submitState === "submitting" ? "Sending..." : "Send Message"}
        </Button>
      </form>
    </Card>
  );
}
