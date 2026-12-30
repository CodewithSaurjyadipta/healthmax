"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { BrandMark } from "@/components/shared/BrandMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/lib/validations/auth";

export function ResetPasswordForm() {
  const { session, isLoading } = useAuth();
  const [status, setStatus] = useState<"idle" | "updated" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm_password: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    if (!isSupabaseConfigured() || !session) {
      setStatus("error");
      setErrorMessage("A valid password recovery session is required.");
      return;
    }

    setStatus("idle");
    setErrorMessage(null);

    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({
      password: values.password,
    });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return;
    }

    setStatus("updated");
  }

  return (
    <Card padding="lg" className="w-full max-w-[440px] space-y-6">
      <div className="space-y-3">
        <BrandMark compact subtitle="Administration Portal" href="/" />
        <div className="space-y-1">
          <h1 className="font-display text-[24px] font-semibold text-primary-container">
            Reset Password
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Choose a strong new password for your administrator account.
          </p>
        </div>
      </div>

      {isLoading ? (
        <p className="text-[14px] text-on-surface-variant">
          Validating recovery session…
        </p>
      ) : status === "updated" ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[6px] border border-[#a8d8c4] bg-success-container p-4 text-[13px] text-on-surface"
          >
            <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <p>Your password has been updated successfully.</p>
          </div>
          <ButtonLink href="/admin/dashboard/" fullWidth>
            Continue to Admin Dashboard
          </ButtonLink>
        </div>
      ) : !session ? (
        <div className="space-y-4">
          <p
            role="alert"
            className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
          >
            No active password recovery session was found. Request a new reset
            link to continue.
          </p>
          <ButtonLink href="/forgot-password/" variant="outline" fullWidth>
            Request New Reset Link
          </ButtonLink>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {status === "error" && errorMessage ? (
            <p
              role="alert"
              className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
            >
              {errorMessage}
            </p>
          ) : null}

          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            required
            error={errors.password?.message}
            {...register("password")}
          />

          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter new password"
            required
            error={errors.confirm_password?.message}
            {...register("confirm_password")}
          />

          <Button type="submit" fullWidth size="lg" disabled={isSubmitting}>
            {isSubmitting ? "Updating Password..." : "Update Password"}
          </Button>
        </form>
      )}

      <div className="pt-3 border-t border-outline-variant text-[13px]">
        <Link href="/login/" className="font-medium text-secondary hover:underline">
          ← Back to Admin Sign In
        </Link>
      </div>
    </Card>
  );
}
