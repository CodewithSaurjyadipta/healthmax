"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils/cn";

export interface PortalNavItem {
  label: string;
  href: string;
}

export interface PortalShellProps {
  portalLabel: string;
  navItems: PortalNavItem[];
  children: ReactNode;
}

export function PortalShell({
  portalLabel,
  navItems,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.replace("/login/");
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-outline-variant bg-surface-lowest flex flex-col">
        <div className="h-16 px-5 flex items-center border-b border-outline-variant">
          <BrandMark compact subtitle={portalLabel} href="/" />
        </div>

        <nav
          aria-label={`${portalLabel} navigation`}
          className="p-3 flex lg:flex-col gap-1 overflow-x-auto"
        >
          {navItems.map((item) => {
            const normalized = item.href.replace(/\/$/, "");
            const isActive = pathname === item.href || pathname === normalized;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-[6px] px-3 py-2 font-label text-[14px] font-medium whitespace-nowrap transition-colors duration-120",
                  isActive
                    ? "bg-surface-low text-primary-container border border-outline-variant"
                    : "text-on-surface-variant hover:bg-surface-low hover:text-primary-container border border-transparent",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden lg:flex flex-col gap-3 px-5 py-4 border-t border-outline-variant text-[13px]">
          {user ? (
            <div className="min-w-0">
              <p className="font-medium text-primary-container truncate">
                {profile?.full_name ?? "Administrator"}
              </p>
              <p className="text-[12px] text-on-surface-variant truncate">
                {user.email}
              </p>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="text-secondary hover:underline font-medium">
              Public Site
            </Link>
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1 text-on-surface-variant hover:text-error cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <Link href="/login/" className="text-on-surface-variant hover:text-primary-container">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-[1120px]">{children}</div>
      </main>
    </div>
  );
}
