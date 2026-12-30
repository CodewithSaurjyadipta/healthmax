import type { Database } from "@/types/database.types";

export type AppRole = Database["public"]["Enums"]["app_role"];

const ROLE_PRIORITY: readonly AppRole[] = [
  "admin",
  "doctor",
  "lab_staff",
  "receptionist",
  "patient",
];

const ROLE_DASHBOARD_MAP: Record<AppRole, string> = {
  admin: "/admin/dashboard/",
  receptionist: "/reception/dashboard/",
  doctor: "/doctor/dashboard/",
  lab_staff: "/lab/dashboard/",
  patient: "/patient/dashboard/",
};

const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrator",
  receptionist: "Receptionist",
  doctor: "Doctor",
  lab_staff: "Laboratory Staff",
  patient: "Patient",
};

export function pickPrimaryRole(roles: readonly AppRole[]): AppRole | null {
  for (const role of ROLE_PRIORITY) {
    if (roles.includes(role)) return role;
  }
  return null;
}

export function getDashboardPathForRole(role: AppRole | null): string {
  if (!role) return "/";
  return ROLE_DASHBOARD_MAP[role];
}

export function getRoleLabel(role: AppRole | null): string {
  if (!role) return "Visitor";
  return ROLE_LABELS[role];
}

export function hasAnyRole(
  userRoles: readonly AppRole[],
  allowedRoles: readonly AppRole[],
): boolean {
  return allowedRoles.some((r) => userRoles.includes(r));
}
