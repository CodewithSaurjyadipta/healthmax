import { z } from "zod";
import { emailSchema, indianPhoneSchema } from "@/lib/validations/common";

export const guestPatientSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter the patient's full name.")
    .max(120, "Name is too long."),
  phone: indianPhoneSchema,
  email: z
    .union([emailSchema, z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  date_of_birth: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : null)),
  gender: z
    .enum(["male", "female", "other", "prefer_not_to_say", ""])
    .optional()
    .transform((v) => (v ? v : null)),
  home_address: z
    .string()
    .trim()
    .max(500, "Address is too long.")
    .optional()
    .transform((v) => (v ? v : null)),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be under 500 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
});

export type GuestPatientFormInput = z.input<typeof guestPatientSchema>;
export type GuestPatientPayload = z.output<typeof guestPatientSchema>;

export interface GuestBookingConfirmation {
  booking_ref: string;
  status: string;
  payment_status: string;
  branch_name: string;
  collection_mode: "centre_visit" | "home_collection";
  slot_date: string;
  start_time: string;
  end_time: string;
  patient_name: string;
  patient_phone_masked: string;
  total_amount: number;
  currency: string;
  items: Array<{
    name: string;
    type: string;
    unit_price_inr: number;
  }>;
}
