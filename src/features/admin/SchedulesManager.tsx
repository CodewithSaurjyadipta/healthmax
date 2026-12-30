"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Edit3, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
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
import { Input, Select } from "@/components/ui/FormFields";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatClinicalDate, formatClinicalDateTime } from "@/lib/utils/format";

const WEEKDAYS = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
];

function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDaysISO(baseIso: string, days: number): string {
  const parts = baseIso.split("-").map(Number);
  const y = parts[0] ?? 2027;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

interface TemplateFormValues {
  day_of_week: string;
  start_time: string;
  max_bookings: string;
  effective_from: string;
  effective_to: string;
  is_active: string;
  notes: string;
}

interface SessionFormValues {
  session_date: string;
  start_time: string;
  max_bookings: string;
  notes: string;
}

interface GenerateFormValues {
  from_date: string;
  to_date: string;
}

interface LeaveFormValues {
  starts_at: string;
  ends_at: string;
  reason: string;
}

interface SessionRow {
  id: string;
  doctor_id: string;
  branch_id: string;
  template_id: string | null;
  session_date: string;
  start_time: string;
  max_bookings: number;
  booked_count: number;
  next_serial_no: number;
  status: "scheduled" | "cancelled" | "completed";
  cancellation_reason: string | null;
  notes: string | null;
}

interface TemplateRow {
  id: string;
  doctor_id: string;
  branch_id: string;
  day_of_week: number;
  start_time: string;
  max_bookings: number;
  is_active: boolean;
  effective_from: string;
  effective_to: string | null;
  notes: string | null;
}

export function SchedulesManager() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [doctorId, setDoctorId] = useState("");
  const [branchId, setBranchId] = useState("");

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 4]);
  const [extending, setExtending] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateRow | null>(
    null,
  );
  const [deleteTemplateTarget, setDeleteTemplateTarget] =
    useState<TemplateRow | null>(null);

  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionRow | null>(null);
  const [cancelSessionTarget, setCancelSessionTarget] =
    useState<SessionRow | null>(null);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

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

  const branchesQuery = useQuery({
    queryKey: ["admin", "branches_simple"],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("branches")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const activeDoctorId = doctorId || doctorsQuery.data?.[0]?.id || "";
  const activeBranchId = branchId || branchesQuery.data?.[0]?.id || "";

  const templatesQuery = useQuery({
    queryKey: ["admin", "doctor_session_templates", activeDoctorId, activeBranchId],
    enabled: Boolean(activeDoctorId && activeBranchId),
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctor_session_templates")
        .select("*")
        .eq("doctor_id", activeDoctorId)
        .eq("branch_id", activeBranchId)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return (data ?? []) as TemplateRow[];
    },
  });

  const sessionsQuery = useQuery({
    queryKey: ["admin", "doctor_sessions", activeDoctorId, activeBranchId],
    enabled: Boolean(activeDoctorId && activeBranchId),
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctor_sessions")
        .select("*")
        .eq("doctor_id", activeDoctorId)
        .eq("branch_id", activeBranchId)
        .gte("session_date", todayIST())
        .order("session_date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return (data ?? []) as SessionRow[];
    },
  });

  const leavesQuery = useQuery({
    queryKey: ["admin", "doctor_leaves", activeDoctorId],
    enabled: Boolean(activeDoctorId),
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctor_leaves")
        .select("*")
        .eq("doctor_id", activeDoctorId)
        .order("starts_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const templateForm = useForm<TemplateFormValues>({
    defaultValues: {
      day_of_week: "4",
      start_time: "17:00",
      max_bookings: "25",
      effective_from: todayIST(),
      effective_to: "",
      is_active: "true",
      notes: "",
    },
  });

  const sessionForm = useForm<SessionFormValues>({
    defaultValues: {
      session_date: todayIST(),
      start_time: "17:00",
      max_bookings: "25",
      notes: "",
    },
  });

  const generateForm = useForm<GenerateFormValues>({
    defaultValues: {
      from_date: todayIST(),
      to_date: addDaysISO(todayIST(), 30),
    },
  });

  const leaveForm = useForm<LeaveFormValues>({
    defaultValues: { starts_at: "", ends_at: "", reason: "" },
  });

  function openNewTemplate() {
    setEditingTemplate(null);
    setSelectedDays([1, 4]);
    templateForm.reset({
      day_of_week: "4",
      start_time: "17:00",
      max_bookings: "25",
      effective_from: todayIST(),
      effective_to: "",
      is_active: "true",
      notes: "",
    });
    setTemplateModalOpen(true);
  }

  function openEditTemplate(tpl: TemplateRow) {
    setEditingTemplate(tpl);
    setSelectedDays([tpl.day_of_week]);
    templateForm.reset({
      day_of_week: String(tpl.day_of_week),
      start_time: tpl.start_time.slice(0, 5),
      max_bookings: String(tpl.max_bookings),
      effective_from: tpl.effective_from,
      effective_to: tpl.effective_to ?? "",
      is_active: tpl.is_active ? "true" : "false",
      notes: tpl.notes ?? "",
    });
    setTemplateModalOpen(true);
  }

  function toggleWeekday(day: number) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  async function autoGenerateNext30Days() {
    if (!activeDoctorId || !activeBranchId) return 0;
    const from = todayIST();
    const to = addDaysISO(from, 30);
    const { data, error } = await getSupabaseBrowserClient().rpc(
      "generate_doctor_sessions",
      {
        p_from_date: from,
        p_to_date: to,
        p_doctor_id: activeDoctorId,
        p_branch_id: activeBranchId,
      },
    );
    if (error) return 0;
    return Number(data ?? 0);
  }

  async function quickExtend30Days() {
    if (!activeDoctorId || !activeBranchId || extending) return;
    setExtending(true);
    try {
      const from = todayIST();
      const to = addDaysISO(from, 30);
      const { data, error } = await getSupabaseBrowserClient().rpc(
        "generate_doctor_sessions",
        {
          p_from_date: from,
          p_to_date: to,
          p_doctor_id: activeDoctorId,
          p_branch_id: activeBranchId,
        },
      );
      if (error) {
        notify("error", "Could not extend schedule", error.message);
        return;
      }
      notify(
        "success",
        `Opened ${data ?? 0} new date${data === 1 ? "" : "s"}`,
        "Existing dates and approved leaves were skipped automatically.",
      );
      await qc.invalidateQueries({ queryKey: ["admin", "doctor_sessions"] });
    } finally {
      setExtending(false);
    }
  }

  async function reopenSession(session: SessionRow) {
    const { error } = await getSupabaseBrowserClient()
      .from("doctor_sessions")
      .update({ status: "scheduled", cancellation_reason: null })
      .eq("id", session.id);
    if (error) {
      notify("error", "Could not reopen session", error.message);
      return;
    }
    notify("success", "Session reopened for bookings");
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_sessions"] });
  }

  async function saveTemplate(values: TemplateFormValues) {
    if (!activeDoctorId || !activeBranchId) return;
    const daysToSave = editingTemplate ? [Number(values.day_of_week)] : selectedDays;
    if (daysToSave.length === 0) {
      notify("error", "Select at least one day", "Pick one or more weekdays for this session.");
      return;
    }

    const client = getSupabaseBrowserClient();
    const basePayload = {
      doctor_id: activeDoctorId,
      branch_id: activeBranchId,
      start_time: values.start_time,
      max_bookings: Math.max(1, Number(values.max_bookings) || 1),
      effective_from: values.effective_from || todayIST(),
      effective_to: values.effective_to || null,
      is_active: values.is_active === "true",
      notes: values.notes.trim() || null,
    };

    if (editingTemplate) {
      const { error } = await client
        .from("doctor_session_templates")
        .update({ ...basePayload, day_of_week: daysToSave[0] })
        .eq("id", editingTemplate.id);
      if (error) {
        notify("error", "Could not save session", error.message);
        return;
      }
    } else {
      const rows = daysToSave.map((day) => ({
        ...basePayload,
        day_of_week: day,
      }));
      const { error } = await client
        .from("doctor_session_templates")
        .upsert(rows, { onConflict: "doctor_id,branch_id,day_of_week,start_time" });
      if (error) {
        notify("error", "Could not save weekly sessions", error.message);
        return;
      }
    }

    const createdCount = await autoGenerateNext30Days();
    notify(
      "success",
      editingTemplate
        ? "Weekly session updated"
        : `Saved ${daysToSave.length} weekly day${daysToSave.length === 1 ? "" : "s"}`,
      createdCount > 0
        ? `Automatically opened ${createdCount} bookable date${createdCount === 1 ? "" : "s"} for the next 30 days.`
        : "Upcoming dates are already up to date.",
    );
    setTemplateModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_session_templates"] });
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_sessions"] });
  }

  async function confirmDeleteTemplate() {
    if (!deleteTemplateTarget) return;
    const { error } = await getSupabaseBrowserClient()
      .from("doctor_session_templates")
      .delete()
      .eq("id", deleteTemplateTarget.id);
    if (error) {
      notify("error", "Delete failed", error.message);
      return;
    }
    notify("success", "Session template deleted");
    setDeleteTemplateTarget(null);
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_session_templates"] });
  }

  async function handleGenerateSessions(values: GenerateFormValues) {
    if (!activeDoctorId || !activeBranchId) return;
    const { data, error } = await getSupabaseBrowserClient().rpc(
      "generate_doctor_sessions",
      {
        p_from_date: values.from_date,
        p_to_date: values.to_date,
        p_doctor_id: activeDoctorId,
        p_branch_id: activeBranchId,
      },
    );
    if (error) {
      notify("error", "Session generation failed", error.message);
      return;
    }
    notify(
      "success",
      `Generated ${data ?? 0} consultation session${data === 1 ? "" : "s"}`,
      "Duplicates, closed exceptions, and approved leave periods were skipped.",
    );
    setGenerateModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_sessions"] });
  }

  function openNewSession() {
    setEditingSession(null);
    sessionForm.reset({
      session_date: todayIST(),
      start_time: "17:00",
      max_bookings: "25",
      notes: "",
    });
    setSessionModalOpen(true);
  }

  function openEditSession(session: SessionRow) {
    setEditingSession(session);
    sessionForm.reset({
      session_date: session.session_date,
      start_time: session.start_time.slice(0, 5),
      max_bookings: String(session.max_bookings),
      notes: session.notes ?? "",
    });
    setSessionModalOpen(true);
  }

  async function saveSession(values: SessionFormValues) {
    if (!activeDoctorId || !activeBranchId) return;
    const maxBookings = Math.max(1, Number(values.max_bookings) || 1);
    if (editingSession && maxBookings < editingSession.booked_count) {
      notify(
        "error",
        "Invalid capacity",
        `Maximum bookings cannot be less than the ${editingSession.booked_count} already registered patients.`,
      );
      return;
    }

    const client = getSupabaseBrowserClient();
    const { error } = editingSession
      ? await client
          .from("doctor_sessions")
          .update({
            start_time: values.start_time,
            max_bookings: maxBookings,
            notes: values.notes.trim() || null,
          })
          .eq("id", editingSession.id)
      : await client.from("doctor_sessions").insert({
          doctor_id: activeDoctorId,
          branch_id: activeBranchId,
          session_date: values.session_date,
          start_time: values.start_time,
          max_bookings: maxBookings,
          notes: values.notes.trim() || null,
          status: "scheduled",
        });

    if (error) {
      notify("error", "Could not save consultation session", error.message);
      return;
    }

    notify(
      "success",
      editingSession ? "Consultation session updated" : "Exceptional session added",
    );
    setSessionModalOpen(false);
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_sessions"] });
  }

  async function confirmCancelSession() {
    if (!cancelSessionTarget) return;
    const { error } = await getSupabaseBrowserClient()
      .from("doctor_sessions")
      .update({
        status: "cancelled",
        cancellation_reason: "Cancelled by administrator",
      })
      .eq("id", cancelSessionTarget.id);
    if (error) {
      notify("error", "Cancel failed", error.message);
      return;
    }
    notify(
      "success",
      "Session cancelled",
      "New bookings are blocked. Existing registrations remain visible in the queue register for patient notification.",
    );
    setCancelSessionTarget(null);
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_sessions"] });
  }

  async function addLeave(values: LeaveFormValues) {
    if (!activeDoctorId) return;
    const { error } = await getSupabaseBrowserClient()
      .from("doctor_leaves")
      .insert({
        doctor_id: activeDoctorId,
        branch_id: activeBranchId || null,
        starts_at: new Date(`${values.starts_at}+05:30`).toISOString(),
        ends_at: new Date(`${values.ends_at}+05:30`).toISOString(),
        reason: values.reason.trim() || null,
        status: "approved",
      });
    if (error) {
      notify("error", "Could not add leave", error.message);
      return;
    }
    notify("success", "Doctor leave recorded (IST)");
    setLeaveModalOpen(false);
    leaveForm.reset();
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_leaves"] });
  }

  async function deleteLeave(id: string) {
    const { error } = await getSupabaseBrowserClient()
      .from("doctor_leaves")
      .delete()
      .eq("id", id);
    if (error) {
      notify("error", "Delete failed", error.message);
      return;
    }
    notify("success", "Leave removed");
    await qc.invalidateQueries({ queryKey: ["admin", "doctor_leaves"] });
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Doctor Sessions & Schedules"
        description="Configure recurring consultation sessions, generate dated occurrences, and manage clinic capacity (timezone: Asia/Kolkata)."
        actions={
          activeDoctorId && activeBranchId ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLeaveModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Leave
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={extending}
                onClick={() => void quickExtend30Days()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {extending ? "Opening…" : "Open Next 30 Days"}
              </Button>
              <Button variant="outline" size="sm" onClick={openNewSession}>
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Add One-Off Date
              </Button>
              <Button size="sm" onClick={openNewTemplate}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Weekly Session
              </Button>
            </>
          ) : null
        }
      />

      {!activeDoctorId || !activeBranchId ? (
        <EmptyState
          title="Add a doctor and a branch first"
          description="Consultation session templates and dated sessions require at least one active doctor and one active branch."
        />
      ) : (
        <>
          <Card padding="sm" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Doctor"
              value={activeDoctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              options={(doctorsQuery.data ?? []).map((d) => ({
                value: d.id,
                label: d.full_name,
              }))}
            />
            <Select
              label="Branch"
              value={activeBranchId}
              onChange={(e) => setBranchId(e.target.value)}
              options={(branchesQuery.data ?? []).map((b) => ({
                value: b.id,
                label: b.name,
              }))}
            />
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Recurring Templates */}
            <section className="rounded-[8px] border border-outline-variant bg-surface-lowest">
              <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3">
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-primary-container">
                    Recurring Session Templates (IST)
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    Start time marks when the consultation session opens (no per-patient time slots).
                  </p>
                </div>
              </div>
              {(templatesQuery.data?.length ?? 0) === 0 ? (
                <p className="p-6 text-center text-[13px] text-on-surface-variant">
                  No recurring session templates configured yet.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant/70 text-[13px]">
                  {templatesQuery.data!.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-primary-container">
                            {WEEKDAYS[t.day_of_week]?.label ?? `Day ${t.day_of_week}`}
                          </span>
                          <Badge tone={t.is_active ? "secondary" : "neutral"}>
                            {t.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <p className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                          Starts {t.start_time.slice(0, 5)} · Max {t.max_bookings} bookings
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          Effective {formatClinicalDate(t.effective_from)}
                          {t.effective_to
                            ? ` → ${formatClinicalDate(t.effective_to)}`
                            : " onwards"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditTemplate(t)}
                          aria-label="Edit template"
                          className="rounded-[4px] p-1.5 text-on-surface-variant hover:bg-surface-low hover:text-primary-container cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTemplateTarget(t)}
                          aria-label="Delete template"
                          className="rounded-[4px] p-1.5 text-on-surface-variant hover:bg-error-container hover:text-error cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Doctor Leaves */}
            <section className="rounded-[8px] border border-outline-variant bg-surface-lowest">
              <div className="border-b border-outline-variant px-4 py-3">
                <h2 className="font-display text-[15px] font-semibold text-primary-container">
                  Doctor Leave &amp; Unavailable Windows
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Approved leaves are automatically skipped during session generation.
                </p>
              </div>
              {(leavesQuery.data?.length ?? 0) === 0 ? (
                <p className="p-6 text-center text-[13px] text-on-surface-variant">
                  No leave periods recorded for this doctor.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant/70 text-[13px]">
                  {leavesQuery.data!.map((lv) => (
                    <li
                      key={lv.id}
                      className="flex items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[12px] text-primary-container tabular-nums">
                          {formatClinicalDateTime(lv.starts_at)} →{" "}
                          {formatClinicalDateTime(lv.ends_at)}
                        </p>
                        {lv.reason ? (
                          <p className="text-[12px] text-on-surface-variant">
                            {lv.reason}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteLeave(lv.id)}
                        aria-label="Delete leave"
                        className="rounded-[4px] p-1.5 text-on-surface-variant hover:bg-error-container hover:text-error cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Upcoming Dated Sessions */}
          <section className="rounded-[8px] border border-outline-variant bg-surface-lowest overflow-hidden">
            <div className="border-b border-outline-variant px-4 py-3">
              <h2 className="font-display text-[15px] font-semibold text-primary-container">
                Upcoming Dated Consultation Sessions
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Online bookings and clinic walk-ins share each session&apos;s maximum booking capacity.
              </p>
            </div>
            {(sessionsQuery.data?.length ?? 0) === 0 ? (
              <p className="p-6 text-center text-[13px] text-on-surface-variant">
                No upcoming consultation sessions found. Click{" "}
                <strong className="font-medium text-primary-container">
                  Generate Sessions
                </strong>{" "}
                to create dated occurrences from your recurring templates.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-outline-variant bg-surface-low text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Starts (IST)</th>
                      <th className="px-4 py-2.5">Capacity</th>
                      <th className="px-4 py-2.5">Serials Issued</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/70">
                    {sessionsQuery.data!.map((s) => {
                      const remaining = Math.max(s.max_bookings - s.booked_count, 0);
                      return (
                        <tr key={s.id} className="hover:bg-surface-low/40">
                          <td className="px-4 py-2.5 font-medium text-primary-container whitespace-nowrap">
                            {formatClinicalDate(s.session_date)}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums whitespace-nowrap">
                            {s.start_time.slice(0, 5)}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums whitespace-nowrap">
                            {s.booked_count} / {s.max_bookings}{" "}
                            <span className="text-on-surface-variant font-sans">
                              ({remaining} left)
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[12px] tabular-nums">
                            {s.next_serial_no}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge
                              tone={
                                s.status === "scheduled"
                                  ? remaining === 0
                                    ? "warning"
                                    : "secondary"
                                  : s.status === "cancelled"
                                    ? "error"
                                    : "neutral"
                              }
                            >
                              {s.status === "scheduled" && remaining === 0
                                ? "Full"
                                : s.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditSession(s)}
                              >
                                Edit
                              </Button>
                              {s.status === "scheduled" ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-error hover:text-error"
                                  onClick={() => setCancelSessionTarget(s)}
                                >
                                  Mark Closed
                                </Button>
                              ) : s.status === "cancelled" ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-secondary hover:text-secondary"
                                  onClick={() => void reopenSession(s)}
                                >
                                  Reopen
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
          </section>
        </>
      )}

      {/* Template Modal */}
      <AdminModal
        open={templateModalOpen}
        title={
          editingTemplate
            ? "Edit Recurring Session Template"
            : "Add Recurring Session Template"
        }
        maxWidthClass="max-w-lg"
        onClose={() => setTemplateModalOpen(false)}
      >
        <form
          onSubmit={templateForm.handleSubmit(saveTemplate)}
          className="space-y-4"
        >
          <FormSection
            title="Weekly Session (Asia/Kolkata)"
            description="Saving automatically opens bookable dates for the next 30 days."
          >
            {editingTemplate ? (
              <Select
                label="Day of Week"
                options={WEEKDAYS}
                {...templateForm.register("day_of_week")}
              />
            ) : (
              <div className="sm:col-span-2 space-y-1.5">
                <p className="font-label text-[13px] font-medium text-on-surface">
                  Select Days <span className="text-error">*</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((wd) => {
                    const dayNum = Number(wd.value);
                    const active = selectedDays.includes(dayNum);
                    return (
                      <button
                        key={wd.value}
                        type="button"
                        onClick={() => toggleWeekday(dayNum)}
                        className={
                          active
                            ? "rounded-[6px] border border-primary bg-primary px-3 py-1.5 font-label text-[12px] font-medium text-on-primary cursor-pointer"
                            : "rounded-[6px] border border-outline-variant bg-surface-lowest px-3 py-1.5 font-label text-[12px] font-medium text-on-surface hover:bg-surface-low cursor-pointer"
                        }
                      >
                        {wd.label.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <Input
              label="Session Start Time"
              type="time"
              required
              {...templateForm.register("start_time", { required: true })}
            />
            <Input
              label="Maximum Bookings"
              type="number"
              min="1"
              max="500"
              required
              {...templateForm.register("max_bookings", { required: true })}
            />
            <Select
              label="Status"
              options={[
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ]}
              {...templateForm.register("is_active")}
            />
            <Input
              label="Effective From"
              type="date"
              required
              {...templateForm.register("effective_from", { required: true })}
            />
            <Input
              label="Effective To (optional)"
              type="date"
              {...templateForm.register("effective_to")}
            />
            <div className="sm:col-span-2">
              <Input
                label="Notes (optional)"
                placeholder="e.g., Evening OPD session"
                {...templateForm.register("notes")}
              />
            </div>
          </FormSection>
          <FormActions
            submitLabel={editingTemplate ? "Save & Update Dates" : "Save & Open Next 30 Days"}
            isSubmitting={templateForm.formState.isSubmitting}
            onCancel={() => setTemplateModalOpen(false)}
          />
        </form>
      </AdminModal>

      {/* Generate Sessions Modal */}
      <AdminModal
        open={generateModalOpen}
        title="Generate Dated Consultation Sessions"
        maxWidthClass="max-w-md"
        onClose={() => setGenerateModalOpen(false)}
      >
        <form
          onSubmit={generateForm.handleSubmit(handleGenerateSessions)}
          className="space-y-4"
        >
          <p className="text-[13px] text-on-surface-variant">
            Creates actual dated sessions from active templates for the selected
            doctor and branch. Existing sessions, closed exceptions, and
            approved leave windows are skipped automatically.
          </p>
          <FormSection title="Booking Window">
            <Input
              label="From Date"
              type="date"
              required
              {...generateForm.register("from_date", { required: true })}
            />
            <Input
              label="To Date"
              type="date"
              required
              {...generateForm.register("to_date", { required: true })}
            />
          </FormSection>
          <FormActions
            submitLabel="Generate Sessions"
            isSubmitting={generateForm.formState.isSubmitting}
            onCancel={() => setGenerateModalOpen(false)}
          />
        </form>
      </AdminModal>

      {/* Add / Edit Single Session Modal */}
      <AdminModal
        open={sessionModalOpen}
        title={
          editingSession
            ? "Edit Consultation Session"
            : "Add Exceptional Consultation Session"
        }
        maxWidthClass="max-w-md"
        onClose={() => setSessionModalOpen(false)}
      >
        <form
          onSubmit={sessionForm.handleSubmit(saveSession)}
          className="space-y-4"
        >
          {editingSession && editingSession.booked_count > 0 ? (
            <div className="rounded-[6px] border border-outline-variant bg-surface-low px-3 py-2 text-[12px] text-on-surface-variant">
              This session already has{" "}
              <strong className="font-semibold text-primary-container">
                {editingSession.booked_count}
              </strong>{" "}
              registered patient(s). Existing bookings are preserved; please
              inform patients if the session start time changes.
            </div>
          ) : null}
          <FormSection title="Session Details (IST)">
            <Input
              label="Session Date"
              type="date"
              required
              disabled={Boolean(editingSession)}
              {...sessionForm.register("session_date", { required: true })}
            />
            <Input
              label="Session Start Time"
              type="time"
              required
              {...sessionForm.register("start_time", { required: true })}
            />
            <Input
              label="Maximum Bookings"
              type="number"
              min={editingSession ? String(Math.max(1, editingSession.booked_count)) : "1"}
              max="500"
              required
              {...sessionForm.register("max_bookings", { required: true })}
            />
            <Input
              label="Notes (optional)"
              {...sessionForm.register("notes")}
            />
          </FormSection>
          <FormActions
            submitLabel={editingSession ? "Save Changes" : "Create Session"}
            isSubmitting={sessionForm.formState.isSubmitting}
            onCancel={() => setSessionModalOpen(false)}
          />
        </form>
      </AdminModal>

      {/* Leave Modal */}
      <AdminModal
        open={leaveModalOpen}
        title="Add Doctor Leave"
        maxWidthClass="max-w-lg"
        onClose={() => setLeaveModalOpen(false)}
      >
        <form onSubmit={leaveForm.handleSubmit(addLeave)} className="space-y-4">
          <FormSection title="Unavailable Period (IST)">
            <Input
              label="Start (Date & Time)"
              type="datetime-local"
              required
              {...leaveForm.register("starts_at", { required: true })}
            />
            <Input
              label="End (Date & Time)"
              type="datetime-local"
              required
              {...leaveForm.register("ends_at", { required: true })}
            />
            <div className="sm:col-span-2">
              <Input
                label="Reason (optional)"
                {...leaveForm.register("reason")}
              />
            </div>
          </FormSection>
          <FormActions
            submitLabel="Record Leave"
            isSubmitting={leaveForm.formState.isSubmitting}
            onCancel={() => setLeaveModalOpen(false)}
          />
        </form>
      </AdminModal>

      {/* Confirm Delete Template */}
      <ConfirmDialog
        open={Boolean(deleteTemplateTarget)}
        title="Delete session template?"
        description="Already generated dated sessions will be kept intact. Future sessions will no longer be generated from this template."
        confirmLabel="Delete Template"
        destructive
        onCancel={() => setDeleteTemplateTarget(null)}
        onConfirm={() => void confirmDeleteTemplate()}
      />

      {/* Confirm Cancel Session */}
      <ConfirmDialog
        open={Boolean(cancelSessionTarget)}
        title="Cancel this consultation session?"
        description={
          cancelSessionTarget && cancelSessionTarget.booked_count > 0
            ? `This session has ${cancelSessionTarget.booked_count} registered patient(s). Cancelling stops new bookings while keeping existing records for reception follow-up.`
            : "This stops new bookings for this dated session."
        }
        confirmLabel="Cancel Session"
        destructive
        onCancel={() => setCancelSessionTarget(null)}
        onConfirm={() => void confirmCancelSession()}
      />
    </div>
  );
}
