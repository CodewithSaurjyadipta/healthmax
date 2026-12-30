"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { BrandMark } from "@/components/shared/BrandMark";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/validations/auth";

export function ForgotPasswordForm() {
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    if (!isSupabaseConfigured()) {
      setStatus("error");
      setErrorMessage("Authentication service is not configured.");
      return;
    }

    setStatus("idle");
    setErrorMessage(null);

    const supabase = getSupabaseBrowserClient();
    const redirectTo = `${window.location.origin}/reset-password/`;
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo,
    });

    if (error) {
      setStatus("error");
      setErrorMessage("Unable to process password reset request right now.");
      return;
    }

    setStatus("sent");
  }

  return (
    <Card padding="lg" className="w-full max-w-[440px] space-y-6">
      <div className="space-y-3">
        <BrandMark compact subtitle="Administration Portal" href="/" />
        <div className="space-y-1">
          <h1 className="font-display text-[24px] font-semibold text-primary-container">
            Forgot Password
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Enter your administrator email address to receive a password reset
            link.
          </p>
        </div>
      </div>

      {status === "sent" ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[6px] border border-[#a8d8c4] bg-success-container p-4 text-[13px] text-on-surface"
        >
          <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            If an administrator account matches that email, a reset link has
            been sent.
          </p>
        </div>
      ) : null}

      {status === "error" && errorMessage ? (
        <p
          role="alert"
          className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
        >
          {errorMessage}
        </p>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Administrator email"
          type="email"
          autoComplete="email"
          placeholder="admin@example.com"
          required
          error={errors.email?.message}
          {...register("email")}
        />
        <Button type="submit" fullWidth size="lg" disabled={isSubmitting}>
          {isSubmitting ? "Sending Link..." : "Send Reset Link"}
        </Button>
      </form>

      <div className="pt-3 border-t border-outline-variant text-[13px]">
        <Link href="/login/" className="font-medium text-secondary hover:underline">
          ← Back to Admin Sign In
        </Link>
      </div>
    </Card>
  );
}
