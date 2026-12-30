import { z } from "zod";
import { emailSchema, indianPhoneSchema } from "@/lib/validations/common";

export const contactInquirySchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Please enter your full name.")
    .max(120, "Name is too long."),
  phone: indianPhoneSchema,
  email: z
    .union([emailSchema, z.literal("")])
    .optional()
    .transform((val) => (val ? val : null)),
  message: z
    .string()
    .trim()
    .min(5, "Please describe how our team can help you.")
    .max(2000, "Message must be under 2,000 characters."),
});

export type ContactInquiryInput = z.input<typeof contactInquirySchema>;
export type ContactInquiryPayload = z.output<typeof contactInquirySchema>;
