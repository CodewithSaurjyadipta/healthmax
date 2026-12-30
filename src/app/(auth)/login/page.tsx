import type { Metadata } from "next";
import { AdminLoginForm } from "@/features/auth/AdminLoginForm";

export const metadata: Metadata = {
  title: "Admin Sign In",
  description: "Authorized Health Max administrator sign in.",
};

export default function LoginPage() {
  return <AdminLoginForm />;
}
