"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { BrandMark } from "@/components/shared/BrandMark";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import { useAuth } from "@/features/auth/AuthProvider";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export function AdminLoginForm() {
  const { user, roles, isActive, isLoading, signIn } = useAuth();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (!isLoading && user && isActive && roles.includes("admin")) {
      router.replace("/admin/dashboard/");
    }
  }, [isLoading, user, isActive, roles, router]);

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    const result = await signIn(values.email, values.password);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    router.replace("/admin/dashboard/");
  }

  return (
    <Card padding="lg" className="w-full max-w-[440px] space-y-6">
      <div className="space-y-4">
        <BrandMark compact subtitle="Administration Portal" href="/" />
        <div className="space-y-1">
          <h1 className="font-display text-[26px] font-semibold tracking-[-0.02em] text-primary-container">
            Admin Sign In
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Authorized Health Max Diagnostic Centre administrator access only.
          </p>
        </div>
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
        >
          {formError}
        </div>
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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="admin-password"
              className="block font-label text-[13px] font-medium text-on-surface"
            >
              Password<span className="text-error ml-0.5">*</span>
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-secondary hover:underline cursor-pointer"
            >
              {showPassword ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Hide
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Show
                </>
              )}
            </button>
          </div>
          <input
            id="admin-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter password"
            aria-invalid={Boolean(errors.password)}
            className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest px-3.5 text-[15px] text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
            {...register("password")}
          />
          {errors.password ? (
            <p className="text-[12px] text-error" role="alert">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          fullWidth
          size="lg"
          disabled={isSubmitting || isLoading}
        >
          {isSubmitting ? "Signing In..." : "Sign In to Admin Panel"}
        </Button>
      </form>

      <div className="pt-4 border-t border-outline-variant flex items-center justify-between text-[13px]">
        <Link
          href="/forgot-password/"
          className="font-medium text-secondary hover:underline"
        >
          Forgot password?
        </Link>
        <span className="text-on-surface-variant text-[12px]">
          Authorized personnel only
        </span>
      </div>
    </Card>
  );
}
