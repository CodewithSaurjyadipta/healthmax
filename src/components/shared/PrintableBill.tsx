"use client";

import Image from "next/image";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { formatINR } from "@/lib/utils/format";

export interface BillLineItem {
  description: string;
  sacCode: string;
  quantity: number;
  unitPriceInr: number;
  /** GST rate in percent (0 = Exempt healthcare service under Notif. 12/2017-CT Rate, Sl. No. 74). */
  gstRatePercent?: number;
}

export interface PrintableBillProps {
  billNumber: string;
  bookingRef: string;
  bookingType: "doctor" | "diagnostic";
  issuedAt?: string | Date;
  branchName: string;
  patientName: string;
  patientPhone: string;
  paymentStatus: string;
  paymentMethodLabel: string;
  razorpayPaymentId?: string | null;
  razorpayOrderId?: string | null;
  bankUtr?: string | null;
  items: BillLineItem[];
  notes?: string;
}

function numberToIndianWords(amount: number): string {
  const n = Math.round(amount);
  if (!Number.isFinite(n) || n <= 0) return "Zero Rupees Only";

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const twoDigits = (num: number): string => {
    if (num < 20) return ones[num] ?? "";
    const t = tens[Math.floor(num / 10)] ?? "";
    const o = ones[num % 10] ?? "";
    return o ? `${t} ${o}` : t;
  };

  const threeDigits = (num: number): string => {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    const hPart = h > 0 ? `${ones[h]} Hundred` : "";
    const remPart = rem > 0 ? twoDigits(rem) : "";
    if (hPart && remPart) return `${hPart} ${remPart}`;
    return hPart || remPart;
  };

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigits(rest));

  return `${parts.join(" ")} Rupees Only`;
}

function formatBillDateTime(value?: string | Date): string {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(d);
}

/**
 * Print-only A4 Indian GST Bill of Supply / Tax Invoice-cum-Bill of Supply.
 * Rendered hidden on screen and displayed cleanly via `@media print` in globals.css.
 */
export function PrintableBill({
  billNumber,
  bookingRef,
  bookingType,
  issuedAt,
  branchName,
  patientName,
  patientPhone,
  paymentStatus,
  paymentMethodLabel,
  razorpayPaymentId,
  razorpayOrderId,
  bankUtr,
  items,
  notes,
}: PrintableBillProps) {
  const computedItems = items.map((item) => {
    const rate = item.gstRatePercent ?? 0;
    const lineGross = item.unitPriceInr * item.quantity;
    if (rate > 0) {
      // Price treated as tax-inclusive when GST rate > 0
      const baseValue = lineGross / (1 + rate / 100);
      const gstAmount = lineGross - baseValue;
      return {
        ...item,
        rate,
        baseValue,
        gstAmount,
        lineTotal: lineGross,
      };
    }
    return {
      ...item,
      rate: 0,
      baseValue: lineGross,
      gstAmount: 0,
      lineTotal: lineGross,
    };
  });

  const exemptSubtotal = computedItems
    .filter((i) => i.rate === 0)
    .reduce((acc, i) => acc + i.lineTotal, 0);
  const taxableSubtotal = computedItems
    .filter((i) => i.rate > 0)
    .reduce((acc, i) => acc + i.baseValue, 0);
  const totalTax = computedItems
    .filter((i) => i.rate > 0)
    .reduce((acc, i) => acc + i.gstAmount, 0);

  const hasTaxableItems = taxableSubtotal > 0;
  const cgst = totalTax / 2;
  const sgst = totalTax / 2;
  const grandTotal = exemptSubtotal + taxableSubtotal + totalTax;
  const isPaid = paymentStatus === "paid";

  const docTitle = hasTaxableItems
    ? "TAX INVOICE-CUM-BILL OF SUPPLY"
    : "BILL OF SUPPLY / PAYMENT RECEIPT";

  return (
    <div
      className="hm-print-bill hidden print:block bg-white text-[#111827] font-sans text-[12px] leading-[1.45]"
      aria-hidden="true"
    >
      <div className="border border-[#1f2937] p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between border-b-2 border-[#0b3c7c] pb-4 gap-4">
          <div className="flex items-start gap-3">
            <Image
              src="/images/healthmax-logo.png"
              alt={BUSINESS_CONFIG.brandName}
              width={64}
              height={49}
              unoptimized
              className="h-12 w-auto object-contain"
            />
            <div>
              <h1 className="text-[18px] font-bold tracking-tight text-[#0b3c7c]">
                {BUSINESS_CONFIG.brandName}
              </h1>
              <p className="text-[11px] font-medium text-[#374151]">
                {BUSINESS_CONFIG.legal.entityName}
              </p>
              <p className="text-[11px] text-[#4b5563]">
                {branchName} · {BUSINESS_CONFIG.primaryBranch.addressLine}
              </p>
              <p className="text-[11px] text-[#4b5563]">
                Phone: {BUSINESS_CONFIG.supportPhone.replace(/\s*\(Placeholder\)$/i, "")} ·{" "}
                {BUSINESS_CONFIG.supportEmail}
              </p>
              {BUSINESS_CONFIG.legal.gstin ? (
                <p className="text-[11px] font-semibold text-[#111827] mt-0.5 font-mono">
                  GSTIN: {BUSINESS_CONFIG.legal.gstin}
                </p>
              ) : null}
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[11px] font-bold tracking-[0.06em] text-[#0b3c7c]">
              {docTitle}
            </p>
            <p className="text-[10px] text-[#4b5563] mt-0.5">
              Original for Recipient
            </p>
            <p className="mt-2 inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border-[#16803c] text-[#16803c]">
              {isPaid ? "PAID" : "PAYMENT PENDING"}
            </p>
          </div>
        </div>

        {/* Metadata */}
        <div className="grid grid-cols-2 gap-4 text-[11px] border-b border-[#d1d5db] pb-4">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6b7280]">
              Billed To (Patient)
            </p>
            <p className="text-[13px] font-semibold text-[#111827]">
              {patientName}
            </p>
            <p className="font-mono text-[#374151]">Phone: {patientPhone}</p>
            <p className="text-[#4b5563]">
              Category:{" "}
              {bookingType === "doctor"
                ? "Doctor Consultation"
                : "Diagnostic / Pathology Services"}
            </p>
          </div>
          <div className="space-y-1 text-right">
            <p>
              <span className="text-[#6b7280]">Bill / Receipt No.: </span>
              <span className="font-mono font-semibold">{billNumber}</span>
            </p>
            <p>
              <span className="text-[#6b7280]">Booking Ref: </span>
              <span className="font-mono font-semibold">{bookingRef}</span>
            </p>
            <p>
              <span className="text-[#6b7280]">Date (IST): </span>
              <span>{formatBillDateTime(issuedAt)}</span>
            </p>
            <p>
              <span className="text-[#6b7280]">Payment Mode: </span>
              <span className="font-medium">{paymentMethodLabel}</span>
            </p>
            {razorpayPaymentId ? (
              <p>
                <span className="text-[#6b7280]">Razorpay Payment ID: </span>
                <span className="font-mono font-semibold">
                  {razorpayPaymentId}
                </span>
              </p>
            ) : null}
            {razorpayOrderId ? (
              <p>
                <span className="text-[#6b7280]">Order ID: </span>
                <span className="font-mono">{razorpayOrderId}</span>
              </p>
            ) : null}
            {bankUtr ? (
              <p>
                <span className="text-[#6b7280]">Bank / UPI UTR: </span>
                <span className="font-mono font-semibold">{bankUtr}</span>
              </p>
            ) : null}
          </div>
        </div>

        {/* Line Items Table */}
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#f3f4f6] border-y border-[#9ca3af] text-left">
              <th className="py-2 px-2 font-semibold w-8">#</th>
              <th className="py-2 px-2 font-semibold">Service Description</th>
              <th className="py-2 px-2 font-semibold w-20 text-center">SAC</th>
              <th className="py-2 px-2 font-semibold w-12 text-center">Qty</th>
              <th className="py-2 px-2 font-semibold w-24 text-right">Rate (₹)</th>
              <th className="py-2 px-2 font-semibold w-20 text-center">GST</th>
              <th className="py-2 px-2 font-semibold w-24 text-right">
                Amount (₹)
              </th>
            </tr>
          </thead>
          <tbody>
            {computedItems.map((item, idx) => (
              <tr key={`${item.description}-${idx}`} className="border-b border-[#e5e7eb]">
                <td className="py-2 px-2 font-mono">{idx + 1}</td>
                <td className="py-2 px-2 font-medium">{item.description}</td>
                <td className="py-2 px-2 font-mono text-center">
                  {item.sacCode}
                </td>
                <td className="py-2 px-2 font-mono text-center">
                  {item.quantity}
                </td>
                <td className="py-2 px-2 font-mono text-right tabular-nums">
                  {formatINR(item.unitPriceInr)}
                </td>
                <td className="py-2 px-2 text-center">
                  {item.rate > 0 ? `${item.rate}%` : "Exempt"}
                </td>
                <td className="py-2 px-2 font-mono text-right tabular-nums font-medium">
                  {formatINR(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Tax Breakdown & Grand Total */}
        <div className="grid grid-cols-2 gap-6 pt-2">
          <div className="text-[10.5px] text-[#4b5563] space-y-2">
            <div>
              <p className="font-semibold text-[#111827] uppercase tracking-wider text-[10px]">
                Amount in Words
              </p>
              <p className="italic mt-0.5">{numberToIndianWords(grandTotal)}</p>
            </div>
            {notes ? (
              <p className="text-[10.5px] text-[#374151]">{notes}</p>
            ) : null}
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#4b5563]">Exempt Healthcare Supply</span>
              <span className="font-mono tabular-nums">
                {formatINR(exemptSubtotal)}
              </span>
            </div>
            {hasTaxableItems ? (
              <>
                <div className="flex justify-between">
                  <span className="text-[#4b5563]">Taxable Value</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(taxableSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4b5563]">CGST</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(cgst)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4b5563]">SGST</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(sgst)}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-[#4b5563]">GST (CGST 0% + SGST 0%)</span>
                <span className="font-mono tabular-nums">₹0</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-[#0b3c7c] pt-2 text-[14px] font-bold text-[#0b3c7c]">
              <span>Grand Total (INR)</span>
              <span className="font-mono tabular-nums">
                {formatINR(grandTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer / GST Exemption Note */}
        <div className="border-t border-[#d1d5db] pt-3 text-[10px] text-[#4b5563] space-y-1">
          <p>
            <strong>GST Note:</strong> Healthcare services by a clinical
            establishment, authorised medical practitioner, or paramedics are
            exempt from GST under Notification No. 12/2017–Central Tax (Rate),
            Sl. No. 74 (SAC 999312 / 999316). Any separately billed taxable items
            show CGST/SGST breakdown above.
          </p>
          <p className="text-[#6b7280]">
            This is a computer-generated bill/receipt from {BUSINESS_CONFIG.brandName} and does not require a physical signature.
          </p>
        </div>
      </div>
    </div>
  );
}
