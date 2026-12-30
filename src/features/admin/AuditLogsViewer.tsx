"use client";

import { useQuery } from "@tanstack/react-query";
import { DataTable } from "@/components/admin/DataTable";
import { AdminPageHeader } from "@/components/admin/FormSection";
import { fetchRecentAuditLogs } from "@/lib/queries/admin";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDateTime } from "@/lib/utils/format";

export function AuditLogsViewer() {
  const query = useQuery({
    queryKey: ["admin", "audit_logs"],
    queryFn: () => fetchRecentAuditLogs(getSupabaseBrowserClient(), 100),
  });

  return (
    <div>
      <AdminPageHeader
        title="Audit Logs"
        description="Read-only security and administrative activity log (append-only)."
      />
      <DataTable
        rows={query.data ?? []}
        rowKey={(r) => r.id}
        isLoading={query.isLoading}
        isError={query.isError}
        emptyTitle="No audit events yet"
        emptyDescription="Sensitive operations such as role assignments and profile linking are recorded here automatically."
        columns={[
          {
            key: "time",
            header: "Timestamp",
            render: (r) => (
              <span className="font-mono text-[12px] tabular-nums whitespace-nowrap">
                {formatClinicalDateTime(r.created_at)}
              </span>
            ),
          },
          {
            key: "action",
            header: "Action",
            render: (r) => (
              <span className="font-mono text-[12px] font-medium text-primary-container">
                {r.action}
              </span>
            ),
          },
          {
            key: "entity",
            header: "Entity",
            render: (r) => (
              <span className="font-mono text-[12px] text-on-surface-variant">
                {r.entity_type}
              </span>
            ),
          },
          {
            key: "entity_id",
            header: "Entity ID",
            render: (r) => (
              <span className="font-mono text-[11px] text-on-surface-variant">
                {r.entity_id ?? "—"}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
