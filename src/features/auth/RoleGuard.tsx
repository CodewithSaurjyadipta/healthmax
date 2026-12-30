"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ErrorState } from "@/components/shared/StateViews";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  getDashboardPathForRole,
  hasAnyRole,
  type AppRole,
} from "@/lib/auth/roles";

export interface RoleGuardProps {
  allowedRoles: readonly AppRole[];
  children: ReactNode;
}

/**
 * Client-side navigation guard ONLY.
 * Real authorization is strictly enforced by PostgreSQL RLS and Edge Functions.
 */
export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, roles, primaryRole, isActive, isLoading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      const next = encodeURIComponent(pathname || "/");
      router.replace(`/login/?next=${next}`);
    }
  }, [isLoading, user, pathname, router]);

  if (isLoading) {
    return (
      <div className="space-y-4 py-8">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <Card className="py-10 text-center text-[14px] text-on-surface-variant">
        Redirecting to sign in…
      </Card>
    );
  }

  if (!isActive) {
    return (
      <ErrorState
        title="Account deactivated"
        description="Your account is inactive and cannot access protected Health Max records. Please contact administration."
        action={
          <Button variant="outline" onClick={() => void signOut()}>
            Sign Out
          </Button>
        }
      />
    );
  }

  if (!hasAnyRole(roles, allowedRoles)) {
    return (
      <ErrorState
        title="Access denied"
        description="Your account does not have permission to view this portal."
        action={
          <ButtonLink href={getDashboardPathForRole(primaryRole)}>
            Go to Your Dashboard
          </ButtonLink>
        }
      />
    );
  }

  return <>{children}</>;
}
