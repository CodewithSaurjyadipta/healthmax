"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/Dialogs";
import { AdminPageHeader } from "@/components/admin/FormSection";
import { useToast } from "@/components/admin/ToastProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDateTime, formatINR } from "@/lib/utils/format";

type OrderStatus =
  | "created"
  | "attempted"
  | "paid"
  | "failed"
  | "cancelled"
  | "refund_pending"
  | "refunded"
  | "partially_refunded";

interface PaymentOrderRow {
  id: string;
  order_ref: string;
  provider: string;
  gateway_order_id: string | null;
  amount: number;
  currency: string;
  status: OrderStatus;
  metadata: Record<string, unknown>;
  created_at: string;
  patients: { full_name: string; phone: string } | null;
}

const STATUS_TONES: Record<
  OrderStatus,
  "neutral" | "secondary" | "success" | "warning" | "error"
> = {
  created: "neutral",
  attempted: "warning",
  paid: "success",
  failed: "error",
  cancelled: "error",
  refund_pending: "warning",
  refunded: "secondary",
  partially_refunded: "secondary",
};

export function PaymentsManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [refundTarget, setRefundTarget] = useState<PaymentOrderRow | null>(null);
  const [refunding, setRefunding] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ["admin", "payment_orders"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("payment_orders")
        .select(
          "id, order_ref, provider, gateway_order_id, amount, currency, status, metadata, created_at, patients(full_name, phone)",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as PaymentOrderRow[];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (ordersQuery.data ?? []).filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      const bookingRef = String(row.metadata?.booking_ref ?? "").toLowerCase();
      return (
        row.order_ref.toLowerCase().includes(q) ||
        (row.gateway_order_id ?? "").toLowerCase().includes(q) ||
        bookingRef.includes(q) ||
        (row.patients?.full_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [ordersQuery.data, search, statusFilter]);

  const stats = useMemo(() => {
    const rows = ordersQuery.data ?? [];
    const paidRows = rows.filter((r) => r.status === "paid");
    return {
      total: rows.length,
      paidCount: paidRows.length,
      paidSum: paidRows.reduce((acc, r) => acc + Number(r.amount), 0),
      failedCount: rows.filter((r) => r.status === "failed").length,
      refundedCount: rows.filter(
        (r) => r.status === "refunded" || r.status === "partially_refunded",
      ).length,
    };
  }, [ordersQuery.data]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Payments & Orders"
        description="Monitor server-verified online payment orders, provider references, and settlement statuses (Razorpay sandbox, Cashfree-ready)."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card padding="sm">
          <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
            Total Orders
          </p>
          <p className="mt-1 font-mono text-[20px] font-semibold text-primary-container tabular-nums">
            {stats.total}
          </p>
        </Card>
        <Card padding="sm">
          <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
            Verified Paid
          </p>
          <p className="mt-1 font-mono text-[20px] font-semibold text-success tabular-nums">
            {stats.paidCount} ({formatINR(stats.paidSum)})
          </p>
        </Card>
        <Card padding="sm">
          <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
            Failed
          </p>
          <p className="mt-1 font-mono text-[20px] font-semibold text-error tabular-nums">
            {stats.failedCount}
          </p>
        </Card>
        <Card padding="sm">
          <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
            Refunded
          </p>
          <p className="mt-1 font-mono text-[20px] font-semibold text-secondary tabular-nums">
            {stats.refundedCount}
          </p>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ref, booking ref, or patient…"
            className="h-9 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3 text-[13px] text-primary-container focus:border-secondary focus:outline-none"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            label=""
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "all", label: "All statuses" },
              { value: "created", label: "Created" },
              { value: "attempted", label: "Attempted" },
              { value: "paid", label: "Paid" },
              { value: "failed", label: "Failed" },
              { value: "refunded", label: "Refunded" },
              { value: "partially_refunded", label: "Partially Refunded" },
            ]}
          />
        </div>
      </div>

      <div className="rounded-[8px] border border-outline-variant bg-surface-lowest overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-on-surface-variant">
            No payment orders recorded yet. Online payments will appear here
            once created through checkout.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-outline-variant bg-surface-low text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                <tr>
                  <th className="px-4 py-2.5">Order Ref</th>
                  <th className="px-4 py-2.5">Booking Ref</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Provider</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Created</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/70">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-low/40">
                    <td className="px-4 py-3 font-mono text-[12px] text-primary-container whitespace-nowrap">
                      <p>{row.order_ref}</p>
                      {row.gateway_order_id ? (
                        <p className="text-[11px] text-on-surface-variant">
                          {row.gateway_order_id}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-on-surface-variant whitespace-nowrap">
                      {String(row.metadata?.booking_ref ?? "—")}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-primary-container">
                        {row.patients?.full_name ?? "Patient"}
                      </p>
                      <p className="font-mono text-[11px] text-on-surface-variant">
                        {row.patients?.phone ?? "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 uppercase font-mono text-[11px] text-on-surface-variant">
                      {row.provider}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-primary-container tabular-nums">
                      {formatINR(Number(row.amount))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONES[row.status]}>
                        {row.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-on-surface-variant whitespace-nowrap">
                      {formatClinicalDateTime(row.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.status === "paid" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={refunding}
                          onClick={() => setRefundTarget(row)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Refund
                        </Button>
                      ) : (
                        <span className="text-[12px] text-outline">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Initiate full refund?"
        description={
          refundTarget
            ? `This submits a refund of ${formatINR(Number(refundTarget.amount))} for order ${refundTarget.order_ref} through the active payment provider.`
            : ""
        }
        confirmLabel={refunding ? "Refunding…" : "Initiate Refund"}
        destructive
        onCancel={() => setRefundTarget(null)}
        onConfirm={async () => {
          if (!refundTarget) return;
          setRefunding(true);
          try {
            const { data, error } = await getSupabaseBrowserClient().functions.invoke(
              "initiate-refund",
              {
                body: {
                  payment_order_id: refundTarget.id,
                  reason: "Admin-initiated refund",
                },
              },
            );
            if (error || (data && typeof data === "object" && "error" in data)) {
              notify(
                "error",
                "Refund failed",
                error?.message || String((data as { error?: unknown } | null)?.error ?? ""),
              );
              return;
            }
            notify("success", `Refund recorded for ${refundTarget.order_ref}`);
            setRefundTarget(null);
            await qc.invalidateQueries({ queryKey: ["admin", "payment_orders"] });
          } finally {
            setRefunding(false);
          }
        }}
      />
    </div>
  );
}
