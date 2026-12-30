"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarClock,
  MessageSquare,
  Plus,
  Stethoscope,
  TestTube2,
} from "lucide-react";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/FormSection";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  fetchAdminDashboardCounts,
  fetchRecentAuditLogs,
} from "@/lib/queries/admin";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDateTime } from "@/lib/utils/format";

export function AdminDashboardView() {
  const countsQuery = useQuery({
    queryKey: ["admin", "dashboard", "counts"],
    queryFn: () => fetchAdminDashboardCounts(getSupabaseBrowserClient()),
  });

  const auditQuery = useQuery({
    queryKey: ["admin", "dashboard", "audit"],
    queryFn: () => fetchRecentAuditLogs(getSupabaseBrowserClient(), 8),
  });

  const c = countsQuery.data;
  const isEmpty =
    c &&
    c.totalDoctors === 0 &&
    c.publishedTests === 0 &&
    c.activeBranches === 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Operations Dashboard"
        description="Live catalogue, facility, and inquiry metrics from Supabase."
        actions={
          <>
            <ButtonLink href="/admin/doctors/" size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Doctor
            </ButtonLink>
            <ButtonLink href="/admin/diagnostic-tests/" size="sm">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Diagnostic Test
            </ButtonLink>
          </>
        }
      />

      {/* Compact Operational Metrics Strip */}
      {countsQuery.isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : countsQuery.isError ? (
        <ErrorState
          title="Could not load metrics"
          description="Verify your administrator session and database connection."
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: "Total Doctors", value: c?.totalDoctors ?? 0, href: "/admin/doctors/" },
            { label: "Active Doctors", value: c?.activeDoctors ?? 0, href: "/admin/doctors/" },
            { label: "Published Tests", value: c?.publishedTests ?? 0, href: "/admin/diagnostic-tests/" },
            { label: "Active Branches", value: c?.activeBranches ?? 0, href: "/admin/branches/" },
            { label: "New Inquiries", value: c?.pendingInquiries ?? 0, href: "/admin/contact-inquiries/" },
          ].map((metric) => (
            <Link
              key={metric.label}
              href={metric.href}
              className="rounded-[8px] border border-outline-variant bg-surface-lowest px-3.5 py-3 hover:border-outline transition-colors duration-100"
            >
              <p className="font-label text-[11px] font-medium uppercase tracking-[0.03em] text-on-surface-variant">
                {metric.label}
              </p>
              <p className="mt-1 font-mono text-[22px] font-semibold text-primary-container tabular-nums">
                {metric.value}
              </p>
            </Link>
          ))}
        </div>
      )}

      {isEmpty ? (
        <EmptyState
          title="Your Health Max catalogue is empty"
          description="Start by adding a branch, speciality, diagnostic category, doctors, and diagnostic tests. No sample records are preloaded."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink href="/admin/branches/" size="sm">
                Add First Branch
              </ButtonLink>
              <ButtonLink href="/admin/specialities/" size="sm" variant="outline">
                Add Speciality
              </ButtonLink>
              <ButtonLink href="/admin/categories/" size="sm" variant="outline">
                Add Category
              </ButtonLink>
            </div>
          }
        />
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Recent Administrative Activity */}
        <section className="lg:col-span-8 rounded-[8px] border border-outline-variant bg-surface-lowest">
          <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
            <h2 className="font-display text-[15px] font-semibold text-primary-container">
              Recent Activity
            </h2>
            <Link
              href="/admin/audit-logs/"
              className="font-label text-[12px] font-medium text-secondary hover:underline"
            >
              View audit logs
            </Link>
          </div>

          {auditQuery.isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : (auditQuery.data?.length ?? 0) === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-on-surface-variant">
              No administrative audit entries recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant/70 text-[13px]">
              {auditQuery.data!.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[12px] font-medium text-primary-container">
                      {log.action}
                    </span>
                    <span className="text-on-surface-variant">
                      {" "}
                      on <span className="font-mono text-[12px]">{log.entity_type}</span>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-on-surface-variant tabular-nums whitespace-nowrap">
                    {formatClinicalDateTime(log.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick Actions */}
        <section className="lg:col-span-4 rounded-[8px] border border-outline-variant bg-surface-lowest">
          <div className="border-b border-outline-variant px-4 py-3">
            <h2 className="font-display text-[15px] font-semibold text-primary-container">
              Quick Actions
            </h2>
          </div>
          <div className="divide-y divide-outline-variant/70">
            {[
              { label: "Add or Manage Doctors", href: "/admin/doctors/", icon: Stethoscope },
              { label: "Manage Diagnostic Tests", href: "/admin/diagnostic-tests/", icon: TestTube2 },
              { label: "Manage Branches", href: "/admin/branches/", icon: Building2 },
              { label: "Configure Doctor Schedules", href: "/admin/schedules/", icon: CalendarClock },
              { label: "Review Contact Inquiries", href: "/admin/contact-inquiries/", icon: MessageSquare },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-primary-container hover:bg-surface-low transition-colors duration-100"
                >
                  <Icon className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
