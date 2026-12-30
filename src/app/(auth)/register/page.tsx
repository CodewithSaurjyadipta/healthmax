import type { Metadata } from "next";
import { BrandMark } from "@/components/shared/BrandMark";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Registration Unavailable",
};

export default function RegisterDisabledPage() {
  return (
    <Card padding="lg" className="w-full max-w-[440px] space-y-5">
      <BrandMark compact subtitle="Health Max Diagnostic Centre" href="/" />
      <div className="space-y-2">
        <h1 className="font-display text-[24px] font-semibold text-primary-container">
          Public Registration Disabled
        </h1>
        <p className="text-[14px] leading-relaxed text-on-surface-variant">
          Patients do not need an account to browse services or book
          appointments. Administrator accounts are provisioned strictly through
          authorized internal operations.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <ButtonLink href="/" fullWidth>
          Return Home
        </ButtonLink>
        <ButtonLink href="/login/" variant="outline" fullWidth>
          Admin Sign In
        </ButtonLink>
      </div>
    </Card>
  );
}
