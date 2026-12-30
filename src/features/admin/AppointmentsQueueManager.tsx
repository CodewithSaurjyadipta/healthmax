"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Hash,
  IndianRupee,
  Search,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { AdminModal, ConfirmDialog } from "@/components/admin/Dialogs";
import {
  AdminPageHeader,
  FormActions,
  FormSection,
} from "@/components/admin/FormSection";
import { useToast } from "@/components/admin/ToastProvider";
import { EmptyState } from "@/components/shared/StateViews";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDate, formatINR } from "@/lib/utils/format";
import {
  walkinRegistrationSchema,
  type WalkinRegistrationInput,
  type WalkinRegistrationPayload,
} from "@/lib/validations/doctor-booking";

function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type QueueStatus =
  | "not_arrived"
  | "awaiting_payment"
  | "waiting"
  | "in_consultation"
  | "completed"
  | "no_show"
  | "cancelled";

interface QueueAppointmentRow {
  id: string;
  appointment_ref: string;
  session_id: string | null;
  booking_source: "online" | "walk_in";
  arrived_at: string | null;
  serial_no: number | null;
  queue_status: QueueStatus;
  payment_status: string;
  payment_method: string | null;
  payment_reference: string | null;
  total_amount: number;
  chief_complaint: string | null;
  patients: {
    full_name: string;
    phone: string;
  } | null;
}

const QUEUE_STATUS_LABELS: Record<QueueStatus, string> = {
  not_arrived: "Not Arrived",
  awaiting_payment: "Awaiting Payment",
  waiting: "Waiting",
  in_consultation: "In Consultation",
  completed: "Completed",
  no_show: "No Show",
  cancelled: "Cancelled",
};

const QUEUE_STATUS_TONES: Record<
  QueueStatus,
  "neutral" | "secondary" | "warning" | "error" | "primary" | "success"
> = {
  not_arrived: "neutral",
  awaiting_payment: "warning",
  waiting: "secondary",
  in_consultation: "primary",
  completed: "success",
  no_show: "error",
  cancelled: "error",
};

export function AppointmentsQueueManager() {
  const qc = useQueryClient();
  const { notify } = useToast();

  const [selectedDate, setSelectedDate] = useState(todayIST());
  const [doctorFilter, setDoctorFilter] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [walkinOpen, setWalkinOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] =
    useState<QueueAppointmentRow | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentRef, setPaymentRef] = useState("");
  const [cancelTarget, setCancelTarget] =
    useState<QueueAppointmentRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const doctorsQuery = useQuery({
    queryKey: ["admin", "doctors_simple"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctors")
        .select("id, full_name")
        .eq("is_active", true)
        .order("full_name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const sessionsQuery = useQuery({
    queryKey: ["admin", "queue_sessions", selectedDate, doctorFilter],
    queryFn: async () => {
      let query = getSupabaseBrowserClient()
        .from("doctor_sessions")
        .select(
          "id, doctor_id, branch_id, session_date, start_time, max_bookings, booked_count, next_serial_no, status, doctors(full_name), branches(name)",
        )
        .eq("session_date", selectedDate)
        .order("start_time", { ascending: true });
      if (doctorFilter) {
        query = query.eq("doctor_id", doctorFilter);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as Array<{
        id: string;
        doctor_id: string;
        branch_id: string;
        session_date: string;
        start_time: string;
        max_bookings: number;
        booked_count: number;
        next_serial_no: number;
        status: string;
        doctors: { full_name: string } | null;
        branches: { name: string } | null;
      }>;
    },
  });

  const activeSession =
    sessionsQuery.data?.find((s) => s.id === selectedSessionId) ??
    sessionsQuery.data?.[0] ??
    null;

  const appointmentsQuery = useQuery({
    queryKey: ["admin", "session_appointments", activeSession?.id],
    enabled: Boolean(activeSession?.id),
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctor_appointments")
        .select(
          "id, appointment_ref, session_id, booking_source, arrived_at, serial_no, queue_status, payment_status, payment_method, payment_reference, total_amount, chief_complaint, patients(full_name, phone)",
        )
        .eq("session_id", activeSession!.id)
        .order("serial_no", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as QueueAppointmentRow[];
    },
  });

  const walkinForm = useForm<
    WalkinRegistrationInput,
    unknown,
    WalkinRegistrationPayload
  >({
    resolver: zodResolver(walkinRegistrationSchema),
    defaultValues: {
      full_name: "",
      phone: "",
      email: "",
      date_of_birth: "",
      gender: "",
      chief_complaint: "",
    },
  });

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (appointmentsQuery.data ?? []).filter((row) => {
      if (statusFilter !== "all" && row.queue_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.appointment_ref.toLowerCase().includes(q) ||
        (row.patients?.full_name ?? "").toLowerCase().includes(q) ||
        (row.patients?.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [appointmentsQuery.data, search, statusFilter]);

  const stats = useMemo(() => {
    const rows = appointmentsQuery.data ?? [];
    return {
      total: rows.length,
      arrived: rows.filter((r) => Boolean(r.arrived_at)).length,
      waitingWithSerial: rows.filter(
        (r) => r.serial_no !== null && r.queue_status === "waiting",
      ).length,
      inConsultation: rows.filter((r) => r.queue_status === "in_consultation")
        .length,
      completed: rows.filter((r) => r.queue_status === "completed").length,
    };
  }, [appointmentsQuery.data]);

  async function refreshQueue() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["admin", "session_appointments"] }),
      qc.invalidateQueries({ queryKey: ["admin", "queue_sessions"] }),
    ]);
  }

  async function handleWalkinSubmit(values: WalkinRegistrationPayload) {
    if (!activeSession) return;
    const { error } = await getSupabaseBrowserClient().rpc(
      "register_walkin_doctor_appointment",
      {
        p_session_id: activeSession.id,
        p_full_name: values.full_name,
        p_phone: values.phone,
        p_email: values.email ?? undefined,
        p_date_of_birth: values.date_of_birth ?? undefined,
        p_gender: values.gender ?? undefined,
        p_chief_complaint: values.chief_complaint ?? undefined,
      },
    );
    if (error) {
      notify("error", "Walk-in registration failed", error.message);
      return;
    }
    notify(
      "success",
      "Walk-in patient registered",
      "Confirm arrival and verify payment to issue a queue serial number.",
    );
    walkinForm.reset();
    setWalkinOpen(false);
    await refreshQueue();
  }

  async function handleConfirmArrival(row: QueueAppointmentRow) {
    setBusyId(row.id);
    try {
      const { error } = await getSupabaseBrowserClient().rpc(
        "confirm_appointment_arrival",
        { p_appointment_id: row.id },
      );
      if (error) {
        notify("error", "Could not confirm arrival", error.message);
        return;
      }
      notify("success", `Arrival confirmed for ${row.patients?.full_name ?? row.appointment_ref}`);
      await refreshQueue();
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyPayment() {
    if (!paymentTarget) return;
    setBusyId(paymentTarget.id);
    try {
      const { error } = await getSupabaseBrowserClient().rpc(
        "verify_appointment_payment",
        {
          p_appointment_id: paymentTarget.id,
          p_payment_method: paymentMethod,
          p_payment_reference: paymentRef.trim() || undefined,
        },
      );
      if (error) {
        notify("error", "Payment verification failed", error.message);
        return;
      }
      notify("success", "Payment verified");
      setPaymentTarget(null);
      setPaymentRef("");
      await refreshQueue();
    } finally {
      setBusyId(null);
    }
  }

  async function handleIssueSerial(row: QueueAppointmentRow) {
    setBusyId(row.id);
    try {
      const { data, error } = await getSupabaseBrowserClient().rpc(
        "issue_appointment_serial_number",
        { p_appointment_id: row.id },
      );
      if (error) {
        notify("error", "Serial assignment blocked", error.message);
        return;
      }
      notify(
        "success",
        `Serial #${data.serial_no} assigned`,
        `Patient ${row.patients?.full_name ?? row.appointment_ref} is now waiting in the clinic queue.`,
      );
      await refreshQueue();
    } finally {
      setBusyId(null);
    }
  }

  async function handleTransition(
    row: QueueAppointmentRow,
    nextStatus: QueueStatus,
    reason?: string,
  ) {
    setBusyId(row.id);
    try {
      const { error } = await getSupabaseBrowserClient().rpc(
        "update_appointment_queue_status",
        {
          p_appointment_id: row.id,
          p_new_status: nextStatus,
          p_reason: reason,
        },
      );
      if (error) {
        notify("error", "Status update failed", error.message);
        return;
      }
      notify("success", `Updated to ${QUEUE_STATUS_LABELS[nextStatus]}`);
      setCancelTarget(null);
      await refreshQueue();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Appointments & Queue Register"
        description="Manage daily consultation sessions, confirm arrival & payment, and issue atomic clinic serial numbers."
        actions={
          activeSession && activeSession.status === "scheduled" ? (
            <Button
              size="sm"
              disabled={activeSession.booked_count >= activeSession.max_bookings}
              onClick={() => setWalkinOpen(true)}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Register Walk-in Patient
            </Button>
          ) : null
        }
      />

      {/* Selectors */}
      <Card padding="sm" className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Input
          label="Session Date (IST)"
          type="date"
          value={selectedDate}
          onChange={(e) => {
            setSelectedDate(e.target.value);
            setSelectedSessionId("");
          }}
        />
        <Select
          label="Doctor"
          value={doctorFilter}
          onChange={(e) => {
            setDoctorFilter(e.target.value);
            setSelectedSessionId("");
          }}
          options={[
            { value: "", label: "All Doctors" },
            ...(doctorsQuery.data ?? []).map((d) => ({
              value: d.id,
              label: d.full_name,
            })),
          ]}
        />
        <Select
          label="Consultation Session"
          value={activeSession?.id ?? ""}
          onChange={(e) => setSelectedSessionId(e.target.value)}
          disabled={(sessionsQuery.data?.length ?? 0) === 0}
          options={
            (sessionsQuery.data?.length ?? 0) > 0
              ? sessionsQuery.data!.map((s) => ({
                  value: s.id,
                  label: `${s.doctors?.full_name ?? "Doctor"} · ${s.start_time.slice(0, 5)} (${s.booked_count}/${s.max_bookings})`,
                }))
              : [{ value: "", label: "No sessions on this date" }]
          }
        />
      </Card>

      {!activeSession ? (
        <EmptyState
          title="No consultation sessions scheduled for this date"
          description="Select another date or generate consultation sessions under Doctor Schedules."
        />
      ) : (
        <>
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Card padding="sm">
              <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
                Session Capacity
              </p>
              <p className="mt-1 font-mono text-[20px] font-semibold text-primary-container tabular-nums">
                {activeSession.booked_count} / {activeSession.max_bookings}
              </p>
            </Card>
            <Card padding="sm">
              <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
                Registered
              </p>
              <p className="mt-1 font-mono text-[20px] font-semibold text-primary-container tabular-nums">
                {stats.total}
              </p>
            </Card>
            <Card padding="sm">
              <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
                Arrived
              </p>
              <p className="mt-1 font-mono text-[20px] font-semibold text-primary-container tabular-nums">
                {stats.arrived}
              </p>
            </Card>
            <Card padding="sm">
              <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
                Waiting (Serial)
              </p>
              <p className="mt-1 font-mono text-[20px] font-semibold text-secondary tabular-nums">
                {stats.waitingWithSerial}
              </p>
            </Card>
            <Card padding="sm">
              <p className="font-label text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">
                Completed
              </p>
              <p className="mt-1 font-mono text-[20px] font-semibold text-primary-container tabular-nums">
                {stats.completed}
              </p>
            </Card>
          </div>

          {/* Table Filters */}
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
                placeholder="Search ref, patient name, or phone…"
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
                  ...(Object.keys(QUEUE_STATUS_LABELS) as QueueStatus[]).map(
                    (k) => ({ value: k, label: QUEUE_STATUS_LABELS[k] }),
                  ),
                ]}
              />
            </div>
          </div>

          {/* Queue Register Table */}
          <div className="rounded-[8px] border border-outline-variant bg-surface-lowest overflow-hidden">
            <div className="flex items-center justify-between border-b border-outline-variant px-4 py-2.5 text-[12px] text-on-surface-variant bg-surface-low/50">
              <span>
                {activeSession.doctors?.full_name ?? "Doctor"} ·{" "}
                {formatClinicalDate(activeSession.session_date)} · Session starts{" "}
                <strong className="font-mono text-primary-container">
                  {activeSession.start_time.slice(0, 5)} IST
                </strong>
              </span>
              <span className="font-mono">
                Last serial: #{activeSession.next_serial_no}
              </span>
            </div>

            {filteredAppointments.length === 0 ? (
              <p className="p-8 text-center text-[13px] text-on-surface-variant">
                No appointments match the current filter for this session.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-outline-variant bg-surface-low text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                    <tr>
                      <th className="px-4 py-2.5">Serial #</th>
                      <th className="px-4 py-2.5">Reference</th>
                      <th className="px-4 py-2.5">Patient</th>
                      <th className="px-4 py-2.5">Source</th>
                      <th className="px-4 py-2.5">Payment</th>
                      <th className="px-4 py-2.5">Queue Status</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/70">
                    {filteredAppointments.map((row) => {
                      const isTerminal =
                        row.queue_status === "completed" ||
                        row.queue_status === "cancelled" ||
                        row.queue_status === "no_show";
                      const canIssueSerial =
                        !isTerminal &&
                        row.serial_no === null &&
                        Boolean(row.arrived_at) &&
                        row.payment_status === "paid";

                      return (
                        <tr key={row.id} className="hover:bg-surface-low/40">
                          <td className="px-4 py-3 font-mono text-[14px] font-semibold text-primary-container tabular-nums">
                            {row.serial_no !== null ? `#${row.serial_no}` : "—"}
                          </td>
                          <td className="px-4 py-3 font-mono text-[12px] text-on-surface-variant whitespace-nowrap">
                            {row.appointment_ref}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-primary-container">
                              {row.patients?.full_name ?? "Patient"}
                            </p>
                            <p className="font-mono text-[11px] text-on-surface-variant">
                              {row.patients?.phone ?? "—"}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              tone={row.booking_source === "online" ? "neutral" : "primary"}
                            >
                              {row.booking_source === "online" ? "Online" : "Walk-in"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="space-y-0.5">
                              <Badge
                                tone={
                                  row.payment_status === "paid"
                                    ? "success"
                                    : "warning"
                                }
                              >
                                {row.payment_status === "paid"
                                  ? `Paid${row.payment_method ? ` (${row.payment_method})` : ""}`
                                  : "Pay at Centre"}
                              </Badge>
                              <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                {formatINR(Number(row.total_amount))}
                              </p>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={QUEUE_STATUS_TONES[row.queue_status]}>
                              {QUEUE_STATUS_LABELS[row.queue_status]}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {!isTerminal && !row.arrived_at ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === row.id}
                                  onClick={() => void handleConfirmArrival(row)}
                                >
                                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  Arrive
                                </Button>
                              ) : null}

                              {!isTerminal && row.payment_status !== "paid" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === row.id}
                                  onClick={() => {
                                    setPaymentTarget(row);
                                    setPaymentMethod("cash");
                                    setPaymentRef("");
                                  }}
                                >
                                  <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                                  Verify Paid
                                </Button>
                              ) : null}

                              {!isTerminal && row.serial_no === null ? (
                                <Button
                                  size="sm"
                                  disabled={!canIssueSerial || busyId === row.id}
                                  title={
                                    canIssueSerial
                                      ? "Assign next queue serial number"
                                      : "Requires both arrival confirmation and verified payment"
                                  }
                                  onClick={() => void handleIssueSerial(row)}
                                >
                                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                                  Issue Serial
                                </Button>
                              ) : null}

                              {row.queue_status === "waiting" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === row.id}
                                  onClick={() =>
                                    void handleTransition(row, "in_consultation")
                                  }
                                >
                                  Call In
                                </Button>
                              ) : null}

                              {row.queue_status === "in_consultation" ? (
                                <Button
                                  size="sm"
                                  disabled={busyId === row.id}
                                  onClick={() =>
                                    void handleTransition(row, "completed")
                                  }
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Complete
                                </Button>
                              ) : null}

                              {!isTerminal && row.queue_status !== "in_consultation" ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-error hover:text-error"
                                  disabled={busyId === row.id}
                                  onClick={() => setCancelTarget(row)}
                                >
                                  Cancel
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Walk-in Modal */}
      <AdminModal
        open={walkinOpen}
        title="Register Walk-in Patient"
        maxWidthClass="max-w-lg"
        onClose={() => setWalkinOpen(false)}
      >
        <form
          onSubmit={walkinForm.handleSubmit(handleWalkinSubmit)}
          className="space-y-4"
        >
          <p className="text-[13px] text-on-surface-variant">
            Walk-in registrations share the same session capacity as online
            bookings. Serial number is assigned after arrival and payment
            confirmation.
          </p>
          <FormSection title="Patient Information">
            <Input
              label="Full Name"
              required
              error={walkinForm.formState.errors.full_name?.message}
              {...walkinForm.register("full_name")}
            />
            <Input
              label="Mobile Number"
              required
              placeholder="9876543210"
              error={walkinForm.formState.errors.phone?.message}
              {...walkinForm.register("phone")}
            />
            <Input
              label="Email (optional)"
              type="email"
              error={walkinForm.formState.errors.email?.message}
              {...walkinForm.register("email")}
            />
            <Input
              label="Date of Birth (optional)"
              type="date"
              {...walkinForm.register("date_of_birth")}
            />
            <Select
              label="Gender (optional)"
              options={[
                { value: "", label: "Select…" },
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
                { value: "other", label: "Other" },
                { value: "prefer_not_to_say", label: "Prefer not to say" },
              ]}
              {...walkinForm.register("gender")}
            />
            <div className="sm:col-span-2">
              <Textarea
                label="Reason for Visit (optional)"
                rows={2}
                {...walkinForm.register("chief_complaint")}
              />
            </div>
          </FormSection>
          <FormActions
            submitLabel="Register Walk-in"
            isSubmitting={walkinForm.formState.isSubmitting}
            onCancel={() => setWalkinOpen(false)}
          />
        </form>
      </AdminModal>

      {/* Verify Payment Modal */}
      <AdminModal
        open={Boolean(paymentTarget)}
        title="Verify Clinic Payment"
        maxWidthClass="max-w-md"
        onClose={() => setPaymentTarget(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleVerifyPayment();
          }}
          className="space-y-4"
        >
          <p className="text-[13px] text-on-surface-variant">
            Confirm payment received for{" "}
            <strong className="text-primary-container">
              {paymentTarget?.patients?.full_name ?? paymentTarget?.appointment_ref}
            </strong>{" "}
            (
            <span className="font-mono font-semibold text-primary-container">
              {formatINR(Number(paymentTarget?.total_amount ?? 0))}
            </span>
            ).
          </p>
          <Select
            label="Payment Method"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            options={[
              { value: "cash", label: "Cash" },
              { value: "upi", label: "UPI" },
              { value: "card", label: "Card" },
              { value: "bank_transfer", label: "Bank Transfer" },
              { value: "online", label: "Online" },
            ]}
          />
          <Input
            label="Receipt / UPI Reference (optional)"
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
            placeholder="e.g., UPI transaction ID"
          />
          <FormActions
            submitLabel="Mark Paid"
            isSubmitting={Boolean(busyId && paymentTarget?.id === busyId)}
            onCancel={() => setPaymentTarget(null)}
          />
        </form>
      </AdminModal>

      {/* Cancel Appointment Confirm */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this appointment?"
        description={`Cancelling ${cancelTarget?.appointment_ref ?? ""} will release its seat back into the shared session capacity.`}
        confirmLabel="Cancel Appointment"
        destructive
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) {
            void handleTransition(cancelTarget, "cancelled", "Cancelled by admin");
          }
        }}
      />
    </div>
  );
}
