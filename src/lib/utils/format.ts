import { format, parseISO } from "date-fns";

/**
 * Formats an INR monetary amount using Indian numbering conventions.
 * Always use tabular numerals in the UI for price alignment.
 */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats an ISO date string into a calm, readable clinical date (e.g. "27 Dec 2026").
 */
export function formatClinicalDate(isoDate: string): string {
  return format(parseISO(isoDate), "d MMM yyyy");
}

/**
 * Formats an ISO timestamp into date + 12-hour time (e.g. "27 Dec 2026, 07:45 AM").
 */
export function formatClinicalDateTime(isoDateTime: string): string {
  return format(parseISO(isoDateTime), "d MMM yyyy, hh:mm a");
}
