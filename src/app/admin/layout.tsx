import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { AdminShell } from "@/layouts/AdminShell";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminShell>
      <RoleGuard allowedRoles={["admin"]}>{children}</RoleGuard>
    </AdminShell>
  );
}
