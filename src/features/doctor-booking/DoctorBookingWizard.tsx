"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Printer,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { EmptyState, ErrorState } from "@/components/shared/StateViews";
import { PrintableBill } from "@/components/shared/PrintableBill";
import { RazorpayCheckoutButton } from "@/components/shared/RazorpayCheckoutButton";
import { TurnstileWidget } from "@/components/shared/TurnstileWidget";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchPublishedDoctors } from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatClinicalDate, formatINR } from "@/lib/utils/format";
import {
  guestDoctorPatientSchema,
  type GuestDoctorBookingConfirmation,
  type GuestDoctorPatientFormInput,
  type GuestDoctorPatientPayload,
} from "@/lib/validations/doctor-booking";

const STEPS = [
  { num: 1, label: "Doctor" },
  { num: 2, label: "Session Date" },
  { num: 3, label: "Patient" },
  { num: 4, label: "Confirm" },
] as const;

interface PublicSessionRow {
  id: string;
  doctor_id: string;
  branch_id: string;
  session_date: string;
  start_time: string;
  max_bookings: number;
  booked_count: number;
  status: "scheduled" | "cancelled" | "completed";
  branches: {
    id: string;
    name: string;
    address_line: string | null;
  } | null;
}

function formatTime12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.slice(0, 5).split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function DoctorBookingWizard() {
  const searchParams = useSearchParams();
  const initialDoctorId = searchParams.get("doctorId") ?? "";
  const enabled = isSupabaseConfigured();

  const [step, setStep] = useState(initialDoctorId ? 2 : 1);
  const [selectedDoctorId, setSelectedDoctorId] = useState(initialDoctorId);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [patientData, setPatientData] =
    useState<GuestDoctorPatientPayload | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paymentChoice, setPaymentChoice] = useState<"online" | "pay_at_centre">(
    "online",
  );
  const [paidPaymentId, setPaidPaymentId] = useState<string | null>(null);
  const [paidOrderId, setPaidOrderId] = useState<string | null>(null);
  const [paidBankUtr, setPaidBankUtr] = useState<string | null>(null);
  const [paidMethod, setPaidMethod] = useState<string | null>(null);
  const [confirmation, setConfirmation] =
    useState<GuestDoctorBookingConfirmation | null>(null);

  const handleTurnstileToken = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  const doctorsQuery = useQuery({
    queryKey: ["booking", "doctors"],
    queryFn: () => fetchPublishedDoctors(getSupabaseBrowserClient()),
    enabled,
  });

  const activeDoctor =
    (doctorsQuery.data ?? []).find((d) => d.id === selectedDoctorId) ?? null;

  const sessionsQuery = useQuery({
    queryKey: ["booking", "doctor_sessions", selectedDoctorId],
    enabled: enabled && Boolean(selectedDoctorId),
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("doctor_sessions")
        .select(
          "id, doctor_id, branch_id, session_date, start_time, max_bookings, booked_count, status, branches(id, name, address_line)",
        )
        .eq("doctor_id", selectedDoctorId)
        .eq("status", "scheduled")
        .order("session_date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as PublicSessionRow[];
    },
  });

  const availableDates = useMemo(() => {
    const unique = new Set<string>();
    for (const s of sessionsQuery.data ?? []) {
      unique.add(s.session_date);
    }
    return Array.from(unique).sort();
  }, [sessionsQuery.data]);

  const activeDate = selectedDate || availableDates[0] || "";

  const sessionsForDate = useMemo(
    () => (sessionsQuery.data ?? []).filter((s) => s.session_date === activeDate),
    [sessionsQuery.data, activeDate],
  );

  const chosenSession =
    (sessionsQuery.data ?? []).find((s) => s.id === selectedSessionId) ?? null;

  const patientForm = useForm<
    GuestDoctorPatientFormInput,
    unknown,
    GuestDoctorPatientPayload
  >({
    resolver: zodResolver(guestDoctorPatientSchema),
    defaultValues: {
      full_name: "",
      phone: "",
      email: "",
      date_of_birth: "",
      gender: "",
      chief_complaint: "",
    },
  });

  function getOrCreateIdempotencyKey(fingerprint: string): string {
    const keyName = "hm_doc_idempotency_key";
    const fpName = "hm_doc_idempotency_fp";
    const existingKey = window.sessionStorage.getItem(keyName);
    const existingFp = window.sessionStorage.getItem(fpName);

    if (existingKey && existingFp === fingerprint) {
      return existingKey;
    }

    const fresh = crypto.randomUUID();
    window.sessionStorage.setItem(keyName, fresh);
    window.sessionStorage.setItem(fpName, fingerprint);
    return fresh;
  }

  function clearIdempotencyKey() {
    window.sessionStorage.removeItem("hm_doc_idempotency_key");
    window.sessionStorage.removeItem("hm_doc_idempotency_fp");
  }

  async function handleConfirmBooking() {
    if (!patientData || !chosenSession || isSubmitting) return;

    if (!turnstileToken) {
      setSubmitError("Please complete the security verification challenge first.");
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);

    const requestBody = {
      session_id: chosenSession.id,
      full_name: patientData.full_name,
      phone: patientData.phone,
      email: patientData.email ?? null,
      date_of_birth: patientData.date_of_birth ?? null,
      gender: patientData.gender ?? null,
      chief_complaint: patientData.chief_complaint ?? null,
    };

    const idempotencyKey = getOrCreateIdempotencyKey(JSON.stringify(requestBody));

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.functions.invoke(
        "create-guest-doctor-booking",
        {
          body: {
            ...requestBody,
            idempotency_key: idempotencyKey,
            turnstile_token: turnstileToken,
          },
        },
      );

      if (error) {
        setSubmitError(
          error.message ||
            "Could not complete your appointment registration. Please try again.",
        );
        setTurnstileResetSignal((prev) => prev + 1);
        return;
      }

      if (data && typeof data === "object" && "error" in data) {
        setSubmitError(String((data as { error: unknown }).error));
        setTurnstileResetSignal((prev) => prev + 1);
        return;
      }

      clearIdempotencyKey();
      setConfirmation(data as GuestDoctorBookingConfirmation);
    } catch {
      setSubmitError(
        "Network error or timeout. Retrying will safely reuse the same request key so you will not be double-booked.",
      );
      setTurnstileResetSignal((prev) => prev + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Printable Confirmation View
  if (confirmation) {
    const feeInr = Number(confirmation.consultation_fee_inr);
    const isAwaitingOnlinePayment =
      paymentChoice === "online" &&
      confirmation.payment_status !== "paid" &&
      feeInr > 0;
    return (
      <>
        <PrintableBill
          billNumber={`HM/2026-27/${confirmation.appointment_ref}`}
          bookingRef={confirmation.appointment_ref}
          bookingType="doctor"
          branchName={confirmation.branch_name}
          patientName={confirmation.patient_name}
          patientPhone={patientData?.phone ?? confirmation.patient_phone_masked}
          paymentStatus={confirmation.payment_status}
          paymentMethodLabel={
            confirmation.payment_status === "paid"
              ? `Online (Cashfree${paidMethod ? ` · ${paidMethod.toUpperCase()}` : ""})`
              : "Pay at Clinic Reception"
          }
          razorpayPaymentId={paidPaymentId}
          razorpayOrderId={paidOrderId}
          bankUtr={paidBankUtr}
          items={[
            {
              description: `Consultation — ${confirmation.doctor_name}${
                confirmation.speciality_name
                  ? ` (${confirmation.speciality_name})`
                  : ""
              } · ${formatClinicalDate(confirmation.session_date)} ${formatTime12Hour(confirmation.session_start_time)} IST`,
              sacCode: "999312",
              quantity: 1,
              unitPriceInr: feeInr > 0 ? feeInr : 0,
              gstRatePercent: 0,
            },
          ]}
          notes="Queue serial number is issued at clinic reception upon arrival confirmation and payment."
        />
        <Card padding="lg" className="space-y-6 print:hidden">
        <div className="flex items-start gap-3 border-b border-outline-variant pb-5">
          {isAwaitingOnlinePayment ? (
            <Clock
              className="h-7 w-7 text-warning shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="h-7 w-7 text-success shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div className="space-y-1">
            <h1 className="font-display text-[24px] font-semibold text-primary-container">
              {isAwaitingOnlinePayment
                ? "Payment Pending — Action Required"
                : "Appointment Registration Confirmed"}
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              {isAwaitingOnlinePayment
                ? "Your slot is held temporarily, but online payment has not been completed yet. Retry payment below to confirm your registration."
                : confirmation.payment_status === "paid"
                  ? "Your online payment has been verified and your consultation registration is confirmed."
                  : "Your consultation registration has been recorded. Please keep the reference number below when visiting the clinic reception."}
            </p>
          </div>
        </div>

        <div className="rounded-[8px] border border-outline-variant bg-surface-low p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p className="font-label text-[11px] uppercase tracking-[0.06em] text-on-surface-variant">
              Appointment Reference
            </p>
            <p className="font-mono text-[22px] font-semibold text-primary-container tabular-nums">
              {confirmation.appointment_ref}
            </p>
          </div>
          <Badge
            tone={confirmation.payment_status === "paid" ? "success" : "warning"}
          >
            {confirmation.payment_status === "paid"
              ? "Paid Online · Serial Pending"
              : isAwaitingOnlinePayment
                ? "Payment Pending · Not Paid"
                : "Pay at Clinic · Serial Pending"}
          </Badge>
        </div>

        <div className="rounded-[6px] border border-secondary/30 bg-surface-low px-4 py-3 flex items-start gap-2.5 text-[13px] text-primary-container">
          <Info className="h-4 w-4 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            No queue serial number is assigned online. Your consultation serial
            number will be issued at the <strong>HEALTH MAX</strong> reception
            desk after arrival confirmation and consultation fee payment.
          </p>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px] border-b border-outline-variant pb-5">
          <div>
            <dt className="text-[12px] text-on-surface-variant">Doctor</dt>
            <dd className="font-medium text-primary-container">
              {confirmation.doctor_name}
              {confirmation.speciality_name
                ? ` — ${confirmation.speciality_name}`
                : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-on-surface-variant">Branch</dt>
            <dd className="font-medium text-primary-container">
              {confirmation.branch_name}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-on-surface-variant">Session Date</dt>
            <dd className="font-medium text-primary-container">
              {formatClinicalDate(confirmation.session_date)}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-on-surface-variant">
              Consultation Session Starts
            </dt>
            <dd className="font-mono font-medium text-primary-container">
              {formatTime12Hour(confirmation.session_start_time)} IST
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-on-surface-variant">Patient</dt>
            <dd className="font-medium text-primary-container">
              {confirmation.patient_name} ({confirmation.patient_phone_masked})
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-on-surface-variant">
              {confirmation.payment_status === "paid"
                ? "Consultation Fee (Paid Online)"
                : paymentChoice === "online" &&
                    Number(confirmation.consultation_fee_inr) > 0
                  ? "Consultation Fee (Pay Online)"
                  : "Consultation Fee (Pay at Clinic)"}
            </dt>
            <dd className="font-mono font-semibold text-primary-container tabular-nums">
              {Number(confirmation.consultation_fee_inr) > 0
                ? formatINR(Number(confirmation.consultation_fee_inr))
                : "Confirmed at reception"}
            </dd>
          </div>
        </dl>

        <div className="space-y-3 border-t border-outline-variant pt-4 print:hidden">
          {confirmation.payment_status !== "paid" &&
          Number(confirmation.consultation_fee_inr) > 0 ? (
            <RazorpayCheckoutButton
              bookingType="doctor"
              bookingRef={confirmation.appointment_ref}
              amountInr={Number(confirmation.consultation_fee_inr)}
              patientName={confirmation.patient_name}
              patientPhone={patientData?.phone}
              patientEmail={patientData?.email ?? undefined}
              autoStart={paymentChoice === "online"}
              onPaid={(paymentRef, meta) => {
                setPaidPaymentId(paymentRef);
                setPaidOrderId(meta?.orderId ?? null);
                setPaidBankUtr(meta?.bankUtr ?? null);
                setPaidMethod(meta?.method ?? null);
                setConfirmation((prev) =>
                  prev ? { ...prev, payment_status: "paid" } : prev,
                );
              }}
            />
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              {isAwaitingOnlinePayment ? "Print Pending Summary" : "Print Bill / Receipt"}
            </Button>
            <ButtonLink href="/">Return to Homepage</ButtonLink>
          </div>
        </div>
      </Card>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <nav aria-label="Booking steps">
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((s) => {
            const done = step > s.num;
            const current = step === s.num;
            return (
              <li
                key={s.num}
                className={cn(
                  "flex items-center gap-2 rounded-[6px] border px-3 py-2 text-[12px] font-label font-medium",
                  current
                    ? "border-primary bg-primary text-on-primary"
                    : done
                      ? "border-secondary bg-surface-lowest text-secondary"
                      : "border-outline-variant bg-surface-lowest text-on-surface-variant",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-mono",
                    current
                      ? "bg-on-primary/20 text-on-primary"
                      : done
                        ? "bg-secondary/15 text-secondary"
                        : "bg-surface-low text-on-surface-variant",
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : s.num}
                </span>
                <span className="truncate">{s.label}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: Select Doctor */}
      {step === 1 ? (
        <Card padding="lg" className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-[20px] font-semibold text-primary-container">
              Select a Doctor
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Choose the specialist you wish to register with for an upcoming
              consultation session.
            </p>
          </div>

          {doctorsQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : doctorsQuery.isError ? (
            <ErrorState
              title="Unable to load doctors"
              description="Please refresh the page or try again shortly."
            />
          ) : (doctorsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No doctors currently published"
              description="Please check back soon or contact HEALTH MAX reception."
              action={
                <ButtonLink href="/contact/" variant="outline">
                  Contact Us
                </ButtonLink>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {doctorsQuery.data!.map((doc) => {
                const selected = doc.id === selectedDoctorId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setSelectedDoctorId(doc.id);
                      setSelectedDate("");
                      setSelectedSessionId("");
                      setStep(2);
                    }}
                    className={cn(
                      "flex items-start gap-3 rounded-[8px] border p-4 text-left transition-colors cursor-pointer",
                      selected
                        ? "border-secondary bg-surface-low"
                        : "border-outline-variant bg-surface-lowest hover:border-secondary/60",
                    )}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-outline-variant bg-surface-low text-secondary">
                      <Stethoscope className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-display text-[15px] font-semibold text-primary-container truncate">
                        {doc.full_name}
                      </p>
                      {doc.specialities?.name ? (
                        <p className="text-[12px] text-secondary">
                          {doc.specialities.name}
                        </p>
                      ) : null}
                      {Number(doc.consultation_fee_inr) > 0 ? (
                        <p className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                          {formatINR(Number(doc.consultation_fee_inr))}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      ) : null}

      {/* Step 2: Select Session Date & Consultation Session */}
      {step === 2 ? (
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-4">
            <div className="space-y-1">
              <h2 className="font-display text-[20px] font-semibold text-primary-container">
                Choose a Consultation Session
              </h2>
              <p className="text-[13px] text-on-surface-variant">
                {activeDoctor ? (
                  <>
                    Registering with{" "}
                    <strong className="text-primary-container">
                      {activeDoctor.full_name}
                    </strong>
                    . Listed times indicate when the consultation session begins
                    (not individual patient timeslots).
                  </>
                ) : (
                  "Listed times indicate when the consultation session begins."
                )}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStep(1)}
            >
              Change Doctor
            </Button>
          </div>

          {sessionsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : sessionsQuery.isError ? (
            <ErrorState
              title="Unable to load sessions"
              description="Please refresh the page or try again shortly."
            />
          ) : availableDates.length === 0 ? (
            <EmptyState
              title="No upcoming consultation sessions"
              description="There are no open consultation sessions published for this doctor yet. Please contact reception or choose another doctor."
              action={
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    Choose Another Doctor
                  </Button>
                  <ButtonLink href="/contact/" variant="outline">
                    Contact Us
                  </ButtonLink>
                </div>
              }
            />
          ) : (
            <>
              <div className="space-y-2">
                <p className="font-label text-[12px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                  Available Dates
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableDates.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d);
                        setSelectedSessionId("");
                      }}
                      className={cn(
                        "rounded-[6px] border px-3.5 py-2 text-[13px] font-medium cursor-pointer",
                        activeDate === d
                          ? "border-primary bg-primary text-on-primary"
                          : "border-outline-variant bg-surface-lowest text-primary-container hover:border-secondary",
                      )}
                    >
                      {formatClinicalDate(d)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-label text-[12px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                  Sessions on {formatClinicalDate(activeDate)}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sessionsForDate.map((s) => {
                    const remaining = Math.max(s.max_bookings - s.booked_count, 0);
                    const full = remaining === 0;
                    const selected = selectedSessionId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={full}
                        onClick={() => setSelectedSessionId(s.id)}
                        className={cn(
                          "rounded-[8px] border p-4 text-left space-y-2 transition-colors",
                          full
                            ? "cursor-not-allowed border-outline-variant bg-surface-low opacity-60"
                            : selected
                              ? "border-secondary bg-surface-low cursor-pointer"
                              : "border-outline-variant bg-surface-lowest hover:border-secondary cursor-pointer",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[14px] font-semibold text-primary-container">
                            <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
                            Session starts {formatTime12Hour(s.start_time)}
                          </span>
                          <Badge tone={full ? "error" : "secondary"}>
                            {full ? "Full" : `${remaining} available`}
                          </Badge>
                        </div>
                        <p className="text-[12px] text-on-surface-variant">
                          {s.branches?.name ?? "HEALTH MAX Branch"} · Maximum
                          bookings: {s.max_bookings}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-outline-variant pt-4">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button
                  disabled={!chosenSession}
                  onClick={() => setStep(3)}
                >
                  Continue to Patient Details
                </Button>
              </div>
            </>
          )}
        </Card>
      ) : null}

      {/* Step 3: Patient Details */}
      {step === 3 ? (
        <Card padding="lg" className="space-y-5">
          <div className="space-y-1 border-b border-outline-variant pb-4">
            <h2 className="font-display text-[20px] font-semibold text-primary-container">
              Patient Details
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              No account required. Enter the details of the patient visiting the
              clinic.
            </p>
          </div>

          <form
            onSubmit={patientForm.handleSubmit((values) => {
              setPatientData(values);
              setStep(4);
            })}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                error={patientForm.formState.errors.full_name?.message}
                {...patientForm.register("full_name")}
              />
              <Input
                label="Mobile Number"
                required
                placeholder="9876543210"
                error={patientForm.formState.errors.phone?.message}
                {...patientForm.register("phone")}
              />
              <Input
                label="Email (optional)"
                type="email"
                error={patientForm.formState.errors.email?.message}
                {...patientForm.register("email")}
              />
              <Input
                label="Date of Birth (optional)"
                type="date"
                {...patientForm.register("date_of_birth")}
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
                {...patientForm.register("gender")}
              />
              <div className="sm:col-span-2">
                <Textarea
                  label="Chief Complaint / Reason for Visit (optional)"
                  rows={3}
                  {...patientForm.register("chief_complaint")}
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-outline-variant pt-4">
              <Button variant="outline" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button type="submit">Review Registration</Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Step 4: Review & Confirm */}
      {step === 4 && chosenSession && patientData ? (
        <Card padding="lg" className="space-y-5">
          <div className="space-y-1 border-b border-outline-variant pb-4">
            <h2 className="font-display text-[20px] font-semibold text-primary-container">
              Review &amp; Confirm Registration
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Please verify the consultation session details before submitting.
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
            <div>
              <dt className="text-[12px] text-on-surface-variant">Doctor</dt>
              <dd className="font-medium text-primary-container">
                {activeDoctor?.full_name ?? "Selected Doctor"}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-on-surface-variant">Branch</dt>
              <dd className="font-medium text-primary-container">
                {chosenSession.branches?.name ?? "HEALTH MAX Branch"}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-on-surface-variant">
                Session Date
              </dt>
              <dd className="font-medium text-primary-container">
                {formatClinicalDate(chosenSession.session_date)}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-on-surface-variant">
                Consultation Starts (Session Start Time)
              </dt>
              <dd className="font-mono font-medium text-primary-container">
                {formatTime12Hour(chosenSession.start_time)} IST
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-on-surface-variant">Patient</dt>
              <dd className="font-medium text-primary-container">
                {patientData.full_name} · {patientData.phone}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-on-surface-variant">
                Consultation Fee
              </dt>
              <dd className="font-mono font-semibold text-primary-container tabular-nums">
                {activeDoctor && Number(activeDoctor.consultation_fee_inr) > 0
                  ? `${formatINR(Number(activeDoctor.consultation_fee_inr))} (${
                      paymentChoice === "online"
                        ? "Pay Online via Cashfree"
                        : "Pay at Clinic"
                    })`
                  : "Confirmed at clinic"}
              </dd>
            </div>
          </dl>

          {activeDoctor && Number(activeDoctor.consultation_fee_inr) > 0 ? (
            <div className="space-y-2.5 pt-1">
              <p className="font-label text-[12px] font-medium text-primary-container">
                Choose Payment Method
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentChoice("online")}
                  aria-pressed={paymentChoice === "online"}
                  className={cn(
                    "flex items-start gap-3 rounded-[8px] border p-3.5 text-left transition-colors",
                    paymentChoice === "online"
                      ? "border-primary bg-primary/5"
                      : "border-outline-variant bg-surface-lowest hover:border-outline",
                  )}
                >
                  <CreditCard
                    className={cn(
                      "h-4 w-4 shrink-0 mt-0.5",
                      paymentChoice === "online"
                        ? "text-primary"
                        : "text-on-surface-variant",
                    )}
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-primary-container">
                      Pay Online (Cashfree)
                    </span>
                    <span className="block text-[12px] text-on-surface-variant">
                      UPI, Cards, Net Banking, Wallets
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentChoice("pay_at_centre")}
                  aria-pressed={paymentChoice === "pay_at_centre"}
                  className={cn(
                    "flex items-start gap-3 rounded-[8px] border p-3.5 text-left transition-colors",
                    paymentChoice === "pay_at_centre"
                      ? "border-primary bg-primary/5"
                      : "border-outline-variant bg-surface-lowest hover:border-outline",
                  )}
                >
                  <Building2
                    className={cn(
                      "h-4 w-4 shrink-0 mt-0.5",
                      paymentChoice === "pay_at_centre"
                        ? "text-primary"
                        : "text-on-surface-variant",
                    )}
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-primary-container">
                      Pay at Clinic
                    </span>
                    <span className="block text-[12px] text-on-surface-variant">
                      Pay at reception on arrival
                    </span>
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-[6px] border border-outline-variant bg-surface-low px-4 py-3 text-[13px] text-on-surface-variant">
            <strong className="text-primary-container">Queue policy:</strong>{" "}
            Your serial number is assigned only at the clinic reception after
            confirming your arrival and payment. Online booking reserves a place
            in this session without assigning a queue position.
          </div>

          <div className="space-y-2 pt-1">
            <p className="font-label text-[12px] font-medium text-primary-container">
              Security Verification
            </p>
            <TurnstileWidget
              action="guest_doctor_booking"
              resetSignal={turnstileResetSignal}
              onToken={handleTurnstileToken}
            />
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
            >
              {submitError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
            <Button
              variant="outline"
              onClick={() => setStep(3)}
              disabled={isSubmitting}
            >
              Back
            </Button>
            <Button
              onClick={() => void handleConfirmBooking()}
              disabled={isSubmitting || !turnstileToken}
            >
              {isSubmitting
                ? "Registering…"
                : paymentChoice === "online" &&
                    activeDoctor &&
                    Number(activeDoctor.consultation_fee_inr) > 0
                  ? `Confirm & Pay ${formatINR(Number(activeDoctor.consultation_fee_inr))}`
                  : "Confirm Appointment Registration"}
            </Button>
          </div>
          <p className="text-[12px] text-on-surface-variant">
            By confirming, you acknowledge our{" "}
            <Link href="/contact/" className="underline text-secondary">
              clinic support terms
            </Link>
            .
          </p>
        </Card>
      ) : null}
    </div>
  );
}
