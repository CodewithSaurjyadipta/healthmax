import { z } from "zod";

/**
 * Shared validation primitives reused across public, booking, and portal forms.
 */
export const uuidSchema = z.string().uuid("Invalid identifier format.");

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(?:\+91[\s-]?)?[6-9]\d{9}$/,
    "Enter a valid 10-digit Indian mobile number.",
  );

export const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.");

export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case.");
