"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { useState } from "react";
import { DataTable, FilterBar, SearchInput } from "@/components/admin/DataTable";
import { AdminModal } from "@/components/admin/Dialogs";
import { AdminPageHeader } from "@/components/admin/FormSection";
import { useToast } from "@/components/admin/ToastProvider";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDateTime } from "@/lib/utils/format";
import type { Database } from "@/types/database.types";

type InquiryRow = Database["public"]["Tables"]["contact_inquiries"]["Row"];

const STATUS_TONE: Record<string, BadgeTone> = {
  new: "warning",
  in_progress: "secondary",
  resolved: "success",
  closed: "neutral",
};

export function ContactInquiriesManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<InquiryRow | null>(null);

  const query = useQuery({
    queryKey: ["admin", "contact_inquiries"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("contact_inquiries")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  async function updateStatus(id: string, nextStatus: string) {
    const { error } = await getSupabaseBrowserClient()
      .from("contact_inquiries")
      .update({ status: nextStatus })
      .eq("id", id);
    if (error) {
      notify("error", "Status update failed", error.message);
      return;
    }
    notify("success", `Inquiry marked as ${nextStatus.replace("_", " ")}`);
    setSelected((prev) => (prev && prev.id === id ? { ...prev, status: nextStatus } : prev));
    await qc.invalidateQueries({ queryKey: ["admin", "contact_inquiries"] });
    await qc.invalidateQueries({ queryKey: ["admin", "dashboard", "counts"] });
  }

  const filtered = (query.data ?? []).filter((r) => {
    const matchSearch = `${r.full_name} ${r.phone} ${r.email ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchStatus = !statusFilter || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div>
      <AdminPageHeader
        title="Contact Inquiries"
        description="Private patient and visitor inquiries submitted through the public Contact Us form."
      />

      <DataTable
        rows={filtered}
        rowKey={(r) => r.id}
        isLoading={query.isLoading}
        isError={query.isError}
        emptyTitle="No contact inquiries yet"
        emptyDescription="Submitted inquiries from the public contact form will appear here."
        toolbar={
          <FilterBar>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, phone, email..."
              ariaLabel="Search inquiries"
            />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-[6px] border border-outline-variant bg-surface-lowest px-2.5 text-[13px]"
            >
              <option value="">All Statuses</option>
              <option value="new">New</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </FilterBar>
        }
        columns={[
          {
            key: "contact",
            header: "Contact",
            render: (r) => (
              <div>
                <p className="font-medium text-primary-container">{r.full_name}</p>
                <p className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                  {r.phone}
                </p>
              </div>
            ),
          },
          {
            key: "email",
            header: "Email",
            render: (r) => r.email ?? "—",
          },
          {
            key: "date",
            header: "Submitted",
            render: (r) => (
              <span className="font-mono text-[12px] tabular-nums whitespace-nowrap">
                {formatClinicalDateTime(r.created_at)}
              </span>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <Badge tone={STATUS_TONE[r.status] ?? "neutral"}>
                {r.status.replace("_", " ")}
              </Badge>
            ),
          },
          {
            key: "actions",
            header: "Actions",
            className: "text-right",
            render: (r) => (
              <Button variant="outline" size="sm" onClick={() => setSelected(r)}>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                View
              </Button>
            ),
          },
        ]}
      />

      <AdminModal
        open={Boolean(selected)}
        title={selected?.full_name ?? "Inquiry"}
        description={selected ? formatClinicalDateTime(selected.created_at) : undefined}
        maxWidthClass="max-w-lg"
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <div className="space-y-4 text-[14px]">
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <p className="text-on-surface-variant">Phone</p>
                <p className="font-mono font-medium tabular-nums">{selected.phone}</p>
              </div>
              <div>
                <p className="text-on-surface-variant">Email</p>
                <p className="font-mono">{selected.email ?? "—"}</p>
              </div>
            </div>
            <div className="rounded-[6px] border border-outline-variant bg-surface-low p-3.5 text-[14px] leading-relaxed whitespace-pre-wrap">
              {selected.message}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-outline-variant pt-4">
              {["in_progress", "resolved", "closed"].map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={selected.status === st ? "primary" : "outline"}
                  onClick={() => void updateStatus(selected.id, st)}
                >
                  Mark {st.replace("_", " ")}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}
