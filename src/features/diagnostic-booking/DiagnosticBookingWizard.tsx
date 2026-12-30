"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Printer,
  Search,
  Trash2,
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
import {
  fetchPublishedBranches,
  fetchPublishedDiagnosticTests,
  fetchPublishedHealthPackages,
} from "@/lib/queries/public-catalog";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatClinicalDate, formatINR } from "@/lib/utils/format";
import {
  guestPatientSchema,
  type GuestBookingConfirmation,
  type GuestPatientFormInput,
  type GuestPatientPayload,
} from "@/lib/validations/diagnostic-booking";

const STEPS = [
  { num: 1, label: "Test / Package" },
  { num: 2, label: "Date" },
  { num: 3, label: "Slot" },
  { num: 4, label: "Patient" },
  { num: 5, label: "Confirm" },
] as const;

type CollectionMode = "centre_visit" | "home_collection";

export function DiagnosticBookingWizard() {
  const searchParams = useSearchParams();
  const initialTestId = searchParams.get("testId");
  const initialPackageId = searchParams.get("packageId");
  const enabled = isSupabaseConfigured();

  const [step, setStep] = useState(1);
  const [search, setSearch] = useState("");
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>(
    initialTestId ? [initialTestId] : [],
  );
  const [selectedPackageIds, setSelectedPackageIds] = useState<string[]>(
    initialPackageId ? [initialPackageId] : [],
  );
  const [branchId, setBranchId] = useState("");
  const [collectionMode, setCollectionMode] =
    useState<CollectionMode>("centre_visit");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [patientData, setPatientData] = useState<GuestPatientPayload | null>(
    null,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [paymentChoice, setPaymentChoice] = useState<"online" | "pay_at_centre">(
    "online",
  );
  const [paidPaymentId, setPaidPaymentId] = useState<string | null>(null);
  const [paidOrderId, setPaidOrderId] = useState<string | null>(null);
  const [paidBankUtr, setPaidBankUtr] = useState<string | null>(null);
  const [paidMethod, setPaidMethod] = useState<string | null>(null);
  const [confirmation, setConfirmation] =
    useState<GuestBookingConfirmation | null>(null);

  const handleTurnstileToken = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  const testsQuery = useQuery({
    queryKey: ["booking", "tests"],
    queryFn: () => fetchPublishedDiagnosticTests(getSupabaseBrowserClient()),
    enabled,
  });

  const packagesQuery = useQuery({
    queryKey: ["booking", "packages"],
    queryFn: () => fetchPublishedHealthPackages(getSupabaseBrowserClient()),
    enabled,
  });

  const branchesQuery = useQuery({
    queryKey: ["booking", "branches"],
    queryFn: () => fetchPublishedBranches(getSupabaseBrowserClient()),
    enabled,
  });

  const activeBranchId = branchId || branchesQuery.data?.[0]?.id || "";

  const slotsQuery = useQuery({
    queryKey: ["booking", "collection_slots", activeBranchId, collectionMode],
    enabled: enabled && Boolean(activeBranchId),
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient()
        .from("collection_slots")
        .select("*")
        .eq("branch_id", activeBranchId)
        .eq("collection_mode", collectionMode)
        .eq("is_active", true)
        .order("slot_date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const patientForm = useForm<
    GuestPatientFormInput,
    unknown,
    GuestPatientPayload
  >({
    resolver: zodResolver(guestPatientSchema),
    defaultValues: {
      full_name: "",
      phone: "",
      email: "",
      date_of_birth: "",
      gender: "",
      home_address: "",
      notes: "",
    },
  });

  const selectedTests = useMemo(
    () =>
      (testsQuery.data ?? []).filter((t) => selectedTestIds.includes(t.id)),
    [testsQuery.data, selectedTestIds],
  );

  const selectedPackages = useMemo(
    () =>
      (packagesQuery.data ?? []).filter((p) =>
        selectedPackageIds.includes(p.id),
      ),
    [packagesQuery.data, selectedPackageIds],
  );

  const estimatedTotal = useMemo(() => {
    const tSum = selectedTests.reduce((acc, t) => acc + Number(t.price_inr), 0);
    const pSum = selectedPackages.reduce(
      (acc, p) => acc + Number(p.price_inr),
      0,
    );
    return tSum + pSum;
  }, [selectedTests, selectedPackages]);

  const availableDates = useMemo(() => {
    const unique = new Set<string>();
    for (const s of slotsQuery.data ?? []) {
      unique.add(s.slot_date);
    }
    return Array.from(unique).sort();
  }, [slotsQuery.data]);

  const activeDate = selectedDate || availableDates[0] || "";

  const slotsForDate = useMemo(
    () => (slotsQuery.data ?? []).filter((s) => s.slot_date === activeDate),
    [slotsQuery.data, activeDate],
  );

  const chosenSlot = (slotsQuery.data ?? []).find(
    (s) => s.id === selectedSlotId,
  );
  const chosenBranch = (branchesQuery.data ?? []).find(
    (b) => b.id === activeBranchId,
  );

  function toggleTest(id: string) {
    setSelectedTestIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function togglePackage(id: string) {
    setSelectedPackageIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handlePatientSubmit(values: GuestPatientPayload) {
    if (collectionMode === "home_collection" && !values.home_address) {
      patientForm.setError("home_address", {
        message: "Home collection address is required.",
      });
      return;
    }
    setPatientData(values);
    setStep(5);
  }

  function getOrCreateIdempotencyKey(fingerprint: string): string {
    const keyName = "hm_diag_idempotency_key";
    const fpName = "hm_diag_idempotency_fp";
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
    window.sessionStorage.removeItem("hm_diag_idempotency_key");
    window.sessionStorage.removeItem("hm_diag_idempotency_fp");
  }

  async function handleConfirmBooking() {
    if (!patientData || !activeBranchId || !selectedSlotId || isSubmitting) {
      return;
    }

    if (!turnstileToken) {
      setSubmitError("Please complete the security verification challenge first.");
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);

    const requestBody = {
      branch_id: activeBranchId,
      collection_slot_id: selectedSlotId,
      collection_mode: collectionMode,
      full_name: patientData.full_name,
      phone: patientData.phone,
      email: patientData.email ?? null,
      date_of_birth: patientData.date_of_birth ?? null,
      gender: patientData.gender ?? null,
      home_address: patientData.home_address ?? null,
      notes: patientData.notes ?? null,
      test_ids: [...selectedTestIds].sort(),
      package_ids: [...selectedPackageIds].sort(),
    };

    const idempotencyKey = getOrCreateIdempotencyKey(JSON.stringify(requestBody));

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.functions.invoke(
        "create-guest-diagnostic-booking",
        {
          body: {
            ...requestBody,
            idempotency_key: idempotencyKey,
            turnstile_token: turnstileToken,
          },
        },
      );

      if (error) {
        const message =
          error.message ||
          "Could not complete your booking request. Please try again.";
        setSubmitError(message);
        setTurnstileResetSignal((prev) => prev + 1);
        return;
      }

      if (data && typeof data === "object" && "error" in data) {
        setSubmitError(String((data as { error: unknown }).error));
        setTurnstileResetSignal((prev) => prev + 1);
        return;
      }

      clearIdempotencyKey();
      setConfirmation(data as GuestBookingConfirmation);
    } catch {
      setSubmitError(
        "Network error or timeout. Retrying will safely reuse the same request key so you will not be double-booked.",
      );
      setTurnstileResetSignal((prev) => prev + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  const filteredTests = (testsQuery.data ?? []).filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()),
  );
  const filteredPackages = (packagesQuery.data ?? []).filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  // Printable Confirmation View
  if (confirmation) {
    const isAwaitingOnlinePayment =
      paymentChoice === "online" &&
      confirmation.payment_status !== "paid" &&
      Number(confirmation.total_amount) > 0;
    return (
      <>
        <PrintableBill
          billNumber={`HM/2026-27/${confirmation.booking_ref}`}
          bookingRef={confirmation.booking_ref}
          bookingType="diagnostic"
          branchName={confirmation.branch_name}
          patientName={confirmation.patient_name}
          patientPhone={patientData?.phone ?? confirmation.patient_phone_masked}
          paymentStatus={confirmation.payment_status}
          paymentMethodLabel={
            confirmation.payment_status === "paid"
              ? `Online (Razorpay${paidMethod ? ` · ${paidMethod.toUpperCase()}` : ""})`
              : "Pay at Diagnostic Centre"
          }
          razorpayPaymentId={paidPaymentId}
          razorpayOrderId={paidOrderId}
          bankUtr={paidBankUtr}
          items={confirmation.items.map((item) => ({
            description: item.name,
            sacCode: "999316",
            quantity: 1,
            unitPriceInr: Number(item.unit_price_inr),
            gstRatePercent: 0,
          }))}
          notes={`Scheduled for ${formatClinicalDate(confirmation.slot_date)} · ${confirmation.start_time} – ${confirmation.end_time} IST (${
            confirmation.collection_mode === "home_collection"
              ? "Home Sample Collection"
              : "Walk-in Centre Visit"
          }).`}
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
                : confirmation.payment_status === "paid"
                  ? "Booking Confirmed & Paid"
                  : "Booking Request Recorded"}
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              {confirmation.payment_status === "paid"
                ? "Your diagnostic booking is confirmed and online payment has been verified."
                : isAwaitingOnlinePayment
                  ? "Your booking has been saved, but online payment has not been completed yet. Retry payment below to confirm it."
                  : "Your diagnostic booking request has been saved. Payment is due at the centre reception."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-[8px] border border-outline-variant bg-surface-low p-4 text-[13px]">
          <div>
            <p className="text-on-surface-variant">Booking Reference</p>
            <p className="font-mono text-[18px] font-semibold text-primary-container tabular-nums">
              {confirmation.booking_ref}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2 sm:justify-end">
            <Badge tone="secondary">{confirmation.status}</Badge>
            <Badge
              tone={confirmation.payment_status === "paid" ? "success" : "warning"}
            >
              Payment: {confirmation.payment_status.replaceAll("_", " ")}
            </Badge>
          </div>
          <div>
            <p className="text-on-surface-variant">Branch</p>
            <p className="font-medium text-primary-container">
              {confirmation.branch_name}
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">Collection Mode</p>
            <p className="font-medium text-on-surface">
              {confirmation.collection_mode === "home_collection"
                ? "Home Sample Collection"
                : "Walk-in Centre Visit"}
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">Date &amp; Time (IST)</p>
            <p className="font-mono text-primary-container tabular-nums">
              {formatClinicalDate(confirmation.slot_date)} ·{" "}
              {confirmation.start_time} – {confirmation.end_time}
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">Patient</p>
            <p className="font-medium text-on-surface">
              {confirmation.patient_name}{" "}
              <span className="font-mono text-[12px] text-on-surface-variant">
                ({confirmation.patient_phone_masked})
              </span>
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-[15px] font-semibold text-primary-container">
            Booked Tests &amp; Packages
          </h2>
          <ul className="divide-y divide-outline-variant rounded-[6px] border border-outline-variant">
            {confirmation.items.map((item, idx) => (
              <li
                key={`${item.name}-${idx}`}
                className="flex items-center justify-between px-4 py-2.5 text-[14px]"
              >
                <span>{item.name}</span>
                <span className="font-mono tabular-nums">
                  {formatINR(Number(item.unit_price_inr))}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between bg-surface-low px-4 py-2.5 text-[15px] font-semibold text-primary-container">
              <span>
                {confirmation.payment_status === "paid"
                  ? "Total Paid Online"
                  : paymentChoice === "online"
                    ? "Total Payable Online"
                    : "Total Payable at Centre"}
              </span>
              <span className="font-mono tabular-nums">
                {formatINR(Number(confirmation.total_amount))}
              </span>
            </li>
          </ul>
        </div>

        <div className="space-y-3 border-t border-outline-variant pt-4 print:hidden">
          {confirmation.payment_status !== "paid" &&
          Number(confirmation.total_amount) > 0 ? (
            <RazorpayCheckoutButton
              bookingType="diagnostic"
              bookingRef={confirmation.booking_ref}
              amountInr={Number(confirmation.total_amount)}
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
          <div className="flex flex-wrap gap-3">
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
      {/* 5-Step Progress Indicator (Desktop horizontal + Mobile compact) */}
      <nav
        aria-label="Booking progress"
        className="rounded-[8px] border border-outline-variant bg-surface-lowest p-4"
      >
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {STEPS.map((s) => {
            const active = s.num === step;
            const done = s.num < step;
            return (
              <button
                key={s.num}
                type="button"
                disabled={s.num > step}
                onClick={() => setStep(s.num)}
                className={cn(
                  "flex min-w-[78px] flex-1 flex-col items-center gap-1 border-b-2 pb-2 text-center transition-colors duration-120",
                  active
                    ? "border-primary text-primary-container"
                    : done
                      ? "border-secondary text-secondary cursor-pointer"
                      : "border-transparent text-on-surface-variant",
                )}
              >
                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                  {done ? <Check className="h-3 w-3" /> : `Step ${s.num}`}
                </span>
                <span className="font-label text-[12px] font-medium whitespace-nowrap">
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* STEP 1 — Test / Package Selection */}
      {step === 1 ? (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-[24px] font-semibold text-primary-container">
              Select a Diagnostic Test or Package
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              Guest booking — no account required. Only published tests and
              packages are selectable.
            </p>
          </div>

          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-outline"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search diagnostic tests or health packages..."
              className="h-11 w-full rounded-[6px] border border-outline-variant bg-surface-lowest pl-9 pr-3.5 text-[14px] focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20"
            />
          </div>

          {testsQuery.isLoading || packagesQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : testsQuery.isError || packagesQuery.isError ? (
            <ErrorState
              title="Unable to load diagnostic catalogue"
              description="Please check your connection and try again."
            />
          ) : filteredTests.length === 0 && filteredPackages.length === 0 ? (
            <EmptyState
              title="No published diagnostic services available"
              description="Published diagnostic tests and health packages will appear here once added by the administrator."
              action={
                <ButtonLink href="/contact/" variant="outline" size="sm">
                  Contact Helpdesk
                </ButtonLink>
              }
            />
          ) : (
            <div className="space-y-5">
              {filteredTests.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-variant">
                    Diagnostic Tests
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredTests.map((test) => {
                      const checked = selectedTestIds.includes(test.id);
                      return (
                        <button
                          key={test.id}
                          type="button"
                          onClick={() => toggleTest(test.id)}
                          className={cn(
                            "rounded-[8px] border p-4 text-left transition-colors duration-120 cursor-pointer",
                            checked
                              ? "border-primary bg-surface-low"
                              : "border-outline-variant bg-surface-lowest hover:border-outline",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-display text-[15px] font-semibold text-primary-container">
                              {test.name}
                            </p>
                            <span className="font-mono text-[13px] font-medium tabular-nums shrink-0">
                              {formatINR(Number(test.price_inr))}
                            </span>
                          </div>
                          <p className="mt-1 text-[12px] text-on-surface-variant">
                            {test.sample_type} ·{" "}
                            {test.fasting_required
                              ? "Fasting required"
                              : "No fasting"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {filteredPackages.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-on-surface-variant">
                    Health Packages
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredPackages.map((pkg) => {
                      const checked = selectedPackageIds.includes(pkg.id);
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => togglePackage(pkg.id)}
                          className={cn(
                            "rounded-[8px] border p-4 text-left transition-colors duration-120 cursor-pointer",
                            checked
                              ? "border-primary bg-surface-low"
                              : "border-outline-variant bg-surface-lowest hover:border-outline",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-display text-[15px] font-semibold text-primary-container">
                              {pkg.name}
                            </p>
                            <span className="font-mono text-[13px] font-medium tabular-nums shrink-0">
                              {formatINR(Number(pkg.price_inr))}
                            </span>
                          </div>
                          <p className="mt-1 text-[12px] text-on-surface-variant">
                            {pkg.package_items?.length ?? 0} included tests
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {selectedTests.length + selectedPackages.length > 0 ? (
            <div className="rounded-[8px] border border-outline-variant bg-surface-low p-4 space-y-2">
              <div className="flex items-center justify-between text-[13px] font-medium text-primary-container">
                <span>
                  Selected ({selectedTests.length + selectedPackages.length})
                </span>
                <span className="font-mono tabular-nums">
                  {formatINR(estimatedTotal)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedTests.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-outline-variant bg-surface-lowest px-2 py-0.5 text-[12px]"
                  >
                    {t.name}
                    <button
                      type="button"
                      onClick={() => toggleTest(t.id)}
                      aria-label={`Remove ${t.name}`}
                      className="text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {selectedPackages.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-outline-variant bg-surface-lowest px-2 py-0.5 text-[12px]"
                  >
                    {p.name}
                    <button
                      type="button"
                      onClick={() => togglePackage(p.id)}
                      aria-label={`Remove ${p.name}`}
                      className="text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-outline-variant pt-4">
            <Link
              href="/doctors/"
              className="text-[13px] font-medium text-secondary hover:underline"
            >
              Need a doctor consultation instead?
            </Link>
            <Button
              size="lg"
              disabled={selectedTestIds.length + selectedPackageIds.length === 0}
              onClick={() => setStep(2)}
            >
              Continue to Date
            </Button>
          </div>
        </Card>
      ) : null}

      {/* STEP 2 — Branch, Collection Mode & Date */}
      {step === 2 ? (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-[24px] font-semibold text-primary-container">
              Choose Branch, Mode &amp; Date
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              Dates shown reflect active collection slots (Asia/Kolkata).
            </p>
          </div>

          {(branchesQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No published branches available"
              description="Configure and publish at least one branch with active collection slots in the Admin portal."
            />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Preferred branch"
                  value={activeBranchId}
                  onChange={(e) => {
                    setBranchId(e.target.value);
                    setSelectedDate("");
                    setSelectedSlotId("");
                  }}
                  options={(branchesQuery.data ?? []).map((b) => ({
                    value: b.id,
                    label: b.name,
                  }))}
                />
                <Select
                  label="Sample collection mode"
                  value={collectionMode}
                  onChange={(e) => {
                    setCollectionMode(e.target.value as CollectionMode);
                    setSelectedDate("");
                    setSelectedSlotId("");
                  }}
                  options={[
                    { value: "centre_visit", label: "Walk-in Centre Visit" },
                    { value: "home_collection", label: "Home Sample Collection" },
                  ]}
                />
              </div>

              <div className="space-y-2">
                <p className="font-label text-[13px] font-medium text-on-surface">
                  Available dates
                </p>
                {slotsQuery.isLoading ? (
                  <Skeleton className="h-14 w-full" />
                ) : availableDates.length === 0 ? (
                  <EmptyState
                    title="No collection dates available"
                    description="No active collection slots are configured for this branch and collection mode yet."
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableDates.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d);
                          setSelectedSlotId("");
                        }}
                        className={cn(
                          "rounded-[6px] border px-4 py-2 font-mono text-[13px] transition-colors duration-120 cursor-pointer tabular-nums",
                          activeDate === d
                            ? "border-primary bg-primary text-on-primary"
                            : "border-outline-variant bg-surface-lowest text-on-surface hover:bg-surface-low",
                        )}
                      >
                        {formatClinicalDate(d)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-outline-variant pt-4">
            <Button variant="outline" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              size="lg"
              disabled={!activeBranchId || !activeDate}
              onClick={() => setStep(3)}
            >
              Continue to Slot
            </Button>
          </div>
        </Card>
      ) : null}

      {/* STEP 3 — Time Slot Selection */}
      {step === 3 ? (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-[24px] font-semibold text-primary-container">
              Select a Collection Slot
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              {activeDate ? formatClinicalDate(activeDate) : ""} · Times in
              Asia/Kolkata (IST)
            </p>
          </div>

          {slotsForDate.length === 0 ? (
            <EmptyState
              title="No slots for selected date"
              description="Please go back and select another available date."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {slotsForDate.map((slot) => {
                const remaining =
                  slot.capacity - (slot.reserved_count + slot.confirmed_count);
                const full = remaining <= 0;
                const selected = selectedSlotId === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={full}
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={cn(
                      "rounded-[8px] border p-4 text-left transition-colors duration-120",
                      full
                        ? "border-outline-variant bg-surface-low text-outline cursor-not-allowed"
                        : selected
                          ? "border-primary bg-primary text-on-primary cursor-pointer"
                          : "border-outline-variant bg-surface-lowest text-on-surface hover:border-outline cursor-pointer",
                    )}
                  >
                    <p className="font-mono text-[14px] font-medium tabular-nums">
                      {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-[12px]",
                        selected
                          ? "text-on-primary-container"
                          : full
                            ? "text-outline"
                            : "text-on-surface-variant",
                      )}
                    >
                      {full ? "Unavailable (Full)" : `${remaining} spot${remaining === 1 ? "" : "s"} left`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-outline-variant pt-4">
            <Button variant="outline" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button
              size="lg"
              disabled={!selectedSlotId}
              onClick={() => setStep(4)}
            >
              Continue to Patient Details
            </Button>
          </div>
        </Card>
      ) : null}

      {/* STEP 4 — Guest Patient Details */}
      {step === 4 ? (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-[24px] font-semibold text-primary-container">
              Patient Details
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              No account or login is created. Your details are stored strictly
              for this booking.
            </p>
          </div>

          <form
            onSubmit={patientForm.handleSubmit(handlePatientSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full name"
                required
                error={patientForm.formState.errors.full_name?.message}
                {...patientForm.register("full_name")}
              />
              <Input
                label="Mobile number"
                type="tel"
                required
                placeholder="+91 98765 43210"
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
                label="Date of birth (optional)"
                type="date"
                {...patientForm.register("date_of_birth")}
              />
              <Select
                label="Gender (optional)"
                options={[
                  { value: "", label: "Prefer not to specify" },
                  { value: "male", label: "Male" },
                  { value: "female", label: "Female" },
                  { value: "other", label: "Other" },
                  { value: "prefer_not_to_say", label: "Prefer not to say" },
                ]}
                {...patientForm.register("gender")}
              />
            </div>

            {collectionMode === "home_collection" ? (
              <Textarea
                label="Home collection address"
                required
                rows={3}
                error={patientForm.formState.errors.home_address?.message}
                {...patientForm.register("home_address")}
              />
            ) : null}

            <Textarea
              label="Notes (optional)"
              rows={2}
              error={patientForm.formState.errors.notes?.message}
              {...patientForm.register("notes")}
            />

            <div className="flex items-center justify-between border-t border-outline-variant pt-4">
              <Button variant="outline" onClick={() => setStep(3)}>
                Back
              </Button>
              <Button type="submit" size="lg">
                Review Booking
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* STEP 5 — Review & Confirm */}
      {step === 5 && patientData ? (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-[24px] font-semibold text-primary-container">
              Review &amp; Confirm Booking
            </h1>
            <p className="text-[14px] text-on-surface-variant">
              Final prices are calculated authoritatively on the server when you
              confirm. Choose whether to pay online or at the centre.
            </p>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-[#f2b8b5] bg-error-container px-4 py-3 text-[13px] text-[#93000a]"
            >
              {submitError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-[8px] border border-outline-variant bg-surface-low p-4 text-[13px]">
            <div>
              <p className="text-on-surface-variant">Branch</p>
              <p className="font-medium text-primary-container">
                {chosenBranch?.name ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-on-surface-variant">Collection Mode</p>
              <p className="font-medium text-on-surface">
                {collectionMode === "home_collection"
                  ? "Home Sample Collection"
                  : "Walk-in Centre Visit"}
              </p>
            </div>
            <div>
              <p className="text-on-surface-variant">Date &amp; Slot (IST)</p>
              <p className="font-mono text-primary-container tabular-nums">
                {activeDate ? formatClinicalDate(activeDate) : "—"} ·{" "}
                {chosenSlot
                  ? `${chosenSlot.start_time.slice(0, 5)} – ${chosenSlot.end_time.slice(0, 5)}`
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-on-surface-variant">Patient</p>
              <p className="font-medium text-on-surface">
                {patientData.full_name} ·{" "}
                <span className="font-mono">{patientData.phone}</span>
              </p>
            </div>
          </div>

          <ul className="divide-y divide-outline-variant rounded-[8px] border border-outline-variant">
            {selectedTests.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between px-4 py-2.5 text-[14px]"
              >
                <span>{t.name}</span>
                <span className="font-mono tabular-nums">
                  {formatINR(Number(t.price_inr))}
                </span>
              </li>
            ))}
            {selectedPackages.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between px-4 py-2.5 text-[14px]"
              >
                <span>{p.name}</span>
                <span className="font-mono tabular-nums">
                  {formatINR(Number(p.price_inr))}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between bg-surface-low px-4 py-3 text-[15px] font-semibold text-primary-container">
              <span>Estimated Total (INR)</span>
              <span className="font-mono tabular-nums">
                {formatINR(estimatedTotal)}
              </span>
            </li>
          </ul>

          {estimatedTotal > 0 ? (
            <div className="space-y-2.5">
              <p className="font-label text-[13px] font-medium text-on-surface">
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
                      Pay Online (Razorpay)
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
                      Pay at Centre
                    </span>
                    <span className="block text-[12px] text-on-surface-variant">
                      Pay at reception on arrival
                    </span>
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          <div className="space-y-2 border-t border-outline-variant pt-4">
            <p className="font-label text-[13px] font-medium text-on-surface">
              Security Verification
            </p>
            <TurnstileWidget
              action="guest_diagnostic_booking"
              resetSignal={turnstileResetSignal}
              onToken={handleTurnstileToken}
            />
          </div>

          <div className="flex items-center justify-between border-t border-outline-variant pt-4">
            <Button
              variant="outline"
              onClick={() => setStep(4)}
              disabled={isSubmitting}
            >
              Back &amp; Edit
            </Button>
            <Button
              size="lg"
              onClick={() => void handleConfirmBooking()}
              disabled={isSubmitting || !turnstileToken}
            >
              {isSubmitting
                ? "Submitting..."
                : paymentChoice === "online" && estimatedTotal > 0
                  ? `Confirm & Pay ${formatINR(estimatedTotal)}`
                  : "Confirm Booking Request"}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
