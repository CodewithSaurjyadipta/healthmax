import { z } from "zod";
import { emailSchema, indianPhoneSchema } from "@/lib/validations/common";

export const guestDoctorPatientSchema = z.object({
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
  chief_complaint: z
    .string()
    .trim()
    .max(500, "Please keep the reason under 500 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
});

export type GuestDoctorPatientFormInput = z.input<
  typeof guestDoctorPatientSchema
>;
export type GuestDoctorPatientPayload = z.output<
  typeof guestDoctorPatientSchema
>;

export interface GuestDoctorBookingConfirmation {
  appointment_ref: string;
  status: string;
  queue_status: string;
  payment_status: string;
  doctor_name: string;
  speciality_name: string | null;
  branch_name: string;
  session_date: string;
  session_start_time: string;
  patient_name: string;
  patient_phone_masked: string;
  consultation_fee_inr: number;
  currency: string;
}

export const walkinRegistrationSchema = z.object({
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
  chief_complaint: z
    .string()
    .trim()
    .max(500, "Notes must be under 500 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
});

export type WalkinRegistrationInput = z.input<typeof walkinRegistrationSchema>;
export type WalkinRegistrationPayload = z.output<typeof walkinRegistrationSchema>;
